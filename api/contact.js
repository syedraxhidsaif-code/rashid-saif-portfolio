// api/contact.js
// Vercel serverless function (Node.js runtime) that powers the portfolio
// contact form: validates and sanitizes input, applies basic rate limiting
// and spam protection, then sends the message via the Resend email API.
//
// Required environment variables (set in Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY   — your Resend API key (https://resend.com)
//   CONTACT_TO_EMAIL — the inbox that should receive submissions (defaults below)

const RATE_LIMIT_WINDOW_MS = 30_000; // 30 seconds
const MAX_REQUESTS_PER_WINDOW = 1;

// Best-effort in-memory rate limiter. Serverless functions can spin up
// multiple instances and reset on cold start, so this will not catch every
// abusive request — but combined with the honeypot field below it stops the
// overwhelming majority of casual spam/bots for free. For guaranteed limits
// across all instances, swap this Map for Upstash Redis (a few lines — see
// README "Hardening" section) or enable Vercel's built-in Attack Challenge Mode.
const requestLog = new Map();

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > MAX_REQUESTS_PER_WINDOW;
}

function sanitize(value = '') {
  return String(value)
    .replace(/[<>]/g, '') // strip angle brackets to neutralize basic HTML/script injection
    .trim()
    .slice(0, 5000);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res
      .status(429)
      .json({ ok: false, error: 'Too many requests. Please wait a moment and try again.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  body = body || {};

  // Honeypot: a real visitor never fills this hidden field. If it's filled,
  // pretend success and silently drop the submission.
  if (body.company_website) {
    return res.status(200).json({ ok: true });
  }

  const name = sanitize(body.name);
  const email = sanitize(body.email);
  const company = sanitize(body.company);
  const subject = sanitize(body.subject);
  const message = sanitize(body.message);

  const fields = {};
  if (!name) fields.name = 'Name is required.';
  if (!email || !EMAIL_RE.test(email)) fields.email = 'A valid email is required.';
  if (!subject) fields.subject = 'Subject is required.';
  if (!message) fields.message = 'Message is required.';
  if (Object.keys(fields).length) {
    return res.status(400).json({ ok: false, error: 'Please fix the highlighted fields.', fields });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL || 'rashidsaif239@gmail.com';

  if (!apiKey) {
    console.error('RESEND_API_KEY is not set.');
    return res.status(500).json({ ok: false, error: 'Email service is not configured yet.' });
  }

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // Until you verify your own domain in Resend, sending must come from
        // this shared address. Once verified, change to e.g. "Portfolio <contact@yourdomain.com>".
        from: 'Portfolio Contact <onboarding@resend.dev>',
        to: [toEmail],
        reply_to: email,
        subject: `[Portfolio] ${subject}`,
        text: `From: ${name} <${email}>\nCompany: ${company || 'N/A'}\n\n${message}`,
      }),
    });

    if (!emailRes.ok) {
      const detail = await emailRes.text();
      console.error('Resend API error:', detail);
      return res
        .status(502)
        .json({ ok: false, error: 'Could not send the message right now. Please try again shortly.' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Contact form error:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Something went wrong. Please try again or email me directly.' });
  }
};
