import type { IncomingMessage, ServerResponse } from 'http';

interface InquiryPayload {
  name?: string;
  email?: string;
  scope?: string;
  message?: string;
  source?: 'chatbot' | 'contact-form';
  ownerEmail?: string;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendOptionalEmailNotification(record: {
  name: string;
  email: string;
  scope: string;
  message: string;
  source: string;
  submittedAt: string;
  recipientEmail: string;
}): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey || !record.recipientEmail) return false;

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'Portfolio Inbox <onboarding@resend.dev>';

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #111214; max-width: 560px;">
      <h2 style="margin: 0 0 10px; font-size: 18px;">New Portfolio Inquiry (Waiting for Your Approval)</h2>
      <p style="margin: 0 0 12px; padding: 10px 12px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; color: #1e40af; font-size: 13px;"><strong>No reply has been sent to this client.</strong> Open your portfolio's AI Reply Manager to review, edit, and approve the drafted response before sending.</p>
      <p style="margin: 0 0 8px;"><strong>From:</strong> ${escapeHtml(record.name)} (&lt;${escapeHtml(record.email)}&gt;)</p>
      <p style="margin: 0 0 8px;"><strong>Scope:</strong> ${escapeHtml(record.scope)}</p>
      <p style="margin: 0 0 8px;"><strong>Source:</strong> ${escapeHtml(record.source === 'chatbot' ? 'Portfolio AI Chatbot' : 'Contact Form')} · ${escapeHtml(record.submittedAt)}</p>
      <div style="margin-top: 14px; padding: 14px; background: #f4f4f5; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(record.message)}</div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [record.recipientEmail],
        reply_to: record.email,
        subject: `Approval Needed: New Inquiry from ${record.name} — ${record.scope}`,
        html,
      }),
    });
    return res.ok;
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
    const body = (await readJsonBody(req)) as InquiryPayload;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const scope =
      typeof body?.scope === 'string' && body.scope.trim()
        ? body.scope.trim()
        : 'Full-Stack Web App';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const source = body?.source === 'chatbot' ? 'chatbot' : 'contact-form';

    if (!name || !email || !message) {
      sendJson(res, 400, {
        error: 'Name, email, and project message are required.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      sendJson(res, 400, { error: 'Please provide a valid email address.' });
      return;
    }

    const record = {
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

    const emailNotified = await sendOptionalEmailNotification({
      ...record,
      recipientEmail,
    });

    sendJson(res, 201, { inquiry: record, emailNotified });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unable to process inquiry.';
    sendJson(res, status >= 400 && status < 600 ? status : 500, {
      error: message,
    });
  }
}
