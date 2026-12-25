import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MODEL_NAME = 'gemini-3.1-flash-lite';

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

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
    }
    return req.body;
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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error(
        'GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY to your environment variables.'
      ),
      { status: 500 }
    );
  }
  return new GoogleGenAI({ apiKey });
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
      message: 'Unable to authenticate with Gemini. Please check your GEMINI_API_KEY.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached for the AI assistant. Please wait a moment and try again.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage || 'Something went wrong while generating a reply.',
  };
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
    const body = (await readJsonBody(req)) as {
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
      sendJson(res, 400, { error: 'Please enter a message to start chatting.' });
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
        suggestedPrompts: [
          'View selected projects',
          'Check availability',
          'Send a message',
        ],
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

    sendJson(res, 200, parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    sendJson(res, formatted.status, { error: formatted.message });
  }
}
