# Landing page — the front door for everyone

## Intent
Every signed-out visitor (most arriving from a social-media link) lands on a polished,
animated page that presents Fakundiae and walks them through installing the web app.
Success: a stranger understands the product in one scroll, installs it, and signs up.

## Goals / non-goals / anti-goals
- Goals: product presentation first (animated scenes of the real app), install guide second,
  one action ("Get the app"), EN/DE native copy, phone-first.
- Non-goals: pricing, blog, analytics, new backend.
- Anti-goals: generic AI-landing look (purple gradients, glass cards, uniform fade-ins),
  an install guide that strands people inside Instagram/TikTok's in-app browser.

## Constraints
- Same app, same domain: `/` shows the landing page when signed out; "Sign in" / "Get started"
  open the existing AuthScreen (`/signin`). Signed-in users never see it.
- Strict CSP (`script-src 'self'`, no external fonts/images): everything bundled.
- Design system in DESIGN.md / tokens.css / spacing.css; UNSLOP checklist applies.
- Motion: one orchestrated hero, scroll-triggered scenes; `prefers-reduced-motion` respected.

## Approaches
1. **Route inside the existing SPA (picked).** Reuses tokens, fonts, i18n, logo mark,
   install detection. Lazy-loaded chunk so the app itself does not grow.
2. Separate static HTML page — faster first paint, but duplicates the design system and i18n.
3. Separate Vercel project — new domain, more upkeep, no benefit.

## Decided
- Front door for everyone (Josh). Sections: hero → product scenes (challenge, recording,
  score, coach rewrite) → what's inside → install guide (iOS / Android / in-app browser /
  desktop detected) → FAQ → final CTA.

## Left to the builder
Exact copy (run through humanizer, German written natively), illustration detail, motion timings.
