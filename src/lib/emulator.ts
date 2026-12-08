// ============================================================
// noda - Local emulator mode (npm run emu + npm run dev:emu)
//
// Auth, Firestore and Storage run on this machine with the fake project
// 'demo-noda': no real Google account, no real data. The emulator accepts
// unsigned tokens, so this must never be on in a production build or on Vercel.
// ============================================================

// NODE_ENV is the real guard: `next build` inlines "production", so this is
// false in every deployed bundle. VERCEL also blocks it on Vercel servers.
export const USE_EMULATORS =
  process.env.NEXT_PUBLIC_USE_EMULATORS === "1" &&
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL;

export const EMULATOR_PROJECT_ID = "demo-noda";

/** The fake account. Keep in sync with scripts/emu-rules.mjs and dev:emu in package.json. */
export const EMULATOR_EMAIL = "dev@noda.test";
