# Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-out visitor at `/` sees an animated product presentation with a device-aware install guide; sign-in moves to `/signin`.

**Architecture:** New lazy-loaded `Landing` screen inside the existing SPA. Pure install-context detection in `src/lib/platform.ts` (unit-tested). Bilingual copy in `src/screens/landing/copy.ts`, authored per language. Scenes are coded phone mockups in the app's own style, animated with Motion `whileInView`.

**Tech Stack:** React 19, Motion, Tailwind 4 tokens, Vitest.

**Spec:** docs/superpowers/specs/2026-12-13-landing-page-design.md

## Global Constraints
- Colours only via tokens/Tailwind names; spacing only named tokens (xs…3xl, tap, cta).
- Radii 14 / 10 / 999; 0.5px borders; no y-offset shadows; one accent (gold) + patina for the key button.
- No external requests (CSP). `prefers-reduced-motion` → static.
- German copy native, informal "du", short.

## Review Focus
1. Instagram/TikTok/Facebook in-app browser on iOS → "open in Safari" step, copy link works.
2. Same on Android → "Open in Chrome" via intent URL.
3. Already installed (standalone) and signed out → AuthScreen directly, no landing.
4. Unverified account (signed up, email not confirmed) → AuthScreen waiting state, not landing.
5. Signed-in user opening `/signin` → redirected to `/`.

---

### Task 1: Install-context detection
**Files:** Create `src/lib/platform.ts`; Test `tests/lib/platform.test.ts`
**Produces:** `type InstallContext = "installed" | "ios-safari" | "ios-browser" | "ios-inapp" | "android" | "android-inapp" | "desktop"`;
`installContext(ua: string, touchPoints: number, standalone: boolean): InstallContext`;
`androidIntentUrl(href: string): string`; `captureInstallPrompt()` / `useInstallPrompt()` for Chrome's `beforeinstallprompt`.
- [ ] Tests: Instagram/FBAN/FBAV/TikTok/musical_ly/Snapchat/LinkedInApp UAs on iPhone → ios-inapp, on Android → android-inapp; iPhone Safari → ios-safari; CriOS/FxiOS → ios-browser; iPad-as-Mac with touch → ios-safari; Android Chrome → android; desktop → desktop; standalone → installed.
- [ ] `androidIntentUrl("https://a.b/x?y=1")` → `intent://a.b/x?y=1#Intent;scheme=https;package=com.android.chrome;end`.
- [ ] Implement, pass, commit.

### Task 2: Landing screen + routing
**Files:** Create `src/screens/Landing.tsx`, `src/screens/landing/*`; Modify `src/App.tsx`, `src/main.tsx`
- [ ] `/` with no account and not standalone → `<Landing/>` (lazy, no splash). `/signin` → AuthScreen; signed in at `/signin` → `<Navigate to="/" replace/>`.
- [ ] Sections: hero (mark draws, headline, CTA "Get the app" → #install, "Sign in" link), four scenes (challenge, recording, score, coach rewrite), what's inside, install guide by context, FAQ (`<details>`), final CTA, footer with Terms/Privacy.
- [ ] build + test + lint green; commit.

### Task 3: Verification
- [ ] Playwright screenshots 390px EN + DE, plus emulated Instagram UA; UNSLOP checklist pass; fix; merge via PR.
