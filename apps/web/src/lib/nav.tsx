'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import type { AnchorHTMLAttributes, MouseEvent } from 'react';

/** Every /app screen shares one page shell, so moving between screens needs no server trip and works offline. */
let guard: (() => boolean) | null = null;
export const setLeaveGuard = (f: (() => boolean) | null) => { guard = f; };
export function go(href: string, replace = false) {
  if (!href.startsWith('/app')) { window.location.assign(href); return; }
  if (guard && !guard()) return; guard = null;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', href); window.scrollTo(0, 0);
  setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
}
export function A({ href, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={href} {...p} onClick={(e: MouseEvent<HTMLAnchorElement>) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || p.target) return; e.preventDefault(); go(href); }} />;
}
export const usePath = () => (usePathname() ?? '/app').replace(/^\/app\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
export const useQuery1 = (k: string) => useSearchParams()?.get(k) ?? undefined;
export function setQuery(o: Record<string, string | undefined>) { const u = new URL(window.location.href); for (const [k, v] of Object.entries(o)) if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); window.history.replaceState(null, '', u.pathname + u.search); }
