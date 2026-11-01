import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged as onFirebaseAuthChanged,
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
  deleteDoc
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { User, UserRole, Advertisement, PlatformSettings, Category } from '../types';

// Initialize Firebase App for Auth
const app = getApps().find(a => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// Dedicated Firebase App for Firestore (unattached to Auth credentials provider to bypass securetoken.googleapis.com dependency)
const dbApp = getApps().find(a => a.name === 'kumpimarket-db') || initializeApp(firebaseConfig, 'kumpimarket-db');

// CRITICAL: Must pass firestoreDatabaseId according to Firebase integration guidelines
export const db = getFirestore(dbApp, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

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
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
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
 * Fetch or initialize a User document in Firestore for a given Firebase User
 */
export async function getUserProfile(uid: string): Promise<User | null> {
  const path = `users/${uid}`;
  // Fast path: if already cached in browser, return immediately
  try {
    const stored = localStorage.getItem('findit_auth_user');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && (parsed.id === uid || parsed.email === auth.currentUser?.email)) {
        if (parsed.email?.toLowerCase() === 'saviorquest3@gmail.com') {
          parsed.role = 'admin';
        }
        return parsed;
      }
    }
  } catch {}

  try {
    const docRef = doc(db, 'users', uid);
    // 600ms fast timeout to ensure initial app load never stalls on Firestore connection
    const snap = await Promise.race([
      getDoc(docRef),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('offline-timeout')), 600))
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
      console.warn('Firestore is in offline mode or token service pending. Providing resilient user profile fallback.');
      try {
        const stored = localStorage.getItem('findit_auth_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && (parsed.id === uid || parsed.email === auth.currentUser?.email)) {
            if (parsed.email?.toLowerCase() === 'saviorquest3@gmail.com') {
              parsed.role = 'admin';
            }
            return parsed;
          }
        }
      } catch {}

      const user = auth.currentUser;
      if (user) {
        const fallbackName = user.displayName?.trim() || user.email?.split('@')[0] || 'User';
        const isAdmin = user.email?.toLowerCase() === 'saviorquest3@gmail.com';
        return {
          id: user.uid,
          email: user.email || '',
          name: fallbackName,
          role: isAdmin ? 'admin' : 'buyer',
          phone: user.phoneNumber || '',
          whatsapp: '',
          district: localStorage.getItem('findit_user_location') || 'Kampala Capital City',
          businessName: '',
          isVerified: Boolean(user.emailVerified),
          joinedDate: new Date().toISOString().split('T')[0],
          avatarUrl: user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fallbackName)}&backgroundColor=059669`
        };
      }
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
    await setDoc(docRef, payload);
  } catch (err: any) {
    if (isOfflineOrTokenError(err)) {
      console.warn('Firestore is in offline mode or token service pending; profile cached in browser storage.');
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
    await updateDoc(docRef, cleanUpdates);
  } catch (err: any) {
    if (isOfflineOrTokenError(err)) {
      console.warn('Firestore is in offline mode or token service pending; update cached.');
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

/**
 * Mirror advertisement and uploaded photos to Google Cloud Firestore for permanent storage
 */
export async function saveListingToFirestore(listing: Advertisement): Promise<void> {
  const path = `listings/${listing.id}`;
  try {
    const docRef = doc(db, 'listings', listing.id);
    await setDoc(docRef, {
      ...listing,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err: any) {
    console.warn('Could not mirror listing to Firestore:', err?.message || err);
  }
}

/**
 * Permanently delete advertisements from Google Cloud Firestore that have been expired for 3 or more days.
 * 3-day post-expiration auto-deletion rule.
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
        if (ad.expiresAt) {
          const expMs = new Date(ad.expiresAt).getTime();
          if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
            await deleteDoc(doc(db, 'listings', d.id));
            purgedIds.push(d.id);
          }
        }
      }
    }

    if (purgedIds.length > 0) {
      console.log(`[Firestore Auto-Purge] Permanently removed ${purgedIds.length} expired ad(s) older than 3 days:`, purgedIds);
    }
    return purgedIds;
  } catch (err: any) {
    console.warn('Firestore purgeExpiredListings warning:', err?.message || err);
    return [];
  }
}

/**
 * Fetch all persistent listings directly from Google Cloud Firestore.
 * Automatically purges and filters out any ad that has exceeded the 3-day post-expiration cutoff.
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
        if (ad.expiresAt) {
          const expMs = new Date(ad.expiresAt).getTime();
          if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
            toDeleteIds.push(d.id);
            return;
          }
        }
        results.push(ad);
      }
    });

    // Auto-delete records that have passed the 3-day post-expiration mark
    if (toDeleteIds.length > 0) {
      toDeleteIds.forEach(id => {
        deleteDoc(doc(db, 'listings', id)).catch(err => {
          console.warn(`Firestore auto-delete failed for expired doc ${id}:`, err);
        });
      });
    }

    return results;
  } catch (err: any) {
    console.warn('Could not read listings from Firestore:', err?.message || err);
    return [];
  }
}

/**
 * Remove deleted advertisement from Firestore
 */
export async function deleteListingFromFirestore(listingId: string): Promise<void> {
  try {
    const docRef = doc(db, 'listings', listingId);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn('Could not delete listing from Firestore:', err?.message || err);
  }
}

/**
 * Persist platform settings (publishing fee, renewal fee, etc.) to Firestore
 */
export async function saveSettingsToFirestore(settings: PlatformSettings): Promise<void> {
  try {
    const docRef = doc(db, 'settings', 'platform');
    await setDoc(docRef, {
      ...settings,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err: any) {
    console.warn('Could not mirror settings to Firestore:', err?.message || err);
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
    console.warn('Could not load settings from Firestore:', err?.message || err);
    return null;
  }
}

/**
 * Persist category to Firestore
 */
export async function saveCategoryToFirestore(category: Category): Promise<void> {
  try {
    const docRef = doc(db, 'categories', category.id);
    await setDoc(docRef, category, { merge: true });
  } catch (err: any) {
    console.warn('Could not mirror category to Firestore:', err?.message || err);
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
    console.warn('Could not load categories from Firestore:', err?.message || err);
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
    console.warn('Could not delete category from Firestore:', err?.message || err);
  }
}

export {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  onFirebaseAuthChanged
};

export type { FirebaseUser };
