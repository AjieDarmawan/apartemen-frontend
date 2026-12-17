/**
 * Client API. Access token disimpan di memori saja (bukan localStorage);
 * refresh token ada di cookie httpOnly. Saat 401, coba refresh sekali lalu ulangi request.
 */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };
export const setSessionExpiredHandler = (fn: () => void) => { onSessionExpired = fn; };

let refreshing: Promise<SessionPayload | null> | null = null;

export interface Appearance {
  theme: 'light' | 'dark';
  sidebar: 'expanded' | 'compact';
  accent: string;
  photo?: string | null;
}

export interface SessionUser {
  id: string; name: string; email: string; scope: 'PLATFORM' | 'TENANT'; permissions: string[];
  /** Nama role untuk ditampilkan; bisa kosong pada sesi lama. */
  roles?: string[];
  appearance: Appearance;
  company: { id: string; code: string; name: string; timezone: string; status: string } | null;
}
export interface SessionPayload { accessToken: string; user: SessionUser }

export function refreshSession(): Promise<SessionPayload | null> {
  refreshing ??= fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (r) => {
      if (!r.ok) return null;
      const { data } = (await r.json()) as { data: SessionPayload };
      accessToken = data.accessToken;
      return data;
    })
    .catch(() => null)
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function raw(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  return fetch(`/api/v1${path}`, { ...init, headers, credentials: 'same-origin' });
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<{ data: T; meta?: Record<string, unknown> }> {
  let res = await raw(path, init);
  if (res.status === 401 && !['/auth/login', '/auth/refresh', '/auth/logout'].includes(path)) {
    const s = await refreshSession();
    if (s) res = await raw(path, init);
    else onSessionExpired?.();
  }
  if (res.status === 204) return { data: undefined as T };
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (json as { error?: { code: string; message: string; details?: unknown } }).error;
    throw new ApiError(res.status, e?.code ?? 'INTERNAL', e?.message ?? 'Terjadi kesalahan', e?.details);
  }
  return json as { data: T; meta?: Record<string, unknown> };
}

export const get = <T>(path: string) => api<T>(path);
export const post = <T>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) => api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' });
