'use client';
import { parseVoice, type VoiceDraft, type VoiceIntent } from '@ps/shared';
import { Mic, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, useFmt, useT } from '@/lib/i18n';
import { go } from '@/lib/nav';
import { save } from '@/lib/offline';
import { reload, useData, useSession } from '@/lib/session';
import { speechIn, speechOut } from '@/lib/speech';
import { Art } from './art';
import { ChoiceBox, FieldShell, NumberBox } from './form';
import { Button, Dialog, Notice, errorText } from './ui';

export const KINDS: { kind: Exclude<VoiceIntent, 'ASK'>; art: string; unit: string; int?: boolean }[] = [
  { kind: 'MORTALITY', art: 'dead', unit: 'BIRD', int: true }, { kind: 'FEED', art: 'feed', unit: 'KG' }, { kind: 'WATER', art: 'water', unit: 'LITRE' },
  { kind: 'EGGS', art: 'egg', unit: 'EGG', int: true }, { kind: 'WEIGHT', art: 'scale', unit: 'G' }, { kind: 'CULLS', art: 'chick', unit: 'BIRD', int: true },
];
/** Speak, look, correct, then save. Nothing is stored until the person presses the save button. */
export function VoiceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  return <Dialog open={open} onClose={() => { speechOut.stop(); onClose(); }} title={t('voice.title')}>{open && <Voice onClose={onClose} />}</Dialog>;
}
function Voice({ onClose }: { onClose: () => void }) {
  const t = useT(); const f = useFmt(); const { can } = useSession(); const home = useData('home'); const batches: any[] = useMemo(() => home.data?.batches ?? [], [home.data]);
  const [state, setState] = useState<'IDLE' | 'LISTEN' | 'CHECK' | 'DONE'>('IDLE'); const [heard, setHeard] = useState(''); const [error, setError] = useState<string | null>(null); const [typed, setTyped] = useState('');
  const [d, setD] = useState<VoiceDraft | null>(null); const [kind, setKind] = useState(''); const [qty, setQty] = useState(''); const [batch, setBatch] = useState(''); const [day, setDay] = useState<'TODAY' | 'YESTERDAY'>('TODAY'); const [sex, setSex] = useState(''); const [sample, setSample] = useState(''); const [busy, setBusy] = useState(false); const [synced, setSynced] = useState(true);
  const session = useRef<{ stop: () => void } | null>(null); useEffect(() => () => { session.current?.stop(); speechOut.stop(); }, []);
  const understand = (text: string) => {
    const x = parseVoice(text, f.locale); setHeard(text);
    if (x.intent === 'ASK' && can('ai:read')) { onClose(); go(`/app/advisor?q=${encodeURIComponent(text)}`); return; }
    setD(x); setKind(x.intent && x.intent !== 'ASK' ? x.intent : ''); setQty(x.quantity === null ? '' : String(x.quantity)); setDay(x.day); setBatch(batches.length === 1 ? batches[0].id : ''); setSex(''); setState('CHECK');
  };
  const listen = async () => {
    setError(null); setHeard(''); speechOut.stop(); if (!speechIn.available()) { setError('NO_SPEECH'); return; }
    setState('LISTEN'); try { const s = speechIn.listen(f.locale, setHeard); session.current = s; understand(await s.result); } catch (e) { setError((e as Error).message); setState('IDLE'); }
  };
  // Speech can finish before the list of batches has loaded.
  useEffect(() => { if (state === 'CHECK' && !batch && batches.length === 1) setBatch(batches[0].id); }, [state, batch, batches]);
  const b = batches.find((x) => x.id === batch); const both = b?.liveMale > 0 && b?.liveFemale > 0; const needSex = both && ['MORTALITY', 'CULLS'].includes(kind); const k = KINDS.find((x) => x.kind === kind); const today = home.data?.today ?? f.today(); const n = Number(qty);
  const ready = k && batch && n > 0 && (!k.int || Number.isInteger(n)) && (!needSex || sex) && (kind !== 'WEIGHT' || Number(sample) > 0);
  const sentence = k && qty && b ? t('voice.confirm', { what: t(`entry.${kind}`), qty: n, unit: t(`e.${k.unit}`), batch: b.code, day: t(`voice.${day}`) }) : '';
  const store = async () => {
    setBusy(true); setError(null);
    try { const r = await save('quick-entries', { batchId: batch, date: day === 'TODAY' ? today : addDays(today, -1), kind, quantity: n, sex: needSex ? sex : null, sampleSize: kind === 'WEIGHT' ? Number(sample) : null, source: 'VOICE' }, `entry.${kind}`, { quantity: n, unit: k!.unit, batch: b.code }); setSynced(r.synced); setState('DONE'); void reload(); void speechOut.speak(t(r.synced ? 'ui.saved' : 'ui.savedOnDevice'), f.locale); }
    catch (e) { setError(errorText(t, e)); } finally { setBusy(false); }
  };
  if (state === 'DONE') return <div className="flex flex-col items-center gap-4 py-4 text-center"><Art name="hen" className="size-28" /><p role="status" className="text-2xl font-bold">{t(synced ? 'ui.saved' : 'ui.savedOnDevice')}</p><p className="text-lg">{sentence}</p><div className="flex w-full gap-3"><Button kind="outline" size="lg" className="flex-1" onClick={onClose}>{t('ui.close')}</Button><Button size="lg" className="flex-1" onClick={() => { setState('IDLE'); setHeard(''); }}>{t('voice.another')}</Button></div></div>;
  if (state === 'CHECK' && d) return (
    <div className="space-y-5"><blockquote className="rounded-2xl bg-sunken p-4 text-lg"><span className="block text-sm text-muted">{t('voice.heard')}</span>“{heard}”</blockquote>
      {d.issues.map((i) => <Notice key={i}>{t(`voice.i_${i}`)}</Notice>)}
      <FieldShell id="v-kind" group label={t('voice.what')}><ChoiceBox id="v-kind" labelledBy="v-kind-l" required value={kind} onChange={setKind} choices={KINDS.filter((x) => x.kind !== 'EGGS' || home.data?.layingBatches).map((x) => ({ value: x.kind, label: t(`entry.${x.kind}`) }))} /></FieldShell>
      <FieldShell id="v-qty" label={`${t('f.quantity')}${k ? ` (${t(`e.${k.unit}`)})` : ''}`}><NumberBox id="v-qty" big value={qty} onChange={setQty} decimal={!k?.int} /></FieldShell>
      {kind === 'WEIGHT' && <FieldShell id="v-n" label={t('f.sampleSize')}><NumberBox id="v-n" decimal={false} value={sample} onChange={setSample} /></FieldShell>}
      <FieldShell id="v-batch" group label={t('f.batchId')}><ChoiceBox id="v-batch" labelledBy="v-batch-l" required value={batch} onChange={setBatch} choices={batches.map((x) => ({ value: x.id, label: x.code, hint: [x.shed, f.pick(x.category)].filter(Boolean).join(', ') }))} /></FieldShell>
      {needSex && <FieldShell id="v-sex" group label={t('f.sex')}><ChoiceBox id="v-sex" labelledBy="v-sex-l" required value={sex} onChange={setSex} choices={['MALE', 'FEMALE'].map((x) => ({ value: x, label: t(`e.${x}`) }))} /></FieldShell>}
      <FieldShell id="v-day" group label={t('ui.when')}><ChoiceBox id="v-day" labelledBy="v-day-l" required value={day} onChange={(v) => setDay(v as 'TODAY')} choices={['TODAY', 'YESTERDAY'].map((x) => ({ value: x, label: t(`voice.${x}`) }))} /></FieldShell>
      {ready && <p className="rounded-2xl bg-brand-soft p-4 text-lg font-semibold text-brand-text">{sentence}</p>}{error && <Notice tone="bad">{error}</Notice>}
      <div className="flex gap-3"><Button kind="outline" size="lg" className="flex-1" onClick={listen}><Mic aria-hidden />{t('voice.again')}</Button><Button size="lg" className="flex-1" disabled={!ready} busy={busy} onClick={store}>{t('ui.yesSave')}</Button></div></div>
  );
  const on = state === 'LISTEN';
  return (
    <div className="flex flex-col items-center gap-5 text-center"><p className="text-lg">{on ? t('voice.listening') : t('voice.help')}</p>
      <div className="relative">{on && <span aria-hidden className="absolute inset-0 animate-[ring_1.4s_ease-out_infinite] rounded-full bg-brand" />}<button type="button" onClick={on ? () => session.current?.stop() : listen} aria-label={on ? t('voice.stop') : t('voice.start')} className="relative grid size-32 place-items-center rounded-full bg-brand text-brand-ink">{on ? <Square className="size-12" aria-hidden /> : <Mic className="size-16" aria-hidden />}</button></div>
      <p aria-live="polite" className="min-h-8 text-xl font-semibold">{heard}</p>{error && <Notice tone="warn" className="w-full text-left">{t.has(`voice.e_${error}`) ? t(`voice.e_${error}`) : error}</Notice>}
      <div className="w-full rounded-2xl bg-sunken p-4 text-left"><p className="mb-1 font-medium">{t('voice.examples')}</p><ul className="list-disc space-y-1 pl-5 text-muted">{[1, 2, 3].map((i) => <li key={i}>{t(`voice.ex${i}`)}</li>)}</ul></div>
      <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) understand(typed.trim()); }}><input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('voice.type')} placeholder={t('voice.type')} className="min-h-12 min-w-0 flex-1 rounded-xl border border-field bg-surface px-3" /><Button type="submit" kind="soft">{t('ui.next')}</Button></form>
      <p className="text-sm text-muted">{t('voice.privacy')}</p></div>
  );
}
