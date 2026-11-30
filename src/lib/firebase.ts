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

// Initialize Firebase App strictly for Authentication (never Firestore or Firebase Storage)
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
 * Retrieve a fresh Firebase ID Token (JWT) for authenticating backend requests to Cloudflare D1 / R2.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    const user = auth.currentUser;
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
  updateProfile,
  onFirebaseAuthChanged
};

export type { FirebaseUser };
