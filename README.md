# noda

Practice English listening, speaking, and writing in one simple web app.

Just listening to videos rarely helps you speak faster at work. `noda` turns real audio, video, or YouTube clips into short exercises. You practice line by line, role-play real work talks, write short messages, and review what you missed.

![Talk feedback in noda](docs/screenshots/talk.png)
*Talk: answer out loud in a work role-play, then see your mistakes, the correct version, and a more natural one.*

| | |
|---|---|
| ![Shadowing pattern with stress and linked sounds](docs/screenshots/sounds.png) **Stress and linked sounds** | ![Speaking check with a score and what to fix next](docs/screenshots/speaking.png) **Speaking score & what to fix** |
| ![Dictation line by line](docs/screenshots/dictation.png) **Dictation, letter by letter** | ![Writing task with one sentence to fix](docs/screenshots/write.png) **Fix your own sentences first** |

## How It Works

```mermaid
flowchart LR
  A["1. Open a lesson"] --> B["2. Listen, speak, or write"]
  B --> C["3. Check + AI feedback"]
  C --> D["4. Review weak spots"]
```

Code checks timing, spelling, and review dates. Gemini explains sounds, gives speaking feedback, and checks writing.

## What's Inside

- **Listen, shadow & dictate:** upload audio/video with `.srt` subtitles or use YouTube videos with English captions, then practice line by line.
- **Speak (Talk):** learn useful phrases first, then role-play B1-C1 work and daily talks. Includes quick speaking drills and Anki export.
- **Write:** practice real work messages with step-by-step help, `[Vietnamese]` placeholders for unknown words, and self-checks before seeing answers.
- **Today & Review:** opens on the skill you practiced least this week and brings back missed lines, saved words, and common mistakes.

## Quick Start

Needs Node.js 20+ and Java 21 (AI features need Cloud Functions with your own `GEMINI_API_KEY`):

```bash
npm install

# Terminal 1: local Auth + Firestore + Storage emulators
PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH npm run emu

# Terminal 2: run the app with emulators
npm run dev:emu
```

Open `http://localhost:3000`, sign in as `dev@noda.test`, and run `npm run seed` for sample folders. Or run `npm run dev:e2e` (port 3010) to view the UI without Firebase. Tests: `npm run check` and `npm run test:dictation`.

## Security & Scope

- **One-user rules:** built as a static site, so `firestore.rules` and `storage.rules` block everyone except the owner's account.
- **Safe AI key:** AI runs in Cloud Functions using Secret Manager (`GEMINI_API_KEY`). Local E2E and emulator modes are turned off in production builds.
- **Stack & docs:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Firebase, Gemini. More details in [`docs/technical-guide.md`](docs/technical-guide.md). [MIT License](LICENSE).
