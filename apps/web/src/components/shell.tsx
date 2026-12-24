'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, CloudCheck, CloudOff, CloudUpload, Ellipsis, House, ListChecks, Mic, NotebookPen, Search } from 'lucide-react';
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { MENU } from '@/lib/menu';
import { A, go, usePath } from '@/lib/nav';
import { getOwner, local, staleStore } from '@/lib/offline';
import { useData, useSession } from '@/lib/session';
import { Art } from './art';
import { LanguageMenu } from './language';
import { Logo } from './logo';
import { Button, Dialog, Notice, cn } from './ui';
import { VoiceSheet } from './voice';

export function useOutbox() { return useLiveQuery(() => local.outbox.where('owner').equals(getOwner()).filter((x) => x.status !== 'SYNCED').toArray(), [], []) ?? []; }
function SyncPill() {
  const t = useT(); const { online } = useSession(); const out = useOutbox(); const bad = out.some((x) => x.status === 'FAILED' || x.status === 'CONFLICT');
  const [I, text, tone] = bad ? [CloudUpload, t('ui.syncProblem'), 'text-danger-ink bg-danger-soft'] : out.length ? [CloudUpload, t('ui.waitingCount', { count: out.length }), 'text-warn-ink bg-warn-soft'] : !online ? [CloudOff, t('ui.offline'), 'text-warn-ink bg-warn-soft'] : [CloudCheck, t('ui.allSynced'), 'text-brand-text'];
  return <A href="/app/sync" aria-label={text as string} className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium', tone as string)}><I className="size-6" aria-hidden /><span className={out.length || !online ? 'max-sm:sr-only' : 'max-lg:sr-only'}>{text as string}</span></A>;
}
function FarmPicker() {
  const t = useT(); const { farmId, setFarm } = useSession(); const q = useData<{ rows: any[] }>('r/farms?size=200', { farm: false }); const rows = q.data?.rows ?? [];
  if (rows.length < 2) return rows[0] ? <span className="truncate font-medium max-sm:hidden">{rows[0].name}</span> : null;
  // Padding with an "all farms" row keeps the list a searchable sheet, not radio buttons, in the header.
  return <FarmSheet rows={rows} farmId={farmId} setFarm={setFarm} all={t('ui.allFarms')} title={t('ui.chooseFarm')} />;
}
function FarmSheet({ rows, farmId, setFarm, all, title }: { rows: any[]; farmId?: string; setFarm: (id?: string) => void; all: string; title: string }) {
  const [open, set] = useState(false); const cur = rows.find((r) => r.id === farmId)?.name ?? all;
  return <><Button kind="ghost" className="min-w-0 max-w-44 px-2" onClick={() => set(true)} aria-label={`${title}: ${cur}`}><Art name="shed" plain className="size-7" /><span className="truncate">{cur}</span></Button><Dialog open={open} onClose={() => set(false)} title={title}><div className="space-y-2">{[{ id: undefined, name: all }, ...rows].map((r) => <Button key={r.id ?? 'all'} kind={r.id === farmId ? 'soft' : 'outline'} size="lg" className="w-full justify-start" aria-pressed={r.id === farmId} onClick={() => { setFarm(r.id); set(false); }}>{r.name}</Button>)}</div></Dialog></>;
}
export function Shell({ children }: { children: ReactNode }) {
  const t = useT(); const f = useFmt(); const { me, simple, can } = useSession(); const path = usePath(); const [voice, setVoice] = useState(false); const [q, setQ] = useState('');
  const stale = useSyncExternalStore(staleStore.subscribe, staleStore.get, () => null); const notes = useData<any[]>('notifications', { farm: false, refetch: 60_000 }); const unread = notes.data?.filter((n) => !n.readAt).length ?? 0;
  const cur = `/app${path[0] ? `/${path[0]}` : ''}`; const saveLocale = (l: string) => { void api('me', 'PATCH', { locale: l }).then((m) => localStorage.setItem('ps_me', JSON.stringify(m))).catch(() => undefined); };
  const canTalk = can('daily:write') || can('ai:read');
  const tabs = [{ href: '/app', key: 'home', I: House }, ...(can('daily:write') ? [{ href: '/app/entry', key: 'entry', I: NotebookPen }] : can('logistics:read') ? [{ href: '/app/deliveries', key: 'deliveries', I: ListChecks }] : []), ...(can('task:read') ? [{ href: '/app/tasks', key: 'tasks', I: ListChecks }] : []), { href: '/app/more', key: 'more', I: Ellipsis }]; const half = Math.ceil(tabs.length / 2);
  const Tab = ({ href, key: k, I }: (typeof tabs)[number]) => <A key={k} href={href} aria-current={cur === href ? 'page' : undefined} className={cn('flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-medium', cur === href ? 'text-brand-text' : 'text-muted')}><I className={cn('size-7 rounded-full', cur === href && 'stroke-[2.6]')} aria-hidden />{t(k === 'entry' ? 'nav.tabEntry' : `nav.${k}`)}</A>;
  return (
    <div className={cn('min-h-dvh', !simple && 'lg:grid lg:grid-cols-[15.5rem_1fr]')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:p-3">{t('ui.skip')}</a>
      {!simple && <nav aria-label={t('nav.menu')} className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-line bg-surface px-3 py-4 lg:block"><A href="/app" className="mb-3 block px-2"><Logo className="text-lg" /></A>{MENU.map((g) => { const items = g.items.filter((i) => !i.need || can(i.need)); return items.length ? <div key={g.group} className="mb-3"><p className="px-3 pb-1 text-sm text-muted">{t(`nav.g_${g.group}`)}</p>{items.map((i) => <A key={i.key} href={i.href} aria-current={cur === i.href ? 'page' : undefined} className={cn('flex min-h-9 items-center gap-2.5 rounded-lg px-3 font-medium', cur === i.href ? 'bg-brand-soft text-brand-text' : 'hover:bg-sunken')}><Art name={i.art} plain className="size-6" />{t(`nav.${i.key}`)}</A>)}</div> : null; })}</nav>}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur"><div className={cn('mx-auto flex h-16 items-center gap-1 px-3', simple ? 'max-w-4xl' : 'max-w-7xl lg:px-6')}>
          <A href="/app" aria-label="PoultrySaathi" className={cn('mr-1', !simple && 'lg:hidden')}><Art name="hen" className="size-11 !rounded-xl" /></A><FarmPicker />
          {!simple && <form role="search" className="relative ml-2 hidden max-w-sm flex-1 md:block" onSubmit={(e: FormEvent) => { e.preventDefault(); if (q.trim()) go(`/app/search?q=${encodeURIComponent(q.trim())}`); }}><Search className="absolute left-3 top-2.5 size-5 text-muted" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('ui.search')} placeholder={t('ui.searchHint')} className="min-h-10 w-full rounded-xl border border-field bg-surface pl-10 pr-3" /></form>}
          <div className="ml-auto flex items-center"><SyncPill /><LanguageMenu compact onPick={saveLocale} /><A href="/app/notifications" className="relative grid size-11 place-items-center rounded-xl hover:bg-sunken" aria-label={t('ui.notificationsCount', { count: unread })}><Bell className="size-6" aria-hidden />{unread > 0 && <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-white dark:text-black">{unread > 9 ? '9+' : unread}</span>}</A></div>
        </div></header>
        {me.tenant.isDemo && <p className="bg-sun-soft px-4 py-1 text-center text-sm font-medium text-sun-ink">{t('ui.demoData')}</p>}
        <main id="main" tabIndex={-1} className={cn('mx-auto px-4 pb-32 pt-5 outline-none', simple ? 'max-w-4xl' : 'max-w-7xl lg:px-6 lg:pb-10')}>{stale && <Notice className="mb-4">{t('ui.showingSaved', { at: f.time(stale) })}</Notice>}{children}</main>
      </div>
      <nav aria-label={t('nav.quick')} className={cn('fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]', !simple && 'lg:hidden')}><div className="mx-auto flex max-w-2xl items-stretch">{tabs.slice(0, half).map(Tab)}
        {canTalk && <button type="button" onClick={() => setVoice(true)} className="flex flex-1 flex-col items-center justify-end gap-0.5 pb-1.5 text-sm font-semibold text-brand-text"><span className="-mt-6 grid size-16 place-items-center rounded-full border-4 border-bg bg-brand text-brand-ink"><Mic className="size-8" aria-hidden /></span>{t('nav.speak')}</button>}{tabs.slice(half).map(Tab)}</div></nav>
      {!simple && canTalk && <Button size="lg" className="fixed bottom-6 right-6 z-30 hidden rounded-full shadow-lg lg:inline-flex" onClick={() => setVoice(true)}><Mic aria-hidden />{t('nav.speak')}</Button>}
      <VoiceSheet open={voice} onClose={() => setVoice(false)} />
    </div>
  );
}
