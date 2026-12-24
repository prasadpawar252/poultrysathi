'use client';
import { RESOURCES } from '@ps/shared';
import { Plus, Search } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { ActionButton, Form, FieldShell, ChoiceBox, post } from '@/components/form';
import { Photos } from '@/components/photos';
import { Async, Button, Card, DataTable, Empty, H2, LinkButton, Muted, PageHead, Status, type Col } from '@/components/ui';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';
import { go, useQuery1 } from '@/lib/nav';
import { resourceFields } from '@/lib/schemas';
import { useData, useSession } from '@/lib/session';

const HOME: Record<string, string> = { farms: '/app/farms', sheds: '/app/farms', employees: '/app/people', products: '/app/r/products', 'health-programmes': '/app/health?tab=plan', 'health-observations': '/app/health?tab=sick' };
/** Lists and forms for all master data, driven by the shared resource definitions. */
export default function ResourcePage({ path }: { path: string[] }) {
  const t = useT(); const key = path[0]; const { can } = useSession(); const r = Object.hasOwn(RESOURCES, key ?? '') ? RESOURCES[key] : null; if (!r || r.key === 'batches') return <Empty title={t('err.NOT_FOUND')} />; if (!can(`${r.module}:read`)) return <Empty art="alert" title={t('err.FORBIDDEN')} />;
  return path[1] === 'new' ? <New k={key} /> : path[1] ? <Edit k={key} id={path[1]} /> : <List k={key} />;
}
const back = (k: string) => HOME[k] ?? `/app/r/${k}`;
function New({ k }: { k: string }) {
  const t = useT(); const { farmId, simple } = useSession(); const from = useQuery1('back');
  return <div className="mx-auto max-w-2xl"><PageHead back={from ?? back(k)} title={t('ui.addTo', { name: t(`r.${k}`) })} /><Card><Form fields={resourceFields(RESOURCES[k], simple)} values={{ farmId }} submit={post(`r/${k}`)} onDone={() => go(from ?? back(k), true)} /></Card></div>;
}
function Edit({ k, id }: { k: string; id: string }) {
  const t = useT(); const { can } = useSession(); const r = RESOURCES[k]; const q = useData(`r/${k}/${id}`, { farm: false }); const write = can(`${r.module}:write`) && r.update !== false; const entity = ({ farms: 'farm', employees: 'employee' } as Record<string, string>)[k]; const users = useData<any[]>(k === 'employees' && can('admin:write') ? 'users' : null, { farm: false }); const [user, setUser] = useState('');
  return <div className="mx-auto max-w-2xl"><PageHead back={back(k)} title={<>{q.data?.[r.title] ?? '…'}</>} sub={t(`r.${k}`)} /><Async q={q}>{(d) => <div className="space-y-5"><Card>{write ? <Form confirm={false} fields={resourceFields(r)} values={d} submit={(v) => api(`r/${k}/${id}`, 'PATCH', v)} onDone={() => go(back(k), true)} /> : <Read k={k} d={d} />}</Card>
    {entity && <Card><Photos entity={entity} id={id} canAdd={write} label={t('ui.photosDocs')} /></Card>}{users.data && <Card><H2 className="mb-1">{t('ppl.link')}</H2><Muted className="mb-3">{t('ppl.linkHelp')}</Muted><FieldShell id="lu" group label={t('set.user')}><ChoiceBox id="lu" labelledBy="lu-l" value={user} onChange={setUser} choices={users.data.map((u) => ({ value: u.id, label: u.name, hint: u.phone ?? u.email }))} /></FieldShell><ActionButton className="mt-3" disabled={!user} path={`employees/${id}/link`} body={{ userId: user }}>{t('ppl.linkButton')}</ActionButton></Card>}</div>}</Async></div>;
}
function useCell(k: string) {
  const t = useT(); const f = useFmt(); const r = RESOURCES[k];
  return (x: any, name: string) => { const fd = r.fields.find((z) => z.name === name)!; const v = x[name]; if (v === null || v === undefined || v === '') return null; switch (fd.type) { case 'enum': return name === 'status' || name === 'severity' ? <Status v={v} /> : t(`e.${v}`); case 'bool': return t(v ? 'c.yes' : 'c.no'); case 'date': return f.date(v); case 'money': return f.money(v); case 'int': case 'number': return f.num(v); case 'ref': return x._labels?.[name]; default: return name === 'status' && t.has(`e.${v}`) ? <Status v={v} /> : name === 'purpose' && t.has(`e.${v}`) ? t(`e.${v}`) : String(v); } };
}
function Read({ k, d }: { k: string; d: any }) { const t = useT(); const cell = useCell(k); return <dl className="divide-y divide-line">{RESOURCES[k].fields.map((f) => { const v = cell(d, f.name); return v == null ? null : <div key={f.name} className="flex justify-between gap-4 py-2"><dt className="text-muted">{t(`f.${f.name}`)}</dt><dd className="text-right font-medium">{v}</dd></div>; })}</dl>; }
function List({ k }: { k: string }) {
  const t = useT(); const { can, simple } = useSession(); const r = RESOURCES[k]; const [s, setS] = useState(''); const ds = useDeferredValue(s); const [page, setPage] = useState(1); const [all, setAll] = useState(false); const size = 50; const q = useData<{ total: number; rows: any[] }>(`r/${k}?size=${size}&page=${page}${ds ? `&q=${encodeURIComponent(ds)}` : ''}${all ? '&all=1' : ''}`); const cell = useCell(k); const f = useFmt(); const write = can(`${r.module}:write`);
  const names = r.fields.filter((x) => x.list).map((x) => x.name); const title = k === 'categories' ? { en: 'nameEn', mr: 'nameMr', hi: 'nameHi' }[f.locale] : names.includes(r.title) ? r.title : names.find((n) => !['farmId', 'date'].includes(n)) ?? names[0]; const cols: Col<any>[] = [title, ...names.filter((n) => n !== title)].slice(0, simple ? 6 : 12).map((n, i) => ({ key: n, main: i === 0, head: t(`f.${n}`), num: ['int', 'number', 'money'].includes(r.fields.find((x) => x.name === n)!.type), cell: (x) => cell(x, n) ?? (i === 0 ? '–' : null) }));
  return <div><PageHead back={HOME[k] && HOME[k] !== `/app/r/${k}` ? HOME[k] : '/app/more'} title={t(`r.${k}`)} actions={write && r.create !== false && <LinkButton href={`/app/r/${k}/new`}><Plus aria-hidden />{t('ui.add')}</LinkButton>} />
    <div className="mb-4 flex flex-wrap items-center gap-3">{r.search.length > 0 && <div className="relative flex-1 basis-60"><Search className="absolute left-3 top-3 size-5 text-muted" aria-hidden /><input value={s} onChange={(e) => { setS(e.target.value); setPage(1); }} aria-label={t('ui.search')} placeholder={t('ui.search')} className="min-h-11 w-full rounded-xl border border-field bg-surface pl-10 pr-3" /></div>}{r.archive && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-6 accent-brand" checked={all} onChange={(e) => setAll(e.target.checked)} />{t('ui.showOld')}</label>}</div>
    <Async q={q}>{(d) => d.rows.length ? <><DataTable caption={t(`r.${k}`)} rows={d.rows} id={(x) => x.id} onRow={(x) => go(`/app/r/${k}/${x.id}`)} cols={cols} />{d.total > size && <div className="mt-4 flex items-center justify-center gap-3"><Button kind="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('ui.previous')}</Button><span>{t('ui.pageOf', { page, pages: Math.ceil(d.total / size) })}</span><Button kind="outline" disabled={page * size >= d.total} onClick={() => setPage(page + 1)}>{t('ui.nextPage')}</Button></div>}</> : <Empty art="tasks" title={t(ds ? 'ui.nothingFound' : 'ui.nothingYet')} action={write && r.create !== false && !ds && <LinkButton href={`/app/r/${k}/new`}>{t('ui.add')}</LinkButton>} />}</Async></div>;
}
