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
      new Error('Only the verified portfolio owner can rewrite client replies.'),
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
      if (totalBytes > 262_144) {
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
      subject?: string;
      replyBody?: string;
      clientName?: string;
      ownerName?: string;
      tone?: 'warm' | 'concise' | 'formal';
    };

    const draftSubject =
      typeof body?.subject === 'string' ? body.subject.trim().slice(0, 180) : '';
    const draftBody =
      typeof body?.replyBody === 'string' ? body.replyBody.trim().slice(0, 4000) : '';
    const clientName =
      typeof body?.clientName === 'string' ? body.clientName.trim().slice(0, 120) : '';
    const ownerName =
      typeof body?.ownerName === 'string' && body.ownerName.trim()
        ? body.ownerName.trim().slice(0, 120)
        : 'Prakash Chauhan';
    const firstName = ownerName.split(/\s+/)[0] || ownerName;
    const tone =
      body?.tone === 'concise' || body?.tone === 'formal' ? body.tone : 'warm';

    if (!draftBody) {
      sendJson(res, 400, {
        error: 'Write or generate a reply message first before humanizing it.',
      });
      return;
    }

    const systemInstruction = `You are editing an email draft so it sounds 100% written by a real human (${ownerName}), not by AI.
Rewrite the subject and body following these strict rules:
1. Keep the exact same meaning, facts, and questions — do NOT invent new pricing, timelines, clients, or promises.
2. Use everyday contractions (I'm, I'd, you're, let's, that's, can't) and simple natural words.
3. Break up long blocks into 2-4 short, easy-to-read paragraphs separated by blank lines (\\n\\n).
4. Strip every robotic/AI cliché: remove phrases like "I am currently available", "I would be glad to help", "Since your message was brief", "plan the next steps", "Please reply to this email at...", "I hope this email finds you well", "Please don't hesitate", "Best regards,", or overly polished marketing subjects.
5. If the draft dumps a list of 4+ tools/languages, cut it down to at most 1-2 natural mentions (or drop the list if unnecessary).
6. Match the tone: ${tone === 'formal' ? 'polite, calm, and real — professional without corporate fluff' : tone === 'concise' ? 'short, friendly, and direct (2-3 crisp sentences total)' : 'warm, relaxed, and conversational — like typing a quick note in Gmail'}.
7. Sign off naturally (${tone === 'formal' ? `Best,\\n${ownerName}` : `Thanks,\\n${firstName}`}).
8. Subject line: short and normal (under 60 characters, no hype).
9. Return ONLY valid JSON with "subject" and "body".`;

    const inputParts = [
      clientName ? `Client Name: ${clientName}` : '',
      `Current Subject: ${draftSubject || '(none)'}`,
      `Current Draft Body:\n${draftBody}`,
    ].filter(Boolean);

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
              description: 'Natural, short email subject line under 60 characters.',
            },
            body: {
              type: 'string',
              description: 'Human-sounding plain-text email reply with blank lines between short paragraphs.',
            },
          },
          required: ['subject', 'body'],
        },
      },
    });

    const rawText = (interaction.output_text ?? '').trim();
    let parsed: { subject: string; body: string };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      sendJson(res, 502, {
        error: 'Could not format the humanized draft. Please try clicking Humanize again.',
      });
      return;
    }

    const subject =
      typeof parsed?.subject === 'string' && parsed.subject.trim()
        ? parsed.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
        : draftSubject;
    const humanizedBody =
      typeof parsed?.body === 'string' ? parsed.body.trim().slice(0, 4000) : '';

    if (!humanizedBody) {
      sendJson(res, 502, {
        error: 'The rewrite came back empty. Please try clicking Humanize again.',
      });
      return;
    }

    const draftedAt = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    sendJson(res, 200, { subject, body: humanizedBody, draftedAt });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to humanize reply draft.';
    sendJson(res, status >= 400 && status < 600 ? status : 500, { error: message });
  }
}
