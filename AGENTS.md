# Agent instructions (noda)

Workspace rules in `../AGENTS.md` also apply (small files, English in code, no em dash, no co-author, minimal UI copy).

## Git commits

Follow `.cursor/rules/git-commits.mdc` - loaded automatically in this workspace.

Format: `<type>(<scope>): <summary>`

Commit only. Do not push unless explicitly asked.

## Code layout: keep files small
- Data access goes through `@/lib/db` (`src/lib/db/`); page state goes in hooks in
  `src/hooks/`; pure rules in `src/lib/` (tests in `src/**/*.test.ts`).

## UI copy: as little as possible
- In-app guide pages are the exception to minimal UI copy (`src/app/guide/page.tsx`, linked at the bottom of the sidebar). Update it with every feature change.

## Map
- Constants & DB id: `src/constants/index.tsx`, `src/lib/firebase-db-id.ts` (parity-tested against `functions/src/` in `src/lib/functions-parity.test.ts`).
- Data & Talk modules: `src/lib/db/`, `src/lib/talk/`, hooks in `src/hooks/`.
- Screens: `src/app/{page,talk,speaking,mistakes,review,guide}/page.tsx`.
- Cloud Functions (shadowing, speaking check, talk, word card, translate): `functions/src/` and pure helpers in `functions/src/lib/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
