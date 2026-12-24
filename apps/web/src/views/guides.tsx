'use client';
import { GUIDES, type Guide } from '@ps/shared';
import { useState } from 'react';
import { Art } from '@/components/art';
import { FormDialog, post } from '@/components/form';
import { Async, Badge, Button, Card, Empty, H2, LinkButton, Muted, Notice, PageHead, Speak, useToast, cn, errorText } from '@/components/ui';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { A } from '@/lib/nav';
import { useData, useSession } from '@/lib/session';

const AREAS: [Guide['area'], string][] = [['BIRDS', 'chick'], ['FEED', 'feed'], ['EGGS', 'egg'], ['HEALTH', 'health'], ['HATCHERY', 'hatchery'], ['DELIVERY', 'truck'], ['CLEAN', 'water']];
export default function Guides({ path }: { path: string[] }) { const g = GUIDES.find((x) => x.code === path[0]); return path[0] ? <One g={g} code={path[0]} /> : <All />; }
function All() {
  const t = useT(); const { locale } = useFmt(); const { can } = useSession(); const own = useData<any[]>('sops', { farm: false }); const [add, setAdd] = useState(false); const mine = own.data?.filter((x) => x.locale === locale) ?? [];
  return <div><PageHead art="guide" title={t('nav.guides')} sub={t('gd.sub')} actions={can('farm:write') && <Button kind="outline" onClick={() => setAdd(true)}>{t('gd.add')}</Button>} />{mine.length > 0 && <section className="mb-7"><H2 className="mb-3">{t('gd.own')}</H2><ul className="grid gap-3 sm:grid-cols-2">{mine.map((x) => <Tile key={x.id} href={`/app/guides/${x.code}`} art="guide" title={x.title} />)}</ul></section>}
    {AREAS.map(([a, art]) => <section key={a} className="mb-7"><H2 className="mb-3">{t(`g.a_${a}`)}</H2><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{GUIDES.filter((g) => g.area === a).map((g) => <Tile key={g.code} href={`/app/guides/${g.code}`} art={art} title={g.title[locale]} />)}</ul></section>)}
    <FormDialog open={add} onClose={() => setAdd(false)} title={t('gd.add')} description={t('gd.addHelp')} submit={post('sops')} fields={[{ name: 'title', type: 'text', required: true }, { name: 'code', type: 'text', required: true, hint: t('gd.codeHint') }, { name: 'objective', type: 'long', required: true }, { name: 'body', type: 'long', required: true }, { name: 'source', type: 'text', required: true, label: t('gd.source') }, { name: 'kind', type: 'enum', options: ['SOP', 'BREED_MANUAL', ...(can('authorize:write') ? ['VET_PROTOCOL'] : [])], required: true, default: 'SOP' }, { name: 'locale', type: 'select', required: true, default: locale, choices: [{ value: 'mr', label: 'मराठी' }, { value: 'hi', label: 'हिन्दी' }, { value: 'en', label: 'English' }] }]} /></div>;
}
const Tile = ({ href, art, title }: { href: string; art: string; title: string }) => <li><A href={href} className="flex h-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-lg font-medium hover:border-brand"><Art name={art} className="size-14" />{title}</A></li>;
function One({ g, code }: { g?: Guide; code: string }) {
  const t = useT(); const { locale, today } = useFmt(); const { farmId, me } = useSession(); const own = useData<any[]>('sops', { farm: false }); const farms = useData<{ rows: any[] }>('r/farms?size=200', { farm: false }); const toast = useToast(); const [done, setDone] = useState<number[]>([]); const [busy, setBusy] = useState(false); const o = own.data?.find((x) => x.code === code && x.locale === locale) ?? own.data?.find((x) => x.code === code);
  if (!g && own.isPending) return <Async q={own}>{() => null}</Async>; if (!g && !o) return <Empty art="guide" title={t('err.NOT_FOUND')} />;
  const title = o?.title ?? g!.title[locale]; const objective = o?.objective ?? g!.objective[locale]; const steps: string[] = o?.body ?? g!.steps[locale]; const art = AREAS.find((a) => a[0] === g?.area)?.[1] ?? 'guide'; const farm = farmId ?? farms.data?.rows[0]?.id;
  const finish = async () => { setBusy(true); try { await api('sops/complete', 'POST', { farmId: farm, code, date: today(), checklist: steps, doneBy: me.name }, { 'x-client-id': crypto.randomUUID() }); toast(t('gd.recorded')); setDone([]); } catch (e) { toast(errorText(t, e), 'bad'); } finally { setBusy(false); } };
  return <div className="mx-auto max-w-2xl"><PageHead back="/app/guides" art={art} title={title} sub={objective} actions={<Speak label={t('ui.listen')} text={() => [title, objective, ...steps.map((s, i) => `${i + 1}. ${s}`)].join('. ')} />} />
    {o && <Notice tone="plain" className="mb-4">{t('ui.approvedBy', { name: o.approvedBy })}. {t('f.source')}: {o.source}</Notice>}
    {g && !o && <Card className="mb-4 space-y-3"><p><span className="font-semibold">{t('gd.take')} </span>{g.materials.map((m) => t(`g.${m}`)).join(', ')}</p><p className="flex flex-wrap gap-2">{g.safety.map((s) => <Badge key={s} tone="warn">{t(`g.s_${s}`)}</Badge>)}</p></Card>}
    <ol className="space-y-3">{steps.map((s, i) => { const on = done.includes(i); return <li key={i}><label className={cn('flex cursor-pointer items-center gap-4 rounded-2xl border p-4', on ? 'border-brand bg-brand-soft' : 'border-line bg-surface')}><span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand font-display text-2xl font-bold text-brand-ink" aria-hidden>{on ? '✓' : i + 1}</span><span className="flex-1 text-xl">{s}</span><input type="checkbox" className="size-7 accent-brand" checked={on} onChange={() => setDone(on ? done.filter((x) => x !== i) : [...done, i])} aria-label={t('gd.step', { n: i + 1 })} /></label></li>; })}</ol>
    {g && <Notice className="mt-4">{t(`g.x_${g.escalate}`)}</Notice>}<Button size="lg" className="mt-5 w-full" disabled={done.length < steps.length || !farm} busy={busy} onClick={finish}>{t('gd.finish')}</Button><Muted className="mt-3 text-sm">{t('gd.note')}</Muted><LinkButton kind="ghost" className="mt-2" href="/app/guides">{t('nav.guides')}</LinkButton></div>;
}
