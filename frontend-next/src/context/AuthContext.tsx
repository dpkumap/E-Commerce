'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchMe,
  loginRequest,
  loginWithGoogleRequest,
  signupRequest,
} from '@/lib/api';
import type { AuthUser } from '@/lib/types';

// NOTE: Storing JWT in localStorage is a deliberate trade-off for cross-origin static/standalone
// deployments (Render/Vercel). For higher XSS resistance, move tokens into HttpOnly cookies via a BFF route handler.
const TOKEN_STORAGE_KEY = 'crownmode_token';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ user: AuthUser; token: string }>;
  loginWithGoogle: (
    credential: string,
  ) => Promise<{ user: AuthUser; token: string }>;
  signup: (
    name: string,
    email: string,
    password: string,
  ) => Promise<{ user: AuthUser; token: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(TOKEN_STORAGE_KEY)
        : null;

    if (!stored) {
      setLoading(false);
      return;
    }

    let active = true;
    fetchMe(stored)
      .then((res) => {
        if (!active) return;
        setToken(stored);
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginRequest({ email, password });
      persistSession(res.token, res.user);
      return { user: res.user, token: res.token };
    },
    [persistSession],
  );

  const loginWithGoogle = useCallback(
    async (credential: string) => {
      const res = await loginWithGoogleRequest(credential);
      persistSession(res.token, res.user);
      return { user: res.user, token: res.token };
    },
    [persistSession],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await signupRequest({ name, email, password });
      persistSession(res.token, res.user);
      return { user: res.user, token: res.token };
    },
    [persistSession],
  );

  const logout = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, loading, login, loginWithGoogle, signup, logout }),
    [user, token, loading, login, loginWithGoogle, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
