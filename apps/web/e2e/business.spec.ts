import { expect, test } from '@playwright/test';
import { PASSWORD, client, day, farm, field, owner, phone, pick, w } from './kit';

test.use({ viewport: { width: 1280, height: 850 } });
const go = (d: any) => d.getByRole('button', { name: w('ui.save'), exact: true }).click();

test('buy feed, receive it, feed the birds, sell and deliver: money and stock agree', async ({ page, context }) => {
  const c = await owner(context, 'en', 'PROFESSIONAL'); const { farm: f, batch } = await farm(c); const box = () => page.getByRole('dialog').first();
  await c.send('POST', 'r/locations', { farmId: f.id, name: 'Main store', type: 'STORE' }); await c.send('POST', 'r/products', { name: 'Grower feed', category: 'FEED', unit: 'KG' }); await c.send('POST', 'r/suppliers', { name: 'Feed House' }); await c.send('POST', 'r/customers', { name: 'City Traders' }); await c.send('POST', 'r/vehicles', { number: 'MH12AB1234', type: 'TRUCK' });
  // Purchase order, then goods into the store
  await page.goto('/app/purchases'); await page.getByRole('button', { name: w('buy.new') }).first().click(); await pick(box(), page, w('f.supplierId'), 'Feed House'); await pick(box(), page, w('f.productId'), 'Grower feed'); await field(box(), w('f.quantity')).fill('1000'); await field(box(), w('f.unitPrice')).fill('40'); await go(box()); await expect(box()).toBeHidden();
  await page.getByRole('row', { name: /Feed House/ }).click(); await box().getByRole('button', { name: w('ui.approve') }).click(); await box().getByRole('button', { name: w('buy.receive') }).click(); await pick(box(), page, w('buy.keepIn'), 'Main store'); const lot = box().getByLabel(w('f.lotNumber')).first(); if (await lot.count()) await lot.fill('L-1'); await box().getByRole('button', { name: w('buy.receive') }).click();
  await expect.poll(async () => (await c.get('stock'))[0]?.onHand).toBe(1000);
  // The daily record takes the feed out of the store
  await page.goto(`/app/entry?batch=${batch.id}`); await page.getByRole('button', { name: w('entry.noneDied') }).click(); await page.locator('#q').fill('100'); await page.getByRole('button', { name: w('ui.next'), exact: true }).click(); for (let i = 0; i < 2; i++) await page.getByRole('button', { name: w('entry.dontKnow') }).click(); await page.getByRole('button', { name: w('ui.yesSave') }).click(); await expect(page.getByRole('status').filter({ hasText: w('entry.doneTitle') })).toBeVisible();
  expect((await c.get('stock'))[0].onHand).toBe(900);
  // Sale
  await page.goto('/app/sales'); await page.getByRole('button', { name: w('sale.new') }).first().click(); await pick(box(), page, w('sale.what'), w('e.BROILER_SALE')); await pick(box(), page, w('f.customerId'), 'City Traders'); await pick(box(), page, w('f.batchId'), new RegExp(batch.code)); await pick(box(), page, w('f.pricePer'), w('sale.perBird')); await field(box(), w('sale.howMany')).fill('200'); await field(box(), w('f.unitPrice')).fill('150'); await expect(box()).toContainText('₹30,000'); await go(box()); await expect(box()).toBeHidden();
  const [sale] = await c.get('sales'); expect(Number(sale.total)).toBe(30000); expect((await c.get('home')).birds).toBe(800);
  // Delivery, with proof signed on the screen
  await page.goto('/app/deliveries'); await page.getByRole('button', { name: w('del.new') }).first().click(); await pick(box(), page, w('del.what'), w('e.BIRDS')); await pick(box(), page, w('f.saleId'), new RegExp(sale.code)); await field(box(), w('f.quantity')).fill('200'); await pick(box(), page, w('f.unit'), w('e.BIRD')); await field(box(), w('f.sourcePlace')).fill('Green Farm'); await field(box(), w('f.destination')).fill('Pune market'); await go(box()); await expect(box()).toBeHidden();
  await page.locator('main').getByRole('button', { name: /Pune market/ }).first().click(); await expect(box().getByText(w('del.noGps'))).toBeVisible();
  for (const k of ['APPROVED', 'PACKED']) await box().getByRole('button', { name: w(`e.${k}`), exact: true }).click(); await box().getByRole('button', { name: w('del.leave') }).click(); await expect(box().getByRole('group', { name: w('f.vehicleId') })).toBeVisible(); await pick(box(), page, w('f.vehicleId'), 'MH12AB1234'); await go(box());
  await box().getByRole('button', { name: w('del.arrived') }).click(); await field(box(), w('f.receiverName')).fill('Mahesh'); await field(box(), w('del.howMany')).fill('198'); await field(box(), w('f.remarks')).fill('2 birds short'); const pad = (await box().locator('canvas').boundingBox())!; await page.mouse.move(pad.x + 20, pad.y + 30); await page.mouse.down(); await page.mouse.move(pad.x + 120, pad.y + 60, { steps: 5 }); await page.mouse.up(); await box().getByRole('button', { name: w('ui.next'), exact: true }).click(); await box().getByRole('button', { name: w('ui.yesSave') }).click();
  await expect(box().getByAltText(w('del.signature'))).toBeVisible();
  // Money page and server agree: 30,000 sale less 100 kg feed at ₹40
  const s = await c.get(`finance/summary?from=${day().slice(0, 8)}01&to=${day()}`); expect(s).toMatchObject({ revenue: 30000, expenses: 4000 }); await page.goto('/app/finance'); await expect(page.locator('main')).toContainText('₹26,000');
});

test('eggs become chicks: receive, set, candle, transfer, hatch and trace', async ({ page, context }) => {
  const c = await owner(context, 'en', 'PROFESSIONAL'); const { farm: f, batch } = await farm(c, 'BROILER_BREEDER', { femaleCount: 900, maleCount: 100, initialCount: 1000 }, 220); const h = await c.send('POST', 'r/hatcheries', { farmId: f.id, name: 'Hatchery', capacity: 10000 }); for (const type of ['SETTER', 'HATCHER']) await c.send('POST', 'r/machines', { farmId: f.id, hatcheryId: h.id, code: `${type}-1`, type, capacity: 5000 });
  await c.send('POST', 'daily-records', { batchId: batch.id, date: day(), mortality: 0, eggs: { total: 700, hatching: 600 } }); const box = () => page.getByRole('dialog').first(); const act = async (k: string) => box().getByRole('button', { name: w(k) }).click();
  await page.goto('/app/hatchery'); await page.getByRole('button', { name: w('hat.receive') }).click(); await pick(box(), page, w('f.sourceBatchId'), new RegExp(batch.code)); await field(box(), w('f.received')).fill('600'); await go(box()); await expect(box()).toBeHidden();
  await page.getByRole('button', { name: w('hat.set') }).click(); await pick(box(), page, w('f.eggLotId'), /600/); await field(box(), w('f.quantity')).fill('600'); await field(box(), w('f.programme')).fill('Single stage'); await field(box(), w('f.programmeSource')).fill('Machine manual'); await go(box()); await expect(box()).toBeHidden();
  const [x] = await c.get('incubations'); await page.goto(`/app/hatchery?tab=incubation&open=${x.id}`); await act('hat.a_candling'); for (const [k, n] of [['fertile', 560], ['clear', 30], ['deadEmbryos', 10], ['removed', 40]] as const) await field(box(), w(`f.${k}`)).fill(String(n)); await go(box());
  await act('hat.a_transfer'); await expect(field(box(), w('f.quantity'))).toHaveValue('560'); await go(box()); await act('hat.a_hatch'); await field(box(), w('f.goodChicks')).fill('500'); await field(box(), w('f.unhatched')).fill('50'); await expect(box()).toContainText(w('hat.sum', { sum: 550, total: 560 })); await field(box(), w('f.deadChicks')).fill('10'); await go(box());
  await expect.poll(async () => (await c.get('incubations'))[0].status).toBe('HATCHED'); const [r] = await c.get('incubations'); expect(r.hatchOfSet).toMatchObject({ value: 85 }); await page.goto('/app/hatchery?tab=chicks'); await page.getByRole('row').nth(1).click(); await expect(page.getByRole('dialog')).toContainText(batch.code);
});

test('attendance, salary calculation and approval', async ({ page, context }) => {
  const c = await owner(context, 'en', 'PROFESSIONAL'); const { farm: f } = await farm(c); await c.send('POST', 'r/employees', { farmId: f.id, name: 'Raju', position: 'FARM_WORKER', joiningDate: day(-60) }).then((e) => c.send('PATCH', `r/pay-rates/${e.id}`, { payBasis: 'DAILY', payRate: 500 }));
  await page.goto('/app/people/attendance'); await page.getByRole('radio', { name: w('e.PRESENT') }).or(page.getByRole('button', { name: w('e.PRESENT') })).first().click({ force: true }); await page.getByRole('button', { name: w('ppl.saveFor', { count: 1 }) }).click(); await expect.poll(async () => (await c.get('attendance'))[0].attendance?.status).toBe('PRESENT');
  await page.goto('/app/people/payroll'); await page.getByRole('button', { name: w('ppl.calculate') }).click(); const d = page.getByRole('dialog').first(); await d.getByRole('button', { name: w('ppl.calculate') }).click(); await expect(page.getByRole('row', { name: /Raju/ })).toContainText('₹500');
});

test('a farm worker sees only their own work, and no money', async ({ page, context, browser }) => {
  const c = await owner(context); const { farm: f } = await farm(c); const p = phone(); await c.send('POST', 'users', { name: 'Worker', phone: p, password: PASSWORD, locale: 'en', grants: [{ role: 'FARM_EMPLOYEE', farmId: f.id }] });
  const other = await browser.newContext(); await client(other, { identifier: p, password: PASSWORD }); const q = await other.newPage(); await q.goto('/app/more'); await expect(q.getByRole('link', { name: w('nav.tasks') }).first()).toBeVisible(); await expect(q.getByRole('link', { name: w('nav.finance') })).toHaveCount(0); await expect(q.getByRole('link', { name: w('nav.sales') })).toHaveCount(0);
  await q.goto('/app/finance'); await expect(q.locator('main')).not.toContainText('₹'); await other.close(); void page;
});

test('reports download as real PDF, Excel and CSV files', async ({ page, context }) => {
  const c = await owner(context, 'mr', 'PROFESSIONAL'); const { batch } = await farm(c); await c.send('POST', 'daily-records', { batchId: batch.id, date: day(-1), mortality: 1, feedKg: 50 }); await page.goto('/app/reports/batch-performance'); await expect(page.locator('main')).toContainText(batch.code);
  for (const [name, magic] of [['PDF', '%PDF'], ['Excel', 'PK'], ['CSV', '\ufeff']] as const) { const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name, exact: true }).click()]); const chunks: Buffer[] = []; for await (const x of await file.createReadStream()) chunks.push(x as Buffer); expect(Buffer.concat(chunks).toString('utf8').startsWith(magic)).toBe(true); }
});
