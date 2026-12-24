'use client';
import { useState } from 'react';
import { Art } from '@/components/art';
import { BatchForm } from '@/components/batch-form';
import { Form, post } from '@/components/form';
import { Async, Button, Card, LinkButton, Speak, cn } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { fieldsOf } from '@/lib/schemas';
import { useData, useSession } from '@/lib/session';

const STEPS = ['mode', 'farm', 'shed', 'birds', 'done'] as const; const ART = ['hen', 'shed', 'shed', 'chick', 'hen'];
/** First use: farm, shed, birds. Each step can be continued later from the same place. */
export default function Start() { const q = useData<{ rows: any[] }>('r/farms?size=1', { farm: false }); const s = useData<{ rows: any[] }>('r/sheds?size=1', { farm: false }); return <Async q={q}>{(f) => <Async q={s}>{(d) => <Steps farm={f.rows[0]?.id} shed={d.rows[0]?.id} />}</Async>}</Async>; }
function Steps({ farm, shed }: { farm?: string; shed?: string }) {
  const t = useT(); const { me, setMe } = useSession(); const [i, setI] = useState(shed ? 3 : farm ? 2 : 0); const [farmId, setFarm] = useState(farm); const k = STEPS[i]; const next = () => { setI(i + 1); window.scrollTo(0, 0); };
  const mode = async (uiMode: string) => { setMe(await api('me', 'PATCH', { uiMode })); next(); };
  return <div className="mx-auto max-w-xl"><ol className="mb-6 flex gap-2" aria-label={t('start.progress')}>{STEPS.map((s, n) => <li key={s} aria-current={n === i ? 'step' : undefined} className={cn('h-2.5 flex-1 rounded-full', n <= i ? 'bg-brand' : 'bg-line')}><span className="sr-only">{t(`start.t_${s}`)}</span></li>)}</ol>
    <div className="mb-5 flex items-center gap-4"><Art name={ART[i]} className="size-24" /><div className="flex-1"><h1 className="text-2xl">{t(`start.t_${k}`)}</h1><p className="text-lg text-muted">{t(`start.h_${k}`)}</p></div><Speak text={() => `${t(`start.t_${k}`)}. ${t(`start.h_${k}`)}`} /></div>
    <Card>{k === 'mode' && <div className="grid gap-3">{(['SIMPLE', 'PROFESSIONAL'] as const).map((m) => <button key={m} type="button" aria-pressed={me.uiMode === m} onClick={() => mode(m)} className="flex items-center gap-4 rounded-2xl border border-field p-4 text-left hover:border-brand"><Art name={m === 'SIMPLE' ? 'hen' : 'report'} className="size-16" /><span><strong className="block text-xl">{t(`set.${m}`)}</strong><span className="text-muted">{t(`set.${m}_h`)}</span></span></button>)}</div>}
      {k === 'farm' && <Form fields={[...fieldsOf('farms', ['name', 'village', 'district']), ...fieldsOf('farms', ['ownerName', 'phone', 'taluka', 'state', 'pinCode', 'latitude', 'longitude']).map((f) => ({ ...f, more: true }))]} submit={post('r/farms')} onDone={(r) => { setFarm(r.id); next(); }} />}
      {k === 'shed' && <Form fields={[...fieldsOf('sheds', ['name', 'capacity']), { ...fieldsOf('sheds', ['ventilation'])[0], more: true }]} values={{ name: t('start.shed1') }} submit={(v, id) => post('r/sheds')({ ...v, farmId, code: 'S1' }, id)} onDone={next} />}
      {k === 'birds' && <><BatchForm simple farmId={farmId} onDone={next} /><Button kind="ghost" className="mt-3 w-full text-muted" onClick={next}>{t('start.later')}</Button></>}
      {k === 'done' && <div className="space-y-4 text-center"><p className="text-lg">{t('start.doneText')}</p><LinkButton size="lg" className="w-full" href="/app">{t('start.open')}</LinkButton></div>}</Card></div>;
}
