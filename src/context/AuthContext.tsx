import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';

export interface UserProfile {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  xp: number;
  quizScore: number;
  completedLabs: string[];
  updatedAt: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  needsExternalBrowser: boolean;
  standaloneUrl: string;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  saveProgress: (patch: { xpDelta?: number; quizScore?: number; completedLab?: string }) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsExternalBrowser, setNeedsExternalBrowser] = useState(
    () => typeof window !== 'undefined' && window.self !== window.top
  );
  const standaloneUrl = typeof window !== 'undefined' ? getStandaloneUrl() : '';

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubProfile?.();
      unsubProfile = null;
      setUser(currentUser);
      setLoading(false);

      if (!currentUser) {
        setProfile(null);
        return;
      }

      const userRef = doc(db, 'users', currentUser.uid);

      // Connectivity check inside authenticated scope only
      try {
        await getDocFromServer(userRef);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('the client is offline')) {
          console.error('Firestore appears offline. Verify database ID and network config.', err);
        }
      }

      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          } else {
            setProfile({
              uid: currentUser.uid,
              email: currentUser.email || undefined,
              displayName: currentUser.displayName || undefined,
              photoURL: currentUser.photoURL || undefined,
              xp: 0,
              quizScore: 0,
              completedLabs: [],
              updatedAt: new Date().toISOString(),
            });
          }
        },
        (err) => {
          console.error('Profile listener error:', err);
        }
      );
    });

    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, []);

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
      window.location.replace(url.toString());
      return null;
    }

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      const userRef = doc(db, 'users', u.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const initial: UserProfile = {
          uid: u.uid,
          email: u.email || '',
          displayName: u.displayName || 'DePAI Learner',
          photoURL: u.photoURL || '',
          xp: 0,
          quizScore: 0,
          completedLabs: [],
          updatedAt: new Date().toISOString(),
        };
        await setDoc(userRef, initial);
      }
      return u;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setNeedsExternalBrowser(true);
        setAuthError(
          code === 'auth/unauthorized-domain'
            ? 'Tên miền hiện tại chưa được cấp phép đăng nhập Google. Vui lòng mở trên trình duyệt độc lập hoặc URL Cloud Run đã cấp phép.'
            : 'Cửa sổ đăng nhập Google bị chặn hoặc đã đóng. Bạn có thể thử lại hoặc mở trong trình duyệt mới.'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
      }
      return null;
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const saveProgress = async (patch: { xpDelta?: number; quizScore?: number; completedLab?: string }) => {
    let activeUser = auth.currentUser;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    const path = `users/${activeUser.uid}`;
    const userRef = doc(db, 'users', activeUser.uid);
    try {
      const snap = await getDoc(userRef);
      const prev: Partial<UserProfile> = snap.exists() ? (snap.data() as UserProfile) : {};
      const prevLabs = Array.isArray(prev.completedLabs) ? prev.completedLabs : [];
      const nextLabs =
        patch.completedLab && !prevLabs.includes(patch.completedLab)
          ? [...prevLabs, patch.completedLab].slice(0, 50)
          : prevLabs;

      const nextDoc: UserProfile = {
        uid: activeUser.uid,
        email: activeUser.email || prev.email || '',
        displayName: activeUser.displayName || prev.displayName || 'DePAI Learner',
        photoURL: activeUser.photoURL || prev.photoURL || '',
        xp: Math.min(1000000, Math.max(0, (Number(prev.xp) || 0) + (patch.xpDelta || 0))),
        quizScore: Math.min(
          1000,
          Math.max(Number(prev.quizScore) || 0, patch.quizScore ?? (Number(prev.quizScore) || 0))
        ),
        completedLabs: nextLabs,
        updatedAt: new Date().toISOString(),
      };

      await setDoc(userRef, nextDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        needsExternalBrowser,
        standaloneUrl,
        signInWithGoogle,
        logout,
        saveProgress,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
