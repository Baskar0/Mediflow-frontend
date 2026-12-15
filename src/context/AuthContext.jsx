import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, clearStoredAuth, getStoredAuth, setStoredAuth } from '../api/client';

const AuthContext = createContext(null);

function isTokenExpired(token) {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return false;
  }
}

function readValidStoredSession() {
  const stored = getStoredAuth();
  if (!stored?.token) return null;
  if (isTokenExpired(stored.token)) {
    clearStoredAuth();
    return null;
  }
  return stored;
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => readValidStoredSession());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const valid = readValidStoredSession();
      setAuth(valid);
      setLoading(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const saveSession = useCallback((responseData) => {
    const session = {
      token: responseData.token,
      userId: responseData.userId,
      email: responseData.email,
      role: responseData.role,
    };
    setStoredAuth(session);
    setAuth(session);
    return session;
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: credentials,
        skipAuth: true,
      });
      return saveSession(data);
    },
    [saveSession]
  );

  const googleLogin = useCallback(
    async (idToken) => {
      const data = await apiRequest('/api/auth/google', {
        method: 'POST',
        body: { idToken },
        skipAuth: true,
      });
      return saveSession(data);
    },
    [saveSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: payload,
        skipAuth: true,
      });
      return saveSession(data);
    },
    [saveSession]
  );

  const forgotPassword = useCallback(async (email) => {
    return apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    });
  }, []);

  const resetPassword = useCallback(async ({ token, newPassword }) => {
    return apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
      skipAuth: true,
    });
  }, []);

  const getCurrentUser = useCallback(async () => {
    return apiRequest('/api/auth/me');
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setAuth(null);
  }, []);

  const value = useMemo(
    () => ({
      auth,
      token: auth?.token || null,
      userId: auth?.userId ?? null,
      email: auth?.email || '',
      role: auth?.role || '',
      isAuthenticated: Boolean(auth?.token),
      loading,
      login,
      googleLogin,
      register,
      forgotPassword,
      resetPassword,
      getCurrentUser,
      logout,
    }),
    [auth, loading, login, googleLogin, register, forgotPassword, resetPassword, getCurrentUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
