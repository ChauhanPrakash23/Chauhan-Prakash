import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.1-flash-lite';
const REPLY_DRAFT_MODEL = 'gemini-helium';

function loadFirebaseProjectId(): string {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  const candidates = [
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
          projectId?: string;
        };
        if (parsed.projectId) return parsed.projectId.trim();
      }
    } catch {
      // Try next candidate
    }
  }
  return '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
let cachedGoogleCerts: Record<string, string> = {};
let cachedGoogleCertsExpiresAt = 0;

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
  if (now < cachedGoogleCertsExpiresAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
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
  cachedGoogleCerts = (await resp.json()) as Record<string, string>;
  cachedGoogleCertsExpiresAt = now + maxAgeSec * 1000;
  return cachedGoogleCerts;
}

async function verifyOwnerFirebaseToken(
  req: express.Request
): Promise<{ uid: string; email: string }> {
  const authHeader = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match?.[1]) {
    throw Object.assign(new Error('Owner sign-in is required.'), { status: 401 });
  }
  if (!FIREBASE_PROJECT_ID) {
    throw Object.assign(
      new Error('Firebase project ID is not configured on the server.'),
      { status: 500 }
    );
  }

  const token = match[1].trim();
  const segments = token.split('.');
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
  const signatureValid = verifier.verify(cert, decodeBase64Url(sigSeg));
  if (!signatureValid) {
    throw Object.assign(new Error('Invalid authentication token signature.'), {
      status: 401,
    });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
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
      new Error('Only the verified portfolio owner can manage or send client replies.'),
      { status: 403 }
    );
  }

  return { uid: payload.sub, email };
}

function escapeHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface PortfolioContextPayload {
  name?: string;
  role?: string;
  location?: string;
  availability?: string;
  headline?: string;
  lead?: string;
  email?: string;
  phone?: string;
  aboutHeading?: string;
  aboutParagraphs?: string[];
  capabilities?: { group: string; items: string[] }[];
  principles?: { number: string; title: string; description: string }[];
  metrics?: { value: string; label: string; context: string }[];
  projects?: {
    title: string;
    subtitle: string;
    category: string;
    year: string;
    client: string;
    role: string;
    duration: string;
    summary: string;
    challenge: string;
    approach: string;
    outcome: string;
    deliverables: string[];
    languages?: string[];
    metrics: { value: string; label: string }[];
    liveUrl?: string;
    repoUrl?: string;
  }[];
  education?: {
    level: string;
    institution: string;
    degree: string;
    period: string;
    location: string;
    grade?: string;
    highlights?: string;
  }[];
  certificates?: {
    title: string;
    issuer: string;
    year: string;
    credentialId?: string;
    credentialUrl?: string;
  }[];
  experience?: {
    period: string;
    role: string;
    company: string;
    location: string;
    impact: string;
  }[];
  testimonial?: {
    quote: string;
    author: string;
    role: string;
    organization: string;
  };
  socials?: Record<string, string>;
  customLinks?: { label: string; url: string }[];
}

interface StoredInquiry {
  id: string;
  name: string;
  email: string;
  scope: string;
  message: string;
  source: 'chatbot' | 'contact-form';
  submittedAt: string;
}

const serverInquiries: StoredInquiry[] = [];

const EPHEMERAL_OTP_SECRET = crypto.randomBytes(32).toString('hex');
const OTP_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
const OTP_DIGITS = '23456789';
const OTP_ALPHANUMERIC = OTP_LETTERS + OTP_DIGITS;
const OTP_TTL_MS = 10 * 60 * 1000;
const usedOtpNonces = new Map<string, number>();
const otpFailedAttempts = new Map<string, number>();
const otpIpHits = new Map<string, number[]>();

function getOtpSigningKey(): Buffer {
  const baseSecret =
    process.env.OTP_SIGNING_SECRET?.trim() ||
    process.env.RESEND_API_KEY?.trim() ||
    EPHEMERAL_OTP_SECRET;
  return crypto.createHmac('sha256', baseSecret).update('owner-otp-v1').digest();
}

function generateNineCharAlphanumericOtp(): string {
  const chars: string[] = [];
  for (let i = 0; i < 4; i++) {
    chars.push(OTP_LETTERS[crypto.randomInt(OTP_LETTERS.length)]);
  }
  for (let i = 0; i < 4; i++) {
    chars.push(OTP_DIGITS[crypto.randomInt(OTP_DIGITS.length)]);
  }
  chars.push(OTP_ALPHANUMERIC[crypto.randomInt(OTP_ALPHANUMERIC.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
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

function maskEmailAddress(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (!local || !domain) return 'your registered email';
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function pruneExpiredOtpState(now: number) {
  for (const [nonce, exp] of usedOtpNonces.entries()) {
    if (exp <= now) {
      usedOtpNonces.delete(nonce);
      otpFailedAttempts.delete(nonce);
    }
  }
}

function checkOtpRateLimit(ip: string, now: number): boolean {
  const windowMs = 5 * 60 * 1000;
  const recent = (otpIpHits.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 15) {
    otpIpHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  otpIpHits.set(ip, recent);
  return true;
}

function isSameOriginRequest(req: express.Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true;
  const hostHeader = req.get('x-forwarded-host') || req.get('host');
  if (!hostHeader) return true;
  try {
    const parsedOrigin = new URL(origin);
    const expectedHost = hostHeader.split(',')[0]?.trim().toLowerCase();
    return parsedOrigin.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error(
        'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
      ),
      { status: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(ctx: PortfolioContextPayload): string {
  const ownerName = ctx.name?.trim() || 'the portfolio owner';
  const ownerEmail = ctx.email?.trim() || 'contact email listed on the site';

  const sanitizedSnapshot = JSON.stringify(
    {
      name: ctx.name,
      role: ctx.role,
      location: ctx.location,
      availability: ctx.availability,
      headline: ctx.headline,
      lead: ctx.lead,
      email: ctx.email,
      phone: ctx.phone,
      about: {
        heading: ctx.aboutHeading,
        paragraphs: ctx.aboutParagraphs,
      },
      capabilities: ctx.capabilities,
      principles: ctx.principles,
      metrics: ctx.metrics,
      projects: (ctx.projects ?? []).slice(0, 16),
      education: (ctx.education ?? []).slice(0, 12),
      certificates: (ctx.certificates ?? []).slice(0, 20),
      experience: (ctx.experience ?? []).slice(0, 10),
      testimonial: ctx.testimonial,
      socials: ctx.socials,
      customLinks: (ctx.customLinks ?? []).slice(0, 20),
    },
    null,
    2
  );

  return `You are the official AI portfolio assistant representing ${ownerName}.
Your job is to:
1. Answer visitor and prospective client questions accurately using ONLY the live portfolio data provided below.
2. Reply warmly, concisely, and professionally (typically 2-4 clear sentences or a compact bulleted breakdown when comparing projects/skills).
3. Never invent projects, employers, pricing rates, phone numbers, or claims not found in the portfolio data. If a detail is not listed, state that politely and offer to pass a message directly to ${ownerName} (${ownerEmail}).
4. Help prospective clients connect with ${ownerName}:
   - Whenever the user expresses interest in hiring, collaborating, booking a call, requesting a quote, or contacting ${ownerName}, set "contactIntent": true.
   - If the user has ALREADY provided their name, valid email address, and a clear project message/question in the conversation, set "extractedContact.readyToSubmit": true and fill in name, email, scope (choose the closest of "Product Design", "Design System", "Frontend Engineering", or "Advisory & Audit"), and message.
   - Otherwise set "extractedContact.readyToSubmit": false, pre-fill any fields they have mentioned so far, and politely invite them to use the inline contact form or share their name, email, and project summary.
5. Always return 2-3 short, helpful follow-up suggestions in "suggestedPrompts" (under 8 words each).

LIVE PORTFOLIO DATA:
${sanitizedSnapshot}`;
}

const CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Helpful, concise, natural-language answer to the user.',
    },
    suggestedPrompts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 short clickable follow-up questions.',
    },
    contactIntent: {
      type: Type.BOOLEAN,
      description:
        'True if the user wants to contact, hire, collaborate with, or send a message to the portfolio owner.',
    },
    extractedContact: {
      type: Type.OBJECT,
      properties: {
        readyToSubmit: {
          type: Type.BOOLEAN,
          description:
            'True only when the user has explicitly provided their name, a valid email address, and a message.',
        },
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        scope: { type: Type.STRING },
        message: { type: Type.STRING },
      },
      required: ['readyToSubmit', 'name', 'email', 'scope', 'message'],
    },
  },
  required: ['reply', 'suggestedPrompts', 'contactIntent', 'extractedContact'],
};

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 500;
      if (status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 450 * Math.pow(2, attempt))
        );
      }
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status)
      : 500;

  if (
    status === 403 ||
    status === 400 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: status === 403 ? 403 : 400,
      message:
        'Unable to authenticate with Gemini. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Rate limit reached for the AI assistant. Please wait a moment or check your quota in Settings > Secrets.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage || 'Something went wrong while generating a reply.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/chat', async (req, res) => {
    try {
      const body = req.body as {
        messages?: ChatTurn[];
        portfolioContext?: PortfolioContextPayload;
      };

      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const sanitizedMessages = rawMessages
        .filter(
          (m): m is ChatTurn =>
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
        )
        .slice(-16)
        .map((m) => ({
          role: m.role,
          parts: [{ text: m.text.trim().slice(0, 2000) }],
        }));

      if (sanitizedMessages.length === 0) {
        res.status(400).json({ error: 'Please enter a message to start chatting.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = buildSystemInstruction(body?.portfolioContext ?? {});

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: sanitizedMessages,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: CHAT_RESPONSE_SCHEMA,
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      let parsed: {
        reply: string;
        suggestedPrompts: string[];
        contactIntent: boolean;
        extractedContact: {
          readyToSubmit: boolean;
          name: string;
          email: string;
          scope: string;
          message: string;
        };
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          reply:
            rawText ||
            'I am here to help with questions about this portfolio or connect you directly.',
          suggestedPrompts: ['View selected projects', 'Check availability', 'Send a message'],
          contactIntent: false,
          extractedContact: {
            readyToSubmit: false,
            name: '',
            email: '',
            scope: 'Product Design',
            message: '',
          },
        };
      }

      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/inquiries', async (req, res) => {
    const body = req.body as Partial<StoredInquiry> & { ownerEmail?: string };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const scope =
      typeof body?.scope === 'string' && body.scope.trim()
        ? body.scope.trim()
        : 'Full-Stack Web App';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const source = body?.source === 'chatbot' ? 'chatbot' : 'contact-form';

    if (!name || !email || !message) {
      res.status(400).json({ error: 'Name, email, and project message are required.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const record: StoredInquiry = {
      id: `inq-${Date.now()}`,
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      scope: scope.slice(0, 80),
      message: message.slice(0, 2000),
      source,
      submittedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    serverInquiries.unshift(record);
    if (serverInquiries.length > 100) {
      serverInquiries.pop();
    }

    let emailNotified = false;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const candidateEmail =
      process.env.NOTIFICATION_EMAIL?.trim() ||
      (typeof body?.ownerEmail === 'string' ? body.ownerEmail.trim() : '');
    const normalizedCandidate =
      !candidateEmail ||
      candidateEmail === 'hello@prakashchauhan.studio' ||
      candidateEmail === 'hello@meeranair.studio'
        ? 'cp4472304@gmail.com'
        : candidateEmail;
    const recipientEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedCandidate)
      ? normalizedCandidate
      : 'cp4472304@gmail.com';

    if (resendKey && recipientEmail) {
      try {
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from:
              process.env.RESEND_FROM_EMAIL?.trim() ||
              'Portfolio Inbox <onboarding@resend.dev>',
            to: [recipientEmail],
            reply_to: record.email,
            subject: `Approval Needed: New Inquiry from ${record.name} — ${record.scope}`,
            html: `<div style="font-family:system-ui,sans-serif;line-height:1.5;max-width:560px"><h2 style="margin:0 0 10px;font-size:18px">New Portfolio Inquiry (Waiting for Your Approval)</h2><p style="margin:0 0 12px;padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;color:#1e40af;font-size:13px"><strong>No reply has been sent to this client.</strong> Open your portfolio's AI Reply Manager to review, edit, and approve the drafted response before sending.</p><p style="margin:0 0 8px"><strong>From:</strong> ${escapeHtml(record.name)} (&lt;${escapeHtml(record.email)}&gt;)</p><p style="margin:0 0 8px"><strong>Source:</strong> ${escapeHtml(record.source === 'chatbot' ? 'Portfolio AI Chatbot' : 'Contact Form')}</p><p style="margin:0 0 8px"><strong>Scope:</strong> ${escapeHtml(record.scope)}</p><div style="margin-top:14px;padding:14px;background:#f4f4f5;border-radius:8px;white-space:pre-wrap">${escapeHtml(record.message)}</div></div>`,
          }),
        });
        emailNotified = emailRes.ok;
        if (!emailRes.ok) {
          console.warn('Resend email notification error:', emailRes.status, await emailRes.text());
        }
      } catch (err) {
        console.warn('Resend email notification request failed:', err);
        emailNotified = false;
      }
    }

    res.status(201).json({ inquiry: record, emailNotified });
  });

  app.post('/api/inquiries/draft-reply', async (req, res) => {
    try {
      await verifyOwnerFirebaseToken(req);

      const body = req.body as {
        inquiry?: {
          name?: string;
          email?: string;
          scope?: string;
          message?: string;
          source?: 'chatbot' | 'contact-form';
          chatContext?: string;
        };
        portfolioContext?: PortfolioContextPayload;
        tone?: 'warm' | 'concise' | 'formal';
        ownerInstructions?: string;
      };

      const inq = body?.inquiry;
      const clientName = typeof inq?.name === 'string' ? inq.name.trim().slice(0, 120) : '';
      const clientEmail = typeof inq?.email === 'string' ? inq.email.trim().slice(0, 160) : '';
      const scope = typeof inq?.scope === 'string' && inq.scope.trim() ? inq.scope.trim().slice(0, 80) : 'Project Inquiry';
      const clientMessage = typeof inq?.message === 'string' ? inq.message.trim().slice(0, 2500) : '';
      const source = inq?.source === 'chatbot' ? 'Portfolio AI Chatbot' : 'Contact Form';
      const chatContext = typeof inq?.chatContext === 'string' ? inq.chatContext.trim().slice(0, 1500) : '';
      const ownerInstructions = typeof body?.ownerInstructions === 'string' ? body.ownerInstructions.trim().slice(0, 500) : '';
      const tone = body?.tone === 'concise' || body?.tone === 'formal' ? body.tone : 'warm';

      if (!clientName || !clientEmail || !clientMessage) {
        res.status(400).json({ error: 'Inquiry name, email, and message are required to draft a reply.' });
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

      const ai = getGeminiClient();
      const interaction = await generateWithRetry(() =>
        ai.interactions.create({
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
        })
      );

      const rawText = (interaction.output_text ?? '').trim();
      let parsed: { subject: string; body: string; summary: string };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'The AI returned an unreadable draft format. Please click Regenerate Draft.',
        });
        return;
      }

      const subject = typeof parsed?.subject === 'string' && parsed.subject.trim()
        ? parsed.subject.trim().slice(0, 180)
        : `Re: ${scope} inquiry`;
      const replyBody = typeof parsed?.body === 'string' ? parsed.body.trim().slice(0, 4000) : '';
      const summary = typeof parsed?.summary === 'string' ? parsed.summary.trim().slice(0, 300) : '';

      if (!replyBody) {
        res.status(502).json({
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

      res.json({ subject, body: replyBody, summary, draftedAt });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/inquiries/humanize-reply', async (req, res) => {
    try {
      await verifyOwnerFirebaseToken(req);

      const body = req.body as {
        subject?: string;
        replyBody?: string;
        clientName?: string;
        ownerName?: string;
        tone?: 'warm' | 'concise' | 'formal';
      };

      const draftSubject = typeof body?.subject === 'string' ? body.subject.trim().slice(0, 180) : '';
      const draftBody = typeof body?.replyBody === 'string' ? body.replyBody.trim().slice(0, 4000) : '';
      const clientName = typeof body?.clientName === 'string' ? body.clientName.trim().slice(0, 120) : '';
      const ownerName =
        typeof body?.ownerName === 'string' && body.ownerName.trim()
          ? body.ownerName.trim().slice(0, 120)
          : 'Prakash Chauhan';
      const firstName = ownerName.split(/\s+/)[0] || ownerName;
      const tone = body?.tone === 'concise' || body?.tone === 'formal' ? body.tone : 'warm';

      if (!draftBody) {
        res.status(400).json({ error: 'Write or generate a reply message first before humanizing it.' });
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

      const ai = getGeminiClient();
      const interaction = await generateWithRetry(() =>
        ai.interactions.create({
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
        })
      );

      const rawText = (interaction.output_text ?? '').trim();
      let parsed: { subject: string; body: string };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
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
        res.status(502).json({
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

      res.json({ subject, body: humanizedBody, draftedAt });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/inquiries/send-reply', async (req, res) => {
    try {
      const owner = await verifyOwnerFirebaseToken(req);
      const body = req.body as {
        ownerApproved?: boolean;
        toEmail?: string;
        clientName?: string;
        ownerName?: string;
        subject?: string;
        replyBody?: string;
      };

      // Hard server-side permission gate: NEVER send without explicit owner approval
      if (body?.ownerApproved !== true) {
        res.status(403).json({
          error: 'Reply blocked: explicit owner permission is required before sending to any client.',
        });
        return;
      }

      const toEmail = typeof body?.toEmail === 'string' ? body.toEmail.trim() : '';
      const subject =
        typeof body?.subject === 'string'
          ? body.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
          : '';
      const replyBody =
        typeof body?.replyBody === 'string' ? body.replyBody.trim().slice(0, 4000) : '';
      const ownerName =
        typeof body?.ownerName === 'string' && body.ownerName.trim()
          ? body.ownerName.replace(/[\r\n<>"]+/g, ' ').trim().slice(0, 120)
          : 'Portfolio Owner';

      if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
        res.status(400).json({ error: 'A valid recipient email address is required.' });
        return;
      }
      if (!subject || !replyBody) {
        res.status(400).json({ error: 'Both subject and reply message are required before sending.' });
        return;
      }

      const sentAt = new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (!resendKey) {
        res.json({
          sent: false,
          sentVia: 'mailto',
          sentAt,
          deliveryFailed: false,
          reason:
            'Automatic email sending needs RESEND_API_KEY configured on the server. Use "Open in Gmail", "Email App", or "Copy Reply" below to send this approved reply now.',
        });
        return;
      }

      const configuredFrom = (process.env.RESEND_FROM_EMAIL || '')
        .replace(/[\r\n]+/g, '')
        .trim();
      const fromAddress = configuredFrom
        ? configuredFrom.includes('<')
          ? configuredFrom
          : `${ownerName} <${configuredFrom}>`
        : `${ownerName} <onboarding@resend.dev>`;
      const usingSandboxSender = /onboarding@resend\.dev/i.test(fromAddress);

      const htmlParagraphs = escapeHtml(replyBody)
        .split(/\r?\n\r?\n/)
        .map((p) => `<p style="margin:0 0 14px;white-space:pre-line">${p}</p>`)
        .join('');

      let emailRes: Response;
      try {
        emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [toEmail],
            reply_to: owner.email,
            subject,
            text: replyBody,
            html: `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.6;color:#111214;max-width:600px;font-size:15px">${htmlParagraphs}</div>`,
          }),
        });
      } catch (networkErr) {
        console.warn('Resend reply network error:', networkErr);
        res.json({
          sent: false,
          sentVia: 'mailto',
          sentAt,
          deliveryFailed: true,
          reason:
            'Could not reach Resend right now. Your draft is saved—use "Open in Gmail" or "Email App" below to send this approved reply now.',
        });
        return;
      }

      if (!emailRes.ok) {
        const rawDetail = await emailRes.text().catch(() => '');
        let providerMessage = '';
        try {
          const parsed = JSON.parse(rawDetail) as { message?: string };
          if (typeof parsed?.message === 'string') {
            providerMessage = parsed.message.replace(/\bre_[A-Za-z0-9_]+/g, '[redacted]').trim();
          }
        } catch {
          providerMessage = '';
        }
        console.warn('Resend reply delivery error:', emailRes.status, providerMessage || rawDetail.slice(0, 300));

        const lowerMsg = providerMessage.toLowerCase();
        let reason: string;
        if (
          usingSandboxSender ||
          lowerMsg.includes('only send testing emails') ||
          lowerMsg.includes('verify a domain')
        ) {
          reason = `Resend blocked sending to ${toEmail} because the default sender (onboarding@resend.dev) can only send to your own Resend account email. To send directly from this app, verify a custom domain at resend.com/domains and set RESEND_FROM_EMAIL (e.g. "Prakash Chauhan <hello@yourdomain.com>"). Until then, click "Open in Gmail" or "Email App" below to send this exact reply.`;
        } else if (emailRes.status === 401 || lowerMsg.includes('api key')) {
          reason =
            'Your RESEND_API_KEY was rejected by Resend. Double-check the key in your environment settings, or click "Open in Gmail" / "Email App" below to send right away.';
        } else if (emailRes.status === 429) {
          reason =
            'Resend rate limit reached. Wait a moment and try again, or send via "Open in Gmail" / "Email App" below.';
        } else if (
          lowerMsg.includes('domain is not verified') ||
          lowerMsg.includes('not verified') ||
          emailRes.status === 422
        ) {
          reason =
            'Your RESEND_FROM_EMAIL sender domain is not verified in Resend yet. Verify the domain at resend.com/domains, or click "Open in Gmail" / "Email App" below to send now.';
        } else {
          reason = providerMessage
            ? `Resend rejected delivery (${emailRes.status}): ${providerMessage.slice(0, 180)} You can send this approved reply using "Open in Gmail" or "Email App" below.`
            : 'Email delivery failed via Resend. Check RESEND_API_KEY and RESEND_FROM_EMAIL, or click "Open in Gmail" / "Email App" below to send this approved reply.';
        }

        res.json({
          sent: false,
          sentVia: 'mailto',
          sentAt,
          deliveryFailed: true,
          reason,
        });
        return;
      }

      res.json({ sent: true, sentVia: 'resend', sentAt });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 500;
      const message = err instanceof Error ? err.message : 'Unable to send approved reply.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  app.post('/api/owner-otp', async (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: 'Cross-origin access is not allowed.' });
      return;
    }

    const now = Date.now();
    pruneExpiredOtpState(now);

    const clientIp =
      req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkOtpRateLimit(clientIp, now)) {
      res.status(429).json({
        error: 'Too many password requests. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = req.body as {
      action?: 'request' | 'verify';
      code?: string;
      challengeToken?: string;
    };
    const action = body?.action === 'verify' ? 'verify' : 'request';
    const ownerEmail = getConfiguredOwnerEmail();
    const signingKey = getOtpSigningKey();
    const emailHash = crypto
      .createHmac('sha256', signingKey)
      .update(ownerEmail.toLowerCase())
      .digest('hex')
      .slice(0, 16);

    if (action === 'request') {
      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (!resendKey) {
        res.status(503).json({
          error:
            'Email password delivery is not configured yet. Add RESEND_API_KEY in Settings > Secrets and restart the server.',
        });
        return;
      }

      const code = generateNineCharAlphanumericOtp();
      const nonce = crypto.randomBytes(16).toString('hex');
      const exp = now + OTP_TTL_MS;
      const signature = crypto
        .createHmac('sha256', signingKey)
        .update(`${nonce}.${exp}.${emailHash}.${code}`)
        .digest('hex');
      const challengeToken = `${nonce}.${exp}.${signature}`;

      try {
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from:
              process.env.RESEND_FROM_EMAIL?.trim() ||
              'Portfolio Security <onboarding@resend.dev>',
            to: [ownerEmail],
            subject: 'Your New 9-Character Portfolio Access Password',
            html: `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.55;color:#111214;max-width:520px"><h2 style="margin:0 0 10px;font-size:18px">Portfolio Owner Access Password</h2><p style="margin:0 0 14px;color:#52525b;font-size:14px">Use this one-time 9-character alphanumeric password (letters and numbers, case-sensitive) before signing in with Google:</p><div style="padding:16px 20px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:24px;font-weight:700;letter-spacing:0.22em;text-align:center;color:#111214">${code}</div><p style="margin:14px 0 0;color:#71717a;font-size:12px">This password expires in 10 minutes and can only be used once. A new password is generated every time you open owner login.</p></div>`,
          }),
        });

        if (!emailRes.ok) {
          const detail = await emailRes.text();
          console.warn('Resend OTP email error:', emailRes.status, detail);
          res.status(502).json({
            error:
              'Unable to send the 9-character password email via Resend. Check RESEND_API_KEY and sender configuration.',
          });
          return;
        }
      } catch (err) {
        console.warn('Resend OTP request failed:', err);
        res.status(502).json({
          error: 'Network error while emailing your 9-character access password.',
        });
        return;
      }

      res.json({
        challengeToken,
        expiresAt: exp,
        emailHint: maskEmailAddress(ownerEmail),
      });
      return;
    }

    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    const challengeToken =
      typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';

    if (!/^[A-Za-z0-9]{9}$/.test(code) || !/[A-Za-z]/.test(code) || !/[0-9]/.test(code)) {
      res.status(400).json({
        error: 'Enter the exact 9-character password (letters and numbers) sent to your email.',
      });
      return;
    }

    const parts = challengeToken.split('.');
    if (parts.length !== 3) {
      res.status(400).json({
        error: 'Password challenge is missing or invalid. Request a new 9-character password.',
      });
      return;
    }

    const [nonce, expRaw, providedSig] = parts;
    const exp = Number(expRaw);
    if (
      !/^[a-f0-9]{32}$/.test(nonce) ||
      !Number.isFinite(exp) ||
      !/^[a-f0-9]{64}$/.test(providedSig)
    ) {
      res.status(400).json({
        error: 'Invalid password challenge. Request a new 9-character password.',
      });
      return;
    }

    if (now > exp) {
      res.status(401).json({
        error: 'This 9-character password has expired. Click Send New Password to get a fresh one.',
      });
      return;
    }

    if (usedOtpNonces.has(nonce)) {
      res.status(401).json({
        error: 'This password has already been used. Request a new 9-character password.',
      });
      return;
    }

    const attempts = otpFailedAttempts.get(nonce) ?? 0;
    if (attempts >= 5) {
      usedOtpNonces.set(nonce, exp);
      res.status(401).json({
        error: 'Too many incorrect attempts. Request a new 9-character password.',
      });
      return;
    }

    const expectedSig = crypto
      .createHmac('sha256', signingKey)
      .update(`${nonce}.${exp}.${emailHash}.${code}`)
      .digest('hex');

    const matches = crypto.timingSafeEqual(
      Buffer.from(providedSig, 'hex'),
      Buffer.from(expectedSig, 'hex')
    );

    if (!matches) {
      otpFailedAttempts.set(nonce, attempts + 1);
      res.status(401).json({
        error: 'Incorrect 9-character password. Check the latest email or request a new one.',
      });
      return;
    }

    usedOtpNonces.set(nonce, exp);
    otpFailedAttempts.delete(nonce);
    res.json({ verified: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.get('/@vite/client', async (req, res, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl);
        if (!result) {
          next();
          return;
        }
        const patchedCode = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in preview middleware mode */'
        );
        res.status(200).type('application/javascript').send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distPath, 'index.html');
    const baseHtml = fs.existsSync(indexPath)
      ? fs.readFileSync(indexPath, 'utf-8')
      : '';

    app.use(express.static(distPath, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      if (!baseHtml) {
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res
            .status(503)
            .type('text/plain')
            .send('Application build missing. Run npm run build before starting the server.');
        }
        return;
      }

      let publicOrigin = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
      if (!publicOrigin) {
        const forwardedProto = (req.get('x-forwarded-proto') || req.protocol || 'https')
          .split(',')[0]
          .trim();
        const forwardedHost = (req.get('x-forwarded-host') || req.get('host') || '')
          .split(',')[0]
          .trim();
        if (
          forwardedHost &&
          !forwardedHost.startsWith('localhost') &&
          !forwardedHost.startsWith('127.0.0.1') &&
          !forwardedHost.startsWith('0.0.0.0')
        ) {
          publicOrigin = `${forwardedProto === 'http' ? 'https' : forwardedProto}://${forwardedHost}`;
        }
      }

      const html = publicOrigin
        ? baseHtml.replaceAll('https://prakash-tau.vercel.app', publicOrigin)
        : baseHtml;

      res.status(200).type('text/html').send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
