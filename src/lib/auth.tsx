import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, patch, post, refreshSession, setAccessToken, setSessionExpiredHandler, type Appearance, type SessionPayload, type SessionUser } from './api';
import { HEX_COLOR } from './accent';

interface AuthState {
  user: SessionUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  appearanceSaving: boolean;
  saveAppearance: (values: Partial<Appearance>) => Promise<'account' | 'browser'>;
  can: (...perms: string[]) => boolean;
}

const Ctx = createContext<AuthState | null>(null);

const appearanceKey = (userId: string) => `propertyos:appearance:${userId}`;

function browserAppearance(userId: string): Partial<Appearance> {
  try {
    const stored = JSON.parse(localStorage.getItem(appearanceKey(userId)) ?? '{}') as Partial<Appearance> | null;
    const { theme, sidebar, accent, photo } = stored ?? {};
    return {
      ...(theme === 'light' || theme === 'dark' ? { theme } : {}),
      ...(sidebar === 'expanded' || sidebar === 'compact' ? { sidebar } : {}),
      ...(photo === null || (typeof photo === 'string' && photo.length <= 96000 && photo.startsWith('data:image/jpeg;base64,')) ? { photo } : {}),
      ...(typeof accent === 'string' && HEX_COLOR.test(accent) ? { accent } : {}),
    };
  } catch {
    return {};
  }
}

function restoreAppearance(user: SessionUser): SessionUser {
  return { ...user, appearance: { ...user.appearance, ...browserAppearance(user.id) } };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    setSessionExpiredHandler(() => { setAccessToken(null); setUser(null); qc.clear(); });
    // pulihkan sesi dari cookie refresh token
    refreshSession().then((s) => { setUser(s ? restoreAppearance(s.user) : null); setReady(true); });
  }, [qc]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await post<SessionPayload>('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    qc.clear();
    const signedIn = restoreAppearance(data.user);
    setUser(signedIn);
    return signedIn;
  }, [qc]);

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    qc.clear();
    setUser(null);
  }, [qc]);

  const { mutateAsync, isPending: appearanceSaving } = useMutation({
    mutationFn: async ({ account, values }: { account: SessionUser; values: Partial<Appearance> }) => {
      const key = appearanceKey(account.id);
      const pending = { ...browserAppearance(account.id), ...values };
      let appearance: Appearance;
      try {
        appearance = (await patch<Appearance>('/auth/me/appearance', pending)).data;
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'APPEARANCE_UNAVAILABLE') throw error;
        localStorage.setItem(key, JSON.stringify(pending));
        return { appearance: { ...account.appearance, ...pending }, storage: 'browser' as const };
      }
      try { localStorage.removeItem(key); } catch { /* Penyimpanan browser diblokir. */ }
      return { appearance, storage: 'account' as const };
    },
    onSuccess: ({ appearance }, { account }) => {
      setUser((current) => current?.id === account.id ? { ...current, appearance } : current);
    },
  });

  const saveAppearance = useCallback(async (values: Partial<Appearance>) => {
    if (!user) throw new Error('Silakan login');
    return (await mutateAsync({ account: user, values })).storage;
  }, [mutateAsync, user]);

  const value = useMemo<AuthState>(() => ({
    user, ready, login, logout, saveAppearance, appearanceSaving,
    can: (...perms) => !!user && perms.every((p) => user.permissions.includes(p)),
  }), [user, ready, login, logout, saveAppearance, appearanceSaving]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth di luar AuthProvider');
  return v;
}
