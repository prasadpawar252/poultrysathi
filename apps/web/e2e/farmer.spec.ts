import { expect, test } from '@playwright/test';
import { PASSWORD, client, day, farm, offlineReady, owner, phone, pick, saveForm, words } from './kit';

test('a new farmer registers in Marathi, sets up a farm and fills the first daily record', async ({ page, context }) => {
  const t = words('mr'); const p = phone(); await page.goto('/register'); await page.getByRole('button', { name: 'मराठी' }).click();
  await page.getByLabel(t('auth.yourName')).fill('शंकर'); await page.getByLabel(t('f.phone')).fill(p); await page.getByLabel(t('f.password')).fill(PASSWORD); await page.locator('form').getByRole('button').last().click();
  await expect(page.getByRole('heading', { name: t('start.t_mode') })).toBeVisible({ timeout: 15_000 }); await page.getByRole('button', { name: t('set.SIMPLE_h') }).click();
  await page.getByLabel(t('f.name')).first().fill('शंकर पोल्ट्री'); await saveForm(page, 'mr');
  await expect(page.getByRole('heading', { name: t('start.t_shed') })).toBeVisible(); await page.getByLabel(t('f.capacity')).fill('२०००'); await saveForm(page, 'mr');
  await expect(page.getByRole('heading', { name: t('start.t_birds') })).toBeVisible();
  await page.getByRole('group', { name: t('batch.whichBirds') }).getByRole('button').click(); await page.getByRole('dialog').getByRole('button', { name: 'ब्रॉयलर', exact: true }).click();
  await page.getByLabel(t('f.initialCount')).fill('1000'); await page.getByLabel(t('f.hatchDate')).fill(day(-10)); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); await page.getByRole('button', { name: t('ui.yesSave') }).click();
  await expect(page.getByRole('heading', { name: t('start.t_done') })).toBeVisible(); await page.getByRole('link', { name: t('start.open') }).click();
  await page.getByRole('link', { name: t('home.recordButton') }).click(); await page.locator('#q').fill('३'); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); // Devanagari digits
  await page.locator('#q').fill('60'); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); await page.getByRole('button', { name: t('entry.dontKnow') }).click(); await page.getByRole('button', { name: t('entry.dontKnow') }).click();
  await expect(page.getByText(t('ui.isThisCorrect'))).toBeVisible(); const c = await client(context, { identifier: p, password: PASSWORD }); const [b] = await c.get('batches').then((x) => x.rows ?? x); expect(await c.get(`batches/${b.id}/days?date=${day()}`)).toHaveLength(0); // nothing is stored before "Yes, save"
  await page.getByRole('button', { name: t('ui.yesSave') }).click(); await expect(page.getByRole('status').filter({ hasText: t('entry.doneTitle') })).toBeVisible();
  const [r] = await c.get(`batches/${b.id}/days?date=${day()}`); expect(r).toMatchObject({ mortality: 3, feedKg: 60, waterL: null }); expect((await c.get('home')).birds).toBe(997);
});

test('changing the language keeps what was already typed', async ({ page, context }) => {
  await owner(context); const en = words('en'), hi = words('hi'); await page.goto('/app/r/farms/new'); await page.getByLabel(en('f.name')).first().fill('Half typed farm');
  await page.getByRole('banner').getByRole('button', { name: en('ui.language') }).click(); await page.getByRole('dialog').getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.getByRole('heading', { name: hi('ui.addTo', { name: hi('r.farms') }) })).toBeVisible(); await expect(page.getByLabel(hi('f.name')).first()).toHaveValue('Half typed farm'); await page.keyboard.press('Escape'); await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
});

test('Marathi speech is shown, corrected and saved only after confirmation', async ({ page, context }) => {
  const c = await owner(context, 'mr'); const { batch } = await farm(c); const t = words('mr');
  await page.addInitScript(() => { (window as any).SpeechRecognition = (window as any).webkitSpeechRecognition = class { lang = ''; onresult: any; onend: any; start() { (window as any).heardLang = this.lang; setTimeout(() => { this.onresult({ results: [[{ transcript: 'आज पाच पक्षी मेले' }]] }); this.onend(); }, 50); } stop() {} }; });
  await page.goto('/app'); await page.getByRole('navigation', { name: t('nav.quick') }).getByRole('button', { name: t('nav.speak') }).click(); const d = page.getByRole('dialog'); await d.getByRole('button', { name: t('voice.start') }).click();
  await expect(d.getByText('आज पाच पक्षी मेले')).toBeVisible(); expect(await page.evaluate(() => (window as any).heardLang)).toBe('mr-IN'); await expect(d.getByLabel(t('f.quantity'))).toHaveValue('5'); await expect(d.getByRole('radio', { name: t('entry.MORTALITY') })).toBeChecked();
  expect(await c.get(`batches/${batch.id}/days?date=${day()}`)).toHaveLength(0); await d.getByLabel(t('f.quantity')).fill('6'); await d.getByRole('button', { name: t('ui.yesSave') }).click(); await expect(d.getByRole('status')).toHaveText(t('ui.saved'));
  expect((await c.get(`batches/${batch.id}/days?date=${day()}`))[0].mortality).toBe(6);
});

test('unclear speech is never guessed', async ({ page, context }) => {
  const c = await owner(context); await farm(c); const t = words('en'); await page.goto('/app'); await page.getByRole('navigation', { name: t('nav.quick') }).getByRole('button', { name: t('nav.speak') }).click(); const d = page.getByRole('dialog');
  await d.getByLabel(t('voice.type')).fill('some birds died'); await d.getByRole('button', { name: t('ui.next') }).click(); await expect(d.getByText(t('voice.i_NUMBER_MISSING'))).toBeVisible(); await expect(d.getByLabel(t('f.quantity'))).toHaveValue(''); await expect(d.getByRole('button', { name: t('ui.yesSave') })).toBeDisabled();
});

test('records made without internet survive a restart and are sent once', async ({ page, context }) => {
  const c = await owner(context); const { batch } = await farm(c); const t = words('en'); await page.goto('/app'); await offlineReady(page); await page.goto(`/app/entry?batch=${batch.id}`); await expect(page.getByText(t('entry.q_mortality'))).toBeVisible();
  await context.setOffline(true); await page.locator('#q').fill('4'); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); await page.locator('#q').fill('80'); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); await page.getByRole('button', { name: t('entry.dontKnow') }).click(); await page.getByRole('button', { name: t('entry.dontKnow') }).click(); await page.getByRole('button', { name: t('ui.yesSave') }).click();
  await expect(page.getByRole('status').filter({ hasText: t('ui.savedOnDevice') })).toBeVisible(); await page.goto('/app/sync'); await expect(page.getByText(t('sync.s_SAVED'))).toBeVisible(); await expect(page.getByText(t('sync.s_SYNCED'))).toHaveCount(0);
  await context.setOffline(false); expect(await c.get(`batches/${batch.id}/days?date=${day()}`)).toHaveLength(0); await page.evaluate(() => dispatchEvent(new Event('online'))); await expect(page.getByText(t('sync.s_SYNCED'))).toBeVisible({ timeout: 20_000 });
  expect((await c.get(`batches/${batch.id}/days?date=${day()}`))[0]).toMatchObject({ mortality: 4, feedKg: 80 }); expect((await c.get('home')).birds).toBe(996);
});

test('two people record the same day: the farmer compares and chooses', async ({ page, context }) => {
  const c = await owner(context); const { batch } = await farm(c); const t = words('en'); await page.goto('/app'); await offlineReady(page); await page.goto(`/app/entry?batch=${batch.id}`); await expect(page.getByText(t('entry.q_mortality'))).toBeVisible(); await context.setOffline(true);
  await page.locator('#q').fill('7'); await page.getByRole('button', { name: t('ui.next'), exact: true }).click(); for (let i = 0; i < 3; i++) await page.getByRole('button', { name: t('entry.dontKnow') }).click(); await page.getByRole('button', { name: t('ui.yesSave') }).click(); await expect(page.getByRole('status').filter({ hasText: t('ui.savedOnDevice') })).toBeVisible();
  await context.setOffline(false); await c.send('POST', 'daily-records', { batchId: batch.id, date: day(), mortality: 2 }); await page.goto('/app/sync'); await page.getByRole('button', { name: t('sync.compare') }).click({ timeout: 20_000 }); const d = page.getByRole('dialog'); await expect(d.getByRole('row', { name: /7 2/ })).toBeVisible();
  await d.getByRole('button', { name: t('sync.useMine') }).click(); await expect(d).toBeHidden(); expect((await c.get(`batches/${batch.id}/days?date=${day()}`))[0].mortality).toBe(7);
});

test('the advisor answers with the same numbers as the records', async ({ page, context }) => {
  const c = await owner(context); const { batch } = await farm(c); const t = words('en'); for (const [n, m] of [[-2, 3], [-1, 5]] as const) await c.send('POST', 'daily-records', { batchId: batch.id, date: day(n), mortality: m, feedKg: 90 });
  await page.goto('/app/advisor'); await page.getByRole('button', { name: t('adv.q3') }).click(); await expect(page.getByText(t('adv.fromRecords'), { exact: true })).toBeVisible(); await expect(page.locator('main')).toContainText(/\b8\b/); await expect(page.locator('main')).toContainText(t('adv.limits'));
  await page.getByLabel(t('adv.ask')).fill('birds are sick, which antibiotic should I give?'); await page.getByRole('button', { name: t('adv.send') }).click(); await expect(page.getByText(t('adv.k_VET')).last()).toBeVisible();
});
void pick;
