# Fakundiae — Interruption & Lifecycle Audit

Audit date: 2026-12-04 · Branch: `claude/app-lifecycle-interruption-tests-th6gdf`
Scope: the whole repo as of commit `f05ae22`. **No code has been changed.** Every
fix below is a proposal for you to approve.

## What kind of app this is

Fakundiae is a **web app (PWA)**, not a native iPhone app: React 19 + Vite,
installed to the Home Screen, data in the browser's IndexedDB (Dexie), one
Vercel function (`api/feedback.ts`) that calls Claude. So every "iOS" test below
uses the **web** version of that event:

| Native iOS concept | What it is in this app |
|---|---|
| `scenePhase` / SceneDelegate | `visibilitychange`, `pagehide`, `pageshow`, `focus`/`blur` |
| State restoration | Nothing: an iOS Home Screen web app always relaunches at `start_url` (`/`) |
| Background tasks | None exist. A web app can't run anything once iOS suspends it |
| AVAudioSession / interruptions | `getUserMedia` mic track (`mute`/`ended`), `AudioContext.state` (`"interrupted"` on iOS), `SpeechRecognition` `onend`/`onerror` |
| StoreKit purchase | **No payments.** The closest thing to "charge twice" is a **duplicate paid Claude call** (your money) or **double XP** |
| Upload | The coaching request: a JSON `POST /api/feedback` that can take up to 45 s |
| Login / 2FA / Face ID | **None.** No accounts exist |
| Video / camera / PiP | **None.** Microphone only (`Permissions-Policy: camera=()` in `vercel.json`) |

One fact about force-quitting: Apple's warning ("force quitting throws away
saved state") is about UIKit state restoration, which **web apps don't have**.
For this app, swiping it away in the app switcher does the same thing as iOS
killing it: all JavaScript memory is gone. So swiping it away **is a valid way
to test** "iOS kills the app", and you don't need Xcode.

---

## Step 1: Map of how the app handles interruptions

### 1a. Where the app reacts to the lifecycle

| Event | Where | What it does |
|---|---|---|
| `visibilitychange` (visible), `focus`, `pageshow` | `src/lib/useToday.ts:28-40` | Re-reads today's date so Today/header roll over at midnight. **That's all it does** |
| Local midnight timer | `src/lib/useToday.ts:18-27` | Same: date rollover |
| `beforeunload` | `src/screens/Session.tsx:151-159` | Warns before closing the tab mid-take. **iOS Safari and Home Screen apps ignore `beforeunload`**, so this protects desktop only |
| Service worker `controllerchange` | `src/lib/appUpdate.ts:72-82` | Reloads to pick up a new deploy, **deferred while a take is unsaved** (`setHoldsUnsavedWork`, `Session.tsx:146-148`) |
| IndexedDB `versionchange` | `src/lib/db.ts:102-106` | Closes the DB connection when another tab upgrades the schema |
| `pagehide` | **nowhere** | |
| `visibilitychange` → hidden | **nowhere** | The recorder doesn't know the app left the screen |
| `online` / `offline` | **nowhere** | |
| Mic track `mute` / `ended`, `AudioContext` `statechange` | **nowhere** | Calls, Siri, alarms and AirPods drops go unnoticed |
| Screen Wake Lock | **nowhere** | The phone can auto-lock mid-speech |

### 1b. What's saved and what only lives in memory

**Saved (survives a kill):**
- IndexedDB `orato` (`src/lib/db.ts:30-74`): `sessions` (one row per finished take, written **once, at Finish**: `Session.tsx:373`), `progress`, `dailyPicks`, `dailyScenarioPicks`.
- localStorage: language (`src/lib/i18n.tsx:22,39`), splash-seen flag (`src/App.tsx:25,33`).

**Memory only (lost if iOS kills the app, the battery dies, or the screen unmounts):**
- **The entire in-progress take**: `legsRef` (`Session.tsx:106`), the live leg inside `SpeechSession` (`speech.ts:68-75`: `segments`, `interim`, `pauses`), `finalText`/`interim` (`Session.tsx:85-86`), `recordingStartedAtRef` (`:112`), `usedTypingRef` (`:110`), the typed-fallback text `typed` (`:91`), `phase`.
- The coaching request in flight: `inFlight` ref (`Feedback.tsx:48`), and the screen's phase.
- The daily-challenge reroll memory `rejectedToday` (`db.ts:215`). Harmless.

`src/lib/appUpdate.ts:16-18` says it outright: *"Transcripts live only in
memory until the session is saved, and there is no draft recovery."*

### 1c. Work that has to finish

| Work | How it runs | Survives backgrounding? |
|---|---|---|
| Saving a take | One `db.sessions.add` after Finish (`Session.tsx:373`), after a flush wait of up to 1.2 s (`speech.ts:289`) | It's atomic (one IndexedDB transaction). Short window |
| AI coaching | `fetch("/api/feedback")` with a 45 s timeout (`feedback.ts:91,108-115`), started when the Feedback screen mounts (`Feedback.tsx:91-92`) | **No.** iOS suspends a backgrounded web app within seconds. The request dies, and no automatic retry follows |
| Writing the report + XP | `db.sessions.update` then `recomputeProgress()`: two separate transactions (`Feedback.tsx:152-153`) | Recompute-from-source makes XP idempotent (`db.ts:138-148`) |
| Background sync / push / periodic refresh | **None** | n/a. Nothing depends on background time (good) |

### 1d. Audio, video, camera

- **Mic:** `navigator.mediaDevices.getUserMedia({ audio: true })` + `AudioContext` → `AnalyserNode`, used only for the glow and waveform level (`speech.ts:226-277`).
- **Speech-to-text:** `webkitSpeechRecognition`, `continuous`, auto-restarts on `onend` after 250 ms (`speech.ts:160-174`). After 3 non-benign errors in a row it stops trying (`speech.ts:139-158`).
- **Playback:** none. No `<audio>`, `<video>`, `new Audio`, `speechSynthesis` anywhere in `src/`.
- **Camera / video / PiP:** none.
- **Interruption handling:** none (see 1a).

---

## Step 2: The 13 core tests

### Test 1: Call Mid-Checkout → *a call mid-recording / mid-analysis*

- **Status:** FAIL (recording) · PASS (no double XP, no duplicate session) · RISKY (duplicate paid Claude call)
- **Severity:** High
- **Finding:**
  1. A call takes the mic. Safari ends speech recognition and mutes the mic track, and the `AudioContext` goes to `"interrupted"`. **Nothing listens to any of these.** The screen stays on "Recording" with the red dot pulsing (`Session.tsx:457-465`), and the timer keeps climbing through the whole call, because it's wall-clock based (`Session.tsx:126-134`).
  2. **The last phrase before the call is lost.** Words still "interim" when recognition ends are only saved in `stop()` (`speech.ts:323-327`). The `onend` auto-restart (`speech.ts:160-174`) doesn't save them, and the restarted engine's first `onresult` overwrites `this.interim` (`speech.ts:135`).
  3. **The call counts as part of the speech.** The call's length goes into `durationSec` and appears as one huge pause. If the user speaks before and after the call, the speaking window (`speech.ts:353-360`, `legs.ts:63`) covers the call too, so WPM collapses, the pause score tanks, and the ring jumps to "over max". The score is unfairly bad.
  4. If the mic errors 3 times, recognition stops for good (`speech.ts:151-155`) but the phase stays `"recording"`. The red "recognition lost" notice appears, yet the pulsing dot and the timer carry on.
  5. Charging: the take is saved *before* the paid call (`Session.tsx:373` → `Feedback.tsx:92`), and XP is recomputed from the source rows (`db.ts:143-148`), so **no double XP and no duplicate session**. But `inFlight` is a per-component ref (`Feedback.tsx:48`) that resets on every mount (`:73`). If you leave the Feedback screen while the coach is thinking and come back, a **second paid Claude request** starts while the first is still running.
- **What the user sees:** They hang up and come back to a timer showing 4:30 on a 60-second speech, the dot still pulsing, and their last sentence missing. If they finish, they get a terrible pace score they didn't earn.
- **Fix:** Fixes **#1 (draft)** and **#2 (auto-pause on interruption)** below. Fix **#5** stops the duplicate call.
- **How to test it:** Install to Home Screen → start the daily challenge → speak 2 sentences → have someone call you → answer, talk 20 s, hang up → return to the app. Expected after the fix: the screen shows **Paused** with "Paused because you left the app", both sentences are in the transcript, the timer shows only the time you actually spoke plus a short pause, and Resume works.

### Test 2: Battery Dies Mid-Save → *battery dies mid-take or right after Finish*

- **Status:** FAIL
- **Severity:** Critical
- **Finding:**
  - **The save itself is atomic.** `saveSession` is a single `db.sessions.add` (`db.ts:126-128`), so there is no half-written or duplicate row. PASS.
  - **But nothing is saved while you speak.** The whole take is in memory until Finish (map 1b). If the phone dies at minute 2 of a 3-minute speech, the take is gone. There's no draft and no "resume".
  - Window after tapping Finish: up to 1.2 s of flush (`speech.ts:289`) plus metric computation before the write. Small, but real.
  - After the save, if the phone dies during analysis, the row exists with `report: null`, and opening it re-runs the coach (`Feedback.tsx:91-92`). Good. **But nothing leads the user back to it.** iOS relaunches at `/`, and the history list doesn't mark unanalysed takes (`Progress.tsx:175` only shows XP when it's done).
  - Between `db.sessions.update` and `recomputeProgress()` (`Feedback.tsx:152-153`), the header XP can be briefly stale. It heals on the next Progress visit (`Progress.tsx:31`). Low.
- **What the user sees:** They reopen the app and land on Today. Their speech is gone, with no message.
- **Fix:** **#1 (draft saved continuously to localStorage + "Unfinished take" banner)** and **#5c (mark unanalysed takes)**.
- **How to test it:** Start recording → speak ~30 s → swipe the app away in the app switcher (this matches a dead battery for a web app) → reopen. Expected after the fix: a banner says "You have an unfinished take (0:32, 61 words)" with **Resume** / **Analyse it** / **Discard**.

### Test 3: Switch Apps Mid-Upload → *switch apps while the coach is analysing*

- **Status:** RISKY
- **Severity:** Medium
- **Finding:** The "upload" is the coach request (≤ 45 s). Once you leave, iOS suspends the page. The `fetch` usually fails or hits the timeout (`feedback.ts:114`) when you come back, and the screen says **"offline"** (`Feedback.tsx:176-179`) even though the connection is fine. Nothing retries on return. Retry won't duplicate the **session** (it's an update by id, `Feedback.tsx:152`), but if the server had already finished, the retry is a **second paid call**. Switching apps mid-*recording* is Test 1 (FAIL).
- **What the user sees:** They switch to WhatsApp for 20 s, come back, and see "Coach unreachable / check your connection" while on perfect Wi-Fi.
- **Fix:** **#5a** (one automatic retry on return to foreground / `online` when the failure was network or timeout) and **#5b** (dedupe in-flight calls per session).
- **How to test it:** Finish a take → as soon as "analysing" shows, swipe home → wait 30 s → return. Expected after the fix: the coach re-runs by itself and the report appears, with no "offline" card.

### Test 4: Copying a 2FA Code

- **Status:** PASS (not applicable)
- **Severity:** Low
- **Finding:** There's no login, verification or 2FA screen anywhere (no accounts; README "Local-only data"). The closest case is leaving the app to copy text into the **"Type instead"** box (`Session.tsx:513-528`). That text is React state (`:91`), so it survives a short switch but is lost if iOS kills the app. Leaving the app *while recording* is Test 1.
- **What the user sees:** Nothing breaks on a short switch.
- **Fix:** Covered by #1 (draft) and #2 (auto-pause).
- **How to test it:** Recording → "Type instead" → type a word → go to Notes, copy text → return → paste → Add. The text should land in the transcript.

### Test 5: Screen Locks Mid-Video → *screen auto-locks mid-recording*

- **Status:** FAIL
- **Severity:** High
- **Finding:** **There's no Screen Wake Lock** (no `wakeLock` anywhere in `src/`). Takes run 45–90 s and longer (`Session.tsx:82,116`), and people speak *without touching the phone*. iOS auto-lock can be 30 s, and **Low Power Mode forces 30 s**. So the screen often locks *during* a take. Then Test 1's chain happens: recognition ends, interim words are dropped, the lock time is counted as speech, and the take sits in memory where iOS can kill it. There's also a timing issue: per-leg durations use `performance.now()` (`speech.ts:89,290,365`), and on Apple devices that clock may stop while the device sleeps. The saved duration can then disagree with the wall-clock timer the user saw (`Session.tsx:130`).
- **What the user sees:** Mid-speech the screen goes black. They unlock and find a frozen or garbled transcript, a timer that jumped, and sometimes "recognition lost".
- **Fix:** **#3 (wake lock while recording)**, plus #2 (auto-pause if it locks anyway).
- **How to test it:** Settings → Display & Brightness → Auto-Lock → **30 seconds** → start recording → put the phone flat and speak for 60 s without touching it. Expected after the fix: the screen stays on. Then press the side button mid-take: the app should come back **Paused** with every word kept.

### Test 6: Face ID Fails

- **Status:** PASS (not applicable)
- **Severity:** Low
- **Finding:** No biometrics, no login, no lock screen, and no `NSFaceIDUsageDescription` needed (web app, no `PublicKeyCredential`/WebAuthn in `src/`). You can't get locked out of your own data. The one destructive action, "Reset all data", sits behind a confirm dialog (`Settings.tsx`, `ConfirmDialog.tsx`).
- **What the user sees:** n/a.
- **Fix:** None.
- **How to test it:** Nothing to test.

### Test 7: Low Power Mode

- **Status:** RISKY
- **Severity:** Medium (because of the auto-lock interaction) / Low (battery)
- **Finding:**
  - PASS: nothing important relies on background work. Today/streak/date refresh on foreground (`useToday.ts`), and there's no background sync, no polling, no location.
  - Low Power Mode **forces Auto-Lock to 30 s**, which makes Test 5's failure much more likely.
  - Battery: the header streak shimmer runs **forever, on every screen**, once the streak is ≥ 3 (`HeaderStats.tsx:77` → `theme.css:307` `shimmerPass 6s linear infinite`). It repaints a `background-clip:text` gradient continuously, and it goes against PRODUCT.md principle 4 ("never on a loop for its own sake"). The recording loops (`Waveform.tsx:26-39` rAF, `speech.ts:257-271` rAF, two 250 ms intervals) are fine: they only run while recording and are torn down on stop.
- **What the user sees:** With Low Power Mode on, the screen locks after 30 s mid-speech (Test 5).
- **Fix:** #3 (wake lock). Optionally make the shimmer run 2–3 passes and stop (`animation-iteration-count: 2`).
- **How to test it:** Turn on Low Power Mode → repeat Test 5 → the screen must stay on while recording. Leave the app on Today for 5 min with streak ≥ 3 and check Settings → Battery for Fakundiae usage.

### Test 8: Alarm While Recording

- **Status:** FAIL
- **Severity:** High
- **Finding:** Same root cause as Test 1. An alarm, a timer, Siri or a call takes the audio session, and nothing listens for it (no track `mute`/`ended`, no `AudioContext` `statechange`, `speech.ts:226-277`). The red dot keeps pulsing (`Session.tsx:462`) whether or not anything is being recorded. Interim words at that moment are dropped (`speech.ts:135,160-174`). Recording can be resumed, but only by manually pausing and then resuming.
- **What the user sees:** The alarm rings, they dismiss it, and the app still shows "Recording" while nothing is captured, or captures only part.
- **Fix:** **#2** (pause on mute/interrupted, keep interim words, show a clear "Paused: your words are kept" state) + **#1**.
- **How to test it:** Clock app → Timer 20 s → open Fakundiae → start recording and keep talking → timer fires → Stop it → return. Expected after the fix: Paused, transcript intact, Resume continues the same take.

### Test 9: Control Center

- **Status:** NEEDS DEVICE TEST (the code doesn't overreact: PASS on reading)
- **Severity:** Low
- **Finding:** The app does nothing on `blur`/inactive: no logout, no reset, no forced pause. Pulling down Control Center on iOS doesn't hide the page (`visibilityState` stays `visible`). Whether Safari keeps speech recognition running behind it is up to WebKit. **Important for fix #2:** pause on `visibilitychange → hidden` only, never on `blur`, so Control Center doesn't pause a take.
- **What the user sees:** Expected: nothing changes.
- **Fix:** None now; keep #2 tied to `hidden`.
- **How to test it:** Recording → pull down Control Center → hold 5 s while speaking → close it. Expected: still recording, words captured. Repeat with Notification Center.

### Test 10: Banner Over a Button

- **Status:** PASS (check once on a small phone)
- **Severity:** Low
- **Finding:** `viewport-fit=cover` (`index.html`). The header pads `env(safe-area-inset-top)` (`AppShell.tsx:216`). The tab bar and the pinned Finish bar pad `env(safe-area-inset-bottom)` (`AppShell.tsx:271`, `Session.tsx:542`). The key button (Finish) sits at the **bottom**, away from banners and the Dynamic Island. The app has **no toasts** (a `--z-toast` token exists in `theme.css:90` but nothing uses it). Dialogs are native `<dialog>` and centred.
- **What the user sees:** Fine.
- **Fix:** None.
- **How to test it:** On the smallest iPhone you have (SE / mini) and the largest (Pro Max), start recording and check that Pause, Discard and Finish are fully visible above the home indicator. Have someone text you, and tap Finish right after the banner slides away.

### Test 11: Headphones Mid-Video → *AirPods drop mid-recording*

- **Status:** RISKY · NEEDS DEVICE TEST
- **Severity:** Medium
- **Finding:** There's no playback, so nothing can "blast out of the speaker" (PASS). But the **mic** moves from AirPods to the built-in mic. The level-meter stream (`speech.ts:234`) may end with nobody listening (waveform goes flat). Recognition may throw `audio-capture`, and after 3 of those it gives up (`speech.ts:146-157`) while the UI stays on "Recording" (`Session.tsx:260-264` only shows a notice). Resume does get a fresh mic, because `start()` builds a new `SpeechSession` (`Session.tsx:239-269`).
- **What the user sees:** AirPods die mid-speech, the waveform flattens, and maybe a red notice appears. Words may silently stop being captured until they pause and resume.
- **Fix:** **#2** (pause on track `ended`/`mute`, so the user taps Resume on the new mic).
- **How to test it:** Pair AirPods → start recording through them → mid-sentence put both AirPods in the case → keep talking 10 s. Expected after the fix: the app pauses with the message, Resume records from the phone mic, and the earlier words are kept. Repeat by switching to a Bluetooth speaker or car.

### Test 12: iOS Kills the App

- **Status:** FAIL
- **Severity:** Critical
- **Finding:** A Home Screen web app always relaunches at `start_url: "/"` (`vite.config.ts`), and the take is memory-only (map 1b). So everything recorded is lost, with no message. Saved sessions are fine (IndexedDB). The routes themselves restore cleanly from a URL (`Feedback.tsx:77-83` loads by id, `Session.tsx:55-74` re-derives the daily pick), but iOS doesn't reopen the last URL.
- **What the user sees:** They pause mid-speech to check something, come back 10 minutes later, and the app starts from the splash/Today. The speech is gone.
- **Fix:** **#1** (draft + resume banner, shown on Today/app shell because iOS always reopens at `/`).
- **How to test it:** Start → speak 20 s → Pause → swipe home → open the Camera and record 4K video for 30 s, then open 3–4 heavy games/apps (or just swipe Fakundiae away in the app switcher; for a web app the result is the same) → reopen. Expected after the fix: the banner appears, Resume restores the transcript and the paused clock.

### Test 13: Back 3 Days Later

- **Status:** RISKY
- **Severity:** Medium
- **Finding:**
  - PASS: no tokens, sessions or expiring image URLs exist. Today, the word of the day and the streak re-read on return (`useToday.ts:28-34`). A new deploy reloads on resume, and that reload is held while a take is unsaved (`appUpdate.ts:77-80`).
  - The recorder screen reads the daily pick **once on mount** (`Session.tsx:55-74`, deps `[kind, attempt]` with no date). Leave it open (idle or paused) overnight and you record **yesterday's** challenge and word, saved under the right date but the wrong `refId`/`day`.
  - A coach failure card from days ago stays on "offline" until tapped (no auto-retry, #5a).
  - **Data at risk:** if the user uses the app in a Safari *tab* (not installed), Safari can delete all site data after 7 days without a visit. `requestPersistentStorage()` (`db.ts:297-305`) is asked only after the first save (`Session.tsx:405`), and Safari tends to grant it only to Home Screen apps. Settings shows the persisted state (`Settings.tsx:27`), but nothing pushes Safari-tab users to install.
- **What the user sees:** Usually fine. Rarely: yesterday's challenge on the recorder, or (Safari tab users) an empty history after a week away.
- **Fix:** Add `today` (from `useToday()`) to the deps of the daily-pick effect in `Session.tsx:74`, but only when `phase === "idle"` (never swap the prompt under a paused take). Show an "Add to Home Screen to keep your history safe" note on Today when `isStoragePersisted()` is false and the app isn't running standalone.
- **How to test it:** Open the recorder idle at 23:58, wait until 00:01, foreground it: the prompt should change to today's. Background the app for 3 days and reopen: Today shows the new date's challenge, the streak is correct, and there are no error cards.

---

## Step 3: Bonus tests

### Test 14: Wi-Fi to Cellular

- **Status:** RISKY
- **Severity:** Low
- **Finding:** A network switch mid-request fails the `fetch`, which goes to the "offline" card with Retry (`Feedback.tsx:171-180`). It can't hang forever (45 s timeout, `feedback.ts:91,114`). A captive portal returns HTML, which is caught as `bad_json` (`feedback.ts:138-141`). Retry doesn't create a duplicate session (update by id). It **can** be a second paid call if the first one had finished server-side. Nothing listens for `online`, so there's no automatic retry.
- **What the user sees:** "Coach unreachable" after walking out the door; one tap on Retry fixes it.
- **Fix:** #5a (auto-retry once on `online` / foreground).
- **How to test it:** Finish a take → as analysis starts, turn Wi-Fi off (stay on cellular). Expected: the report still arrives, or one automatic retry follows. Then try with Airplane Mode on → offline card → turn Airplane Mode off → the report arrives without tapping.

### Test 15: Storage Full

- **Status:** RISKY
- **Severity:** Low
- **Finding:** Saving a take: `QuotaExceededError` is caught, a "Couldn't save" notice shows, the take stays in memory, and Finish can be retried (`Session.tsx:342-351`). PASS. Saving the **report**: a failed `db.sessions.update` (`Feedback.tsx:152`) falls into the coach-error path and is shown as **"network / offline"** (`Feedback.tsx:171-179`), so the user is told to check Wi-Fi when the real problem is storage, and the paid report is thrown away. With a nearly full phone, the draft write in fix #1 can also fail, so it needs a try/catch (included).
- **What the user sees:** "You seem to be offline" on a full phone, and Retry pays again and fails again.
- **Fix:** In `fetchReport`, wrap the DB writes in their own `try` and set `coachError = "storage"` with its own message ("Your phone is out of space. Free some up and tap Retry."). Optionally keep the report in memory so Retry only re-tries the write.
- **How to test it:** Fill the phone to < 200 MB free (download big videos) → record and finish. Expected: the take saves (tiny) or shows "Couldn't save" with Finish still usable. A storage failure must never say "offline".

### Test 16: Silent Switch

- **Status:** PASS
- **Severity:** Low
- **Finding:** The app plays **no sound at all** (no `<audio>`, `<video>`, `new Audio`, `speechSynthesis` in `src/`). One expected side effect: opening the mic + `AudioContext` (`speech.ts:234,241`) switches iOS to play-and-record, which pauses the user's music. That's normal for a recorder.
- **What the user sees:** Silence; music pauses while recording.
- **Fix:** None.
- **How to test it:** Silent switch on, play music in another app, open Fakundiae and record: no sounds from the app; music pauses during recording.

### Test 17: Swipe Away a Form → *swipe back / back button mid-take*

- **Status:** FAIL
- **Severity:** High
- **Finding:** In-app links are guarded (`AppShell.tsx` `guardLinks`), the tab bar is hidden while recording, tab-swipe is disabled on `/session` (`onTouchStart` checks `TAB_ORDER`), and Discard asks first (`Session.tsx:613-622`). **But browser history isn't guarded.** In Safari (tab), the left-edge **swipe back**; on Android, the **back gesture/button**; on desktop, the **Back** button. Any of these pops the route, unmounts `Session`, and the cleanup stops the recorder (`Session.tsx:167-172`). **The take is gone with no question asked.** `beforeunload` doesn't fire for in-app history moves, and iOS ignores it anyway. `useBlocker` isn't available because the app uses `<BrowserRouter>` (`main.tsx`), not a data router.
- **What the user sees:** A slight edge swipe while holding the phone, and their two-minute speech vanishes.
- **Fix:** **#4**: on unmount with unsaved legs, **save the draft instead of dropping it** (works for every way out, including ones we can't intercept), and the banner offers Resume. (Optional, bigger: move to `createBrowserRouter` and use `useBlocker` to ask first.)
- **How to test it:** In Safari (not installed) open the app → Practice → start recording → speak → swipe from the left edge. Expected after the fix: you land on the previous screen with the "Unfinished take" banner, and Resume restores everything. On Android: same with the back gesture.

### Test 18: Notification Mid-Form

- **Status:** PASS · NEEDS DEVICE TEST (Android)
- **Severity:** Low
- **Finding:** The app sends no push notifications and handles no in-app deep links while running. On iOS, links to the site open in **Safari**, not inside the installed app, so the take isn't touched. On an Android installed PWA, a link in scope might navigate the open window: that's a full navigation, which Android Chrome *does* warn about via `beforeunload` (`Session.tsx:151-159`). Fix #1 covers it anyway.
- **What the user sees:** Nothing lost.
- **Fix:** None beyond #1.
- **How to test it:** Mid-recording, tap a notification from another app, then return via the app switcher: the take is still there (Paused after fix #2).

### Test 19: App Switcher Snapshot

- **Status:** PASS (decision: don't hide)
- **Severity:** Low
- **Finding:** Sensitive content on screen is the user's own practice transcript and scores. There are no credentials, balances or codes. **Decision:** no blur needed. (A web app also can't reliably change the snapshot iOS takes.)
- **What the user sees:** The transcript in the app switcher, like any notes app.
- **Fix:** None. If you ever want it: fix #2 already swaps to the Paused screen on hide, which doesn't show the transcript, so the snapshot gets more private for free.
- **How to test it:** Mid-recording, swipe up to the app switcher and look at the card.

### Test 20: Timers in the Background

- **Status:** RISKY · NEEDS DEVICE TEST
- **Severity:** Low
- **Finding:** The on-screen timer is computed from a saved wall-clock timestamp (`Session.tsx:126-134`), so it's correct when you return. PASS. The **saved** per-leg durations come from `performance.now()` (`speech.ts:89,290,365`), which on Apple devices may not advance while the phone sleeps, so they can disagree with the timer shown. The midnight timer (`useToday.ts:18-27`) is backed up by the foreground check (`:28-34`). PASS.
- **What the user sees:** Possibly a saved duration shorter than the timer showed.
- **Fix:** #2 removes it (legs end when the app hides). Optionally capture `Date.now()` alongside `performance.now()` in `SpeechSession` and use the wall-clock difference for `durationSec`.
- **How to test it:** Record 10 s → lock the phone 60 s → unlock → (after fix: Resume) → speak 10 s → Finish. Compare the duration on the Feedback screen with the timer you saw.

### Test 21: Picture in Picture

- **Status:** PASS (not applicable)
- **Severity:** Low
- **Finding:** No video anywhere (`vercel.json` `Permissions-Policy: camera=()`, no `<video>` in `src/`).
- **What the user sees:** n/a. **Fix:** none. **How to test it:** nothing to test.

### Test 22: App Update in the Background

- **Status:** PASS (two small edges: RISKY Low)
- **Severity:** Low
- **Finding:** Migrations are safe. Dexie versions are append-only and the `sessions` index is identical in v1–v5 (`db.ts:37-86`). The DB name and the `orato.*` localStorage keys were deliberately kept after the rename (`db.ts:24-29`, `:268-272`). A new service worker's reload is deferred during a take (`appUpdate.ts:72-82`, tests in `tests/lib/appUpdate.test.ts`, `tests/lib/db.test.ts`). Edges:
  1. The deferred reload fires the moment `Session` unmounts after saving (`Session.tsx:165` → `appUpdate.ts:35`), which is exactly when Feedback starts the paid coach call. The reload kills that call and Feedback starts it again: a **duplicate paid call**.
  2. `versionchange` closes the DB (`db.ts:102-106`). Dexie 4 doesn't auto-reopen after `close()`, so if an old and a new version are open at once (two tabs/windows), Finish can fail with "Couldn't save" on every retry, and the only way out is a reload, which (today) loses the take.
- **What the user sees:** Almost always nothing.
- **Fix:** For 1, also hold the reload while `Feedback` has a request in flight (a second flag in `appUpdate.ts`). For 2, fix #1's draft makes the reload safe.
- **How to test it:** Install → record and finish one take → deploy a new version → open the app: history still there, settings kept, app shows the new version, no crash.

### Test 23: iPad Split View

- **Status:** NEEDS DEVICE TEST (likely PASS)
- **Severity:** Low
- **Finding:** The layout is responsive (`lg:` breakpoints in `AppShell.tsx`). The screen content renders **once** (`AppShell.tsx:263`), so resizing across the breakpoint doesn't remount `Session` and the take survives. The manifest says `orientation: "portrait"`, which iPad ignores in Split View. That's fine.
- **What the user sees:** The layout reflows.
- **Fix:** None expected.
- **How to test it:** On iPad, open Fakundiae next to Notes → start recording → drag the divider through ⅓, ½ and ⅔ → transcript and timer continue. Then Slide Over.

### Test 24: Screenshots and Screen Recording

- **Status:** PASS (decision: don't hide)
- **Severity:** Low
- **Finding:** No passwords, codes or paid content. The transcript is the user's own. Web apps can't detect or block screenshots anyway. **Decision:** allow.
- **What the user sees:** Normal screenshots. **Fix:** none. **How to test it:** Take a screenshot on Feedback; it should look normal.

### Test 25: Widgets, Siri, and Shortcuts → *deep links / shortcuts*

- **Status:** PASS
- **Severity:** Low
- **Finding:** There are no manifest `shortcuts`, widgets or Siri intents. Every deep link is defensive: an unknown scenario shows a "missing" card (`Session.tsx:190-204`), an unknown or wiped session shows a recovery card (`Feedback.tsx:199-213`), and the daily pick comes from the DB, not the URL (`Session.tsx:44-74`). There are no accounts, so nobody can ever see "someone else's" content. Note: on iOS, Home Screen apps always launch at `/`, so deep links open in Safari.
- **What the user sees:** The right screen or a clear "not found" card.
- **Fix:** None.
- **How to test it:** In Safari open `/session?kind=scenario&id=does-not-exist` → missing card. Open `/feedback/999999` → missing card with "Back to Today".

---

## The five most urgent fixes

| # | Fix | Prevents | Tests |
|---|---|---|---|
| 1 | **Save the in-progress take as a draft, continuously, and offer Resume / Analyse / Discard on next launch** | Losing a whole speech (data loss) | 2, 12, 17, 1, 5, 8 |
| 2 | **Auto-pause on interruption** (app hidden, mic muted/ended, audio interrupted) and **keep the interim words** when recognition ends | Garbled/partial transcripts, fake scores, dead "recording" indicator | 1, 5, 8, 11, 20 |
| 3 | **Screen Wake Lock while recording** | Screen locking mid-speech (very common with 30 s / Low Power auto-lock) | 5, 7 |
| 4 | **Save the draft when the recorder unmounts for any reason** (back swipe, back button) | One edge swipe deleting a take | 17 |
| 5 | **Coach request resilience**: dedupe in-flight calls per session, auto-retry once on return/online, honest storage error, mark unanalysed takes | Duplicate paid Claude calls (your money), fake "offline" messages, orphaned takes | 1, 3, 14, 15, 22, 2 |

---

## Implementation-ready code

All of it fits the existing patterns: localStorage with try/catch like
`i18n.tsx`, the `fakundiae.` key prefix that `resetAllData` already clears
(`db.ts:271`), and per-language strings in `strings.ts`.

**Why localStorage for the draft, not IndexedDB:** the draft has to be written
inside `pagehide` / `visibilitychange`, and iOS can suspend the page right
after. localStorage writes are **synchronous**, so they finish before the
handler returns; an IndexedDB transaction may not. A transcript is a few KB,
well within limits.

### Fix 1 + 4: drafts

**New file `src/lib/draft.ts`**

```ts
import type { Lang } from "./types";
import type { Leg } from "./legs";

/** Cleared by resetAllData() because of the "fakundiae." prefix (db.ts:271). */
const KEY = "fakundiae.takeDraft.v1";
/** Older than this, a draft is offered for analysis only, not resumed. */
export const DRAFT_RESUME_MAX_MS = 6 * 60 * 60 * 1000;

export interface TakeDraft {
  v: 1;
  kind: "daily" | "scenario";
  refId: string;
  day?: number;
  lang: Lang;
  promptTitle: string;
  promptText: string;
  wordOfDay?: string;
  /** Finished legs plus a snapshot of the live one. */
  legs: Leg[];
  usedTyping: boolean;
  savedAt: number;
}

export function saveDraft(d: Omit<TakeDraft, "v" | "savedAt">): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...d, v: 1, savedAt: Date.now() }));
  } catch {
    /* storage full or blocked: the in-memory take is still there */
  }
}

export function loadDraft(): TakeDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as TakeDraft;
    return d && d.v === 1 && Array.isArray(d.legs) && d.legs.length > 0 ? d : null;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}

/** Words in a draft, for the banner. */
export function draftWordCount(d: TakeDraft): number {
  return d.legs.flatMap((l) => l.segments).map((s) => s.text).join(" ").split(/\s+/).filter(Boolean).length;
}

/**
 * The AppShell's "discard and leave" confirm must not be turned back into a
 * draft by the recorder's unmount save. One-shot flag.
 */
let discardOnUnmount = false;
export function markDiscardOnUnmount(): void {
  discardOnUnmount = true;
}
export function takeDiscardOnUnmount(): boolean {
  const v = discardOnUnmount;
  discardOnUnmount = false;
  return v;
}
```

**`src/lib/speech.ts`: add a non-destructive snapshot** (inside `class SpeechSession`, next to `stop()`):

```ts
  /** The live leg as it stands, without stopping anything. For draft saves. */
  snapshot(): RecorderResult {
    const now = performance.now();
    const pending = this.interim.trim();
    const segments = pending
      ? [...this.segments, { text: pending, t: Math.round(now - this.startedAt) }]
      : [...this.segments];
    const speech =
      this.firstSpeechAt !== null && this.lastSpeechAt !== null
        ? { startMs: Math.round(this.firstSpeechAt - this.startedAt), endMs: Math.round(this.lastSpeechAt - this.startedAt) }
        : null;
    return { segments, pauses: [...this.pauses], durationSec: (now - this.startedAt) / 1000, speech };
  }
```

**`src/lib/db.ts`: move the row-building out of `Session.saveAndGo`** so the banner can save a draft too:

```ts
// add imports: computeMetrics from "./metrics", blendScores from "./types",
// computeEight from "./progression", wordOfDayUsed from "./feedback",
// mergeLegs + Leg from "./legs", Lang from "./types"
export async function saveTake(t: {
  kind: "daily" | "scenario"; refId: string; day?: number; lang: Lang;
  promptTitle: string; promptText: string; wordOfDay?: string;
  legs: Leg[]; usedTyping: boolean;
}): Promise<number> {
  const merged = mergeLegs(t.legs);
  const transcript = merged.segments.map((s) => s.text).join(" ");
  const metrics = computeMetrics({
    segments: merged.segments, pauses: merged.pauses, durationSec: merged.durationSec,
    lang: t.lang, speakingSec: merged.speakingSec, typed: t.usedTyping,
  });
  const startedAt = Date.now() - Math.round(merged.durationSec * 1000);
  return saveSession({
    kind: t.kind, refId: t.refId, day: t.kind === "daily" ? t.day : undefined, lang: t.lang,
    dateISO: sessionDateISO(startedAt), startedAt, tzOffset: new Date(startedAt).getTimezoneOffset(),
    durationSec: Math.round(merged.durationSec), transcript, segments: merged.segments, metrics,
    ai: null, scores: blendScores(metrics, null), report: null,
    progress: {
      scores: computeEight(metrics, null), overallScore: null, xpEarned: 0,
      wordOfDayUsed: t.wordOfDay ? wordOfDayUsed(transcript, t.wordOfDay) : false,
      wpm: metrics.wpm, xpPending: true,
    },
    promptTitle: t.promptTitle, promptText: t.promptText, wordOfDay: t.wordOfDay,
  });
}
```

(For a draft restored days later, `startedAt` should come from the draft's
`savedAt` minus its duration, not `Date.now()`, so the streak credits the right
day. Pass an optional `endedAt` and use it instead of `Date.now()`.)

**`src/screens/Session.tsx`: write, restore and clear the draft**

```ts
import { saveDraft, loadDraft, clearDraft, takeDiscardOnUnmount, DRAFT_RESUME_MAX_MS } from "@/lib/draft";

  /** Everything needed to rebuild the take; null when there is nothing worth keeping. */
  function currentDraft() {
    const live = speechRef.current?.snapshot();
    const legs = live
      ? [...legsRef.current, { ...live, pausedAfterMs: 0 }]
      : legsRef.current;
    if (!legs.some((l) => l.segments.length > 0)) return null;
    const refId = kind === "daily" ? dailyScenario?.id : scenarioId ?? undefined;
    if (!refId) return null;
    return { kind, refId, day: kind === "daily" ? day : undefined, lang, promptTitle, promptText,
             wordOfDay: word?.word, legs, usedTyping: usedTypingRef.current };
  }
  const persistDraft = () => { const d = currentDraft(); if (d) saveDraft(d); };
  // Handlers registered once must call the latest closure.
  const persistRef = useRef(persistDraft);
  persistRef.current = persistDraft;

  // Write on every transcript change (throttled), and on hide/pagehide.
  const lastDraftWrite = useRef(0);
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const now = Date.now();
    if (now - lastDraftWrite.current > 1000) {
      lastDraftWrite.current = now;
      persistRef.current();
    }
  }, [finalText, interim, phase]);

  useEffect(() => {
    const flush = () => {
      if (getHoldsUnsavedWork()) persistRef.current();
    };
    const onVis = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // FIX 4: whatever takes the user away (back swipe, back button), keep the take.
  // Replaces the existing unmount effect at Session.tsx:167-172.
  useEffect(
    () => () => {
      if (takeDiscardOnUnmount()) clearDraft();
      else if (getHoldsUnsavedWork()) persistRef.current();
      speechRef.current?.stop();
    },
    [],
  );
```

Restore on open (after the daily pick has loaded):

```ts
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || phase !== "idle") return;
    const refId = kind === "daily" ? dailyScenario?.id : scenarioId;
    if (!refId) return;
    const d = loadDraft();
    if (!d || d.kind !== kind || d.refId !== refId || Date.now() - d.savedAt > DRAFT_RESUME_MAX_MS) return;
    restoredRef.current = true;
    legsRef.current = d.legs;
    usedTypingRef.current = d.usedTyping;
    const merged = mergeLegs(d.legs);
    // The gap while the app was dead is NOT speech: restart the paused clock from now.
    recordingStartedAtRef.current = Date.now() - Math.round(merged.durationSec * 1000);
    legEndedAtRef.current = Date.now();
    setFinalText(merged.segments.map((s) => s.text).join(" "));
    setElapsed(Math.round(merged.durationSec));
    setPhase("paused");
    setError("restored"); // add "restored" to the error union + a Notice: "We kept your unfinished take."
  }, [kind, scenarioId, dailyScenario, phase]);
```

Clear it when the take is saved or discarded: add `clearDraft();` right after
`const id = await saveSession(...)` in `saveAndGo` (`Session.tsx:400`) and at
the top of `discardNow()` (`Session.tsx:304`).

**`src/components/AppShell.tsx`:** in the guard dialog's `onConfirm`
(`AppShell.tsx` ~line 167), call `markDiscardOnUnmount();` before `navigate(to)`.

**New `src/components/DraftBanner.tsx`** (render it at the top of the content in
`AppShell`, hidden while `recording` is true and on `/session`):

```tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { loadDraft, clearDraft, draftWordCount, DRAFT_RESUME_MAX_MS } from "@/lib/draft";
import { saveTake } from "@/lib/db";
import { Button } from "./Button";

export function DraftBanner() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(loadDraft);
  const [busy, setBusy] = useState(false);
  if (!draft) return null;

  const resumable = Date.now() - draft.savedAt <= DRAFT_RESUME_MAX_MS;
  const resumeHref =
    draft.kind === "daily" ? "/session?kind=daily" : `/session?kind=scenario&id=${encodeURIComponent(draft.refId)}`;

  return (
    <div className="box mb-4 flex flex-col gap-3 p-4" role="status">
      <p className="text-sm text-ink">{t("draftFound", { n: draftWordCount(draft) })}</p>
      <div className="flex flex-wrap gap-2">
        {resumable && <Button variant="patina" onClick={() => navigate(resumeHref)}>{t("draftResume")}</Button>}
        <Button
          variant="gold"
          disabled={busy || draftWordCount(draft) < 10}
          onClick={async () => {
            setBusy(true);
            try {
              const id = await saveTake(draft);
              clearDraft();
              navigate(`/feedback/${id}?fresh=1`);
            } catch {
              setBusy(false);
            }
          }}
        >
          {t("draftAnalyse")}
        </Button>
        <Button variant="ghost" onClick={() => { clearDraft(); setDraft(null); }}>{t("discard")}</Button>
      </div>
    </div>
  );
}
```

Note: for a daily draft from *yesterday*, Resume would open today's challenge,
and the restore check (`d.refId !== refId`) will correctly refuse it, so only
**Analyse** applies. Showing Resume only when `refId` matches today's pick
avoids a confusing button.

**`src/lib/strings.ts`: new copy** (please check the German, Josh, I followed
the file's informal "du"):

```ts
  draftFound: {
    en: "You have an unfinished take ({n} words). It's safe.",
    de: "Du hast eine unfertige Aufnahme ({n} Wörter). Sie ist gesichert.",
  },
  draftResume: { en: "Resume", de: "Fortsetzen" },
  draftAnalyse: { en: "Analyse it", de: "Auswerten" },
  takeRestored: {
    en: "We kept your unfinished take. Tap Resume to keep going.",
    de: "Wir haben deine unfertige Aufnahme behalten. Tippe auf Fortsetzen, um weiterzumachen.",
  },
  takeInterrupted: {
    en: "Paused because you left the app or something took the mic. Your words so far are kept.",
    de: "Pausiert, weil du die App verlassen hast oder etwas das Mikro übernommen hat. Deine bisherigen Worte sind gesichert.",
  },
```

### Fix 2: auto-pause on interruption + keep interim words

**`src/lib/speech.ts`**

1. Add an optional callback to `RecorderCallbacks`:
```ts
  /** The OS took the mic (call, Siri, alarm, headset gone). The screen should pause. */
  onInterrupted?: () => void;
```

2. In `rec.onend` (`speech.ts:160`), save the words still in flight *before* restarting:
```ts
    rec.onend = () => {
      // An interruption or an iOS utterance end can drop the phrase that was
      // still interim; the restarted engine's first result would overwrite it.
      const pending = this.interim.trim();
      if (pending) {
        this.segments.push({ text: pending, t: Math.round(performance.now() - this.startedAt) });
        this.interim = "";
        this.emit();
      }
      if (!this.running) return;
      // ...existing restart code unchanged...
    };
```

3. In `startLevelMeter()`, after `this.mediaStream = stream;` and after `this.audioCtx = ctx;`:
```ts
      const track = stream.getAudioTracks()[0];
      const interrupted = () => {
        if (this.running) this.cb.onInterrupted?.();
      };
      track?.addEventListener("mute", interrupted);   // call / Siri took the mic
      track?.addEventListener("ended", interrupted);  // headset gone, permission revoked
      // ...
      ctx.addEventListener("statechange", () => {
        // Safari reports "interrupted" for calls/alarms; "suspended" after a lock.
        if ((ctx.state as string) === "interrupted" || ctx.state === "suspended") interrupted();
      });
```

**`src/screens/Session.tsx`**

```ts
  // In the SpeechSession callbacks inside start():
      onInterrupted: () => interruptRef.current(),

  // Component body:
  const interruptRef = useRef(() => {});
  interruptRef.current = () => {
    if (!speechRef.current || finishingRef.current) return;
    persistDraft();           // fix 1: on disk first
    pause();                  // stopLeg() keeps pending interim text (speech.ts:323)
    setError("interrupted");  // add to the union; <Notice tone="warn">{t("takeInterrupted")}</Notice>
  };

  // Leaving the app pauses the take. visibilitychange ONLY, never blur:
  // Control Center / Notification Center must not pause (Test 9).
  useEffect(() => {
    if (phase !== "recording") return;
    const onVis = () => {
      if (document.visibilityState === "hidden") interruptRef.current();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase]);
```

Also change `start(true)` so it clears `"interrupted"`/`"restored"`: its first
line already does `setError(supported ? null : "unsupported")`. Good.

Because legs now end when the app hides, the lock/call time becomes
`pausedAfterMs` (counted as a pause, `legs.ts:55-60`), exactly the same rule as
a manual pause. That fixes the unfair WPM and the `performance.now()` sleep
gap (Test 20). If you'd rather **not** count interruption time at all, set
`pausedAfterMs: 0` for interrupted legs (say which you prefer).

### Fix 3: keep the screen on while recording

**New file `src/lib/useWakeLock.ts`**

```ts
import { useEffect } from "react";

/**
 * Keep the screen on while `active`. People speak hands-free for 45-120 s and
 * iOS auto-lock can be 30 s (forced in Low Power Mode). The browser releases
 * the lock whenever the page is hidden, so it is re-requested on return.
 * Works in Safari 16.4+, in Home Screen apps from iOS 18.4.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const s = await navigator.wakeLock.request("screen");
        if (cancelled) void s.release().catch(() => {});
        else sentinel = s;
      } catch {
        /* low battery, not visible, or unsupported: auto-lock just applies */
      }
    };
    const onVisible = () => document.visibilityState === "visible" && void acquire();

    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
```

In `Session.tsx`: `useWakeLock(phase === "recording");`. (The CSP and
`Permissions-Policy` in `vercel.json` already allow it, because `screen-wake-lock`
defaults to `self`.)

### Fix 5: coach request resilience

**`src/lib/feedback.ts`: one request per session, even across remounts**

```ts
const inflight = new Map<number, Promise<AiReport>>();

/** Leaving and re-entering Feedback must not pay for a second analysis. */
export function requestReportOnce(sessionId: number, req: CoachRequest): Promise<AiReport> {
  const existing = inflight.get(sessionId);
  if (existing) return existing;
  const p = requestReport(req).finally(() => inflight.delete(sessionId));
  inflight.set(sessionId, p);
  return p;
}
```

**`src/screens/Feedback.tsx`**

```ts
// in fetchReport: requestReport({...}) → requestReportOnce(s.id!, {...})

// (b) honest storage errors: wrap ONLY the writes
      try {
        await db.sessions.update(s.id!, { report, progress, scores: legacyScores });
      } catch (err) {
        console.error("Feedback: could not store the report", err);
        if (isAlive()) { setCoachError("storage"); setPhase("offline"); }
        inFlight.current = false;
        return;
      }
// …and in the card, show t("storageFull") when coachError === "storage".
//   storageFull: { en: "Your phone is out of space, so the report couldn't be saved. Free some space and tap Retry.",
//                  de: "Dein Handy hat keinen Speicher mehr, daher konnte der Bericht nicht gespeichert werden. Schaff etwas Platz und tippe auf Erneut versuchen." }

// (a) one automatic retry when the user comes back, or the network returns
  const autoRetried = useRef(false);
  useEffect(() => {
    if (phase !== "offline" || !session || autoRetried.current) return;
    if (coachError !== "network" && coachError !== "timeout") return;
    const retry = () => {
      if (document.visibilityState !== "visible" || autoRetried.current) return;
      autoRetried.current = true;
      void fetchReport(session);
    };
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, coachError, session]);
```

**(c) Mark unanalysed takes in history**: `src/screens/Progress.tsx:175`, next to the XP chip:

```tsx
{s.progress?.xpPending !== false && (
  <span className="text-warn"> · {t("notAnalysedYet")}</span>
)}
// notAnalysedYet: { en: "Tap to get coaching", de: "Tippen für dein Coaching" }
```

**(d) Don't reload mid-analysis** (`src/lib/appUpdate.ts`): add a second flag
`holdsNetworkWork` with the same `reloadPending` logic, and set it from
`Feedback` while `phase === "loading"`. Keep it separate from
`holdsUnsavedWork`, which also hides the tab bar.

### Tests to add (vitest, matching `tests/lib/*`)

- `tests/lib/draft.test.ts`: save → load round-trip, quota error swallowed, `resetAllData()` clears it, stale drafts refused for resume.
- `tests/lib/speech.test.ts`: `onend` with a pending interim adds a segment exactly once, and `snapshot()` doesn't stop the session.
- `tests/lib/feedback.test.ts`: two `requestReportOnce` calls for one id cause **one** `fetch`.

---

## 15-minute real-iPhone test script (covers all 25)

**Before you start (2 min, not counted):**
1. Open the production URL in Safari → Share → **Add to Home Screen**. Use that icon for everything below unless a step says "Safari tab".
2. Settings → Display & Brightness → **Auto-Lock: 30 seconds**.
3. Have nearby: **AirPods**, a **second phone** to call you, the Clock app with a **20 s timer** ready.
4. Record a quick throwaway take first so you have at least one finished session.

| Time | Steps | Tests | Pass looks like |
|---|---|---|---|
| 0:00 | Open the app. Check Today's challenge, word and streak are today's. Open `/session?kind=scenario&id=nope` and `/feedback/999999` in a Safari tab | 13, 25 | Today is current; both bad links show a clear "missing" card |
| 1:00 | Start the daily challenge. Put the phone down and speak **60 s without touching it** | 5, 7 | Screen **stays on** (today: it locks at 30 s → FAIL) |
| 2:00 | Still recording: pull down **Control Center** 5 s, close it. Then Notification Center | 9 | Still recording; words captured |
| 2:30 | Still recording: start the 20 s **timer** in Clock *before* the take, keep speaking until it rings, stop it, return | 8 | App is **Paused** with "your words are kept"; last sentence present (today: still "Recording", words missing) |
| 3:30 | Resume. Have the second phone **call you**, answer, talk 15 s, hang up, return | 1 | Paused; transcript intact; timer didn't count the call as speaking |
| 4:30 | Resume. **Press the side button** to lock, wait 20 s, unlock | 5, 20 | Paused; nothing lost; clock sane |
| 5:00 | Resume using AirPods (connect them first). Mid-sentence, **put both AirPods in the case** | 11 | Paused or still capturing via phone mic; no silent dead recording |
| 5:45 | Resume. Swipe up to the **app switcher**, look at the card; take a **screenshot** | 19, 24 | Card shows Paused screen (or the transcript; decision accepted); screenshot normal |
| 6:15 | From the app switcher, **swipe Fakundiae away**. Reopen it | 12, 2 | **"Unfinished take" banner** → Resume restores the words (today: everything gone → FAIL) |
| 7:00 | Resume, then tap **Finish**. As soon as "analysing" shows, **swipe home**, wait 30 s, return | 3, 22 | Report appears by itself, or one automatic retry; never a fake "offline" |
| 8:00 | Start a new scenario take. Turn **Wi-Fi off** (cellular on) and tap Finish | 14 | Report arrives over cellular |
| 8:45 | Turn on **Airplane Mode**, finish another short take → offline card. Turn Airplane Mode off | 14, 15 | The take is saved; the report arrives after reconnecting (after fix: by itself) |
| 9:30 | Open **Progress**: the history list. Tap an unanalysed take if any | 2 | Unanalysed takes are clearly marked and fetch coaching on tap |
| 10:00 | **Safari tab** (not the icon): start recording, speak, then **swipe from the left edge** (back) | 17 | Lands on the previous screen with the **banner**; Resume restores it (today: lost silently → FAIL) |
| 11:00 | Back in the Home Screen app: start recording, then have someone **text you** and tap the banner; return via the app switcher | 18 | Take still there (Paused) |
| 11:30 | Turn on **Low Power Mode**. Start recording, speak 40 s hands-free | 7 | Screen stays on; afterwards Settings → Battery shows nothing unusual for Fakundiae |
| 12:15 | **Silent switch on**, play music in another app, open Fakundiae and record 5 s | 16 | App makes no sound; music pauses only while recording |
| 12:45 | On the **smallest and largest iPhones** you can borrow: open a recording, check Pause/Discard/Finish clear the home bar; get a banner and tap Finish right after it leaves | 10 | All buttons visible and tappable |
| 13:30 | **iPad** (if you have one): Split View with Notes, record, drag the divider ⅓ → ½ → ⅔, then Slide Over | 23 | Layout adapts; transcript and timer continue |
| 14:15 | Ask me to deploy a trivial change while the app sits in the background; reopen | 22, 13 | History and settings still there; new version shows; no crash |
| 15:00 | N/A by design, confirm by looking: no login, no payments, no video | 4, 6, 21 | No login/2FA/Face ID/checkout/video screens exist |

Write down the time and step number of anything that fails and send it to me;
that's enough for me to reproduce it.

---

## Update 2026-12-04: fixes 1–5 shipped

Approved by Josh and implemented. Time away from the app counts as a pause, the same rule as tapping Pause.

| Fix | Where |
|---|---|
| 1. Draft saved continuously (≤ 1 s) and on hide/pagehide; "unfinished take" banner with Resume / Get feedback / Discard | `src/lib/draft.ts`, `src/lib/take.ts`, `src/components/DraftBanner.tsx`, `src/screens/Session.tsx` |
| 2. Auto-pause when the app is hidden or the mic is muted/ended/interrupted; interim words kept on `onend` | `src/lib/speech.ts`, `src/screens/Session.tsx` |
| 3. Screen Wake Lock while recording | `src/lib/useWakeLock.ts` |
| 4. Leaving the recorder by any route keeps the draft; only a confirmed discard drops it | `src/screens/Session.tsx`, `src/components/AppShell.tsx` |
| 5. One coach request per take, one automatic retry on return/online, honest "out of space" message, no app-update reload mid-analysis, unanalysed takes marked in history | `src/lib/feedback.ts`, `src/screens/Feedback.tsx`, `src/lib/appUpdate.ts`, `src/screens/Progress.tsx` |

Verified: 282 unit tests (16 new), lint and production build pass, plus a 12-step
headless-browser run of the real app (kill → banner → resume → finish; back
button mid-take; app hidden mid-take; confirmed discard).

## Update 2026-12-04 (later): remaining flaws fixed

| Flaw (test) | Fix | Where |
|---|---|---|
| Idle recorder kept yesterday's challenge past midnight (13) | Re-reads the daily pick on date change, only while idle, never mid-take | `src/screens/Session.tsx` |
| Safari-tab users can lose all history after 7 days away (13) | "Add to Home Screen" nudge on Today when there's history, no persistent storage and not installed; snoozes 14 days | `src/lib/install.ts`, `src/components/InstallNudge.tsx`, `src/screens/Today.tsx` |
| Streak shimmer looped forever on every screen (7) | Two passes, then rests on gold | `src/styles/theme.css` |
| Saved leg length could shrink while the phone slept (20) | Wall clock used when it runs > 5 s ahead of the monotonic clock | `src/lib/speech.ts` |
| Newer schema in another tab left saves failing forever (22) | Reload at once; the take survives as a draft | `src/lib/db.ts` |
| Kill between report write and XP recompute left XP stale (2) | One IndexedDB transaction for both | `src/screens/Feedback.tsx` |
| "Out of space" retry paid for a second analysis (15) | The undelivered report is kept and only the write is retried | `src/screens/Feedback.tsx` |

Verified: 288 unit tests (6 new), lint and production build, the 12 earlier
browser checks plus 7 new ones (midnight refresh while idle and not mid-take,
nudge shown/hidden/snoozed, finite shimmer).

What's left can only be confirmed on a real phone: the NEEDS DEVICE TEST items
(Control Center, iPad Split View, Android notification links) and the
device-only behaviour behind the fixes (calls, Siri, AirPods, Low Power Mode,
wake lock). Run the 15-minute script above.
