// api/status.js
// Simple health-check endpoint. Visiting /api/status confirms the backend
// is deployed and reports whether the email service is configured —
// useful for a quick "is everything normal" check without submitting
// a real contact form message.

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const recipientConfigured = Boolean(process.env.CONTACT_TO_EMAIL);

  const allNormal = emailConfigured && recipientConfigured;

  return res.status(200).json({
    status: allNormal ? 'ok' : 'degraded',
    message: allNormal
      ? 'All systems normal.'
      : 'Backend is live, but the email service is not fully configured.',
    checks: {
      backend: 'ok',
      email_api_key: emailConfigured ? 'ok' : 'missing (set RESEND_API_KEY in Vercel)',
      recipient_email: recipientConfigured ? 'ok' : 'missing (set CONTACT_TO_EMAIL in Vercel)',
    },
    timestamp: new Date().toISOString(),
  });
};