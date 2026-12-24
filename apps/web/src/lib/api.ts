/** One place that talks to the API. The access token lives in memory only; the refresh cookie is not readable here. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly details?: any) { super(code); }
  get fields(): Record<string, string> { return Array.isArray(this.details) ? Object.fromEntries(this.details.filter((d) => d?.field).map((d) => [d.field, d.code])) : {}; }
}
export const OFFLINE = 'OFFLINE';
let token: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: () => void = () => undefined;
export const setToken = (t: string | null) => { token = t; };
export const whenSignedOut = (f: () => void) => { onSignedOut = f; };

async function call(path: string, init: RequestInit): Promise<Response> {
  try { return await fetch(`/api/v1/${path}`, { ...init, credentials: 'same-origin', signal: init.signal ?? AbortSignal.timeout(20_000), headers: { ...(init.headers as object), ...(token ? { authorization: `Bearer ${token}` } : {}) } }); }
  catch { throw new ApiError(0, OFFLINE); }
}
/** True when signed in, false when the session has ended. Throws OFFLINE when the server cannot be reached. */
export function refresh(): Promise<boolean> {
  // Tabs share one refresh cookie, so only one tab may rotate it at a time.
  const run = async () => {
    const r = await call('auth/refresh', { method: 'POST' });
    if (r.status >= 500) throw new ApiError(0, OFFLINE);
    if (!r.ok) { token = null; return false; }
    token = (await r.json()).accessToken; return true;
  };
  return (refreshing ??= (navigator.locks ? navigator.locks.request('ps-refresh', run) as unknown as Promise<boolean> : run()).finally(() => { refreshing = null; }));
}
export async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  let r = await call(path, init);
  if (r.status === 401 && !path.startsWith('auth/')) { if (await refresh()) r = await call(path, init); else onSignedOut(); }
  if (!r.ok) {
    const b = await r.json().catch(() => null);
    if (r.status >= 502 && !b?.code) throw new ApiError(0, OFFLINE);
    throw new ApiError(r.status, b?.code ?? 'INTERNAL', b?.details);
  }
  return r;
}
export async function api<T = any>(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const r = await raw(path, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers } });
  return r.status === 204 ? (undefined as T) : r.json();
}
export const qs = (o: Record<string, unknown>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); const s = p.toString(); return s ? `?${s}` : ''; };
