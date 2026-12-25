import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

interface OtpRequestBody {
  action?: 'request' | 'verify';
  code?: string;
  challengeToken?: string;
}

const EPHEMERAL_OTP_SECRET = crypto.randomBytes(32).toString('hex');
const OTP_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
const OTP_DIGITS = '23456789';
const OTP_ALPHANUMERIC = OTP_LETTERS + OTP_DIGITS;
const OTP_TTL_MS = 10 * 60 * 1000;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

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

function isSameOriginRequest(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return true;
  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ||
    req.headers.host;
  if (!hostHeader) return true;
  try {
    const parsedOrigin = new URL(origin);
    const expectedHost = hostHeader.split(',')[0]?.trim().toLowerCase();
    return parsedOrigin.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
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
      if (totalBytes > 65_536) {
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

  if (!isSameOriginRequest(req)) {
    sendJson(res, 403, { error: 'Cross-origin access is not allowed.' });
    return;
  }

  try {
    const body = (await readJsonBody(req)) as OtpRequestBody;
    const action = body?.action === 'verify' ? 'verify' : 'request';
    const ownerEmail = getConfiguredOwnerEmail();
    const signingKey = getOtpSigningKey();
    const emailHash = crypto
      .createHmac('sha256', signingKey)
      .update(ownerEmail.toLowerCase())
      .digest('hex')
      .slice(0, 16);
    const now = Date.now();

    if (action === 'request') {
      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (!resendKey) {
        sendJson(res, 503, {
          error:
            'Email password delivery is not configured yet. Add RESEND_API_KEY in environment variables.',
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
        sendJson(res, 502, {
          error:
            'Unable to send the 9-character password email via Resend. Check RESEND_API_KEY and sender configuration.',
        });
        return;
      }

      sendJson(res, 200, {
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
      sendJson(res, 400, {
        error: 'Enter the exact 9-character password (letters and numbers) sent to your email.',
      });
      return;
    }

    const parts = challengeToken.split('.');
    if (parts.length !== 3) {
      sendJson(res, 400, {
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
      sendJson(res, 400, {
        error: 'Invalid password challenge. Request a new 9-character password.',
      });
      return;
    }

    if (now > exp) {
      sendJson(res, 401, {
        error: 'This 9-character password has expired. Request a new one.',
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
      sendJson(res, 401, {
        error: 'Incorrect 9-character password. Check the latest email or request a new one.',
      });
      return;
    }

    sendJson(res, 200, { verified: true });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to process password verification.';
    sendJson(res, status >= 400 && status < 600 ? status : 500, {
      error: message,
    });
  }
}
