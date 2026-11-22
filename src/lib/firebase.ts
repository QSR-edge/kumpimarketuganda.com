import { initializeApp, getApps, getApp, setLogLevel as setAppLogLevel } from 'firebase/app';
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
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocFromServer,
  collection,
  getDocs,
  deleteDoc,
  setLogLevel as setFirestoreLogLevel
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { User, UserRole, Advertisement, PlatformSettings, Category, WantedRequest, ListingReport } from '../types';

function cleanForFirestore<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map(item => cleanForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = cleanForFirestore(v);
      }
    }
    return out as T;
  }
  return input;
}

function mirrorDocToD1(
  type: 'user' | 'listing' | 'settings' | 'category' | 'wanted_request' | 'report',
  data: unknown
): void {
  if (typeof window === 'undefined' || !data) return;
  try {
    const proto = window.location.protocol;
    const apiBase =
      proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:'
        ? 'https://kumpimarketuganda.com/api'
        : '/api';
    void fetch(`${apiBase}/d1?action=push-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data }),
    }).catch(() => {});
  } catch {}
}

// Silence Firebase internal SDK logs completely
try {
  setAppLogLevel('silent');
} catch {}
try {
  setFirestoreLogLevel('silent');
} catch {}

// Initialize Firebase App
const app = getApps().find(a => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// CRITICAL: Must pass firestoreDatabaseId according to Firebase integration guidelines
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Explicitly enforce local persistence so logged-in users remain signed in across reloads, tabs, and browser restarts
export async function ensureAuthPersistence(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await Promise.race([
      setPersistence(auth, browserLocalPersistence).catch(() => setPersistence(auth, indexedDBLocalPersistence)),
      new Promise<void>((resolve) => setTimeout(resolve, 1200))
    ]);
  } catch {
    // Silent failover if browser storage is restricted
  }
}
void ensureAuthPersistence();

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

// Verify Firestore connection on boot (silent failover)
async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Silent failover if offline or test collection not present
  }
}
void testConnection();

// Error handling types required by Firebase Integration Skill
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
  const message = error instanceof Error ? error.message : 'Database operation failed';
  // Silent: do NOT expose credentials, tokens, or auth details to browser console
  throw new Error(message);
}

function isOfflineOrTokenError(err: unknown): boolean {
  if (!err) return false;
  const msg = ((err as any)?.message || String(err)).toLowerCase();
  const code = (err as any)?.code;
  return (
    msg.includes('offline') ||
    msg.includes('token') ||
    msg.includes('token-service-api') ||
    msg.includes('fetching auth token failed') ||
    msg.includes('securetoken') ||
    msg.includes('disabled') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to get document') ||
    code === 'unavailable' ||
    code === 'unknown'
  );
}

/**
 * Strictly fetch an already-registered User document from Firestore without fabricating a new profile.
 * Returns null if the user has not registered in Firestore yet.
 */
export async function strictGetUserProfile(uid: string): Promise<User | null> {
  const path = `users/${uid}`;
  try {
    const docRef = doc(db, 'users', uid);
    const snap = await Promise.race([
      getDoc(docRef),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('offline-timeout')), 2500))
    ]);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const isAdmin = data.email?.toLowerCase() === 'saviorquest3@gmail.com';
    return {
      id: uid,
      email: data.email || '',
      name: data.name || '',
      role: isAdmin ? 'admin' : ((data.role as UserRole) || 'buyer'),
      phone: data.phone || '',
      whatsapp: data.whatsapp || '',
      district: data.district || 'Kampala Capital City',
      businessName: data.businessName || '',
      isVerified: Boolean(data.isVerified),
      joinedDate: data.joinedDate || new Date().toISOString().split('T')[0],
      avatarUrl: data.avatarUrl || ''
    };
  } catch (err: any) {
    if (isOfflineOrTokenError(err) || (err?.message && err.message.includes('timeout'))) {
      return null;
    }
    try {
      handleFirestoreError(err, OperationType.GET, path);
    } catch {
      return null;
    }
    return null;
  }
}

/**
 * Fetch a User document in Firestore for a given Firebase User
 */
export async function getUserProfile(uid: string): Promise<User | null> {
  const path = `users/${uid}`;
  // Fast path: if already cached in browser for this exact uid, return immediately
  try {
    const stored = localStorage.getItem('findit_auth_user');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && parsed.id === uid) {
        if (parsed.email?.toLowerCase() === 'saviorquest3@gmail.com') {
          parsed.role = 'admin';
        }
        return parsed;
      }
    }
  } catch {}

  try {
    const docRef = doc(db, 'users', uid);
    const snap = await Promise.race([
      getDoc(docRef),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('offline-timeout')), 4000))
    ]);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const isAdmin = data.email?.toLowerCase() === 'saviorquest3@gmail.com';
    return {
      id: uid,
      email: data.email || '',
      name: data.name || '',
      role: isAdmin ? 'admin' : ((data.role as UserRole) || 'buyer'),
      phone: data.phone || '',
      whatsapp: data.whatsapp || '',
      district: data.district || 'Kampala Capital City',
      businessName: data.businessName || '',
      isVerified: Boolean(data.isVerified),
      joinedDate: data.joinedDate || new Date().toISOString().split('T')[0],
      avatarUrl: data.avatarUrl || ''
    };
  } catch (err: any) {
    if (isOfflineOrTokenError(err) || (err?.message && err.message.includes('timeout'))) {
      try {
        const stored = localStorage.getItem('findit_auth_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.id === uid) {
            if (parsed.email?.toLowerCase() === 'saviorquest3@gmail.com') {
              parsed.role = 'admin';
            }
            return parsed;
          }
        }
      } catch {}
      return null;
    }

    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

/**
 * Create or save a new User profile in Firestore
 */
export async function saveUserProfile(user: User): Promise<void> {
  const path = `users/${user.id}`;
  try {
    const docRef = doc(db, 'users', user.id);
    const isAdmin = user.email?.toLowerCase() === 'saviorquest3@gmail.com';
    const payload = {
      id: user.id,
      email: (user.email || '').trim().toLowerCase().slice(0, 256),
      name: (user.name?.trim() || 'User').slice(0, 120),
      role: isAdmin ? 'admin' : (user.role === 'seller' ? 'seller' : 'buyer'),
      phone: (user.phone || '').slice(0, 50),
      whatsapp: (user.whatsapp || '').slice(0, 50),
      district: (user.district || 'Kampala Capital City').slice(0, 100),
      businessName: (user.businessName || '').slice(0, 150),
      isVerified: Boolean(user.isVerified),
      joinedDate: (user.joinedDate || new Date().toISOString().split('T')[0]).slice(0, 50),
      avatarUrl: (user.avatarUrl || '').slice(0, 2048)
    };
    await Promise.race([
      setDoc(docRef, payload),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('offline-timeout')), 2500))
    ]);
    mirrorDocToD1('user', payload);
  } catch (err: any) {
    if (isOfflineOrTokenError(err) || (err?.message && err.message.includes('timeout'))) {
      try {
        localStorage.setItem('findit_auth_user', JSON.stringify(user));
      } catch {}
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Update an existing user profile in Firestore
 */
export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<void> {
  const path = `users/${uid}`;
  try {
    const docRef = doc(db, 'users', uid);
    const cleanUpdates: Record<string, any> = {};
    for (const [k, v] of Object.entries(updates)) {
      if (v !== undefined) {
        cleanUpdates[k] = v;
      }
    }
    await Promise.race([
      updateDoc(docRef, cleanUpdates),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('offline-timeout')), 2500))
    ]);
  } catch (err: any) {
    if (isOfflineOrTokenError(err) || (err?.message && err.message.includes('timeout'))) {
      try {
        const stored = localStorage.getItem('findit_auth_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.id === uid) {
            localStorage.setItem('findit_auth_user', JSON.stringify({ ...parsed, ...updates }));
          }
        }
      } catch {}
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function isLegitimateListing(listing: Partial<Advertisement> | null | undefined): boolean {
  if (!listing) return false;
  if (listing.status === 'awaiting_payment') return false;
  const feePaid = Number(listing.feePaidUgx || 0);
  return feePaid > 0 || listing.isFreeListing === true || listing.paymentProvider === 'free_posting';
}

/**
 * Mirror advertisement and uploaded photos to Google Cloud Firestore for permanent storage
 */
export async function saveListingToFirestore(listing: Advertisement): Promise<boolean> {
  // CRITICAL PAYMENT SECURITY GUARD:
  // Strictly prohibit storing fake, unverified, or unpaid listings in Firestore.
  // Ads must have feePaidUgx > 0 (or be explicitly authorized free-posting ads) and never be 'awaiting_payment'.
  if (!listing || !listing.id || !isLegitimateListing(listing)) {
    console.warn(`[Firestore Security] Rejected saving unverified or unpaid ad "${listing?.id}". Status must not be awaiting_payment and fee paid (or free posting enabled).`);
    return false;
  }

  try {
    const docRef = doc(db, 'listings', listing.id);
    const payload: any = cleanForFirestore({
      ...listing,
      updatedAt: new Date().toISOString()
    });

    // Guard against Firestore 1MB (1,048,576 byte) document limit by trimming trailing base64 photos if oversized
    const maxBytes = 880000;
    const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
    const measureBytes = (obj: any) => {
      const str = JSON.stringify(obj);
      return encoder ? encoder.encode(str).length : str.length * 2;
    };

    if (Array.isArray(payload.images) && payload.images.length > 1) {
      while (payload.images.length > 1 && measureBytes(payload) > maxBytes) {
        payload.images = payload.images.slice(0, -1);
      }
    }
    if (Array.isArray(payload.images) && payload.images.length === 1 && measureBytes(payload) > maxBytes) {
      payload.images = ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'];
    }

    await setDoc(docRef, payload, { merge: true });
    mirrorDocToD1('listing', payload);
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to persist listing ${listing.id}:`, err?.message || err);
    return false;
  }
}

/**
 * Permanently delete advertisements from Google Cloud Firestore after their 3-day grace period,
 * or purge any unverified/unpaid fake listings that lack payment confirmation.
 */
export async function purgeExpiredListingsFromFirestore(): Promise<string[]> {
  try {
    const colRef = collection(db, 'listings');
    const snap = await getDocs(colRef);
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const purgedIds: string[] = [];

    for (const d of snap.docs) {
      if (d.exists()) {
        const ad = d.data() as Advertisement;
        const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        const isPastGrace = !isNaN(expMs) && now >= expMs + threeDaysMs;
        const isUnverifiedUnpaid = !isLegitimateListing(ad);

        if (isPastGrace || isUnverifiedUnpaid) {
          await deleteDoc(doc(db, 'listings', d.id));
          purgedIds.push(d.id);
        }
      }
    }

    return purgedIds;
  } catch (err: any) {
    return [];
  }
}

/**
 * Fetch all persistent listings directly from Google Cloud Firestore.
 * Automatically purges and filters out any ad that has passed its 3-day grace period,
 * and auto-purges any unverified or unpaid listing to guarantee 0 fake listings.
 */
export async function getListingsFromFirestore(): Promise<Advertisement[]> {
  try {
    const colRef = collection(db, 'listings');
    const snap = await getDocs(colRef);
    const results: Advertisement[] = [];
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const toDeleteIds: string[] = [];

    snap.forEach((d) => {
      if (d.exists()) {
        const ad = d.data() as Advertisement;
        // Strict guard: Purge any fake or unverified listing without payment or free-posting authorization
        if (!isLegitimateListing(ad)) {
          toDeleteIds.push(d.id);
          return;
        }

        const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
          toDeleteIds.push(d.id);
          return;
        }
        results.push(ad);
      }
    });

    // Auto-delete records that are fake/unpaid or have passed the 3-day post-expiration mark
    if (toDeleteIds.length > 0) {
      toDeleteIds.forEach(id => {
        deleteDoc(doc(db, 'listings', id)).catch(() => {});
      });
    }

    return results;
  } catch (err: any) {
    return [];
  }
}

/**
 * Remove deleted advertisement from Firestore
 */
export async function deleteListingFromFirestore(listingId: string): Promise<boolean> {
  const path = `listings/${listingId}`;
  try {
    const docRef = doc(db, 'listings', listingId);
    await deleteDoc(docRef);
    return true;
  } catch (err: any) {
    console.error(`Error deleting listing ${listingId} from Firestore:`, err);
    return false;
  }
}

/**
 * Persist platform settings (publishing fee, renewal fee, etc.) to Firestore
 */
export async function saveSettingsToFirestore(settings: PlatformSettings): Promise<void> {
  try {
    const docRef = doc(db, 'settings', 'platform');
    const settingsPayload = cleanForFirestore({
      ...settings,
      updatedAt: new Date().toISOString()
    });
    await setDoc(docRef, settingsPayload, { merge: true });
    mirrorDocToD1('settings', settingsPayload);
  } catch (err: any) {
    // Silent failover
  }
}

/**
 * Retrieve platform settings from Firestore
 */
export async function getSettingsFromFirestore(): Promise<PlatformSettings | null> {
  try {
    const docRef = doc(db, 'settings', 'platform');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as PlatformSettings;
    }
    return null;
  } catch (err: any) {
    return null;
  }
}

/**
 * Persist category to Firestore
 */
export async function saveCategoryToFirestore(category: Category): Promise<void> {
  try {
    const docRef = doc(db, 'categories', category.id);
    const catPayload = cleanForFirestore(category);
    await setDoc(docRef, catPayload, { merge: true });
    mirrorDocToD1('category', catPayload);
  } catch (err: any) {
    // Silent failover
  }
}

/**
 * Retrieve categories from Firestore
 */
export async function getCategoriesFromFirestore(): Promise<Category[]> {
  try {
    const snap = await getDocs(collection(db, 'categories'));
    const results: Category[] = [];
    snap.forEach((d) => {
      if (d.exists()) results.push(d.data() as Category);
    });
    return results;
  } catch (err: any) {
    return [];
  }
}

/**
 * Delete category from Firestore
 */
export async function deleteCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    const docRef = doc(db, 'categories', categoryId);
    await deleteDoc(docRef);
  } catch (err: any) {
    // Silent failover
  }
}

/**
 * Persist Buyer Wanted Request to Firestore
 */
export async function saveWantedRequestToFirestore(request: WantedRequest): Promise<void> {
  try {
    const docRef = doc(db, 'wanted_requests', request.id);
    const wantedPayload = cleanForFirestore(request);
    await setDoc(docRef, wantedPayload, { merge: true });
    mirrorDocToD1('wanted_request', wantedPayload);
  } catch (err: any) {
    // Silent failover
  }
}

/**
 * Retrieve Wanted Requests from Firestore
 */
export async function getWantedRequestsFromFirestore(): Promise<WantedRequest[]> {
  try {
    const snap = await getDocs(collection(db, 'wanted_requests'));
    const results: WantedRequest[] = [];
    snap.forEach((d) => {
      if (d.exists()) results.push(d.data() as WantedRequest);
    });
    return results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err: any) {
    return [];
  }
}

/**
 * Delete Wanted Request from Firestore
 */
export async function deleteWantedRequestFromFirestore(requestId: string): Promise<void> {
  try {
    const docRef = doc(db, 'wanted_requests', requestId);
    await deleteDoc(docRef);
  } catch (err: any) {
    // Silent failover
  }
}

/**
 * Persist Listing Report to Firestore
 */
export async function saveReportToFirestore(report: ListingReport): Promise<void> {
  try {
    const docRef = doc(db, 'reports', report.id);
    const reportPayload = cleanForFirestore(report);
    await setDoc(docRef, reportPayload, { merge: true });
    mirrorDocToD1('report', reportPayload);
  } catch (err: any) {
    // Silent failover
  }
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
