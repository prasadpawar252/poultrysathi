import Dexie, { type Table } from 'dexie';
import { ApiError, OFFLINE, api } from './api';

/** SAVED: only on this phone. WAITING: being sent. SYNCED: the server confirmed it. FAILED: the server refused it. CONFLICT: someone else saved the same thing. */
export type OutboxStatus = 'SAVED' | 'WAITING' | 'SYNCED' | 'FAILED' | 'CONFLICT';
export interface OutboxItem { id: string; owner: string; path: string; method: string; body: any; label: string; params?: Record<string, unknown>; status: OutboxStatus; error?: string; server?: any; createdAt: number; syncedAt?: number; tries: number }
interface Cached { key: string; at: number; data: any }
class LocalDb extends Dexie {
  outbox!: Table<OutboxItem, string>; cache!: Table<Cached, string>;
  constructor() { super('poultrysaathi'); this.version(1).stores({ outbox: 'id, owner, status, createdAt', cache: 'key, at' }); }
}
export const local = new LocalDb();
let owner = '';
export const setOwner = (o: string) => { owner = o; };
export const getOwner = () => owner;

/** Reads from the server, and from the last saved copy when there is no internet. */
export async function read<T = any>(path: string): Promise<T> {
  const key = `${owner}:${path}`;
  try { const data = await api<T>(path); void local.cache.put({ key, at: Date.now(), data }).catch(() => undefined); setStale(null); return data; }
  catch (e) {
    if (e instanceof ApiError && e.code === OFFLINE) { const c = await local.cache.get(key).catch(() => undefined); if (c) { setStale(c.at); return c.data; } }
    throw e;
  }
}
let stale: number | null = null; const subs = new Set<() => void>();
function setStale(x: number | null) { if (x === stale) return; stale = x; subs.forEach((f) => f()); }
export const staleStore = { subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, get: () => stale };

async function push(item: OutboxItem): Promise<any> {
  await local.outbox.update(item.id, { status: 'WAITING', tries: item.tries + 1, error: undefined });
  try {
    // The same id is sent on every try, so a lost answer can never create a second record.
    const data = await api(item.path, item.method, item.body, { 'x-client-id': item.id, ...(Date.now() - item.createdAt > 15_000 ? { 'x-offline-sync': '1' } : {}) });
    await local.outbox.update(item.id, { status: 'SYNCED', syncedAt: Date.now() }); return data;
  } catch (e) {
    const x = e instanceof ApiError ? e : new ApiError(500, 'INTERNAL');
    const retry = x.code === OFFLINE || x.status === 401 || x.status === 429 || x.status >= 500;
    const conflict = x.code === 'RECORD_EXISTS' || x.code === 'CHANGED_BY_SOMEONE';
    await local.outbox.update(item.id, retry ? { status: 'SAVED', error: x.code } : conflict ? { status: 'CONFLICT', error: x.code, server: x.details } : { status: 'FAILED', error: x.code });
    throw x;
  }
}
/** Writes to the phone first, then to the server. `synced` is true only after the server has confirmed. */
export async function save(path: string, body: any, label: string, params?: Record<string, unknown>, method = 'POST'): Promise<{ synced: boolean; data?: any }> {
  const item: OutboxItem = { id: crypto.randomUUID(), owner, path, method, body, label, params, status: 'SAVED', createdAt: Date.now(), tries: 0 };
  await local.outbox.add(item);
  try { return { synced: true, data: await push(item) }; }
  catch (e) {
    const x = e as ApiError; const now = await local.outbox.get(item.id);
    if (now?.status === 'SAVED') return { synced: false };
    await local.outbox.delete(item.id); throw x; // refused while the person is still on the form: let them correct it there
  }
}
let running = false;
export async function syncAll(): Promise<number> {
  if (running || !owner) return 0; running = true; let done = 0;
  try {
    // Oldest first: a later entry may depend on an earlier one.
    for (const i of (await local.outbox.where('owner').equals(owner).sortBy('createdAt')).filter((x) => x.status === 'SAVED' || x.status === 'WAITING')) {
      try { await push(i); done++; } catch (e) { if ((e as ApiError).code === OFFLINE || (e as ApiError).status === 401) break; }
    }
    const old = Date.now() - 14 * 86_400_000; await local.outbox.filter((x) => x.status === 'SYNCED' && x.createdAt < old).delete();
  } finally { running = false; }
  return done;
}
export const retry = async (id: string) => { await local.outbox.update(id, { status: 'SAVED' }); return syncAll(); };
export const discard = (id: string) => local.outbox.delete(id);
/** Keeps what this phone recorded, on top of the version the server has now. The change is written to the audit log. */
export async function keepMine(item: OutboxItem, reason: string) {
  const { batchId: _b, date: _d, version: _v, ...body } = item.body;
  await local.outbox.update(item.id, { status: 'SYNCED', syncedAt: Date.now(), error: 'REPLACED' });
  return save(`daily-records/${item.server.id}`, { ...body, version: item.server.version, reason }, item.label, item.params, 'PUT');
}
export const forget = async () => { await local.cache.clear(); };
