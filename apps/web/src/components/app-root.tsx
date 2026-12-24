'use client';
import { Component, Suspense, lazy, useEffect, type ComponentType, type ReactNode } from 'react';
import type { Permission } from '@ps/shared';
import { useT } from '@/lib/i18n';
import { usePath } from '@/lib/nav';
import { SessionProvider, useSession } from '@/lib/session';
import { Art } from './art';
import { Shell } from './shell';
import { Button, Empty, LinkButton, Loading } from './ui';

type Loader = () => Promise<{ default: ComponentType<any> }>;
const ROUTES: Record<string, { load: Loader; need?: Permission }> = {
  '': { load: () => import('@/views/home') }, start: { load: () => import('@/views/start'), need: 'farm:write' }, entry: { load: () => import('@/views/entry'), need: 'daily:write' }, tasks: { load: () => import('@/views/tasks'), need: 'task:read' },
  batches: { load: () => import('@/views/batches'), need: 'batch:read' }, calendar: { load: () => import('@/views/calendar'), need: 'batch:read' }, farms: { load: () => import('@/views/farms'), need: 'farm:read' }, people: { load: () => import('@/views/people') },
  stock: { load: () => import('@/views/stock'), need: 'inventory:read' }, purchases: { load: () => import('@/views/purchases'), need: 'purchase:read' }, health: { load: () => import('@/views/health'), need: 'health:read' }, hatchery: { load: () => import('@/views/hatchery'), need: 'hatchery:read' },
  deliveries: { load: () => import('@/views/deliveries'), need: 'logistics:read' }, sales: { load: () => import('@/views/sales'), need: 'finance:read' }, finance: { load: () => import('@/views/finance'), need: 'finance:read' }, advisor: { load: () => import('@/views/advisor'), need: 'batch:read' },
  reports: { load: () => import('@/views/reports') }, guides: { load: () => import('@/views/guides') }, notifications: { load: () => import('@/views/notifications') }, settings: { load: () => import('@/views/settings') }, sync: { load: () => import('@/views/sync') }, more: { load: () => import('@/views/more') }, r: { load: () => import('@/views/resource') }, search: { load: () => import('@/views/search') },
};
const VIEWS = Object.fromEntries(Object.entries(ROUTES).map(([k, r]) => [k, lazy(r.load)]));

class Boundary extends Component<{ children: ReactNode; text: string; again: string }, { bad: boolean }> {
  state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <Empty art="alert" title={this.props.text} action={<Button onClick={() => this.setState({ bad: false })}>{this.props.again}</Button>} /> : this.props.children; }
}
function Screen() {
  const t = useT(); const path = usePath(); const { can } = useSession(); const key = path[0] ?? ''; const route = Object.hasOwn(ROUTES, key) ? ROUTES[key] : null; const View = VIEWS[key];
  if (!route) return <Empty title={t('ui.pageNotFound')} action={<LinkButton href="/app">{t('nav.home')}</LinkButton>} />;
  if (route.need && !can(route.need)) return <Empty art="alert" title={t('err.FORBIDDEN')} action={<LinkButton href="/app">{t('nav.home')}</LinkButton>} />;
  return <Boundary key={path.join('/')} text={t('err.INTERNAL')} again={t('ui.tryAgain')}><Suspense fallback={<Loading />}><View path={path.slice(1)} /></Suspense></Boundary>;
}
/** Keeps every screen on the phone, so the app opens and records can be entered without internet. */
function useOfflineShell() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(() => Promise.allSettled(Object.values(ROUTES).map((r) => r.load()))).then(() => { document.documentElement.dataset.offlineReady = '1'; }).catch(() => undefined);
  }, []);
}
export function AppRoot() {
  const t = useT(); useOfflineShell();
  const page = (body: ReactNode) => <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">{body}</main>;
  return <SessionProvider loading={page(<><Art name="hen" className="size-28 animate-[bob_1.2s_ease-in-out_infinite]" /><p role="status" className="font-display text-xl font-bold">{t('ui.opening')}</p></>)} failed={(retry) => page(<Empty art="sync" title={t('err.OFFLINE')} action={<Button onClick={retry}>{t('ui.tryAgain')}</Button>} />)}><Shell><Screen /></Shell></SessionProvider>;
}
