import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { LOCALES } from '@ps/shared';
const dir = join(dirname(createRequire(import.meta.url).resolve('@ps/shared')), '..', 'messages');
const flat = (o: any, p = '', out: Record<string, string> = {}) => { for (const [k, v] of Object.entries(o)) typeof v === 'string' ? (out[p + k] = v) : flat(v, `${p}${k}.`, out); return out; };
const dict = Object.fromEntries(LOCALES.map((l) => [l, flat(JSON.parse(readFileSync(join(dir, `${l}.json`), 'utf8')))]));
export const hasKey = (key: string) => key in dict.en;
/** Server-side text for reports and notifications, from the same dictionaries as the app. */
export function translate(locale: string, key: string, params: Record<string, unknown> = {}): string {
  const s = (dict[locale] ?? dict.en)[key] ?? dict.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}
