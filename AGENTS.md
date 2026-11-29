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
