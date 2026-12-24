import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as shared from './index.js';

const root = join(import.meta.dirname, '../../..'); const load = (l: string) => JSON.parse(readFileSync(join(root, `packages/shared/messages/${l}.json`), 'utf8')) as Record<string, Record<string, string>>;
const all = { en: load('en'), mr: load('mr'), hi: load('hi') }; const flat = (m: Record<string, Record<string, string>>) => Object.entries(m).flatMap(([n, o]) => Object.entries(o).map(([k, v]) => [`${n}.${k}`, v] as const));
const en = new Set(flat(all.en).map((x) => x[0]));
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : [])); const read = (d: string) => walk(join(root, d)).map((f) => readFileSync(f, 'utf8')).join('\n');

describe('texts in every language', () => {
  it('has the same keys and placeholders in English, Marathi and Hindi', () => { const vars = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join(); for (const l of ['mr', 'hi'] as const) { const m = new Map(flat(all[l])); for (const [k, v] of flat(all.en)) expect(vars(m.get(k) ?? 'MISSING {x}'), `${l} ${k}`).toBe(vars(v)); expect(m.size).toBe(en.size); } });
  it('is really translated, not copied English', () => { for (const l of ['mr', 'hi'] as const) expect(flat(all[l]).filter(([k, v]) => /^(ui|home|entry|err|task|voice|health|nav)\./.test(k) && !/[\u0900-\u097f]/.test(v)).map((x) => x[0])).toEqual([]); });
  it('covers every key named in the web app and the server', () => { const spaces = [...new Set([...en].map((k) => k.split('.')[0]))].join('|'); const src = read('apps/web/src') + read('apps/api/src'); const used = [...src.matchAll(new RegExp(`'((?:${spaces})\\.[A-Za-z0-9_-]+)'`, 'g'))].map((m) => m[1]).filter((k) => !/^(c|e|f|r|n|p|g)\.(findMany|create|js|id|json)$/.test(k)); expect([...new Set(used)].filter((k) => !en.has(k))).toEqual([]); });
  it('covers every field, choice, list and error', () => {
    const need: string[] = []; for (const r of Object.values(shared.RESOURCES)) { need.push(`r.${r.key}`); for (const f of r.fields) need.push(`f.${f.name}`, ...(f.options ?? []).map((o) => `e.${o}`)); }
    for (const v of Object.values(shared)) if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string' && /^[A-Z][A-Z_0-9]+$/.test(x))) need.push(...(v as string[]).map((x) => `e.${x}`));
    for (const m of read('apps/api/src').matchAll(/(?:AppError|conflict|bad|forbidden)\((?:\d+, )?'([A-Z_]+)'/g)) if (!m[1].endsWith('_NOT_FOUND')) need.push(`err.${m[1]}`); expect([...new Set(need)].filter((k) => !en.has(k))).toEqual([]);
  });
});
