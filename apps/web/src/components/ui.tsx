'use client';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { CircleAlert, CircleCheck, CloudOff, Info, LoaderCircle, RefreshCw, TriangleAlert, Volume2, X } from 'lucide-react';
import { Dialog as D, Slot, Tabs as RTabs } from 'radix-ui';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type MouseEvent } from 'react';
import { twMerge } from 'tailwind-merge';
import { ApiError, OFFLINE } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { A } from '@/lib/nav';
import { speechOut } from '@/lib/speech';
import { Art } from './art';

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

const button = cva('inline-flex items-center justify-center gap-2 rounded-xl font-semibold leading-tight text-center transition-colors disabled:opacity-55 disabled:cursor-not-allowed select-none', {
  variants: {
    kind: { primary: 'bg-brand text-brand-ink hover:bg-brand-strong', soft: 'bg-brand-soft text-brand-text hover:brightness-97 dark:hover:brightness-125', outline: 'border border-field bg-surface text-ink hover:bg-sunken', ghost: 'text-ink hover:bg-sunken', danger: 'bg-danger text-white dark:text-[#2b0d0a] hover:brightness-90', sun: 'bg-sun text-[#2b2200] hover:brightness-95' },
    size: { sm: 'min-h-9 px-3 text-sm', md: 'min-h-11 px-4', lg: 'min-h-14 px-6 text-lg rounded-2xl', icon: 'size-11' },
  }, defaultVariants: { kind: 'primary', size: 'md' },
});
export function Button({ kind, size, className, busy, children, asChild, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button> & { busy?: boolean; asChild?: boolean }) {
  if (asChild) return <Slot.Root className={cn(button({ kind, size }), className)} {...p}>{children}</Slot.Root>;
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy || undefined} className={cn(button({ kind, size }), className)}>{busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}{children}</button>;
}
export const LinkButton = ({ href, kind, size, className, children, ...p }: { href: string; className?: string; children: ReactNode; 'aria-label'?: string } & VariantProps<typeof button>) => <A href={href} className={cn(button({ kind, size }), className)} {...p}>{children}</A>;

export const Card = ({ className, ...p }: HTMLAttributes<HTMLElement>) => <section className={cn('rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5', className)} {...p} />;
export const H2 = ({ className, ...p }: HTMLAttributes<HTMLHeadingElement>) => <h2 className={cn('text-xl', className)} {...p} />;
export const Muted = ({ className, ...p }: HTMLAttributes<HTMLParagraphElement>) => <p className={cn('text-muted', className)} {...p} />;

export function PageHead({ title, sub, back, actions, art }: { title: ReactNode; sub?: ReactNode; back?: string; actions?: ReactNode; art?: string }) {
  const t = useT();
  return (
    <div className="mb-5">
      {back && <A href={back} className="no-print -ml-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-medium text-brand-text hover:bg-brand-soft"><span aria-hidden>←</span> {t('ui.back')}</A>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {art && <Art name={art} className="size-14 pro:size-11" />}
        <div className="min-w-0 flex-1 basis-48"><h1 className="text-2xl sm:text-3xl">{title}</h1>{sub && <div className="text-muted">{sub}</div>}</div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
const TONE = { good: 'bg-brand-soft text-brand-text', warn: 'bg-warn-soft text-warn-ink', bad: 'bg-danger-soft text-danger-ink', plain: 'bg-sunken text-ink' } as const;
export type Tone = keyof typeof TONE;
const STATUS: Record<string, Tone> = Object.fromEntries([...'ACTIVE PRESENT DONE APPROVED DELIVERED RECEIVED AVAILABLE AUTHORIZED PAID COMPLETED HATCHED SOLD WORKING RESOLVED CONFIRMED SYNCED'.split(' ').map((k) => [k, 'good']), ...'PENDING AWAITING_APPROVAL REQUESTED DRAFT PART_PAID PART_RECEIVED DELAYED ON_LEAVE HALF_DAY UPCOMING TODAY MEDIUM PARTIALLY_DELIVERED NEEDS_SERVICE CLEANING SAVED WAITING OPEN VET_INFORMED IN_TRANSIT DISPATCHED'.split(' ').map((k) => [k, 'warn']), ...'ABSENT REJECTED OVERDUE QUARANTINED EXPIRED BLOCKED HIGH CANCELLED BROKEN FAILED CONFLICT'.split(' ').map((k) => [k, 'bad'])]) as never;
export const Badge = ({ tone = 'plain', className, children }: { tone?: Tone; className?: string; children: ReactNode }) => <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium', TONE[tone], className)}>{children}</span>;
export function Status({ v, className }: { v: string | null | undefined; className?: string }) { const t = useT(); return v ? <Badge tone={STATUS[v] ?? 'plain'} className={className}>{t(`e.${v}`)}</Badge> : null; }

export function Notice({ tone = 'warn', children, className, action }: { tone?: Tone; children: ReactNode; className?: string; action?: ReactNode }) {
  const I = tone === 'bad' ? CircleAlert : tone === 'good' ? CircleCheck : tone === 'warn' ? TriangleAlert : Info;
  return <div role={tone === 'bad' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-3 rounded-xl p-3', TONE[tone], className)}><I className="size-6 shrink-0" aria-hidden /><div className="min-w-0 flex-1 basis-40">{children}</div>{action}</div>;
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-xl bg-sunken', className)} />;
export function Loading({ rows = 3 }: { rows?: number }) { const t = useT(); return <div role="status" className="space-y-3"><span className="sr-only">{t('ui.loading')}</span>{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>; }
export function Empty({ art = 'hen', title, text, action }: { art?: string; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-10 text-center"><Art name={art} className="size-24" /><p className="font-display text-xl font-bold">{title}</p>{text && <p className="max-w-md text-muted">{text}</p>}{action}</div>;
}
export function errorText(t: ReturnType<typeof useT>, e: unknown): string {
  const x = e instanceof ApiError ? e : null; const code = x?.code ?? 'INTERNAL'; const key = code.endsWith('_NOT_FOUND') ? 'err.NOT_FOUND' : `err.${code}`; let s = t.has(key) ? t(key) : t('err.INTERNAL');
  const d = x?.details; if (d && typeof d === 'object' && !Array.isArray(d)) for (const k of ['available', 'capacity', 'birds', 'remaining', 'free', 'due', 'until', 'expected', 'dispatched', 'product']) if (d[k] !== undefined && (typeof d[k] === 'number' || typeof d[k] === 'string')) s += ` ${t(`ui.d_${k}`, { value: d[k] })}`;
  return s;
}
export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  const t = useT(); const offline = error instanceof ApiError && error.code === OFFLINE;
  return <Notice tone={offline ? 'warn' : 'bad'} action={retry && <Button kind="outline" size="sm" onClick={retry}><RefreshCw className="size-4" aria-hidden />{t('ui.tryAgain')}</Button>}>{offline ? <span className="inline-flex items-center gap-2"><CloudOff className="size-5" aria-hidden />{t('ui.offlineNoCopy')}</span> : errorText(t, error)}</Notice>;
}
/** Loading, error and empty states in one place, so no page forgets one. */
export function Async<T>({ q, children, empty, rows }: { q: { data?: T; error: unknown; isPending: boolean; refetch: () => unknown }; children: (d: T) => ReactNode; empty?: ReactNode; rows?: number }) {
  if (q.data === undefined) return q.error ? <ErrorBox error={q.error} retry={() => q.refetch()} /> : <Loading rows={rows} />;
  if (empty && Array.isArray(q.data) && !q.data.length) return <>{empty}</>;
  return <>{children(q.data)}</>;
}

export function Dialog({ open, onClose, title, children, wide, description }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean; description?: ReactNode }) {
  const t = useT();
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()}><D.Portal>
      <D.Overlay className="fixed inset-0 z-40 bg-black/50" />
      <D.Content {...(description ? {} : { 'aria-describedby': undefined })} className={cn('fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(94vw,34rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl', wide && 'sm:w-[min(94vw,56rem)]')}>
        <div className="mb-3 flex items-start gap-3"><D.Title className="flex-1 text-xl font-bold">{title}</D.Title><D.Close asChild><Button kind="ghost" size="icon" aria-label={t('ui.close')} className="-mr-2 -mt-2"><X className="size-6" aria-hidden /></Button></D.Close></div>
        {description && <D.Description className="mb-4 text-muted">{description}</D.Description>}{children}
      </D.Content></D.Portal></D.Root>
  );
}
export function Tabs({ tabs, value, onChange, label }: { tabs: [string, ReactNode][]; value: string; onChange: (v: string) => void; label: string }) {
  return <RTabs.Root value={value} onValueChange={onChange} className="no-print mb-4"><RTabs.List aria-label={label} className="flex gap-1 overflow-x-auto rounded-xl bg-sunken p-1">{tabs.map(([k, l]) => <RTabs.Trigger key={k} value={k} aria-controls={undefined} className="min-h-10 flex-1 whitespace-nowrap rounded-lg px-4 font-medium text-muted data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-card">{l}</RTabs.Trigger>)}</RTabs.List></RTabs.Root>;
}

type ToastItem = { id: number; text: string; tone: Tone };
const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, set] = useState<ToastItem[]>([]); const n = useRef(0);
  const add = useCallback((text: string, tone: Tone = 'good') => { const id = ++n.current; set((l) => [...l.slice(-2), { id, text, tone }]); setTimeout(() => set((l) => l.filter((x) => x.id !== id)), tone === 'bad' ? 9000 : 5000); }, []);
  return <ToastCtx value={add}>{children}<div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-4 lg:bottom-6">{list.map((x) => <Notice key={x.id} tone={x.tone} className="border border-line text-lg font-medium shadow-lg">{x.text}</Notice>)}</div></ToastCtx>;
}
export function Speak({ text, className, label }: { text: string | (() => string); className?: string; label?: string }) {
  const t = useT(); const { locale } = useFmt(); const toast = useToast(); const [on, set] = useState(false);
  useEffect(() => () => speechOut.stop(), []);
  return <Button kind="soft" className={cn(label ? '' : 'size-11 p-0', className)} aria-label={label ? undefined : t('ui.listen')} aria-pressed={on} onClick={async () => { if (on) { speechOut.stop(); set(false); return; } set(true); const r = await speechOut.speak(typeof text === 'string' ? text : text(), locale); set(false); if (r === 'NO_VOICE') toast(t('ui.noVoiceInstalled'), 'warn'); }}><Volume2 className={cn('size-6', on && 'animate-pulse')} aria-hidden />{label}</Button>;
}
export function Stat({ label, value, sub, art, href, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; art?: string; href?: string; tone?: Tone }) {
  const body = <>{art && <Art name={art} className="size-12 max-sm:size-10" />}<div className="min-w-0"><div className="text-sm text-muted">{label}</div><div className={cn('font-display whitespace-nowrap text-xl font-bold leading-tight tabular-nums xl:text-[1.4rem]', tone === 'bad' && 'text-danger-ink', tone === 'good' && 'text-brand-text')}>{value}</div>{sub && <div className="text-sm text-muted">{sub}</div>}</div></>;
  const c = 'flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card max-sm:flex-col max-sm:items-start max-sm:gap-1.5';
  return href ? <A href={href} className={cn(c, 'hover:border-brand')}>{body}</A> : <div className={c}>{body}</div>;
}
export const Stats = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn('mb-5 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]', className)}>{children}</div>;

export interface Col<R> { key: string; head: ReactNode; cell: (r: R) => ReactNode; num?: boolean; main?: boolean }
/** A table on wide screens and a list of cards on phones, from one description. */
export function DataTable<R>({ cols, rows, id, onRow, actions, caption }: { cols: Col<R>[]; rows: R[]; id: (r: R, i: number) => string; onRow?: (r: R) => void; actions?: (r: R) => ReactNode; caption: string }) {
  const t = useT(); const main = cols.find((c) => c.main) ?? cols[0]; const rest = cols.filter((c) => c !== main);
  // The whole row opens with a tap. The name stays a real button for keyboards and screen readers.
  const tap = (r: R) => (onRow ? { onClick: (e: MouseEvent<HTMLElement>) => { if (!(e.target as HTMLElement).closest('a,button,input,label') && !getSelection()?.toString()) onRow(r); } } : {}); const over = onRow && 'cursor-pointer hover:border-brand';
  return (
    <>
      <ul aria-label={caption} className="space-y-3 md:hidden">{rows.map((r, i) => <li key={id(r, i)} {...tap(r)} className={cn('rounded-2xl border border-line bg-surface p-4', over)}>
        {onRow ? <button type="button" className="block w-full text-left text-lg font-semibold text-brand-text" onClick={() => onRow(r)}>{main.cell(r)}</button> : <div className="text-lg font-semibold">{main.cell(r)}</div>}
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">{rest.map((c) => { const v = c.cell(r); return v === null || v === undefined || v === '' || v === '–' ? null : <div key={c.key} className="min-w-0"><dt className="text-sm text-muted">{c.head}</dt><dd className="break-words">{v}</dd></div>; })}</dl>
        {actions && <div className="mt-3 flex flex-wrap gap-2 empty:hidden">{actions(r)}</div>}</li>)}</ul>
      <div tabIndex={0} role="region" aria-label={caption} className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block"><table className="w-full text-left"><caption className="sr-only">{caption}</caption>
        <thead><tr className="border-b border-line bg-sunken text-sm text-muted">{cols.map((c) => <th key={c.key} scope="col" className={cn('whitespace-nowrap px-3 py-2.5 font-medium', c.num && 'text-right')}>{c.head}</th>)}{actions && <th scope="col" className="px-3"><span className="sr-only">{t('ui.actions')}</span></th>}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={id(r, i)} {...tap(r)} className={cn('border-b border-line last:border-0', onRow && 'cursor-pointer hover:bg-sunken')}>{cols.map((c) => <td key={c.key} className={cn('px-3 py-2.5 align-middle', c.num && 'text-right')}>{onRow && c === main ? <button type="button" className="min-h-6 text-left font-semibold text-brand-text underline-offset-4 hover:underline" onClick={() => onRow(r)}>{c.cell(r)}</button> : (c.cell(r) ?? '–')}</td>)}{actions && <td className="px-3 py-1.5"><div className="flex justify-end gap-2">{actions(r)}</div></td>}</tr>)}</tbody></table></div>
    </>
  );
}
