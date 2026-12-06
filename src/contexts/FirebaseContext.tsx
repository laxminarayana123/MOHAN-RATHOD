import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { OWNER_EMAIL } from '../types/portfolio';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  isVerifiedOwner: boolean;
  authError: string;
  signingIn: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutOwner: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

const adminSyncPromises = new Map<string, Promise<void>>();
const syncedAdminUids = new Set<string>();

function ensureAdminRecord(user: User): Promise<void> {
  if (syncedAdminUids.has(user.uid)) {
    return Promise.resolve();
  }
  const existingPromise = adminSyncPromises.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const path = `admins/${user.uid}`;
    const adminRef = doc(db, 'admins', user.uid);
    let snap;
    try {
      snap = await getDoc(adminRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    const emailValue = (user.email || OWNER_EMAIL).trim();
    try {
      if (!snap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: emailValue,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      } else if (
        typeof snap.data()?.email === 'string' &&
        snap.data().email.toLowerCase() !== emailValue.toLowerCase()
      ) {
        await updateDoc(adminRef, {
          email: emailValue,
          updatedAt: serverTimestamp()
        });
      }
      syncedAdminUids.add(user.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  })().finally(() => {
    adminSyncPromises.delete(user.uid);
  });

  adminSyncPromises.set(user.uid, promise);
  return promise;
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const isVerifiedOwner = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        const matchesOwner =
          nextUser.emailVerified &&
          nextUser.email?.toLowerCase() === OWNER_EMAIL.toLowerCase();
        if (!matchesOwner) {
          setAuthError(
            `Access denied for ${nextUser.email || 'this account'}. Only ${OWNER_EMAIL} can manage this portfolio.`
          );
          setUser(null);
          setAuthReady(true);
          try {
            await signOut(auth);
          } catch {
            // ignore signout cleanup failure
          }
          return;
        }
        setUser(nextUser);
        setAuthReady(true);
        try {
          await ensureAdminRecord(nextUser);
        } catch (err) {
          console.error('Admin verification warning:', err);
        }
      } else {
        setUser(null);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError('');
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const signedUser = result.user;
      if (
        !signedUser.emailVerified ||
        signedUser.email?.toLowerCase() !== OWNER_EMAIL.toLowerCase()
      ) {
        await signOut(auth);
        setAuthError(
          `Access restricted to owner (${OWNER_EMAIL}). Signed out unauthorized account.`
        );
        return false;
      }
      await ensureAdminRecord(signedUser);
      return true;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutOwner = useCallback(async () => {
    setAuthError('');
    syncedAdminUids.clear();
    await signOut(auth);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        isVerifiedOwner,
        authError,
        signingIn,
        clearAuthError,
        signInWithGoogle,
        signOutOwner
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
