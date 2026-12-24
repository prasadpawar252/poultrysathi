'use client';
import { Mic, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Art } from '@/components/art';
import { ActionButton } from '@/components/form';
import { Badge, Button, Card, Notice, PageHead, Speak, cn, errorText, type Tone } from '@/components/ui';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { A, setQuery, useQuery1 } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { speechIn } from '@/lib/speech';

type Turn = { q: string; a?: any; error?: unknown };
const TONES: Record<string, Tone> = { ACTUAL: 'good', BENCHMARK: 'plain', ESTIMATE: 'warn', ACTION: 'good', MISSING: 'warn', VET: 'bad', SOURCE: 'plain' };
export default function Advisor() {
  const t = useT(); const f = useFmt(); const { farmId, can } = useSession(); const first = useQuery1('q'); const [turns, setTurns] = useState<Turn[]>([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [on, setOn] = useState(false); const [note, setNote] = useState(''); const conv = useRef<string>(undefined); const end = useRef<HTMLDivElement>(null); const asked = useRef(false);
  const ask = async (q: string) => { q = q.trim(); if (!q || busy) return; setText(''); setNote(''); setBusy(true); setTurns((x) => [...x, { q }]); const put = (y: Partial<Turn>) => setTurns((x) => x.map((z, i) => (i === x.length - 1 ? { ...z, ...y } : z)));
    try { const a = await api('ai/ask', 'POST', { question: q, locale: f.locale, farmId: farmId ?? null, conversationId: conv.current ?? null }); conv.current = a.conversationId; put({ a }); } catch (e) { put({ error: e }); } finally { setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50); } };
  useEffect(() => { if (first && !asked.current) { asked.current = true; setQuery({ q: undefined }); void ask(first); } }, [first]); // eslint-disable-line react-hooks/exhaustive-deps
  const listen = async () => { if (!speechIn.available()) return setNote(t('voice.e_NO_SPEECH')); setOn(true); setNote(''); try { await ask(await speechIn.listen(f.locale, setText).result); } catch (e) { setNote(t(`voice.e_${(e as Error).message}`)); } finally { setOn(false); } };
  const line = (b: any) => t(b.key, b.params);
  return <div className="mx-auto max-w-3xl"><PageHead art="ask" title={t('nav.advisor')} sub={t('adv.sub')} />
    <div aria-live="polite" className="space-y-6">{!turns.length && <div><p className="mb-3 text-lg font-medium">{t('adv.try')}</p><ul className="grid gap-2 sm:grid-cols-2">{Array.from({ length: 8 }, (_, i) => t(`adv.q${i + 1}`)).map((q) => <li key={q}><button type="button" onClick={() => ask(q)} className="min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-left text-lg hover:border-brand">{q}</button></li>)}</ul></div>}
      {turns.map((x, i) => <div key={i} className="space-y-3"><p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-brand px-4 py-2.5 text-lg text-brand-ink">{x.q}</p>{x.error !== undefined ? <Notice tone="bad">{errorText(t, x.error)}</Notice> : !x.a ? <p role="status" className="flex items-center gap-3 text-muted"><Art name="hen" className="size-10 animate-[bob_1s_ease-in-out_infinite]" />{t('adv.thinking')}</p>
        : <Card className="space-y-4"><div className="flex items-start gap-3"><Art name="hen" className="size-12" />{x.a.text ? <p className="flex-1 whitespace-pre-line text-lg">{x.a.text}</p> : <p className="flex-1 pt-2 text-lg font-semibold">{t('adv.fromRecords')}</p>}<Speak text={() => x.a.text || x.a.blocks.filter((b: any) => b.kind !== 'SOURCE').map(line).join(' ')} /></div>
          <ul className="space-y-2.5">{x.a.blocks.map((b: any, k: number) => <li key={k} className="flex flex-wrap items-baseline gap-2"><Badge tone={TONES[b.kind]}>{t(`adv.k_${b.kind}`)}</Badge><span className={cn('min-w-0 flex-1 basis-52', b.kind === 'ACTION' && 'font-semibold')}>{b.link ? <A href={b.link} className="underline decoration-line underline-offset-4 hover:decoration-brand">{line(b)}</A> : line(b)}</span></li>)}</ul>
          {can('task:write') && x.a.recommendations.map((r: any) => { const s = JSON.parse(r.summary); return <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-sunken p-3"><span className="flex-1 basis-48">{t('adv.makeTask', { task: t(s.key, s.params) })}</span><ActionButton size="sm" path={`ai/recommendations/${r.id}`} body={{ accept: true }} success={t('adv.taskMade')}>{t('adv.yesTask')}</ActionButton><ActionButton size="sm" kind="ghost" path={`ai/recommendations/${r.id}`} body={{ accept: false }}>{t('c.no')}</ActionButton></div>; })}
          <p className="text-sm text-muted">{t(`adv.c_${x.a.confidence}`)} {t(x.a.provider === 'RULES' ? 'adv.rules' : 'adv.model')}</p></Card>}</div>)}<div ref={end} /></div>
    {note && <Notice className="mt-4">{note}</Notice>}<form className="sticky bottom-24 mt-6 flex gap-2 rounded-2xl border border-line bg-surface p-2 shadow-lg lg:bottom-24" onSubmit={(e) => { e.preventDefault(); void ask(text); }}><Button size="icon" kind={on ? 'sun' : 'soft'} aria-label={t('voice.start')} onClick={listen}><Mic aria-hidden /></Button><input value={text} onChange={(e) => setText(e.target.value)} maxLength={600} aria-label={t('adv.ask')} placeholder={on ? t('voice.listening') : t('adv.ask')} className="min-w-0 flex-1 rounded-xl bg-transparent px-2 text-lg" /><Button type="submit" size="icon" aria-label={t('adv.send')} disabled={!text.trim()} busy={busy}>{!busy && <Send aria-hidden />}</Button></form><p className="mt-3 text-sm text-muted">{t('adv.limits')}</p></div>;
}
