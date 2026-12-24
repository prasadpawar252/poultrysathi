'use client';
import { fieldSchema, RESOURCES, type Field } from '@ps/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronDown, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type ComponentProps } from 'react';
import { Controller, FormProvider, useFieldArray, useForm, useFormContext, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, OFFLINE, api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { reload, reloaded, useData, useSession } from '@/lib/session';
import { Button, Dialog, Notice, cn, errorText, useToast } from './ui';

export interface Choice { value: string; label: string; hint?: string }
type Vals = Record<string, any>;
export interface FormField extends Omit<Field, 'type'> {
  type: Field['type'] | 'select' | 'lines' | 'password' | 'month' | 'tags';
  label?: string; hint?: string; choices?: Choice[] | ((v: Vals) => Choice[]); show?: (v: Vals) => boolean; more?: boolean; lines?: FormField[]; farmScoped?: boolean; refQuery?: string; group?: string;
}
const DIGITS = /[०-९]/g;
/** Farmers may type १२३ or 1,234. Both mean the same number. */
export const plainNumber = (s: string) => s.replace(DIGITS, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[, ]/g, '');
const isNum = (t: string) => t === 'int' || t === 'number' || t === 'money';
const inputCls = 'block w-full min-h-12 rounded-xl border border-field bg-surface px-3.5 py-2 text-ink placeholder:text-muted/70 aria-[invalid=true]:border-danger aria-[invalid=true]:border-2';

function schemaOf(fields: FormField[], v?: Vals): z.ZodType {
  return z.object(Object.fromEntries(fields.map((f) => {
    if (f.show && v && !f.show(v)) return [f.name, z.any()];
    if (f.type === 'lines') return [f.name, z.array(schemaOf(f.lines!)).min(f.required ? 1 : 0, 'REQUIRED')];
    if (f.type === 'tags') return [f.name, z.array(z.string())];
    if (f.type === 'select') return [f.name, f.required ? z.string('REQUIRED').min(1, 'REQUIRED') : z.any()];
    if (f.type === 'password') return [f.name, z.string('REQUIRED').min(f.min ?? 8, f.min === 1 ? 'REQUIRED' : 'PASSWORD_TOO_SHORT')];
    if (f.type === 'month') return [f.name, z.string().regex(/^\d{4}-\d{2}$/, 'INVALID_DATE')];
    return [f.name, fieldSchema(f as Field)];
  })));
}
const initial = (fields: FormField[], given: Vals = {}): Vals => Object.fromEntries(fields.map((f) => [f.name, given[f.name] ?? (f.type === 'lines' ? [initial(f.lines!)] : f.type === 'tags' ? [] : f.type === 'bool' ? (f.default ?? false) : f.default ?? '')]));

export function FieldShell({ id, label, error, hint, optional, children, group }: { id: string; label: ReactNode; error?: string; hint?: ReactNode; optional?: boolean; children: ReactNode; group?: boolean }) {
  const t = useT(); const L = group ? 'div' : 'label';
  return <div role={group ? 'group' : undefined} aria-labelledby={group ? `${id}-l` : undefined}><L id={`${id}-l`} {...(group ? {} : { htmlFor: id })} className="mb-1 block font-medium">{label}{optional && <span className="font-normal text-muted"> ({t('ui.optional')})</span>}</L>{children}{hint && <p id={`${id}-h`} className="mt-1 text-sm text-muted">{hint}</p>}{error && <p id={`${id}-e`} role="alert" className="mt-1 font-medium text-danger-ink">{t.has(`err.${error}`) ? t(`err.${error}`) : t('err.INVALID_VALUE')}</p>}</div>;
}
export function NumberBox({ id, value, onChange, invalid, step, decimal = true, big, describedBy, label }: { id: string; value: any; onChange: (v: string) => void; invalid?: boolean; step?: number; decimal?: boolean; big?: boolean; describedBy?: string; label?: string }) {
  const t = useT(); const num = Number(plainNumber(String(value ?? ''))) || 0;
  const input = <input id={id} aria-label={label} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" value={value ?? ''} aria-invalid={invalid || undefined} aria-describedby={describedBy} onChange={(e) => onChange(plainNumber(e.target.value))} className={cn(inputCls, 'tabular-nums', big && 'min-h-20 text-center font-display text-4xl font-bold')} />;
  if (!step) return input;
  return <div className="flex items-stretch gap-2"><Button kind="soft" className={cn('w-14 shrink-0', big && 'w-20')} aria-label={t('ui.less')} onClick={() => onChange(String(Math.max(0, num - step)))}><Minus aria-hidden /></Button>{input}<Button kind="soft" className={cn('w-14 shrink-0', big && 'w-20')} aria-label={t('ui.moreCount')} onClick={() => onChange(String(num + step))}><Plus aria-hidden /></Button></div>;
}
/** Small sets are big buttons; long lists open a searchable sheet. Nothing needs a tiny dropdown. */
export function ChoiceBox({ id, value, onChange, choices, invalid, required, loading, labelledBy }: { id: string; value: any; onChange: (v: string) => void; choices: Choice[]; invalid?: boolean; required?: boolean; loading?: boolean; labelledBy?: string }) {
  const t = useT(); const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const cur = choices.find((c) => c.value === value);
  if (!loading && choices.length > 0 && choices.length <= 5 && choices.every((c) => c.label.length < 32)) return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">{choices.map((c) => <label key={c.value} className={cn('flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 py-1.5 font-medium has-focus-visible:outline-3 has-focus-visible:outline-brand', value === c.value ? 'border-brand bg-brand-soft text-brand-text ring-1 ring-brand' : 'border-field bg-surface', invalid && 'border-danger')}>
      <input type="radio" name={id} className="sr-only" checked={value === c.value} onChange={() => onChange(c.value)} onClick={() => { if (!required && value === c.value) onChange(''); }} />{value === c.value && <Check className="size-5" aria-hidden />}<span>{c.label}{c.hint && <span className="block text-sm font-normal text-muted">{c.hint}</span>}</span></label>)}</div>
  );
  const shown = choices.filter((c) => `${c.label} ${c.hint ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return <>
    <button type="button" id={id} aria-haspopup="dialog" aria-labelledby={labelledBy ? `${labelledBy} ${id}` : undefined} data-invalid={invalid || undefined} onClick={() => { setQ(''); setOpen(true); }} className={cn(inputCls, 'flex items-center gap-2 text-left', invalid && 'border-2 border-danger')}><span className={cn('min-w-0 flex-1 truncate', !cur && 'text-muted')}>{cur?.label ?? (loading ? t('ui.loading') : t('ui.choose'))}</span><ChevronDown className="size-5 shrink-0 text-muted" aria-hidden /></button>
    <Dialog open={open} onClose={() => setOpen(false)} title={t('ui.choose')}>
      {choices.length > 7 && <div className="relative mb-3"><Search className="absolute left-3 top-3.5 size-5 text-muted" aria-hidden /><input autoFocus aria-label={t('ui.search')} placeholder={t('ui.search')} value={q} onChange={(e) => setQ(e.target.value)} className={cn(inputCls, 'pl-10')} /></div>}
      <ul className="max-h-[55dvh] space-y-1 overflow-y-auto">{!required && value && <li><Button kind="ghost" className="w-full justify-start" onClick={() => { onChange(''); setOpen(false); }}>{t('ui.clearChoice')}</Button></li>}
        {shown.map((c) => <li key={c.value}><button type="button" aria-pressed={c.value === value} onClick={() => { onChange(c.value); setOpen(false); }} className={cn('flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-sunken', c.value === value && 'bg-brand-soft font-semibold text-brand-text')}><span className="flex-1">{c.label}{c.hint && <span className="block text-sm text-muted">{c.hint}</span>}</span>{c.value === value && <Check aria-hidden />}</button></li>)}
        {!shown.length && <li className="py-6 text-center text-muted">{t('ui.nothingFound')}</li>}</ul>
    </Dialog>
  </>;
}
/** Names of linked records (farm, shed, customer, …) for pickers. */
export function useRefChoices(key: string | undefined, o: { farmId?: string; query?: string } = {}) {
  const f = useFmt(); const r = key ? RESOURCES[key] : null;
  const q = useData<{ rows: any[] }>(r ? `r/${key}?size=200${o.farmId && r.farm !== 'none' && r.farm !== 'self' ? `&farmId=${o.farmId}` : ''}${o.query ? `&${o.query}` : ''}` : null, { farm: false });
  const choices = useMemo<Choice[]>(() => (q.data?.rows ?? []).filter((x) => key !== 'batches' || x.status === 'ACTIVE').map((x) => ({ value: x.id, label: key === 'categories' ? f.pick(x) : key === 'products' ? x.name : String(x[r!.title] ?? ''), hint: key === 'batches' ? `${f.num(x.liveCount)}` : key === 'employees' ? x.phone ?? undefined : undefined })), [q.data, key, f, r]);
  return { choices, loading: q.isPending && !!r, rows: q.data?.rows };
}
function RefBox({ f, id, value, onChange, invalid, farmId }: { f: FormField; id: string; value: any; onChange: (v: string) => void; invalid?: boolean; farmId?: string }) {
  const { choices, loading } = useRefChoices(f.ref, { farmId, query: f.refQuery });
  useEffect(() => { if (f.required && !value && choices.length === 1) onChange(choices[0].value); }, [choices]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (value && !loading && choices.length && !choices.some((c) => c.value === value) && f.ref !== 'farms') onChange(''); }, [farmId, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ChoiceBox id={id} labelledBy={`${id}-l`} value={value} onChange={onChange} choices={choices} invalid={invalid} required={f.required} loading={loading} />;
}
export function FieldInput({ f, prefix = '' }: { f: FormField; prefix?: string }) {
  const t = useT(); const uid = useId(); const { control } = useFormContext(); const all = useWatch({ control }) as Vals; const { simple } = useSessionSafe(); const name = `${prefix}${f.name}`; const id = `${uid}-${f.name}`;
  const label = f.label ?? t(`f.${f.name}`);
  if (f.show && !f.show(prefix ? { ...all, ...(name.split('.').slice(0, -1).reduce((o: any, k) => o?.[k], all) ?? {}) } : all)) return null;
  if (f.type === 'lines') return <Lines f={f} label={label} />;
  return <Controller control={control} name={name} render={({ field, fieldState }) => {
    const error = fieldState.error?.message; const invalid = !!error; const desc = [f.hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
    const base = { id, 'aria-invalid': invalid || undefined, 'aria-describedby': desc, className: inputCls, name, onBlur: field.onBlur, ref: field.ref } as const;
    const set = (v: any) => field.onChange(v); const choices = typeof f.choices === 'function' ? f.choices(all) : f.choices;
    const group = f.type === 'enum' || f.type === 'ref' || f.type === 'select' || f.type === 'tags';
    if (f.type === 'bool') return <div><label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl py-1"><input type="checkbox" checked={!!field.value} onChange={(e) => set(e.target.checked)} onBlur={field.onBlur} ref={field.ref} className="size-7 shrink-0 accent-brand" /><span className="font-medium">{label}</span></label>{f.hint && <p className="text-sm text-muted">{f.hint}</p>}</div>;
    const body = f.type === 'long' ? <textarea {...base} rows={3} value={field.value ?? ''} onChange={(e) => set(e.target.value)} />
      : isNum(f.type) ? <NumberBox id={id} value={field.value} onChange={set} invalid={invalid} describedBy={desc} decimal={f.type !== 'int'} step={simple && f.type === 'int' ? 1 : undefined} />
      : f.type === 'enum' ? <ChoiceBox id={id} labelledBy={`${id}-l`} value={field.value} onChange={set} invalid={invalid} required={f.required} choices={f.options!.map((o) => ({ value: o, label: t(`e.${o}`) }))} />
      : f.type === 'select' ? <ChoiceBox id={id} labelledBy={`${id}-l`} value={field.value} onChange={set} invalid={invalid} required={f.required} choices={choices ?? []} />
      : f.type === 'tags' ? <div className="flex flex-wrap gap-2">{(choices ?? []).map((c) => { const on = (field.value as string[]).includes(c.value); return <button key={c.value} type="button" aria-pressed={on} onClick={() => set(on ? field.value.filter((x: string) => x !== c.value) : [...field.value, c.value])} className={cn('min-h-11 rounded-xl border px-4 font-medium', on ? 'border-brand bg-brand-soft text-brand-text' : 'border-field')}>{on && '✓ '}{c.label}</button>; })}</div>
      : f.type === 'ref' ? <RefBox f={f} id={id} value={field.value} onChange={set} invalid={invalid} farmId={f.name !== 'farmId' && f.farmScoped !== false ? all.farmId || undefined : undefined} />
      : <DateOr {...base} type={f.type === 'text' ? 'text' : f.type === 'phone' ? 'tel' : f.type} autoComplete={f.type === 'password' ? 'new-password' : f.type === 'phone' ? 'tel' : f.type === 'email' ? 'email' : 'off'} value={field.value ?? ''} onChange={(e) => set(f.type === 'phone' ? e.target.value.replace(DIGITS, (d) => String(d.charCodeAt(0) - 0x966)) : e.target.value)} />;
    return <FieldShell id={id} label={label} error={error} hint={f.hint} optional={!f.required} group={group}>{body}</FieldShell>;
  }} />;
}
function useSessionSafe() { try { return useSession(); } catch { return { simple: true }; } }
function Lines({ f, label }: { f: FormField; label: string }) {
  const t = useT(); const { control, formState } = useFormContext(); const a = useFieldArray({ control, name: f.name }); const e: any = formState.errors[f.name];
  return <fieldset className="space-y-3"><legend className="mb-1 font-medium">{label}</legend>{a.fields.map((row, i) => <div key={row.id} className="rounded-xl border border-line bg-sunken p-3"><div className="grid gap-3 sm:grid-cols-2">{f.lines!.map((x) => <FieldInput key={x.name} f={x} prefix={`${f.name}.${i}.`} />)}</div>{a.fields.length > 1 && <Button kind="ghost" size="sm" className="mt-2 text-danger-ink" onClick={() => a.remove(i)}><Trash2 className="size-4" aria-hidden />{t('ui.removeLine')}</Button>}</div>)}
    {(e?.message || e?.root?.message) && <p role="alert" className="font-medium text-danger-ink">{t('err.REQUIRED')}</p>}<Button kind="soft" onClick={() => a.append(initial(f.lines!))}><Plus className="size-5" aria-hidden />{t('ui.addLine')}</Button></fieldset>;
}
const clean = (fields: FormField[], v: Vals): Vals => Object.fromEntries(fields.filter((f) => !f.show || f.show(v)).map((f) => [f.name, f.type === 'lines' ? (v[f.name] as Vals[]).map((x) => clean(f.lines!, x)) : v[f.name] === undefined || v[f.name] === '' ? null : v[f.name]]));

export interface FormProps { fields: FormField[]; values?: Vals; submit: (v: Vals, clientId: string) => Promise<any>; onDone?: (r: any) => void; button?: string; confirm?: boolean; success?: string | null; override?: Record<string, string>; onChange?: (v: Vals) => void; children?: (v: Vals) => ReactNode; onCancel?: () => void }
/** Every data-entry form in the app. In Simple Mode the person checks a plain summary before anything is saved. */
export function Form({ fields, values, submit, onDone, button: label, confirm, success, override, children, onCancel }: FormProps) {
  const t = useT(); const toast = useToast(); const { simple } = useSessionSafe(); const [review, setReview] = useState<Vals | null>(null); const [error, setError] = useState<ApiError | null>(null); const [busy, setBusy] = useState(false); const [more, setMore] = useState(false);
  const cid = useRef(crypto.randomUUID()); const flags = useRef<Vals>({}); const box = useRef<HTMLDivElement>(null);
  const form = useForm<Vals>({ defaultValues: initial(fields, values), resolver: (v, c, o) => (zodResolver(schemaOf(fields, v) as any) as any)(v, c, o) });
  const watched = useWatch({ control: form.control }) as Vals; const main = fields.filter((f) => !f.more), extra = fields.filter((f) => f.more);
  const send = async (v: Vals) => {
    setBusy(true); setError(null);
    try { const r = await submit({ ...clean(fields, { ...form.getValues(), ...v }), ...flags.current }, cid.current); cid.current = crypto.randomUUID(); if (success !== null) toast(r?.synced === false ? t('ui.savedOnDevice') : success ?? t('ui.saved'), r?.synced === false ? 'warn' : 'good'); if (r?.synced === false) void reload(); else await reloaded(); onDone?.(r?.data ?? r); }
    catch (e) {
      const x = e instanceof ApiError ? e : new ApiError(500, 'INTERNAL'); if (x.code !== OFFLINE) cid.current = crypto.randomUUID();
      setReview(null); setError(x); for (const [k, c] of Object.entries(x.fields)) { form.setError(k, { message: c }); if (extra.some((f) => f.name === k)) setMore(true); }
      setTimeout(() => box.current?.scrollIntoView({ block: 'center' }), 50);
    } finally { setBusy(false); }
  };
  const ask = confirm ?? simple; const okToOverride = error && override?.[error.code];
  if (review) return <div><Summary fields={fields} v={review} /><div className="mt-5 flex flex-wrap gap-3"><Button kind="outline" size="lg" className="flex-1" onClick={() => setReview(null)} disabled={busy}>{t('ui.change')}</Button><Button size="lg" className="flex-1" busy={busy} onClick={() => send(review)}>{t('ui.yesSave')}</Button></div></div>;
  return (
    <FormProvider {...form}><form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => { setError(null); if (ask) { setReview(form.getValues()); setTimeout(() => window.scrollTo(0, 0), 0); } else return send(v); }, (e) => { if (extra.some((f) => e[f.name])) setMore(true); })}>
      <div ref={box}>{error && <Notice tone="bad" action={okToOverride && <Button kind="outline" size="sm" onClick={() => { flags.current[override![error.code]] = true; void send(form.getValues()); }}>{t('ui.continueAnyway')}</Button>}>{errorText(t, error)}</Notice>}</div>
      {main.map((f) => <FieldInput key={f.name} f={f} />)}
      {extra.length > 0 && <><Button kind="ghost" aria-expanded={more} className="text-brand-text" onClick={() => setMore(!more)}><ChevronDown className={cn('size-5 transition-transform', more && 'rotate-180')} aria-hidden />{t('ui.moreDetails')}</Button>{more && <div className="space-y-5 border-l-2 border-line pl-4">{extra.map((f) => <FieldInput key={f.name} f={f} />)}</div>}</>}
      {children?.(watched)}
      <div className="flex flex-wrap gap-3">{onCancel && <Button kind="outline" size="lg" onClick={onCancel}>{t('ui.cancel')}</Button>}<Button type="submit" size="lg" busy={busy} className="flex-1">{ask ? t('ui.next') : label ?? t('ui.save')}</Button></div>
    </form></FormProvider>
  );
}
function Shown({ f, v, farmId }: { f: FormField; v: any; farmId?: string }) {
  const t = useT(); const fmt = useFmt(); const { choices } = useRefChoices(f.type === 'ref' ? f.ref : undefined, { farmId: f.name !== 'farmId' && f.farmScoped !== false ? farmId : undefined, query: f.refQuery });
  if (f.type === 'bool') return <>{v ? t('c.yes') : t('c.no')}</>; if (f.type === 'enum') return <>{t(`e.${v}`)}</>; if (f.type === 'date') return <>{fmt.date(v)}</>; if (f.type === 'money') return <>{fmt.money(v)}</>; if (isNum(f.type)) return <>{fmt.num(v, 3)}</>; if (f.type === 'ref') return <>{choices.find((c) => c.value === v)?.label ?? '…'}</>; if (f.type === 'password') return <>••••••••</>; return <>{String(v)}</>;
}
function Summary({ fields, v }: { fields: FormField[]; v: Vals }) {
  const t = useT(); const list = fields.filter((f) => (!f.show || f.show(v)) && v[f.name] !== '' && v[f.name] !== null && v[f.name] !== undefined && !(f.type === 'bool' && !v[f.name]) && !(f.type === 'tags' && !v[f.name].length));
  const label = (f: FormField, x: any, all: Vals) => { const c = typeof f.choices === 'function' ? f.choices(all) : f.choices; return f.type === 'select' ? c?.find((o) => o.value === x)?.label ?? x : f.type === 'tags' ? x.map((k: string) => c?.find((o) => o.value === k)?.label ?? k).join(', ') : <Shown f={f} v={x} farmId={v.farmId || undefined} />; };
  return <div><h2 className="mb-1 text-2xl">{t('ui.isThisCorrect')}</h2><p className="mb-4 text-muted">{t('ui.checkBeforeSave')}</p><dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">{list.map((f) => f.type === 'lines' ? <div key={f.name} className="py-3"><dt className="text-muted">{f.label ?? t(`f.${f.name}`)}</dt>{(v[f.name] as Vals[]).map((row, i) => <dd key={i} className="mt-1 rounded-lg bg-sunken p-2">{f.lines!.filter((x) => row[x.name] !== '' && row[x.name] != null && row[x.name] !== false && (!x.show || x.show({ ...v, ...row }))).map((x) => <span key={x.name} className="mr-4 inline-block"><span className="text-sm text-muted">{x.label ?? t(`f.${x.name}`)}: </span><strong>{label(x, row[x.name], { ...v, ...row })}</strong></span>)}</dd>)}</div>
    : <div key={f.name} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3"><dt className="text-muted">{f.label ?? t(`f.${f.name}`)}</dt><dd className="text-lg font-semibold">{label(f, v[f.name], v)}</dd></div>)}</dl></div>;
}
/** A button that opens a form in a sheet. */
export function FormDialog({ open, onClose, title, description, ...p }: FormProps & { open: boolean; onClose: () => void; title: string; description?: ReactNode }) {
  return <Dialog open={open} onClose={onClose} title={title} description={description}>{open && <Form {...p} onDone={(r) => { onClose(); p.onDone?.(r); }} />}</Dialog>;
}
export const post = (path: string) => (v: Vals, id: string) => api(path, 'POST', v, { 'x-client-id': id });
export function ActionButton({ path, body, children, confirm, method = 'POST', success, onDone, ...p }: { path: string; body?: any; confirm?: string; method?: string; success?: string; onDone?: (r: any) => void } & Omit<Parameters<typeof Button>[0], 'onClick'>) {
  const t = useT(); const toast = useToast(); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState(false);
  const run = async () => { setBusy(true); try { const r = await api(path, method, body ?? {}, method === 'POST' ? { 'x-client-id': crypto.randomUUID() } : {}); toast(success ?? t('ui.saved')); await reloaded(); setAsk(false); onDone?.(r); } catch (e) { toast(errorText(t, e), 'bad'); } finally { setBusy(false); } };
  return <><Button {...p} busy={busy && !ask} onClick={() => (confirm ? setAsk(true) : run())}>{children}</Button>{confirm && <Dialog open={ask} onClose={() => setAsk(false)} title={confirm}><div className="mt-4 flex gap-3"><Button kind="outline" size="lg" className="flex-1" onClick={() => setAsk(false)}>{t('ui.cancel')}</Button><Button size="lg" className="flex-1" kind={p.kind === 'danger' ? 'danger' : 'primary'} busy={busy} onClick={run}>{t('ui.yesContinue')}</Button></div></Dialog>}</>;
}
/** The browser draws dates in the phone's own format. The farm's format (24/12/2026) is shown over it until the field is being typed in. */
export function DateInput({ className, value, ...rest }: ComponentProps<'input'>) {
  const f = useFmt();
  return <span className="date-box relative block"><input {...rest} type="date" value={value} className={cn(className, 'w-full min-w-40')} />{value && <span aria-hidden className="date-text pointer-events-none absolute inset-y-0 left-3 flex items-center tabular-nums">{f.date(String(value))}</span>}</span>;
}
const DateOr = (p: ComponentProps<'input'>) => (p.type === 'date' ? <DateInput {...p} /> : <input {...p} />);
