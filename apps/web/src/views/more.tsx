'use client';
import { Art } from '@/components/art';
import { Button, Card, H2, PageHead } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { MENU } from '@/lib/menu';
import { A } from '@/lib/nav';
import { useSession } from '@/lib/session';

export default function More() {
  const t = useT(); const { can, me, signOut } = useSession();
  return <div><PageHead title={t('nav.more')} />{MENU.map((g) => { const items = g.items.filter((i) => i.key !== 'home' && (!i.need || can(i.need))); return items.length ? <section key={g.group} className="mb-6"><H2 className="mb-3">{t(`nav.g_${g.group}`)}</H2><ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">{items.map((i) => <li key={i.key}><A href={i.href} className="flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-3 text-center font-semibold leading-tight hover:border-brand"><Art name={i.art} className="size-16" />{t(`nav.${i.key}`)}</A></li>)}</ul></section> : null; })}<Card className="flex flex-wrap items-center gap-3"><p className="flex-1"><strong>{me.name}</strong><span className="block text-muted">{me.tenant.name}</span></p><Button kind="outline" onClick={signOut}>{t('ui.logOut')}</Button></Card></div>;
}
