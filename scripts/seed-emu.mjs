// ---------------------------------------------------------------------------
// noda - Seed sample sidebar folders in the EMULATOR (never the real project)
//
//   npm run seed     (after one sign-in with npm run dev:emu)
//
// Finds the fake account's uid in the Auth emulator, then writes over REST
// with "Bearer owner" (emulator only, skips the rules). Lessons need a media
// file, so add those in the app.
// ---------------------------------------------------------------------------

const PROJECT = "demo-noda";
const EMAIL = "dev@noda.test";
const AUTH = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}`;
const DB = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: "Bearer owner", "Content-Type": "application/json" };

async function findUid() {
  const res = await fetch(`${AUTH}/accounts:lookup`, {
    method: "POST",
    headers: OWNER,
    body: JSON.stringify({ email: [EMAIL] }),
  });
  if (!res.ok) throw new Error(`Auth emulator: ${res.status}. Is npm run emu running?`);
  const uid = (await res.json()).users?.[0]?.localId;
  if (!uid) throw new Error(`No ${EMAIL} yet. Sign in once with npm run dev:emu, then rerun.`);
  return uid;
}

function value(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === "number") return { integerValue: String(v) };
  return { stringValue: String(v) };
}
async function put(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)]));
  const res = await fetch(`${DB}/${path}`, { method: "PATCH", headers: OWNER, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
}

const uid = await findUid();
const now = Date.now();
const FOLDERS = [
  ["seed-en", "Podcasts", "en"],
  ["seed-de", "Deutsch", "de"],
];
for (const [i, [id, name, language]] of FOLDERS.entries()) {
  await put(`users/${uid}/sidebarFolders/${id}`, {
    id, name, kind: "audio", language, parentId: null, sortKey: i + 1, createdAt: now, updatedAt: now,
  });
}
console.log(`Seeded ${FOLDERS.length} folders for ${uid}.`);
