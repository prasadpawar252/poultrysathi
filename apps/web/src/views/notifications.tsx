'use client';
import { ActionButton } from '@/components/form';
import { Async, Badge, Button, Card, Empty, Muted, Notice, PageHead, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { go } from '@/lib/nav';
import { reload, useData } from '@/lib/session';

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export default function Notifications() {
  const t = useT(); const f = useFmt(); const toast = useToast(); const q = useData<any[]>('notifications', { farm: false }); const key = useData<{ key: string | null }>('push/key', { farm: false });
  const turnOn = async () => { try { if ((await Notification.requestPermission()) !== 'granted') return toast(t('note.blocked'), 'warn'); const r = await navigator.serviceWorker.ready; const s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key.data!.key!) }); const j = s.toJSON(); await api('push/subscribe', 'POST', { endpoint: j.endpoint, keys: j.keys }); toast(t('note.on')); } catch { toast(t('note.failed'), 'bad'); } };
  const open = async (n: any) => { if (!n.readAt) { await api('notifications/read', 'POST', { id: n.id }).catch(() => undefined); void reload(); } if (n.link) go(n.link); };
  return <div className="mx-auto max-w-2xl"><PageHead art="alert" title={t('nav.notifications')} actions={!!q.data?.some((n) => !n.readAt) && <ActionButton kind="outline" path="notifications/read" body={{}} success={t('note.allRead')}>{t('note.markAll')}</ActionButton>} />{key.data?.key ? <Card className="mb-4 flex flex-wrap items-center gap-3"><p className="flex-1 basis-52">{t('note.pushHelp')}</p><Button onClick={turnOn}>{t('note.turnOn')}</Button></Card> : key.data && <Notice tone="plain" className="mb-4">{t('note.notSetUp')}</Notice>}
    <Async q={q} empty={<Empty art="hen" title={t('note.none')} />}>{(r) => <ul className="space-y-2">{r.map((n) => <li key={n.id}><button type="button" onClick={() => open(n)} className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left ${n.readAt ? 'border-line bg-surface' : 'border-brand bg-brand-soft'}`}><span className="flex-1"><span className={n.readAt ? '' : 'font-semibold'}>{t(n.titleKey, n.params)}</span><Muted className="text-sm">{f.time(n.createdAt)}</Muted></span>{n.severity === 'HIGH' && <Badge tone="bad">{t('e.HIGH')}</Badge>}</button></li>)}</ul>}</Async></div>;
}
