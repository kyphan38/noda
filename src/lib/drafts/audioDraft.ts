// A recording kept in IndexedDB until its check succeeds, so a dropped
// connection or a closed tab does not mean saying it again.

const DB_NAME = 'noda-drafts';
const STORE = 'audio';
const MAX_AGE_MS = 2 * 86_400_000;

type Row = { blob: Blob; savedAt: number };

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveAudioDraft(key: string, blob: Blob): Promise<void> {
  await run('readwrite', (s) => s.put({ blob, savedAt: Date.now() } satisfies Row, key));
}

export async function loadAudioDraft(key: string): Promise<Blob | null> {
  const row = (await run<Row | undefined>('readonly', (s) => s.get(key))) ?? null;
  if (!row) return null;
  if (Date.now() - row.savedAt > MAX_AGE_MS) {
    await clearAudioDraft(key);
    return null;
  }
  return row.blob;
}

export async function clearAudioDraft(key: string): Promise<void> {
  await run('readwrite', (s) => s.delete(key));
}
