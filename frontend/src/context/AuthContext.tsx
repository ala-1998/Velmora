import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AxiosError } from 'axios';
import { api, getApiToken, setApiToken, setUnauthorizedHandler } from '../lib/api';
import type { ApiResponse, LoginCredentials, LoginPayload, Shift, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  activeShift: Shift | null;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => void;
  refreshShift: () => Promise<Shift | null>;
  clearActiveShift: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getApiToken());
  const [activeShift, setActiveShift] = useState<Shift | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getApiToken()));

  const redirectByRoleAndShift = useCallback(
    (nextUser: User, shift: Shift | null) => {
      if (nextUser.role === 'ADMIN') {
        navigate('/admin', { replace: true });
        return;
      }
      if (shift === null) {
        navigate('/open-shift', { replace: true });
        return;
      }
      navigate('/pos', { replace: true });
    },
    [navigate]
  );

  const logout = useCallback(() => {
    setApiToken(null);
    setToken(null);
    setUser(null);
    setActiveShift(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setApiToken(null);
      setToken(null);
      setUser(null);
      setActiveShift(null);
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  // Auto-refresh user on mount when an active session token exists in memory
  useEffect(() => {
    const currentToken = getApiToken();
    if (!currentToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<ApiResponse<{ user: User; activeShift: Shift | null }>>('/auth/me');
        if (cancelled) return;
        if (res.data.success && res.data.data) {
          const nextUser = res.data.data.user;
          const nextShift = nextUser.role === 'ADMIN' ? null : res.data.data.activeShift;
          setUser(nextUser);
          setActiveShift(nextShift);

          const currentPath = window.location.pathname;
          if (nextUser.role === 'ADMIN') {
            if (currentPath !== '/admin' && !currentPath.startsWith('/admin/')) {
              navigate('/admin', { replace: true });
            }
          } else if (currentPath === '/close-shift') {
            // Preserve the close page during refresh. It must not bounce back to POS.
          } else if (currentPath === '/login' || currentPath === '/') {
            redirectByRoleAndShift(nextUser, nextShift);
          }
        } else {
          logout();
        }
      } catch {
        if (!cancelled) logout();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [logout, redirectByRoleAndShift]);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      try {
        const res = await api.post<ApiResponse<LoginPayload>>('/auth/login', credentials);
        if (!res.data.success || !res.data.data) {
          throw new Error(res.data.error || 'Identifiants incorrects.');
        }

        const { token: nextToken, user: nextUser, activeShift: nextShift } = res.data.data;
        const resolvedShift = nextUser.role === 'ADMIN' ? null : nextShift;
        setApiToken(nextToken);
        setToken(nextToken);
        setUser(nextUser);
        setActiveShift(resolvedShift);
        redirectByRoleAndShift(nextUser, resolvedShift);
      } catch (err) {
        const axiosErr = err as AxiosError<ApiResponse<unknown>>;
        const msg =
          axiosErr.response?.data?.error ||
          (err instanceof Error ? err.message : 'ما نجحش الدخول');
        throw new Error(msg);
      }
    },
    [redirectByRoleAndShift]
  );

  const refreshShift = useCallback(async (): Promise<Shift | null> => {
    const res = await api.get<ApiResponse<{ shift: Shift } | null>>('/shifts/active');
    const shift = res.data.data?.shift ?? null;
    setActiveShift(shift);
    return shift;
  }, []);

  const clearActiveShift = useCallback(() => {
    setActiveShift(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        activeShift,
        loading,
        login,
        logout,
        refreshShift,
        clearActiveShift,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('خاصّ استعمال الدخول داخل واجهة التطبيق');
  }
  return ctx;
}
