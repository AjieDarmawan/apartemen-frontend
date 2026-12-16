import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post, refreshSession, setAccessToken, setSessionExpiredHandler, type SessionPayload, type SessionUser } from './api';

interface AuthState {
  user: SessionUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  can: (...perms: string[]) => boolean;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    setSessionExpiredHandler(() => { setAccessToken(null); setUser(null); qc.clear(); });
    // pulihkan sesi dari cookie refresh token
    refreshSession().then((s) => { setUser(s?.user ?? null); setReady(true); });
  }, [qc]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await post<SessionPayload>('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    qc.clear();
    setUser(data.user);
    return data.user;
  }, [qc]);

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    qc.clear();
    setUser(null);
  }, [qc]);

  const value = useMemo<AuthState>(() => ({
    user, ready, login, logout,
    can: (...perms) => !!user && perms.every((p) => user.permissions.includes(p)),
  }), [user, ready, login, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth di luar AuthProvider');
  return v;
}
