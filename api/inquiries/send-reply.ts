import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function escapeHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
      new Error('Only the verified portfolio owner can send client replies.'),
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
    const owner = await verifyOwnerFirebaseToken(req);
    const body = (await readJsonBody(req)) as {
      ownerApproved?: boolean;
      toEmail?: string;
      ownerName?: string;
      subject?: string;
      replyBody?: string;
    };

    if (body?.ownerApproved !== true) {
      sendJson(res, 403, {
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
      sendJson(res, 400, { error: 'A valid recipient email address is required.' });
      return;
    }
    if (!subject || !replyBody) {
      sendJson(res, 400, {
        error: 'Both subject and reply message are required before sending.',
      });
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
      sendJson(res, 200, {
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
    } catch {
      sendJson(res, 200, {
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

      sendJson(res, 200, {
        sent: false,
        sentVia: 'mailto',
        sentAt,
        deliveryFailed: true,
        reason,
      });
      return;
    }

    sendJson(res, 200, { sent: true, sentVia: 'resend', sentAt });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to send approved reply.';
    sendJson(res, status >= 400 && status < 600 ? status : 500, { error: message });
  }
}
