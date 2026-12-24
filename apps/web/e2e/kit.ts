import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Loc = 'en' | 'mr' | 'hi';
const load = (l: Loc) => JSON.parse(readFileSync(join(__dirname, `../../../packages/shared/messages/${l}.json`), 'utf8'));
const all: Record<Loc, any> = { en: load('en'), mr: load('mr'), hi: load('hi') };
/** The same phrases the app shows, so a wording change does not break a test. */
export const words = (l: Loc) => (key: string, p: Record<string, unknown> = {}): string => { const [ns, ...k] = key.split('.'); const s = all[l][ns]?.[k.join('.')]; if (!s) throw new Error(`No text for ${key}`); return s.replace(/\{(\w+)\}/g, (_: string, n: string) => String(p[n] ?? `{${n}}`)); };
export const w = words('en');
export const PASSWORD = 'farm-pass-123';
export const phone = () => `9${String(Date.now()).slice(-6)}${String(Math.floor(Math.random() * 900) + 100)}`;
export const day = (n = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(Date.now() + n * 86_400_000);

export interface Owner { phone: string; get: (p: string) => Promise<any>; send: (m: string, p: string, body?: any) => Promise<any> }
/** Client for the same server, used to prepare data and to check what was really stored. */
export async function client(ctx: BrowserContext, who: { identifier: string; password: string }) {
  const r = await ctx.request.post('/api/v1/auth/login', { data: who }); expect(r.ok()).toBe(true); const h = { authorization: `Bearer ${(await r.json()).accessToken}` };
  const send = async (method: string, path: string, data?: any) => { const x = await ctx.request.fetch(`/api/v1/${path}`, { method, headers: h, ...(data ? { data } : {}) }); const body = await x.json().catch(() => null); if (!x.ok()) throw new Error(`${method} ${path}: ${x.status()} ${JSON.stringify(body)}`); return body; };
  return { get: (p: string) => send('GET', p), send };
}
export async function owner(ctx: BrowserContext, locale: Loc = 'en', uiMode = 'SIMPLE'): Promise<Owner> {
  const p = phone(); const r = await ctx.request.post('/api/v1/auth/register', { data: { name: 'Test Owner', businessName: 'Test Poultry', phone: p, password: PASSWORD, locale } }); expect(r.ok(), await r.text()).toBe(true);
  await ctx.addCookies([{ name: 'ps_locale', value: locale, url: process.env.WEB_URL ?? 'http://localhost:3000' }]);
  const c = await client(ctx, { identifier: p, password: PASSWORD }); await c.send('PATCH', 'me', { uiMode }); return { phone: p, ...c };
}
export async function farm(c: Owner, kind = 'BROILER', birds: any = { initialCount: 1000 }, age = 20) {
  const f = await c.send('POST', 'r/farms', { name: 'Green Farm' }); const shed = await c.send('POST', 'r/sheds', { farmId: f.id, name: 'Shed A', capacity: 5000 });
  const cat = (await c.get('r/categories?size=200')).rows.find((x: any) => x.code === kind); const batch = await c.send('POST', 'batches', { farmId: f.id, shedId: shed.id, categoryId: cat.id, hatchDate: day(-age), placementDate: day(-age), ...birds });
  return { farm: f, shed, batch };
}
/** A form field by its visible label. */
export const field = (at: Page | Locator, label: string) => at.getByLabel(label, { exact: false }).first();
export async function pick(at: Page | Locator, page: Page, group: string, choice: string | RegExp) {
  const g = at.getByRole('group', { name: group }).first(); await expect(g).toBeVisible(); await expect(g.getByText(w('ui.loading'))).toHaveCount(0); const radio = g.getByRole('radio', { name: choice }).first(); const button = g.getByRole('button').first(); await expect(radio.or(button).first()).toBeVisible();
  if (await radio.count()) await g.locator('label').filter({ has: page.getByRole('radio', { name: choice }) }).first().click(); else { await button.click(); await page.getByRole('dialog', { name: w('ui.choose') }).getByRole('button', { name: choice }).first().click(); }
}
/** Simple Mode asks "Is this correct?" before saving; Professional Mode saves at once. */
export async function saveForm(at: Page | Locator, l: Loc = 'en') { const t = words(l); await at.getByRole('button', { name: t('ui.next'), exact: true }).click(); await expect(at.getByText(t('ui.isThisCorrect'))).toBeVisible(); await at.getByRole('button', { name: t('ui.yesSave') }).click(); }
export const offlineReady = (page: Page) => page.waitForFunction(() => document.documentElement.dataset.offlineReady === '1' && !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
