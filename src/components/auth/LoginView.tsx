"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  getRedirectResult,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/auth/firebase-client";
import { EMULATOR_EMAIL, USE_EMULATORS } from "@/lib/emulator";

/** iPhone, iPad (iPadOS says "Macintosh") or the home-screen app. */
function prefersRedirect(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || standalone;
}

function errorCode(err: unknown): string {
  return err !== null && typeof err === "object" && "code" in err
    ? String((err as { code: unknown }).code)
    : "";
}

function signInMessage(err: unknown): string {
  const code = errorCode(err);
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The sign-in window closed. Please try again.";
    case "auth/network-request-failed":
      return "No network connection. Check your connection and try again.";
    case "auth/unauthorized-domain":
      return `This host is not allowed for Firebase Auth (${host}). In Firebase Console → Authentication → Settings → Authorized domains, add your production host (e.g. ${host}) and redeploy if needed.`;
    default:
      return err instanceof Error ? err.message : "Sign-in failed.";
  }
}

// Set right before a redirect sign-in and cleared once its result is in, so
// the login page skips getRedirectResult (and the iframe it loads) otherwise.
const REDIRECT_FLAG = "noda.authRedirect";

function hasRedirectFlag(): boolean {
  try {
    return sessionStorage.getItem(REDIRECT_FLAG) === "1";
  } catch {
    return true; // no storage: check, as before
  }
}

function clearRedirectFlag() {
  try {
    sessionStorage.removeItem(REDIRECT_FLAG);
  } catch {
    // No storage: nothing to clear.
  }
}

async function redirectSignIn(auth: Auth, provider: GoogleAuthProvider) {
  try {
    sessionStorage.setItem(REDIRECT_FLAG, "1");
  } catch {
    // No storage: hasRedirectFlag already returns true.
  }
  try {
    await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
  } catch (err) {
    clearRedirectFlag();
    throw err;
  }
}

type LoginViewProps = {
  appName: string;
  subtitle?: string;
};

export function LoginView({ appName, subtitle }: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Back from a redirect sign-in: success goes through onAuthStateChanged in
  // app/page.tsx, only errors need showing here.
  useEffect(() => {
    // Only after our own redirect: the resolver loads the Google sign-in iframe.
    if (!hasRedirectFlag()) return;
    setLoading(true);
    getRedirectResult(getFirebaseAuth(), browserPopupRedirectResolver)
      .catch((err) => {
        console.warn("[auth] redirect result failed", err);
        setError(signInMessage(err));
      })
      .finally(() => {
        clearRedirectFlag();
        setLoading(false);
      });
  }, []);

  const onGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    const auth = getFirebaseAuth();
    // Emulator: sign in at once with a fake Google token (the emulator accepts
    // unsigned JSON). No popup, no real account.
    if (USE_EMULATORS) {
      try {
        const token = JSON.stringify({ sub: "dev-noda", email: EMULATOR_EMAIL, email_verified: true });
        await signInWithCredential(auth, GoogleAuthProvider.credential(token));
      } catch (err) {
        setError(signInMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    // Redirect only works when the auth handler is on this same domain
    // (see vercel.json); otherwise Safari loses the result.
    const sameDomainHandler = auth.config.authDomain === window.location.host;
    try {
      if (sameDomainHandler && prefersRedirect()) {
        await redirectSignIn(auth, provider);
        return; // the page navigates away
      }
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (err) {
      if (sameDomainHandler && errorCode(err) === "auth/popup-blocked") {
        try {
          await redirectSignIn(auth, provider);
          return;
        } catch (redirectErr) {
          setError(signInMessage(redirectErr));
        }
      } else {
        setError(signInMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  // Same login screen as every ws/app app (after hodi): icon, name, one short
  // line, one outlined "Continue with Google" button. No Google logo.
  // gray-100 is ink and gray-800 the hairline in both themes (globals.css).
  return (
    <main
      className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center gap-8 px-5 pb-[12dvh] text-center"
      style={{ backgroundColor: "var(--background)" }}
    >
      <div className="flex flex-col items-center gap-4">
        <Image src="/branding/noda-icon.svg" alt="" width={40} height={40} />
        <div>
          <h1 className="text-xl font-medium tracking-tight text-gray-100">{appName}</h1>
          {subtitle ? <p className="mt-1 text-sm text-gray-500">{subtitle}</p> : null}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void onGoogleSignIn()}
        disabled={loading}
        className="w-full max-w-xs rounded-full border border-gray-800 px-4 py-3 text-sm text-gray-100 transition-colors hover:bg-gray-100/[0.06] disabled:opacity-40"
      >
        {loading ? "Signing in…" : "Continue with Google"}
      </button>

      {error ? (
        <p role="alert" className="max-w-xs text-sm text-gray-400">
          {error}
        </p>
      ) : null}
    </main>
  );
}
