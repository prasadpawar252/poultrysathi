'use client';
import { activitiesOn } from '@ps/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { ChoiceBox, FieldShell } from '@/components/form';
import { Async, Badge, Button, Card, Empty, Muted, Notice, PageHead, cn } from '@/components/ui';
import { addDays, useFmt, useT } from '@/lib/i18n';
import { A } from '@/lib/nav';
import { useData } from '@/lib/session';

/** What to look at in each week of a batch's life. Quantities are never shown here: they come from the farm's own manual. */
export default function Calendar() {
  const t = useT(); const f = useFmt(); const q = useData<any[]>('batches?status=ACTIVE'); const due = useData<any[]>('health/due'); const [id, setId] = useState(''); const [shift, setShift] = useState(0);
  return <div><PageHead art="calendar" title={t('nav.calendar')} sub={t('cal.sub')} /><Async q={q} empty={<Empty art="chick" title={t('batch.none')} />}>{(list) => {
    const b = list.find((x) => x.id === id) ?? list[0]; const week = Math.max(1, b.week + shift); const first = (week - 1) * 7; const hatch = String(b.hatchDate).slice(0, 10); const days = Array.from({ length: 7 }, (_, i) => first + i);
    return <div className="space-y-5"><FieldShell id="cb" group label={t('f.batch')}><ChoiceBox id="cb" labelledBy="cb-l" required value={b.id} onChange={(v) => { setId(v); setShift(0); }} choices={list.map((x) => ({ value: x.id, label: x.code, hint: f.pick(x.category) }))} /></FieldShell>
      <div className="flex items-center justify-between rounded-2xl bg-brand-soft p-2 text-brand-text"><Button kind="ghost" size="icon" aria-label={t('cal.prev')} disabled={week <= 1} onClick={() => setShift(shift - 1)}><ChevronLeft aria-hidden /></Button><p className="text-center font-display text-xl font-bold">{t('batch.week', { week })}{shift === 0 && <Badge tone="good" className="ml-2">{t('cal.now')}</Badge>}</p><Button kind="ghost" size="icon" aria-label={t('cal.next')} onClick={() => setShift(shift + 1)}><ChevronRight aria-hidden /></Button></div>
      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{days.map((age) => { const date = addDays(hatch, age); const acts = activitiesOn(b.category.purpose, age).filter((a) => a.code !== 'DAILY_RECORD'); const vac = (due.data ?? []).filter((x) => x.batchId === b.id && x.planned === date); return <li key={age}><Card className={cn('h-full p-4', date === f.today() && 'border-2 border-brand')}><p className="font-semibold">{f.long(date)}</p><p className="mb-2 text-sm text-muted">{t('cal.day', { day: age })}</p><ul className="space-y-1.5">{vac.map((v) => <li key={v.item.id}><Badge tone="warn">{v.item.name}</Badge></li>)}{acts.map((a) => <li key={a.code} className="flex gap-2"><span aria-hidden className="mt-2.5 size-2 shrink-0 rounded-full bg-brand" />{a.sop ? <A href={`/app/guides/${a.sop}`} className="underline decoration-line underline-offset-4 hover:decoration-brand">{t(`act.${a.code}`)}</A> : t(`act.${a.code}`)}</li>)}{!acts.length && !vac.length && <li className="text-muted">{t('cal.usual')}</li>}</ul></Card></li>; })}</ol>
      <Notice tone="plain">{t('cal.note')}</Notice><Muted>{t('cal.daily')}</Muted></div>;
  }}</Async></div>;
}
