import { initializeApp, getApps, setLogLevel as setAppLogLevel } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged as onFirebaseAuthChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  User as FirebaseUser
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Advertisement } from '../types';

// Silence Firebase internal SDK logs completely
try {
  setAppLogLevel('silent');
} catch {}

// Initialize Firebase App
const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// Prioritize localStorage/session persistence ahead of IndexedDB so mobile browsers,
// embedded iframes, and locked tabs do not hit DB_TIMEOUT (auth/internal-error).
let usedGetAuthFallback = false;
export const auth = (() => {
  if (typeof window === 'undefined') return getAuth(app);
  try {
    return initializeAuth(app, {
      persistence: [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    usedGetAuthFallback = true;
    return getAuth(app);
  }
})();

let authPersistencePromise: Promise<void> | null = null;

export function ensureAuthPersistence(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!authPersistencePromise) {
    authPersistencePromise = (async () => {
      const authWithReady = auth as typeof auth & { authStateReady?: () => Promise<void> };
      if (typeof authWithReady.authStateReady === 'function') {
        await authWithReady.authStateReady().catch(() => {});
      }
      if (usedGetAuthFallback) {
        try {
          await setPersistence(auth, browserLocalPersistence);
        } catch {
          await setPersistence(auth, browserSessionPersistence);
        }
      }
    })().catch((error) => {
      authPersistencePromise = null;
      throw error;
    });
  }
  return authPersistencePromise;
}

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

function isJwtTokenUnexpired(token: string, minRemainingMs = 5000): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = (4 - (b64.length % 4)) % 4;
    const json = JSON.parse(atob(b64 + '='.repeat(pad))) as { exp?: number };
    return typeof json.exp === 'number' && Number.isFinite(json.exp) && json.exp * 1000 > Date.now() + minRemainingMs;
  } catch {
    return false;
  }
}

async function withTokenTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Token request timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Wait for Firebase Auth persistence hydration before checking auth.currentUser.
 */
export async function waitForFirebaseAuthReady(timeoutMs = 5000): Promise<FirebaseUser | null> {
  if (auth.currentUser) return auth.currentUser;
  try {
    await Promise.race([
      ensureAuthPersistence(),
      new Promise<void>((resolve) => setTimeout(resolve, Math.min(1500, timeoutMs))),
    ]);
  } catch {}
  if (auth.currentUser) return auth.currentUser;
  try {
    const authWithReady = auth as typeof auth & { authStateReady?: () => Promise<void> };
    if (typeof authWithReady.authStateReady === 'function') {
      await Promise.race([
        authWithReady.authStateReady(),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
      if (auth.currentUser) return auth.currentUser;
    }
  } catch {}
  return await new Promise<FirebaseUser | null>((resolve) => {
    let settled = false;
    const finish = (u: FirebaseUser | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { unsubscribe(); } catch {}
      resolve(u);
    };
    const timer = setTimeout(() => finish(auth.currentUser), timeoutMs);
    const unsubscribe = onFirebaseAuthChanged(
      auth,
      (u) => finish(u),
      () => finish(auth.currentUser)
    );
  });
}

/**
 * Retrieve a fresh Firebase ID Token (JWT) for authenticating backend requests to Cloudflare D1 / R2.
 * Retries transient mobile network failures and falls back to an unexpired cached token if forced refresh fails.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    const user = auth.currentUser || (await waitForFirebaseAuthReady(6000));
    if (!user) return null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const token = await withTokenTimeout(user.getIdToken(forceRefresh), 5000);
        if (token) return token;
      } catch {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
    }

    if (forceRefresh) {
      try {
        const cached = await withTokenTimeout(user.getIdToken(false), 2500);
        if (cached && isJwtTokenUnexpired(cached, 5000)) {
          return cached;
        }
      } catch {}
    }

    return null;
  } catch {
    return null;
  }
}

export function isLegitimateListing(listing: Partial<Advertisement> | null | undefined): boolean {
  if (!listing) return false;
  if (listing.status === 'awaiting_payment') return false;
  const feePaid = Number(listing.feePaidUgx || 0);
  return feePaid > 0 || listing.isFreeListing === true || listing.paymentProvider === 'free_posting';
}

export {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  reauthenticateWithPopup,
  firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onFirebaseAuthChanged
};

export type { FirebaseUser };
