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
import {
  getFirestore,
  doc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  setDoc,
  updateDoc,
  getDocFromServer,
  serverTimestamp
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Advertisement, User } from '../types';
import { isAllowedGmailEmail } from './sanitize';

// Silence Firebase internal SDK logs completely
try {
  setAppLogLevel('silent');
} catch {}

// Initialize Firebase App
const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  void testConnection();
}

export interface UserEnforcementSnapshot {
  userId: string;
  accountStatus: 'pending_onboarding' | 'active' | 'suspended' | 'banned';
  suspensionReason?: string;
  canAppeal: boolean;
  canPostAds: boolean;
  canMessage: boolean;
  canPostWanted: boolean;
  canContactSellers: boolean;
  appealStatus: 'none' | 'pending' | 'approved' | 'rejected';
  appealMessage?: string;
  appealDecisionNote?: string;
  updatedAt?: any;
}

const VALID_ENFORCEMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function subscribeUserEnforcement(
  userId: string,
  onChange: (snapshot: UserEnforcementSnapshot | null) => void
): () => void {
  const uid = (userId || '').trim();
  const activeFbUser = auth.currentUser;
  if (
    !uid ||
    !VALID_ENFORCEMENT_ID_REGEX.test(uid) ||
    !activeFbUser ||
    activeFbUser.uid !== uid ||
    !isAllowedGmailEmail(activeFbUser.email)
  ) {
    return () => {};
  }

  const path = `user_enforcement/${uid}`;
  const docRef = doc(db, 'user_enforcement', uid);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data() as UserEnforcementSnapshot;
      onChange(data);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Error already logged cleanly as structured FirestoreErrorInfo without crashing UI listeners
      }
    }
  );
}

export async function syncUserEnforcementDoc(userId: string, source: Partial<User>): Promise<void> {
  const uid = (userId || '').trim();
  if (!uid || !VALID_ENFORCEMENT_ID_REGEX.test(uid)) return;
  const activeFbUser = auth.currentUser;
  if (
    !activeFbUser ||
    !activeFbUser.emailVerified ||
    (activeFbUser.email || '').trim().toLowerCase() !== 'saviorquest3@gmail.com'
  ) {
    return;
  }

  const accountStatus: UserEnforcementSnapshot['accountStatus'] =
    source.accountStatus === 'banned' ||
    source.accountStatus === 'suspended' ||
    source.accountStatus === 'pending_onboarding'
      ? source.accountStatus
      : 'active';

  const appealStatus: UserEnforcementSnapshot['appealStatus'] =
    source.appealStatus === 'pending' ||
    source.appealStatus === 'approved' ||
    source.appealStatus === 'rejected'
      ? source.appealStatus
      : 'none';

  const payload: Record<string, any> = {
    userId: uid,
    accountStatus,
    canAppeal: source.canAppeal !== false,
    canPostAds: source.permissions?.canPostAds !== false,
    canMessage: source.permissions?.canMessage !== false,
    canPostWanted: source.permissions?.canPostWanted !== false,
    canContactSellers: source.permissions?.canContactSellers !== false,
    appealStatus,
    suspensionReason:
      typeof source.suspensionReason === 'string' ? source.suspensionReason.trim().slice(0, 300) : '',
    appealMessage:
      typeof source.appealMessage === 'string' ? source.appealMessage.trim().slice(0, 1500) : '',
    appealDecisionNote:
      typeof source.appealDecisionNote === 'string' ? source.appealDecisionNote.trim().slice(0, 400) : '',
    updatedAt: serverTimestamp(),
  };

  const path = `user_enforcement/${uid}`;
  try {
    await setDoc(doc(db, 'user_enforcement', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitAppealToFirestore(userId: string, appealMessage: string): Promise<void> {
  const uid = (userId || '').trim();
  const activeFbUser = auth.currentUser;
  if (
    !uid ||
    !VALID_ENFORCEMENT_ID_REGEX.test(uid) ||
    !activeFbUser ||
    activeFbUser.uid !== uid ||
    !isAllowedGmailEmail(activeFbUser.email)
  ) {
    return;
  }
  const cleanMsg = String(appealMessage || '').trim().slice(0, 1500);
  if (cleanMsg.length < 10) return;

  const path = `user_enforcement/${uid}`;
  try {
    await updateDoc(doc(db, 'user_enforcement', uid), {
      appealStatus: 'pending',
      appealMessage: cleanMsg,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePendingAppealsForAdmin(
  onUpdate: (pendingAppeals: UserEnforcementSnapshot[]) => void
): () => void {
  const activeFbUser = auth.currentUser;
  if (
    !activeFbUser ||
    !activeFbUser.emailVerified ||
    (activeFbUser.email || '').trim().toLowerCase() !== 'saviorquest3@gmail.com'
  ) {
    return () => {};
  }
  const path = 'user_enforcement';
  const liveQuery = query(
    collection(db, path),
    where('appealStatus', '==', 'pending'),
    limit(50)
  );
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as UserEnforcementSnapshot);
      onUpdate(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Structured FirestoreErrorInfo logged cleanly without crashing listener
      }
    }
  );
}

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
