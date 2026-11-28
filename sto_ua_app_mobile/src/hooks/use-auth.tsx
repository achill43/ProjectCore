import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  clearStoredAuth,
  getStoredAuth,
  onSessionExpired,
  setStoredAuth,
  type StoredAuth,
} from '@/services/api_service';

interface AuthContextValue extends StoredAuth {
  // False until the session has been read from AsyncStorage. Until then the
  // navigation hides the account tabs instead of flashing "Вхід" to a
  // signed-in user (same as `hydrated` in the web app's authSlice).
  hydrated: boolean;
  signIn: (auth: StoredAuth) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth>({ user: null, session: null });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getStoredAuth().then((stored) => {
      if (!cancelled) {
        setAuth(stored);
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The axios interceptor has already cleared AsyncStorage and redirected to
  // the sign-in screen; this only brings the tabs back to the signed-out set.
  useEffect(() => onSessionExpired(() => setAuth({ user: null, session: null })), []);

  const signIn = async (next: StoredAuth) => {
    await setStoredAuth(next);
    setAuth(next);
    setHydrated(true);
  };

  const signOut = async () => {
    await clearStoredAuth();
    setAuth({ user: null, session: null });
  };

  return (
    <AuthContext.Provider value={{ ...auth, hydrated, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return value;
}
