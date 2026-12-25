import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI } from '@google/genai';

const REPLY_DRAFT_MODEL = 'gemini-helium';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function getConfiguredOwnerEmail(): string {
  const candidate = process.env.NOTIFICATION_EMAIL?.trim() || '';
  if (
    !candidate ||
    candidate === 'hello@prakashchauhan.studio' ||
    candidate === 'hello@meeranair.studio' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)
  ) {
    return 'cp4472304@gmail.com';
  }
  return candidate;
}

function loadFirebaseProjectId(): string {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        projectId?: string;
      };
      if (parsed.projectId) return parsed.projectId.trim();
    }
  } catch {
    // Handled during token verification
  }
  return '';
}

let cachedCerts: Record<string, string> = {};
let cachedCertsExpiresAt = 0;

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '='
  );
  return Buffer.from(padded, 'base64');
}

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedCertsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw Object.assign(
      new Error('Unable to fetch Firebase token verification certificates.'),
      { status: 502 }
    );
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 21600) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

async function verifyOwnerFirebaseToken(
  req: IncomingMessage
): Promise<{ uid: string; email: string }> {
  const rawAuth = req.headers.authorization || '';
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match?.[1]) {
    throw Object.assign(new Error('Owner sign-in is required.'), { status: 401 });
  }

  const projectId = loadFirebaseProjectId();
  if (!projectId) {
    throw Object.assign(
      new Error('Firebase project ID is not configured on the server.'),
      { status: 500 }
    );
  }

  const segments = match[1].trim().split('.');
  if (segments.length !== 3) {
    throw Object.assign(new Error('Invalid authentication token format.'), {
      status: 401,
    });
  }

  const [headerSeg, payloadSeg, sigSeg] = segments;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(decodeBase64Url(headerSeg).toString('utf-8'));
    payload = JSON.parse(decodeBase64Url(payloadSeg).toString('utf-8'));
  } catch {
    throw Object.assign(new Error('Malformed authentication token.'), {
      status: 401,
    });
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw Object.assign(new Error('Unsupported authentication token algorithm.'), {
      status: 401,
    });
  }

  const certs = await getGoogleSecureTokenCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw Object.assign(new Error('Signing key for authentication token not found.'), {
      status: 401,
    });
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();
  if (!verifier.verify(cert, decodeBase64Url(sigSeg))) {
    throw Object.assign(new Error('Invalid authentication token signature.'), {
      status: 401,
    });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof payload.sub !== 'string' ||
    !payload.sub.trim() ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw Object.assign(new Error('Authentication token is expired or invalid.'), {
      status: 401,
    });
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const allowedEmails = new Set([
    getConfiguredOwnerEmail().toLowerCase(),
    'cp4472304@gmail.com',
  ]);
  if (!payload.email_verified || !email || !allowedEmails.has(email)) {
    throw Object.assign(
      new Error('Only the verified portfolio owner can draft client replies.'),
      { status: 403 }
    );
  }

  return { uid: payload.sub, email };
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > 1_048_576) {
        reject(Object.assign(new Error('Request payload too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    await verifyOwnerFirebaseToken(req);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 500, {
        error: 'GEMINI_API_KEY is not configured in environment variables.',
      });
      return;
    }

    const body = (await readJsonBody(req)) as {
      inquiry?: {
        name?: string;
        email?: string;
        scope?: string;
        message?: string;
        source?: 'chatbot' | 'contact-form';
        chatContext?: string;
      };
      portfolioContext?: {
        name?: string;
        role?: string;
        location?: string;
        availability?: string;
        email?: string;
        aboutHeading?: string;
        capabilities?: { group: string; items: string[] }[];
        projects?: {
          title: string;
          category: string;
          summary: string;
          languages?: string[];
        }[];
        experience?: { role: string; company: string; period: string }[];
      };
      tone?: 'warm' | 'concise' | 'formal';
      ownerInstructions?: string;
    };

    const inq = body?.inquiry;
    const clientName = typeof inq?.name === 'string' ? inq.name.trim().slice(0, 120) : '';
    const clientEmail = typeof inq?.email === 'string' ? inq.email.trim().slice(0, 160) : '';
    const scope =
      typeof inq?.scope === 'string' && inq.scope.trim()
        ? inq.scope.trim().slice(0, 80)
        : 'Project Inquiry';
    const clientMessage =
      typeof inq?.message === 'string' ? inq.message.trim().slice(0, 2500) : '';
    const source = inq?.source === 'chatbot' ? 'Portfolio AI Chatbot' : 'Contact Form';
    const chatContext =
      typeof inq?.chatContext === 'string' ? inq.chatContext.trim().slice(0, 1500) : '';
    const ownerInstructions =
      typeof body?.ownerInstructions === 'string'
        ? body.ownerInstructions.trim().slice(0, 500)
        : '';
    const tone =
      body?.tone === 'concise' || body?.tone === 'formal' ? body.tone : 'warm';

    if (!clientName || !clientEmail || !clientMessage) {
      sendJson(res, 400, {
        error: 'Inquiry name, email, and message are required to draft a reply.',
      });
      return;
    }

    const ctx = body?.portfolioContext ?? {};
    const ownerName = ctx.name?.trim() || 'Prakash Chauhan';
    const safeSnapshot = JSON.stringify({
      name: ownerName,
      role: ctx.role,
      location: ctx.location,
      availability: ctx.availability,
      email: ctx.email,
      aboutHeading: ctx.aboutHeading,
      capabilities: ctx.capabilities,
      projects: (ctx.projects ?? []).slice(0, 8).map((p) => ({
        title: p.title,
        category: p.category,
        summary: p.summary,
        languages: p.languages,
      })),
      experience: (ctx.experience ?? []).slice(0, 5).map((e) => ({
        role: e.role,
        company: e.company,
        period: e.period,
      })),
    });

    const firstName = ownerName.split(/\s+/)[0] || ownerName;
    const systemInstruction = `You write genuine, human-sounding email replies as ${ownerName} to prospective clients and recruiters.
Your replies must read like a real person quickly typing from Gmail — never like an AI assistant or marketing template.

Strict style rules:
1. Write in first person as ${ownerName}. Use natural contractions (I'm, I'd, you're, let's, that's, can't).
2. Tone: ${tone === 'formal' ? 'polite, calm, and clear — professional without sounding stiff or robotic' : tone === 'concise' ? 'short, casual, and direct (2-3 crisp sentences total, easy to read on a phone)' : 'warm, relaxed, and genuinely friendly — like a real developer replying to a message'}.
3. Format with 2-4 very short paragraphs separated by blank lines (\\n\\n). Never output a single wall-of-text paragraph.
4. NEVER use robotic/AI phrases like: "I am currently available", "I would be glad to help", "Since your message was brief", "plan the next steps", "Please reply to this email at", "I hope this email finds you well", "Please do not hesitate", "Best regards,", or "Let's Discuss Your...".
5. Do NOT dump a list of 4+ programming languages or tools. Mention at most 1-2 relevant skills only when genuinely helpful to the client's question.
6. Don't tell them to reply to a specific email address — they can just hit Reply.
7. Reference ONLY real details in the portfolio context below. Never invent pricing, fake clients, fake years of experience, or promises.
8. Sign off naturally (${tone === 'formal' ? `Best,\\n${ownerName}` : `Thanks,\\n${firstName}`}).
9. Subject line: short, plain, and human (under 60 chars, e.g. "Re: Your website project" — no hype dashes or clickbait).

Return ONLY valid JSON matching the schema with:
- "subject": short natural email subject line
- "body": plain-text email reply with blank lines between short paragraphs
- "summary": 1 short plain-English sentence summarizing what the client wants (for the owner's quick review)

PORTFOLIO CONTEXT:
${safeSnapshot}`;

    const inputParts = [
      `Inquiry Source: ${source}`,
      `Client Name: ${clientName}`,
      `Client Email: ${clientEmail}`,
      `Engagement Scope: ${scope}`,
      `Client Message:\n${clientMessage}`,
    ];
    if (chatContext) {
      inputParts.push(`Prior Chatbot Conversation Context:\n${chatContext}`);
    }
    if (ownerInstructions) {
      inputParts.push(`Specific Owner Instructions for This Draft:\n${ownerInstructions}`);
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const interaction = await ai.interactions.create({
      model: REPLY_DRAFT_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: inputParts.join('\n\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: {
              type: 'string',
              description: 'Clear, professional email subject line under 90 characters.',
            },
            body: {
              type: 'string',
              description: 'Ready-to-review plain-text email reply signed by the owner.',
            },
            summary: {
              type: 'string',
              description: 'One short sentence summarizing the inquiry for quick owner approval.',
            },
          },
          required: ['subject', 'body', 'summary'],
        },
      },
    });

    const rawText = (interaction.output_text ?? '').trim();
    let parsed: { subject: string; body: string; summary: string };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      sendJson(res, 502, {
        error: 'The AI returned an unreadable draft format. Please click Regenerate Draft.',
      });
      return;
    }

    const subject =
      typeof parsed?.subject === 'string' && parsed.subject.trim()
        ? parsed.subject.trim().slice(0, 180)
        : `Re: ${scope} inquiry`;
    const replyBody =
      typeof parsed?.body === 'string' ? parsed.body.trim().slice(0, 4000) : '';
    const summary =
      typeof parsed?.summary === 'string' ? parsed.summary.trim().slice(0, 300) : '';

    if (!replyBody) {
      sendJson(res, 502, {
        error: 'The AI did not produce a reply draft. Please try regenerating.',
      });
      return;
    }

    const draftedAt = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    sendJson(res, 200, { subject, body: replyBody, summary, draftedAt });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to generate AI reply draft.';
    sendJson(res, status >= 400 && status < 600 ? status : 500, { error: message });
  }
}
