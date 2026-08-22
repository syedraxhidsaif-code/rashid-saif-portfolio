# Rashid Saif — Portfolio

A single-page portfolio (`index.html`) with a real serverless backend
(`api/contact.js`) that sends contact-form messages by email.

## What's here

```
portfolio-site/
├─ index.html         ← the whole site (static HTML/CSS/JS, self-contained)
├─ api/
│  └─ contact.js       ← Vercel serverless function: validates, sanitizes,
│                          rate-limits and emails form submissions
├─ package.json
├─ vercel.json         ← basic security headers
├─ .env.example        ← copy to .env.local for local testing
└─ .gitignore
```

## 1. Get a Resend API key (free)

The backend sends email through [Resend](https://resend.com) — a
free-tier email API (100 emails/day, no credit card).

1. Sign up at resend.com.
2. Go to **API Keys** → **Create API Key**. Copy it (starts with `re_`).
3. That's it for testing — Resend lets you send from
   `onboarding@resend.dev` with no domain setup. For a production
   "from" address on your own domain, see **Hardening** below.

## 2. Deploy to Vercel

**Option A — Vercel CLI (fastest)**

```bash
npm install -g vercel
cd portfolio-site
vercel        # follow the prompts, accept defaults
vercel env add RESEND_API_KEY        # paste your re_... key when asked
vercel env add CONTACT_TO_EMAIL      # e.g. syedraxhidsaif@gmail.com
vercel --prod
```

**Option B — Vercel dashboard (no CLI)**

1. Push this folder to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new) → import the repo.
3. Framework preset: **Other** (no build step needed).
4. Before deploying, open **Environment Variables** and add:
   - `RESEND_API_KEY` = your Resend key
   - `CONTACT_TO_EMAIL` = `syedraxhidsaif@gmail.com`
5. Click **Deploy**.

Either way, once deployed you'll get a live URL like
`https://rashid-saif-portfolio.vercel.app`, and the contact form at
`/api/contact` will be live automatically — no extra config needed for
the API route.

## 3. Test it

Open the live site, fill out the contact form, and submit. You should
see "Message sent" in the UI and the email should land in
`CONTACT_TO_EMAIL` within a few seconds. Check **Vercel → your project
→ Logs** if something goes wrong — errors from `contact.js` are logged
there (e.g. missing API key, Resend rejecting the request).

## 4. Custom domain (optional)

Vercel → your project → **Settings → Domains** → add your domain and
follow the DNS instructions. HTTPS is automatic.

## Hardening (optional, for production traffic)

The backend already does the essentials: input validation, sanitization,
a honeypot field against bots, and best-effort rate limiting. Two things
worth adding if this site gets real recruiter traffic:

- **Durable rate limiting** — the in-memory limiter in `contact.js`
  resets whenever a serverless instance cold-starts, so it's a soft
  deterrent, not a guarantee. For a hard limit across all instances,
  swap it for [Upstash Redis](https://upstash.com) (free tier) — a
  few lines with `@upstash/ratelimit`.
- **Verified sending domain** — replace `onboarding@resend.dev` in
  `contact.js` with an address on your own domain once you've verified
  it in Resend (Dashboard → Domains). This avoids messages landing in
  spam and lets you send as `contact@yourdomain.com`.

## Local development

```bash
npm install -g vercel
cd portfolio-site
cp .env.example .env.local   # fill in your real RESEND_API_KEY
vercel dev
```

This runs the static site and the `/api/contact` function together on
`localhost:3000`, exactly as they'll run in production.
