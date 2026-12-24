'use client';
import type { Permission, Role } from '@ps/shared';
import { ROLE_PERMISSIONS } from '@ps/shared';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, OFFLINE, api, refresh, setToken, whenSignedOut } from './api';
import { Region, useSetLocale } from './i18n';
import { isLocale } from './locale';
import { forget, local, read, setOwner, syncAll } from './offline';

export interface Me { id: string; name: string; email: string | null; phone: string | null; locale: string; uiMode: 'SIMPLE' | 'PROFESSIONAL'; isSuperAdmin: boolean; tenant: { id: string; name: string; currency: string; timezone: string; settings: any; isDemo: boolean }; grants: { role: Role; farmId: string | null }[]; permissions: Permission[]; canUsePro: boolean; employee: { id: string; farmId: string; name: string } | null }
interface Session { me: Me; setMe: (m: Me) => void; can: (p: Permission) => boolean; farmId?: string; setFarm: (id?: string) => void; simple: boolean; online: boolean; signOut: () => Promise<void> }
const Ctx = createContext<Session | null>(null);
export const useSession = () => { const s = useContext(Ctx); if (!s) throw new Error('No session'); return s; };

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry: (n, e) => n < 1 && !(e instanceof ApiError), networkMode: 'always' }, mutations: { networkMode: 'always' } } });
/** Reads an API path. The farm chosen at the top of the screen is added unless `farm: false`. */
export function useData<T = any>(path: string | null, o: { farm?: boolean; refetch?: number } = {}) {
  const { farmId } = useSession(); const full = path && farmId && o.farm !== false ? `${path}${path.includes('?') ? '&' : '?'}farmId=${farmId}` : path;
  return useQuery<T, ApiError>({ queryKey: [full], queryFn: () => read<T>(full!), enabled: !!full, refetchInterval: o.refetch });
}
export const reload = () => queryClient.invalidateQueries();
/** Waits for the screen to show the new numbers, so the next step never starts from old ones. Slow internet stops the wait after 8 seconds. */
export const reloaded = () => Promise.race([reload(), new Promise((r) => setTimeout(r, 8000))]);

export function setTheme(t: 'light' | 'dark' | 'system') {
  localStorage.setItem('ps_theme', t); document.cookie = `ps_theme=${t};path=/;max-age=31536000;samesite=lax`;
  document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
}
const toLogin = () => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);

export function SessionProvider({ children, loading, failed }: { children: ReactNode; loading: ReactNode; failed: (retry: () => void) => ReactNode }) {
  const [me, setMe] = useState<Me | null>(null); const [error, setError] = useState(false); const [farmId, setFarmState] = useState<string>(); const [online, setOnline] = useState(true); const setLocale = useSetLocale();
  const accept = useCallback((m: Me) => { setOwner(`${m.tenant.id}:${m.id}`); document.documentElement.dataset.ui = m.uiMode; setMe(m); }, []);
  const load = useCallback(async () => {
    setError(false);
    try {
      if (!(await refresh())) return toLogin();
      const m = await api<Me>('me'); localStorage.setItem('ps_me', JSON.stringify(m)); accept(m); if (isLocale(m.locale)) await setLocale(m.locale);
    } catch (e) {
      const saved = localStorage.getItem('ps_me');
      // Without internet the last signed-in person keeps working on this phone; the server checks everything again on sync.
      if ((e as ApiError).code === OFFLINE && saved) accept(JSON.parse(saved)); else setError(true);
    }
  }, [accept, setLocale]);
  useEffect(() => {
    whenSignedOut(toLogin); setFarmState(localStorage.getItem('ps_farm') ?? undefined); setOnline(navigator.onLine); void load();
    const on = () => { setOnline(true); void refresh().then(() => syncAll()).then(() => reload()).catch(() => undefined); }; const off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    const timer = setInterval(() => void syncAll().then((n) => { if (n) void reload(); }), 30_000);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); clearInterval(timer); };
  }, [load]);
  useEffect(() => { if (me) void syncAll().then((n) => { if (n) void reload(); }); }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo<Session | null>(() => me && ({
    me, online, farmId, simple: me.uiMode === 'SIMPLE', setMe: (m) => { localStorage.setItem('ps_me', JSON.stringify(m)); accept(m); },
    can: (p) => me.grants.some((g) => (!farmId || !g.farmId || g.farmId === farmId) && ROLE_PERMISSIONS[g.role].includes(p)),
    setFarm: (id) => { if (id) localStorage.setItem('ps_farm', id); else localStorage.removeItem('ps_farm'); setFarmState(id); },
    signOut: async () => { await api('auth/logout', 'POST').catch(() => undefined); setToken(null); localStorage.removeItem('ps_me'); localStorage.removeItem('ps_farm'); await forget(); window.location.assign('/login'); },
  }), [me, online, farmId, accept]);
  if (error) return failed(() => void load());
  if (!value) return loading;
  return <QueryClientProvider client={queryClient}><Region value={{ currency: value.me.tenant.currency, timezone: value.me.tenant.timezone }}><Ctx value={value}>{children}</Ctx></Region></QueryClientProvider>;
}
export const unsent = () => local.outbox.where('status').anyOf('SAVED', 'WAITING', 'FAILED', 'CONFLICT').count();
