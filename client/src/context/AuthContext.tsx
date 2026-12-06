import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '../types';
import { apiFetch, getStoredToken, setStoredToken } from '../utils/api';

interface AuthProvidersStatus {
  googleEnabled: boolean;
  firebaseEnabled: boolean;
  guestEnabled: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  providers: AuthProvidersStatus;
  loginAsGuest: (displayName: string) => Promise<void>;
  setSessionFromToken: (token: string) => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<AuthProvidersStatus>({
    googleEnabled: false,
    firebaseEnabled: false,
    guestEnabled: true,
  });

  const refreshUser = useCallback(async () => {
    try {
      const prov = await apiFetch<AuthProvidersStatus>('/api/auth/providers');
      setProviders(prov);
    } catch {
      // keep defaults
    }

    const token = getStoredToken();
    if (!token) {
      // Check cookie-based session too (e.g. after Google OAuth redirect)
      try {
        const res = await apiFetch<{ user: User }>('/api/auth/me');
        setUser(res.user);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const loginAsGuest = async (displayName: string) => {
    const res = await apiFetch<{ user: User; token: string }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    });
    setStoredToken(res.token);
    setUser(res.user);
  };

  const setSessionFromToken = async (token: string) => {
    setStoredToken(token);
    const res = await apiFetch<{ user: User }>('/api/auth/me');
    setUser(res.user);
  };

  const updateDisplayName = async (displayName: string) => {
    const res = await apiFetch<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    });
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        providers,
        loginAsGuest,
        setSessionFromToken,
        updateDisplayName,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
