'use client';
import { Mic } from 'lucide-react';
import { useState } from 'react';
import { Art } from '@/components/art';
import { Chart } from '@/components/chart';
import { ActionButton } from '@/components/form';
import { Async, Badge, Button, Card, Empty, Dialog, H2, LinkButton, Muted, Notice, PageHead, Speak, Stat, Stats } from '@/components/ui';
import { VoiceSheet } from '@/components/voice';
import { useFmt, useT, type T } from '@/lib/i18n';
import { A } from '@/lib/nav';
import { useData, useSession } from '@/lib/session';
import { SickReport } from '@/views/health';

type Line = { art: string; text: string; href: string; tone?: 'bad' | 'warn' };
/** Answers a farmer's daily questions as plain sentences, so that they can also be read aloud. */
function answers(h: any, t: T, f: ReturnType<typeof useFmt>, can: (p: any) => boolean): Line[] {
  const out: Line[] = []; const add = (art: string, key: string, href: string, p?: any, tone?: Line['tone']) => out.push({ art, text: t(`home.${key}`, p), href, tone });
  add('hen', 'birds', '/app/batches', { count: h.birds, sheds: h.sheds.filter((s: any) => s.birds > 0).length });
  if (can('daily:read')) {
    if (h.mortality === null) add('dead', 'deathsNone', '/app/entry', undefined, 'warn'); else add('dead', 'deaths', '/app/batches', { count: h.mortality });
    if (h.feedKg === null) add('feed', 'feedNone', '/app/entry', undefined, 'warn'); else add('feed', 'feed', '/app/batches', { kg: h.feedKg });
    if (h.waterL === null) add('water', 'waterNone', '/app/entry', undefined, 'warn'); else add('water', 'water', '/app/batches', { litres: h.waterL });
    if (h.layingBatches) { if (h.eggs === null) add('egg', 'eggsNone', '/app/entry', undefined, 'warn'); else add('egg', 'eggs', '/app/batches', { count: h.eggs }); }
  }
  for (const b of h.batches.filter((x: any) => !x.category.tracksEggs).slice(0, 2)) if (b.weightG) add('scale', 'weight', `/app/batches/${b.id}`, { batch: b.code, grams: b.weightG, date: b.weightOn }); else add('scale', 'weightNone', '/app/entry', { batch: b.code }, 'warn');
  if (h.feed) { if (h.feed.cover.value === null) add('stock', 'coverNone', '/app/stock', { kg: h.feed.stockKg }); else add('stock', 'cover', '/app/stock', { days: h.feed.cover.value, kg: h.feed.stockKg }, h.feed.cover.value < 5 ? 'bad' : undefined); }
  if (h.vaccines !== null) add('health', 'vaccineStock', '/app/stock', { count: h.vaccines });
  if (h.health) { const n = h.health.next[0]; if (n) add('health', 'healthDue', '/app/health', { name: n.name, batch: n.batch, date: n.planned }, 'warn'); else add('health', 'healthNone', '/app/health'); }
  if (h.people) { if (h.people.notMarked === h.people.total && h.people.total) add('people', 'peopleNone', '/app/people/attendance', undefined, 'warn'); else if (h.people.total) add('people', 'people', '/app/people', { present: h.people.present, total: h.people.total }); }
  if (h.hatchery?.incubating.length) add('hatchery', 'hatchery', '/app/hatchery', { count: h.hatchery.incubating.reduce((a: number, i: any) => a + i.eggs, 0) });
  if (h.deliveries) add('truck', h.deliveries.open ? 'deliveries' : 'deliveriesNone', '/app/deliveries', h.deliveries.open ? { open: h.deliveries.open, onRoad: h.deliveries.onRoad } : undefined, h.deliveries.late ? 'bad' : undefined);
  if (h.money) { add('money', 'spent', '/app/finance', { today: f.money(h.money.spentToday), month: f.money(h.money.spentMonth) }); add('money', h.money.profitMonth >= 0 ? 'profit' : 'loss', '/app/finance', { amount: f.money(Math.abs(h.money.profitMonth)) }); }
  if (h.weather?.temperatureC != null) add('heat', 'weatherNow', '/app/farms', { temp: h.weather.temperatureC, humidity: h.weather.humidityPct ?? '-', source: h.weather.source });
  return out;
}
export default function Home() { const { simple } = useSession(); const q = useData('home', { refetch: 120_000 }); return <Async q={q} rows={5}>{(h) => (!h.farms.length ? <NoFarm /> : simple ? <Simple h={h} /> : <Pro h={h} />)}</Async>; }
function NoFarm() { const t = useT(); const { can } = useSession(); return <Empty art="shed" title={t('home.noFarm')} text={t('home.noFarmText')} action={can('farm:write') && <LinkButton size="lg" href="/app/start">{t('home.addFarm')}</LinkButton>} />; }
export const taskText = (t: T, x: any) => (x.titleKey && t.has(x.titleKey) ? t(x.titleKey, { ...x.params, batch: x.batch?.code ?? x.params?.batch ?? '' }) : x.title);

function CheckIn() {
  const t = useT(); const f = useFmt(); const { me } = useSession(); const [open, setOpen] = useState(false); const m = useData<any>(me.employee ? 'attendance/mine' : null).data;
  if (!me.employee) return null; const count = (s: string) => m.days.filter((d: any) => d.status === s).length;
  return <Card className="mb-5"><div className="flex flex-wrap items-center gap-3"><Art name="people" className="size-12" /><p className="flex-1 basis-40 font-medium">{m?.checkIn ? t('home.workStarted') : t('home.startWork')}</p>
    <ActionButton path="attendance/check" body={{ action: 'IN' }} disabled={!m || !!m.checkIn}>{t('home.checkIn')}</ActionButton><ActionButton kind="outline" path="attendance/check" body={{ action: 'OUT' }} disabled={!m?.checkIn || !!m.checkOut}>{t('home.checkOut')}</ActionButton></div>
    <Button kind="ghost" className="mt-2 w-full" disabled={!m} onClick={() => setOpen(true)}>{t('home.mine')}</Button>
    {open && <Dialog open onClose={() => setOpen(false)} title={t('home.mine')}><H2 className="mb-2">{t('home.thisMonth')}</H2><Stats><Stat label={t('e.PRESENT')} value={count('PRESENT')} /><Stat label={t('e.HALF_DAY')} value={count('HALF_DAY')} /><Stat label={t('e.ABSENT')} value={count('ABSENT')} /></Stats>
      <H2 className="mb-2 mt-6">{t('ppl.payroll')}</H2>{m.slips.length ? <ul className="divide-y divide-line">{m.slips.map((s: any) => <li key={s.id} className="flex flex-wrap items-center gap-x-4 py-3"><span className="flex-1 font-medium">{f.month(s.month)}</span><span className="font-semibold">{f.money(s.netPay)}</span><Muted className="basis-full">{t('home.paidSoFar', { amount: f.money(s.paidAmount) })}</Muted></li>)}</ul> : <Muted>{t('home.noSalary')}</Muted>}</Dialog>}</Card>;
}
function Simple({ h }: { h: any }) {
  const t = useT(); const f = useFmt(); const { me, can } = useSession(); const [voice, setVoice] = useState(false); const [sick, setSick] = useState(false); const list = answers(h, t, f, can); const problems = h.problems.filter((p: any) => p.severity !== 'INFO');
  const pending = h.batches.filter((b: any) => !b.recordedToday); const task = h.tasks.next.find((x: any) => x.titleKey !== 'act.DAILY_RECORD') ?? h.tasks.next[0];
  const next = !h.batches.length && can('batch:write') ? { art: 'chick', text: t('home.addBirds'), href: '/app/batches/new', button: t('home.addBirdsButton') } : pending.length && can('daily:write') ? { art: 'tasks', text: t('home.recordNow', { count: pending.length }), href: '/app/entry', button: t('home.recordButton') } : task ? { art: 'calendar', text: taskText(t, task), href: '/app/tasks', button: t('home.openTasks') } : null;
  const say = () => [t('home.hello', { name: me.name }), ...problems.map((p: any) => t(p.key, p.params)), ...list.map((x) => x.text)].join('. ');
  const tiles = [{ art: 'tasks', key: 'entry', href: '/app/entry', need: 'daily:write' }, { art: 'calendar', key: 'tasks', href: '/app/tasks', need: 'task:read' }, { art: 'chick', key: 'batches', href: '/app/batches', need: 'batch:read' }, { art: 'feed', key: 'stock', href: '/app/stock', need: 'inventory:read' }, { art: 'health', key: 'health', href: '/app/health', need: 'health:read' }, { art: 'hatchery', key: 'hatchery', href: '/app/hatchery', need: 'hatchery:read' }, { art: 'truck', key: 'deliveries', href: '/app/deliveries', need: 'logistics:read' }, { art: 'guide', key: 'guides', href: '/app/guides' }, { art: 'settings', key: 'more', href: '/app/more' }].filter((x) => !x.need || can(x.need as any));
  return (
    <div>
      <div className="mb-5 flex items-center gap-3"><div className="min-w-0 flex-1"><h1 className="text-2xl sm:text-3xl">{t('home.hello', { name: me.name })}</h1><p className="text-muted">{f.long(h.today)}</p></div><Speak text={say} label={t('home.listenDay')} /></div>
      <CheckIn />
      {next ? <section className="mb-5 flex flex-wrap items-center gap-4 rounded-3xl bg-sun-soft p-5 text-sun-ink"><Art name={next.art} className="size-20" /><div className="min-w-0 flex-1 basis-48"><p className="font-medium">{t('home.doNow')}</p><h2 className="text-2xl">{next.text}</h2></div><LinkButton size="lg" className="max-sm:w-full" href={next.href}>{next.button}</LinkButton></section>
        : <section className="mb-5 flex items-center gap-4 rounded-3xl bg-brand-soft p-5 text-brand-text"><Art name="hen" className="size-20" /><h2 className="text-2xl">{t('home.allDone')}</h2></section>}
      {problems.length > 0 && <section aria-label={t('home.problems')} className="mb-5 space-y-2">{problems.slice(0, 4).map((p: any, i: number) => <A key={i} href={p.link ?? '/app'} className="block rounded-xl"><Notice tone={p.severity === 'HIGH' ? 'bad' : 'warn'} className="text-lg font-medium" action={<span aria-hidden>›</span>}>{t(p.key, p.params)}</Notice></A>)}</section>}
      <nav aria-label={t('nav.menu')} className="mb-7 grid grid-cols-3 gap-3 sm:gap-4">{tiles.map((x) => <A key={x.key} href={x.href} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface p-3 text-center font-semibold leading-tight shadow-card hover:border-brand"><Art name={x.art} className="size-16 sm:size-20" />{t(`nav.${x.key}`)}</A>)}
        {can('daily:write') && !can('health:read') && <button type="button" onClick={() => setSick(true)} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface p-3 text-center font-semibold leading-tight shadow-card hover:border-brand"><Art name="health" className="size-16 sm:size-20" />{t('health.sick')}</button>}</nav>
      {sick && <SickReport close={() => setSick(false)} />}
      <div className="mb-3 flex items-center justify-between"><H2 className="text-2xl">{t('home.yourFarm')}</H2>{(can('daily:write') || can('ai:read')) && <Button kind="soft" onClick={() => setVoice(true)}><Mic className="size-5" aria-hidden />{t('home.askMe')}</Button>}</div>
      <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">{list.map((x, i) => <li key={i}><A href={x.href} className="flex items-center gap-4 p-3.5 hover:bg-sunken"><Art name={x.art} className="size-12" /><span className="flex-1 text-lg leading-snug">{x.text}</span>{x.tone && <Badge tone={x.tone}>{t(x.tone === 'bad' ? 'home.look' : 'home.missing')}</Badge>}<span aria-hidden className="text-muted">›</span></A></li>)}</ul>
      <VoiceSheet open={voice} onClose={() => setVoice(false)} />
    </div>
  );
}
function Pro({ h }: { h: any }) {
  const t = useT(); const f = useFmt(); const { can, me } = useSession();
  return (
    <div>
      <PageHead title={t('nav.dashboard')} sub={`${me.tenant.name}, ${f.long(h.today)}`} actions={<>{can('batch:write') && <LinkButton kind="outline" href="/app/batches/new">{t('batch.new')}</LinkButton>}{can('daily:write') && <LinkButton href="/app/entry">{t('home.recordButton')}</LinkButton>}</>} />
      <Stats><Stat art="hen" label={t('f.liveBirds')} value={f.num(h.birds)} sub={t('home.batchCount', { count: h.batches.length })} href="/app/batches" /><Stat art="tasks" label={t('home.recordsToday')} value={`${h.recorded.done}/${h.recorded.of}`} href="/app/entry" />
        <Stat art="dead" label={t('home.deathsToday')} value={h.mortality === null ? '–' : f.num(h.mortality)} /><Stat art="feed" label={t('home.feedToday')} value={h.feedKg === null ? '–' : `${f.num(h.feedKg)} kg`} />{h.layingBatches > 0 && <Stat art="egg" label={t('home.eggsToday')} value={f.num(h.eggs)} />}
        {h.feed && <Stat art="stock" label={t('home.feedLasts')} value={h.feed.cover.value === null ? '–' : t('ui.days', { count: h.feed.cover.value })} sub={`${f.num(h.feed.stockKg)} kg`} href="/app/stock" />}
        {h.people && <Stat art="people" label={t('home.presentToday')} value={`${h.people.present}/${h.people.total}`} href="/app/people" />}<Stat art="calendar" label={t('home.tasksLeft')} value={h.tasks.today} sub={h.tasks.overdue ? t('home.overdueCount', { count: h.tasks.overdue }) : undefined} href="/app/tasks" />
        {h.money && <Stat art="money" label={t('home.profitMonth')} value={f.money(h.money.profitMonth)} tone={h.money.profitMonth < 0 ? 'bad' : 'good'} sub={t('home.inOut', { income: f.money(h.money.earnedMonth), expense: f.money(h.money.spentMonth) })} href="/app/finance" />}{h.stockValue !== null && <Stat art="cart" label={t('home.stockValue')} value={f.money(h.stockValue)} href="/app/stock" />}
        {h.hatchery && <Stat art="hatchery" label={t('f.hatchOfSet')} value={h.hatchery.hatchOfSet.value === null ? '–' : `${f.num(h.hatchery.hatchOfSet.value, 1)}%`} href="/app/hatchery" />}{h.deliveries && <Stat art="truck" label={t('home.openDeliveries')} value={h.deliveries.open} sub={h.deliveries.late ? t('home.lateCount', { count: h.deliveries.late }) : undefined} href="/app/deliveries" />}</Stats>
      <div className="grid gap-5 lg:grid-cols-3"><div className="min-w-0 space-y-5 lg:col-span-2">
        {can('daily:read') && <div className="grid gap-5 md:grid-cols-2"><Chart title={t('home.deathsChart')} sub={t('home.last14')} kind="bar" data={h.trend} x="date" series={[{ key: 'mortality', label: t('f.mortality') }]} /><Chart title={t('home.feedChart')} sub={t('home.last14')} data={h.trend} x="date" unit=" kg" series={[{ key: 'feedKg', label: t('f.feedKg') }]} />{h.layingBatches > 0 && <Chart title={t('home.eggsChart')} sub={t('home.last14')} data={h.trend} x="date" series={[{ key: 'eggs', label: t('f.eggs') }]} />}<Chart title={t('home.waterChart')} sub={t('home.last14')} data={h.trend} x="date" unit=" L" series={[{ key: 'waterL', label: t('f.waterL') }]} /></div>}
        <Card><H2 className="mb-3">{t('nav.batches')}</H2>{h.batches.length ? <ul className="divide-y divide-line">{h.batches.map((b: any) => <li key={b.id}><A href={`/app/batches/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg py-2.5 hover:bg-sunken"><Art name={b.category.tracksEggs ? 'egg' : 'chick'} className="size-10" /><span className="min-w-0 flex-1 basis-40"><strong>{b.code}</strong> <span className="text-muted">{f.pick(b.category)}{b.shed && `, ${b.shed}`}</span></span><span>{t('batch.ageWeek', { days: b.ageDays, week: b.week })}</span><span className="w-20 text-right font-semibold tabular-nums">{f.num(b.liveCount)}</span><Badge tone={b.recordedToday ? 'good' : 'warn'}>{t(b.recordedToday ? 'home.recorded' : 'home.notRecorded')}</Badge></A></li>)}</ul> : <Muted>{t('home.noBatches')}</Muted>}</Card></div>
        <div className="space-y-5"><Card><H2 className="mb-3">{t('home.problems')}</H2>{h.problems.length ? <ul className="space-y-2">{h.problems.slice(0, 8).map((p: any, i: number) => <li key={i}><A href={p.link ?? '/app'} className="block rounded-xl"><Notice tone={p.severity === 'HIGH' ? 'bad' : p.severity === 'WARN' ? 'warn' : 'plain'} className="p-2.5">{t(p.key, p.params)}</Notice></A></li>)}</ul> : <Notice tone="good">{t('home.noProblems')}</Notice>}</Card>
          <Card><H2 className="mb-2">{t('nav.tasks')}</H2><ul className="divide-y divide-line">{h.tasks.next.map((x: any) => <li key={x.id} className="flex items-center gap-2 py-2"><span className="flex-1">{taskText(t, x)} <span className="text-muted">{x.batch?.code}</span></span>{x.priority === 'HIGH' && <Badge tone="warn">{t('e.HIGH')}</Badge>}</li>)}</ul><LinkButton kind="ghost" className="mt-1 text-brand-text" href="/app/tasks">{t('home.openTasks')}</LinkButton></Card>
          <Card><H2 className="mb-2">{t('home.weather')}</H2>{h.weather ? <p><strong className="text-xl">{f.num(h.weather.temperatureC, 1)}°C</strong> {t('home.weatherLine', { humidity: h.weather.humidityPct ?? '-', wind: h.weather.windKph ?? '-', rain: h.weather.rainMm ?? '-' })}<span className="block text-sm text-muted">{h.weather.farm}, {f.time(h.weather.at)}. {t('f.source')}: {h.weather.source}</span></p> : <Muted className="mb-2">{t('home.noWeather')}</Muted>}<ActionButton kind="soft" size="sm" className="mt-2" path="weather/refresh" body={{ farmId: h.farms[0].id }}>{t('home.getWeather')}</ActionButton></Card></div></div>
    </div>
  );
}
