'use client';
import { GUIDES } from '@ps/shared';
import { useState } from 'react';
import { Button, Card, Empty, H2, PageHead } from '@/components/ui';
import { useFmt, useT } from '@/lib/i18n';
import { MENU } from '@/lib/menu';
import { A, setQuery, useQuery1 } from '@/lib/nav';
import { useData, useSession } from '@/lib/session';

export default function SearchPage() {
  const t = useT(); const { locale, pick } = useFmt(); const { can } = useSession(); const q = (useQuery1('q') ?? '').trim(); const [s, setS] = useState(q); const e = encodeURIComponent(q); const lower = q.toLowerCase();
  const use = (key: string, ok: boolean) => useData<{ rows: any[] }>(q && ok ? `r/${key}?q=${e}&size=10` : null); // eslint-disable-line react-hooks/rules-of-hooks
  const sources: [string, any, (x: any) => string, (x: any) => string][] = [['batches', use('batches', can('batch:read')), (x) => x.code, (x) => `/app/batches/${x.id}`], ['farms', use('farms', can('farm:read')), (x) => x.name, (x) => `/app/r/farms/${x.id}`], ['sheds', use('sheds', can('farm:read')), (x) => x.name, (x) => `/app/r/sheds/${x.id}`], ['employees', use('employees', can('employee:read')), (x) => x.name, (x) => `/app/r/employees/${x.id}`], ['products', use('products', can('inventory:read')), (x) => x.name, (x) => `/app/r/products/${x.id}`], ['suppliers', use('suppliers', can('purchase:read')), (x) => x.name, (x) => `/app/r/suppliers/${x.id}`], ['customers', use('customers', can('logistics:read')), (x) => x.name, (x) => `/app/r/customers/${x.id}`], ['categories', use('categories', can('batch:read')), pick, (x) => `/app/r/categories/${x.id}`]];
  const pages = q ? MENU.flatMap((g) => g.items).filter((i) => (!i.need || can(i.need)) && t(`nav.${i.key}`).toLowerCase().includes(lower)) : []; const guides = q ? GUIDES.filter((g) => `${g.title[locale]} ${g.objective[locale]}`.toLowerCase().includes(lower)).slice(0, 8) : [];
  const groups = [[t('nav.menu'), pages.map((p) => [t(`nav.${p.key}`), p.href])], ...sources.map(([k, d, l, h]) => [t(`r.${k}`), (d.data?.rows ?? []).map((x: any) => [l(x), h(x)])]), [t('nav.guides'), guides.map((g) => [g.title[locale], `/app/guides/${g.code}`])]].filter((g) => g[1].length) as [string, [string, string][]][];
  return <div className="mx-auto max-w-2xl"><PageHead title={t('ui.search')} /><form role="search" className="mb-6 flex gap-2" onSubmit={(x) => { x.preventDefault(); setQuery({ q: s.trim() || undefined }); }}><input autoFocus value={s} onChange={(x) => setS(x.target.value)} aria-label={t('ui.search')} placeholder={t('ui.searchHint')} className="min-h-12 min-w-0 flex-1 rounded-xl border border-field bg-surface px-4" /><Button type="submit" size="lg">{t('ui.search')}</Button></form>{groups.map(([l, rows]) => <Card key={l} className="mb-4"><H2 className="mb-1 text-lg">{l}</H2><ul>{rows.map(([x, h]) => <li key={h}><A href={h} className="flex min-h-11 items-center rounded-lg px-2 text-lg text-brand-text hover:bg-sunken">{x}</A></li>)}</ul></Card>)}{q && !groups.length && !sources.some((x) => x[1].isFetching) && <Empty title={t('ui.nothingFound')} />}</div>;
}
