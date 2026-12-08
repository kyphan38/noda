"use client";

import { FirebaseApp, FirebaseOptions, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, onAuthStateChanged } from "firebase/auth";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { FirebaseStorage, getStorage } from "firebase/storage";
import { Functions, getFunctions } from "firebase/functions";

import { markAuthKnown } from "@/lib/auth/uid-hint";
import { DB_ID } from "@/lib/firebase-db-id";

/**
 * On the real domain, authDomain is the app's own host (vercel.json proxies
 * /__/auth/* to firebaseapp.com). With firebaseapp.com, Safari on iPhone and
 * iPad blocks its storage as third-party, so Google sign-in never reports back
 * (auth/popup-closed-by-user). localhost and *.vercel.app previews keep
 * firebaseapp.com: they have no redirect URI in the Google OAuth client.
 */
function resolveAuthDomain(fallback: string | undefined): string | undefined {
  if (typeof window === "undefined") return fallback;
  const { protocol, host, hostname } = window.location;
  if (protocol !== "https:" || hostname.endsWith(".vercel.app")) return fallback;
  return host;
}

function readFirebaseConfig(): FirebaseOptions {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = resolveAuthDomain(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim());
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim();
  const messagingSenderId = process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error(
      "Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID.",
    );
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    messagingSenderId,
    storageBucket,
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedFirestore: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;
let cachedFunctions: Functions | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  const config = readFirebaseConfig();
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  cachedAuth = getAuth(getFirebaseApp());
  // From auth's first answer on, data access stops using last session's uid.
  if (typeof window !== "undefined") onAuthStateChanged(cachedAuth, markAuthKnown);
  return cachedAuth;
}

export function getFirebaseFirestore(): Firestore {
  if (cachedFirestore) return cachedFirestore;
  // Named database (not `(default)`) - see `lib/firebase-db-id.ts`. Offline
  // cache is keyed by database id, so switching ids starts from an empty
  // cache and refetches from the network on first load.
  const app = getFirebaseApp();
  if (typeof window === "undefined") {
    cachedFirestore = getFirestore(app, DB_ID);
    return cachedFirestore;
  }
  try {
    // Offline cache shared by every open tab.
    cachedFirestore = initializeFirestore(
      app,
      { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
      DB_ID,
    );
  } catch (err) {
    // Safari private mode blocks IndexedDB: in-memory cache.
    console.warn("[firebase] persistent cache unavailable, using memory cache", err);
    try {
      cachedFirestore = initializeFirestore(app, { localCache: memoryLocalCache() }, DB_ID);
    } catch {
      cachedFirestore = getFirestore(app, DB_ID);
    }
  }
  return cachedFirestore;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (cachedStorage) return cachedStorage;
  cachedStorage = getStorage(getFirebaseApp());
  return cachedStorage;
}

/**
 * Cloud Functions region. Must match the `region` option on every function in
 * `functions/src/` - a mismatch is silent at build time and only surfaces as a
 * 404/CORS failure when the callable is invoked, so change both together.
 *
 * `asia-southeast1` matches the Firestore and Storage location, so a call no
 * longer round-trips to Iowa. (It defaulted to `us-central1` before noda moved
 * to its own project.)
 */
const FUNCTIONS_REGION = "asia-southeast1";

export function getFirebaseFunctions(): Functions {
  if (cachedFunctions) return cachedFunctions;
  cachedFunctions = getFunctions(getFirebaseApp(), FUNCTIONS_REGION);
  return cachedFunctions;
}
