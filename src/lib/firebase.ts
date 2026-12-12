import { initializeApp, getApps, setLogLevel as setAppLogLevel } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged as onFirebaseAuthChanged,
  setPersistence,
  browserLocalPersistence,
  indexedDBLocalPersistence,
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

export const auth = getAuth(app);
// Explicitly enforce local persistence so logged-in users remain signed in across reloads, tabs, and devices
export async function ensureAuthPersistence(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await Promise.race([
      setPersistence(auth, browserLocalPersistence).catch(() =>
        setPersistence(auth, indexedDBLocalPersistence)
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 1200))
    ]);
  } catch {
    // Silent failover if browser storage is restricted
  }
}
void ensureAuthPersistence();

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Wait for Firebase Auth persistence hydration before checking auth.currentUser.
 */
export async function waitForFirebaseAuthReady(timeoutMs = 5000): Promise<FirebaseUser | null> {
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
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    const user = auth.currentUser || (await waitForFirebaseAuthReady());
    if (!user) return null;
    const token = await user.getIdToken(forceRefresh);
    return token || null;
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
  firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onFirebaseAuthChanged
};

export type { FirebaseUser };
