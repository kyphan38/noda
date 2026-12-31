# noda Technical Guide

Operational, architecture, security, and motion notes for contributors working in `noda`. For the product overview and Quick Start, see [`../README.md`](../README.md).

## Related docs in this repo

- [`src/app/guide/page.tsx`](../src/app/guide/page.tsx) - in-app user guide (keep updated when features change).
- [`PLAN-project-split.md`](../PLAN-project-split.md) - migration to a dedicated Firebase project and `(default)` Firestore database.
- [`PLAN-youtube.md`](../PLAN-youtube.md) - YouTube lesson verification, subtitle rules, and player adapter design.
- [`PLAN-motion.md`](../PLAN-motion.md) - motion system spec and interaction details.
- [`PLAN-talk.md`](../PLAN-talk.md), [`PLAN-write.md`](../PLAN-write.md), [`PLAN-words.md`](../PLAN-words.md), [`PLAN-translate.md`](../PLAN-translate.md) - feature designs.
- [`firestore.rules`](../firestore.rules) and [`storage.rules`](../storage.rules) - authoritative access control rules.

## Routing map

The Next.js App Router (`output: "export"`, `trailingSlash: true`) lives in `src/app/`:

| Route | Purpose |
|---|---|
| `/` | Lesson workspace (Listen, Shadowing, Dictation) and library (`?view=listen`); bare `/` redirects to `/today/` |
| `/today` | Daily home: least-practiced skill, streak, weekly dots across Listen, Speak, Write, and Review |
| `/talk` | Speak hub: preset and custom topics, phrase sets, Learn flow, Talk role-play, and drills |
| `/write` | Write hub: 12 life and work categories, drafts, scaffolding levels, and finished pieces |
| `/review` | Daily review queue (missed dictation lines, kept words, mistake warm-ups) |
| `/mistakes` | Speaking and writing mistake bank plus missed dictation lines by lesson |
| `/words` | Kept vocabulary review (Remember, Decide, Use, Bring back) |
| `/speaking` | Lesson speaking checks and attempt history |
| `/progress` | Speaking score trend, sound habits, mispronounced words, and weekly talk stats |
| `/phrases` | Saved phrases from Speak |
| `/guide` | In-app plain-English Guide |

## Environment variables

Create `.env.local` from `.env.example` and configure:

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (required for uploaded lesson media, Time Capsule audio, and background music)
- `NEXT_PUBLIC_ALLOWED_USER_UID` (recommended) or `NEXT_PUBLIC_ALLOWED_EMAIL`
- `BASE_PATH` (optional, when deploying under a subpath such as GitHub Pages)

Because `noda` builds as a static export (`output: "export"`), `NEXT_PUBLIC_*` values are baked in at build time. Changing any variable in your hosting dashboard requires a rebuild and redeploy.

## Firebase project and deployment

`noda` uses its own dedicated Firebase project with the `(default)` Firestore database, its own Cloud Storage bucket, and Cloud Functions deployed in `asia-southeast1` (matching Firestore and Storage to avoid cross-region round-trips).

Two files hardcode the database id because `functions/` is a separate package and cannot import from `src/`:

- `src/lib/firebase-db-id.ts`
- `functions/src/analyzeShadowingPattern.ts`

Keep both strings in sync (verified by `src/lib/functions-parity.test.ts`). Likewise, keep `FUNCTIONS_REGION` in `src/lib/auth/firebase-client.ts` matched with every function's `region` option in `functions/src/`.

### Hosting and Google sign-in

The static export deploys to Vercel. Every hostname that serves the app must be added under **Firebase Console -> Authentication -> Settings -> Authorized domains**, otherwise Google sign-in fails with `auth/unauthorized-domain`.

In `next.config.ts`, `skipTrailingSlashRedirect: true` prevents Next.js from redirecting `/__/auth/handler` to `/__/auth/handler/` before hosting proxies run. On the production domain, `resolveAuthDomain` in `src/lib/auth/firebase-client.ts` sets `authDomain` to the app's own host so Safari on iOS and iPadOS does not block Firebase's third-party storage during sign-in; `localhost` and `*.vercel.app` previews keep the configured `firebaseapp.com` domain.

### Cloud Functions

Deploy functions separately from the static frontend:

```bash
npx firebase deploy --only functions
```

Required secrets on the Firebase project (set via `npx firebase functions:secrets:set <NAME>`):

- `GEMINI_API_KEY`
- `ALLOWED_USER_UID`

Exported callables and triggers in `functions/src/index.ts`:

- **Listen and shadowing:** `analyzeShadowingPattern`, `assessSpeaking`, `defineWord`, `translateSentences`, `suggestLessonNames`, `onLessonDeleted`
- **Speak (Talk):** `talkTopic`, `talkTurn`, `talkWrap`, `talkHint`, `talkSpeech`, `talkSpeak`
- **Write and Words:** `writeCheck`, `writeFix`, `wordSet`, `wordUse`

## Local emulator and E2E mode

- **Emulator mode (`src/lib/emulator.ts`):** run `npm run emu` (Auth, Firestore, and Storage on project `demo-noda`, ports `9099`, `8080`, `9199`, data saved in `.emulator-data`, requires Java 21) and `npm run dev:emu`. Click **Continue with Google** to sign in as `dev@noda.test`. AI calls require the Functions emulator, which `npm run emu` does not start. The switch requires `NEXT_PUBLIC_USE_EMULATORS=1`, `NODE_ENV !== "production"`, and no `VERCEL` env var, so it is compiled out of production builds.
- **E2E mode (`NEXT_PUBLIC_E2E_MODE=true`):** `npm run dev:e2e` (port 3010) skips Firebase sign-in with no database. `useLessonNavigation` loads a lesson from `localStorage.__e2e_lesson__`, `src/lib/talk/store.ts` switches to an in-memory Talk store with a sample topic, and `src/lib/write/local.ts` merges drafts from `localStorage` keys prefixed with `noda.write.`. Disabled in production builds.

## Security model

- Client-side Firebase Auth gating (`src/hooks/useAuthGate.ts`) checks `NEXT_PUBLIC_ALLOWED_USER_UID` or `NEXT_PUBLIC_ALLOWED_EMAIL`. Other accounts get in only with a `members/{email}` doc in Firestore (`src/lib/db/members.ts`).
- Because `noda` uses static export (`output: "export"`), there is no Next.js server middleware enforcing auth on HTML routes.
- **Authoritative enforcement** lives in [`firestore.rules`](../firestore.rules) and [`storage.rules`](../storage.rules):
  - Access requires a verified Google account that is the owner's or has a `members/{email}` doc, and `request.auth.uid == userId` under `users/{userId}/...`. The functions check the same doc (`functions/src/lib/member.ts`). To add a person, create an empty doc in `members` in the Firebase console, with their lowercase Google email as the id; delete it to remove them.
  - Server-only collections (`shadowingAnalysis`, `translations`, `speakingAttempts`, `words`) and protected fields (`writings` check fields, `vocab.set`) reject direct client writes. `talkTopics` rejects client creates.
  - Storage enforces size and MIME limits: lesson media under 200 MB (`audio/*` or `video/mp4|webm|quicktime`), Time Capsule clips under 10 MB (`audio/*`), and user background music under 30 MB (`audio/*`). Default background music under `defaults/bgm/` is read-only from the app.
  - `aiUsage/{month}` is Admin SDK only; all unmatched paths default to deny.
- After deploying rules, confirm once in **Firebase Console -> Firestore -> Rules -> Rules Playground** that reading another `userId` is denied.

## YouTube lessons

Plan and test results live in [`PLAN-youtube.md`](../PLAN-youtube.md).

- New lesson -> paste a YouTube link. The modal checks in the browser that the video has channel-uploaded English subtitles (auto captions do not count). YouTube blocks this check from Cloud Functions.
- Drop the matching `.srt` file (from the local `yt-dlp` script). Its duration must fit the video's length, and a `yt-dlp` filename must carry the same video id.
- The lesson stores `source: 'youtube'` and `youtubeVideoId`. Nothing is uploaded to Cloud Storage; lessons without `source` are uploads.
- Playback uses `YouTubeStage` (embedded player, always visible, no YouTube controls or subtitles) and `src/lib/youtubeMediaAdapter.ts`, which presents a media-element interface to the playback loop.
- Shadowing analysis sends `youtubeVideoId` instead of `mediaStoragePath`; Gemini reads the sentence time range directly from YouTube.
- A removed, private, or non-embeddable video shows an error on the player while keeping the transcript and progress intact. If the player script cannot load offline, it retries when the browser comes back online.

## Motion system

Motion uses short opacity and transform transitions only, matching `ws/app/DESIGN.md` ("Motion"). Shared classes live in `src/app/motion.css` (`fade-in`, `fade-out`, `rise`, `pop`, `breathe`, and `is-leaving` for modals and toasts) using `--ease-soft`. The `@media (prefers-reduced-motion: reduce)` block at the end turns all animations and transitions off.

- `src/lib/motion.ts` (`reducedMotion`) is unit-tested in Vitest; `src/hooks/usePresence.ts` keeps elements mounted while exiting.
- Mode content fades in over 240ms and modals over 180-220ms. Loading skeletons are still gray blocks that `breathe` rather than shimmer.
- `ToastLayer` keeps the last toast mounted for 200ms after closing so it slides out; a leaving toast has no timer and ignores taps.
- Modals use `ModalShell`: backdrop click and `Esc` play a 200ms exit before calling `onClose`; buttons inside close immediately. `NewLessonModal` disables backdrop close so a stray click cannot drop picked files.
- Mode tabs share a sliding pill (`useIndicator`, `.mode-tab-pill`): initial placement and resizes jump, while mode changes slide.
- Mobile sidebar supports swipe-left to close (`useDrawerSwipe`, touch and pen only, axis locks after 8px so the lesson list still scrolls). The close button and dim layer remain available.
- Dictation feedback is CSS-only with no timer or per-key state. Only characters added since the last render animate (`prevLen` in `DictationControls`): a right letter fades in (`char-in`, opacity only) and a wrong letter shakes once (`char-wrong`). Backspace and opening a half-typed line animate nothing. Each state uses its own React `key` so a new span mounts when a star becomes a letter. The caret stays steady while typing and breathes after 1.2s of inactivity (`.dictation-caret`).
- A line completed while on screen fades its full text in and pops its done icon (`justDone` in `TranscriptSentence`). Lessons opened with completed lines render them still.
- Progress bars in the sidebar and list use `scaleX` and fill over 600ms when a sentence finishes, starting at their current value so loading a list does not animate. The lesson-complete check pops only when completed while on screen.
- The "Lesson complete" modal pops its icon after the panel and radiates one thin ring (`ring-out`). Play/Pause pops the new icon only when playback state changes.
- The shadowing-pattern dock rises in when opened (once per sentence), and the analysis result fades in on arrival.
- Tab navigation uses View Transitions (`:root[data-vt='tab']`) so the new page fades in over 180ms while the tab bar and rail stay still.
