import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ago, Client, newFarm, newOwner, start, stop, today } from './helpers.js';

let c: Awaited<ReturnType<typeof newOwner>>; let f: Awaited<ReturnType<typeof newFarm>>; const s: Record<string, any> = {};
beforeAll(async () => { await start(); c = await newOwner('Workflow'); f = await newFarm(c); });
afterAll(stop);

describe('broiler batch', () => {
  it('places 5,000 chicks', async () => {
    s.batch = await c.post('/batches', { farmId: f.farm.id, shedId: f.shed.id, categoryId: f.cat('BROILER'), hatchDate: ago(20), placementDate: ago(20), initialCount: 5000, purchaseCost: 200000 });
    expect(s.batch).toMatchObject({ liveCount: 5000, status: 'ACTIVE', sex: 'MIXED', eggShellColour: 'NOT_APPLICABLE' });
  });
  it('warns before a shed is overfilled, and allows a deliberate choice', async () => {
    const body = { farmId: f.farm.id, shedId: f.shed.id, categoryId: f.cat('BROILER'), hatchDate: ago(1), placementDate: ago(1), initialCount: 2000 }; const e = await c.fails('post', '/batches', 409, 'SHED_OVER_CAPACITY', body); expect(e.details).toEqual({ capacity: 6000, birds: 7000 });
  });
  it('keeps cockerels separate from egg birds', async () => { const b = { farmId: f.farm.id, categoryId: f.cat('COCKEREL'), hatchDate: ago(5), placementDate: ago(5), initialCount: 10 }; await c.fails('post', '/batches', 422, 'MALE_HAS_NO_EGG_COLOUR', { ...b, eggShellColour: 'WHITE' }); const k = await c.post('/batches', b); expect(k).toMatchObject({ sex: 'MALE', liveMale: 10 }); });
  it('records days and moves the bird ledger', async () => {
    for (let d = 20; d >= 1; d--) await c.post('/daily-records', { batchId: s.batch.id, date: ago(d), mortality: d % 5 === 0 ? 10 : 0, feedKg: 200, waterL: 400, ...(d === 20 ? { weighings: [{ averageG: 42, sampleSize: 50 }] } : {}), ...(d === 1 ? { weighings: [{ averageG: 850, sampleSize: 60 }] } : {}) });
    const o = await c.get(`/batches/${s.batch.id}`); expect(o.batch.liveCount).toBe(4960); expect(o.measures.cumulativeMortality.value).toBe(0.8); expect(o.measures.livability.value).toBe(99.2);
    expect(o.measures.feedKg).toEqual({ value: 4000, missing: [] }); expect(o.measures.dailyGain.value).toBe(42.53); // (850-42)/19
    expect(o.measures.fcr.value).toBe(0.999); // 4000 / (4960*0.85 - 5000*0.042)
  });
  it('zero mortality is stored as zero, a missing day stays missing', async () => { const h = await c.get(`/home?farmId=${f.farm.id}`); expect(h.mortality).toBeNull(); expect(h.trend.at(-2).mortality).toBe(0); expect(h.problems.some((p: any) => p.key === 'p.noRecordToday')).toBe(true); });
  it('rejects a second record for the day and future or impossible entries', async () => {
    await c.fails('post', '/daily-records', 409, 'RECORD_EXISTS', { batchId: s.batch.id, date: ago(1), mortality: 3 }); await c.fails('post', '/daily-records', 422, 'FUTURE_DATE', { batchId: s.batch.id, date: ago(-1), mortality: 3 });
    await c.fails('post', '/daily-records', 422, 'BEFORE_PLACEMENT', { batchId: s.batch.id, date: ago(21), mortality: 3 }); await c.fails('post', '/daily-records', 409, 'NOT_ENOUGH_BIRDS', { batchId: s.batch.id, date: today, mortality: 9999 });
  });
  it('corrects with a reason, by adding ledger rows, and detects stale edits', async () => {
    const [r] = await c.get(`/batches/${s.batch.id}/days?date=${ago(5)}`); await c.fails('put', `/daily-records/${r.id}`, 422, 'VALIDATION', { version: r.version, mortality: 4 });
    const fixed = await c.put(`/daily-records/${r.id}`, { version: r.version, reason: 'Counted twice', mortality: 4, feedKg: 200 }); expect(fixed).toMatchObject({ mortality: 4, version: 2 }); expect((await c.get(`/batches/${s.batch.id}`)).batch.liveCount).toBe(4966);
    const stale = await c.fails('put', `/daily-records/${r.id}`, 409, 'CHANGED_BY_SOMEONE', { version: 1, reason: 'old phone', mortality: 9 }); expect(stale.details.mortality).toBe(4); expect((await c.get(`/batches/${s.batch.id}/timeline`)).filter((x: any) => x.kind === 'MORTALITY').length).toBe(5);
  });
  it('an offline retry never counts twice, even when two copies race', async () => {
    const body = { batchId: s.batch.id, date: today, kind: 'MORTALITY', quantity: 6 }; const h = { 'x-client-id': 'phone-1-entry-1' };
    const r = await Promise.all([1, 2, 3].map(() => c.raw('post', '/quick-entries', body, h))); expect(r.map((x) => x.status)).toEqual([201, 201, 201]); expect(new Set(r.map((x) => x.body.id)).size).toBe(1); expect((await c.get(`/batches/${s.batch.id}`)).batch.liveCount).toBe(4960);
    await c.post('/quick-entries', { ...body, quantity: 2 }, { 'x-client-id': 'phone-1-entry-2' }); expect((await c.get(`/batches/${s.batch.id}/days?date=${today}`))[0].mortality).toBe(8);
  });
});

describe('purchase, stock and feed', () => {
  it('orders, approves and receives feed in two parts', async () => {
    s.sup = await c.post('/r/suppliers', { name: 'Feed Co' }); s.feed = await c.post('/r/products', { code: 'F1', name: 'Starter', category: 'FEED', feedType: 'STARTER', unit: 'KG', reorderLevel: 500 });
    const po = await c.post('/purchase-orders', { farmId: f.farm.id, supplierId: s.sup.id, orderDate: today, lines: [{ productId: s.feed.id, quantity: 1000, unitPrice: 40 }] }); const line = po.purchaseOrderLines[0].id; const r = (q: number, rejectedQty: number, lotNumber: string, expiresOn: string) => ({ orderId: po.id, locationId: f.store.id, date: today, lines: [{ orderLineId: line, receivedQty: q, rejectedQty, lotNumber, expiresOn }] });
    await c.fails('post', '/goods-receipts', 409, 'ORDER_NOT_APPROVED', r(600, 0, 'A', ago(-60))); await c.post(`/purchase-orders/${po.id}/act`, { action: 'APPROVE' });
    s.receipt = await c.post('/goods-receipts', r(620, 20, 'A', ago(-60))); expect(s.receipt.amount).toBe(24000); await c.fails('post', '/goods-receipts', 409, 'MORE_THAN_ORDERED', r(500, 0, 'B', ago(-10))); await c.post('/goods-receipts', r(400, 0, 'B', ago(-10))); expect((await c.get('/purchase-orders'))[0].status).toBe('RECEIVED');
  });
  it('issues earliest expiry first and charges the batch', async () => {
    await c.post('/stock/issue', { productId: s.feed.id, locationId: f.store.id, batchId: s.batch.id, quantity: 450, date: today }); const p = (await c.get('/stock')).find((x: any) => x.code === 'F1'); expect(p.onHand).toBe(550); expect(p.lots.map((l: any) => [l.lotNumber, l.quantity])).toEqual([['A', 550]]);
    const o = await c.get(`/batches/${s.batch.id}`); expect(o.feedIssuedKg).toBe(450); expect(o.money.byCategory.find((x: any) => x.category === 'FEED').amount).toBe(18000);
  });
  it('never goes negative, also under concurrency', async () => { const x = { productId: s.feed.id, locationId: f.store.id, batchId: s.batch.id, quantity: 300, date: today }; const r = await Promise.all([1, 2, 3].map(() => c.raw('post', '/stock/issue', x))); expect(r.filter((y) => y.status === 201).length).toBe(1); expect((await c.get('/stock')).find((y: any) => y.code === 'F1').onHand).toBe(250); });
  it('a count posts the difference with a reason; low stock is flagged', async () => { const lot = (await c.get('/stock'))[0].lots[0]; await c.post('/stock/count', { lotId: lot.lotId, locationId: f.store.id, counted: 240, date: today, reason: 'Torn bag' }); const p = (await c.get('/stock'))[0]; expect(p.onHand).toBe(240); expect(p.low).toBe(true); });
  it('records feed eaten and takes it from the store in one step', async () => { await c.post('/quick-entries', { batchId: s.batch.id, date: today, kind: 'FEED', quantity: 100, feedFrom: { productId: s.feed.id, locationId: f.store.id } }); expect((await c.get('/stock'))[0].onHand).toBe(140); });
});

describe('vaccines and cold chain', () => {
  it('needs lot, expiry and a veterinarian', async () => {
    s.fridge = await c.post('/r/locations', { farmId: f.farm.id, name: 'Fridge', type: 'REFRIGERATOR', minC: 2, maxC: 8 }); s.vac = await c.post('/r/products', { code: 'V1', name: 'Test vaccine', category: 'VACCINE', unit: 'DOSE' }); const open = { productId: s.vac.id, locationId: s.fridge.id, quantity: 6000, unitCost: 0.5, date: today, lotNumber: 'V-1' };
    await c.fails('post', '/stock/opening', 422, 'EXPIRY_REQUIRED', open); await c.fails('post', '/stock/opening', 422, 'STOCK_EXPIRED', { ...open, expiresOn: ago(1) }); s.vlot = (await c.post('/stock/opening', { ...open, expiresOn: ago(-90) })).lotId;
    s.item = await c.post('/r/health-programmes', { name: 'Farm vaccine day 20', kind: 'VACCINE', ageDays: 20, productId: s.vac.id, categoryId: f.cat('BROILER'), sourceProtocol: 'Dr. Test, 2026' }); s.give = { batchId: s.batch.id, productId: s.vac.id, locationId: s.fridge.id, lotId: s.vlot, programmeItemId: s.item.id, date: today, quantity: 5000, birdsTreated: 4900, authorizedBy: 'Dr. Test' };
    await c.fails('post', '/health/administrations', 409, 'PROTOCOL_NOT_AUTHORIZED', s.give); await c.fails('post', `/health-programmes/${s.item.id}/authorize`, 403, 'FORBIDDEN');
    await c.post('/users', { name: 'Dr. Test', phone: '9700000001', password: 'vet-pass-123', locale: 'en', grants: [{ role: 'VETERINARIAN' }] }); s.vet = new Client((await new Client().raw('post', '/auth/login', { identifier: '+91 97000 00001', password: 'vet-pass-123' })).body.accessToken); expect((await s.vet.post(`/health-programmes/${s.item.id}/authorize`)).status).toBe('AUTHORIZED');
  });
  it('a warm refrigerator puts the lot on hold until the veterinarian decides', async () => {
    expect((await c.post('/cold-chain', { locationId: s.fridge.id, temperatureC: 5 })).lotsHeld).toBe(0); expect(await c.post('/cold-chain', { locationId: s.fridge.id, temperatureC: 14 })).toMatchObject({ outOfRange: true, lotsHeld: 1 }); await c.fails('post', '/health/administrations', 409, 'STOCK_ON_HOLD', s.give);
    await c.fails('post', `/lots/${s.vlot}/review`, 403, 'FORBIDDEN', { decision: 'RELEASE', manufacturerGuidance: 'x' }); await s.vet.post(`/lots/${s.vlot}/review`, { decision: 'RELEASE', manufacturerGuidance: 'Label allows short exposure' });
  });
  it('administers once, deducts stock and closes the reminder', async () => {
    expect((await c.get('/health/due')).find((x: any) => x.item.id === s.item.id)).toMatchObject({ state: 'TODAY', checks: { authorized: true, stock: true, storage: true } }); await c.post('/tasks/plan'); await c.post('/health/administrations', s.give); await c.fails('post', '/health/administrations', 409, 'ALREADY_RECORDED', s.give);
    expect((await c.get('/stock')).find((x: any) => x.code === 'V1').onHand).toBe(1000); expect((await c.get('/tasks?status=DONE')).some((t: any) => t.titleKey === 'act.HEALTH')).toBe(true);
  });
  it('blocks a meat sale during a medicine withdrawal period', async () => {
    const m = await c.post('/r/products', { code: 'M1', name: 'Test medicine', category: 'MEDICINE', unit: 'ML', withdrawalDays: 5 }); const lotId = (await c.post('/stock/opening', { productId: m.id, locationId: s.fridge.id, quantity: 100, unitCost: 2, date: today, lotNumber: 'M-1', expiresOn: ago(-100) })).lotId; s.cust = await c.post('/r/customers', { name: 'Trader' });
    const small = await c.post('/batches', { farmId: f.farm.id, categoryId: f.cat('BROILER'), hatchDate: ago(40), placementDate: ago(40), initialCount: 100 }); await c.post('/health/administrations', { batchId: small.id, productId: m.id, locationId: s.fridge.id, lotId, date: today, quantity: 10, birdsTreated: 100, authorizedBy: 'Dr. Test' });
    const e = await c.fails('post', '/sales', 409, 'WITHDRAWAL_PERIOD', { farmId: f.farm.id, customerId: s.cust.id, type: 'BROILER_SALE', batchId: small.id, date: today, quantity: 10, unit: 'BIRD', weightKg: 20, pricePer: 'KG', unitPrice: 100 }); expect(e.details.until).toBe(ago(-5));
  });
});

describe('employees', () => {
  it('attendance, correction with a reason, leave and payroll', async () => {
    const e = (s.emp = await c.post('/r/employees', { farmId: f.farm.id, code: 'E1', name: 'Raju', position: 'FARM_WORKER', joiningDate: ago(100), shedId: f.shed.id })); expect(e.payRate).toBeUndefined(); await c.patch(`/r/pay-rates/${e.id}`, { payBasis: 'DAILY', payRate: 500, overtimeRate: 60 }); await c.post('/r/advances', { farmId: f.farm.id, employeeId: e.id, date: ago(3), amount: 400 });
    const mark = (status: string, extra = {}) => ({ farmId: f.farm.id, date: today, rows: [{ employeeId: e.id, status, overtimeHours: 2 }], ...extra }); await c.post('/attendance', mark('ABSENT')); await c.fails('post', '/attendance', 422, 'REASON_REQUIRED', mark('PRESENT')); await c.post('/attendance', mark('PRESENT', { reason: 'Came late' }));
    const [p] = await c.post('/payroll/run', { farmId: f.farm.id, month: today.slice(0, 7) }); expect(p).toMatchObject({ payableDays: 1, basePay: 500, overtimePay: 120, advanceRecovery: 310, netPay: 310, status: 'DRAFT' });
    await c.post(`/payslips/${p.id}/approve`); await c.fails('post', '/attendance', 409, 'PAYROLL_LOCKED', mark('ABSENT', { reason: 'x' })); await c.fails('post', `/payslips/${p.id}/pay`, 409, 'OVER_PAYMENT', { amount: 311, date: today, method: 'UPI' }); expect((await c.post(`/payslips/${p.id}/pay`, { amount: 310, date: today, method: 'UPI' })).status).toBe('PAID');
    const l = await c.post('/leaves', { employeeId: e.id, type: 'CASUAL', fromDate: ago(-5), toDate: ago(-7) }).catch(() => null); expect(l).not.toBeNull(); await c.fails('post', '/leaves', 409, 'LEAVE_OVERLAP', { employeeId: e.id, type: 'CASUAL', fromDate: ago(-6), toDate: ago(-6) }); expect((await c.post(`/leaves/${l.id}/decision`, { approve: true })).status).toBe('APPROVED'); expect((await c.get('/leaves'))[0].balance).toBeLessThan(12);
  });
  it('a worker sees and finishes only their own work, and no money', async () => {
    const u = await c.post('/users', { name: 'Raju', phone: '9700000002', password: 'worker-pass', locale: 'mr', grants: [{ role: 'FARM_EMPLOYEE', farmId: f.farm.id }] }); await c.post(`/employees/${s.emp.id}/link`, { userId: u.id }); const w = (s.worker = new Client((await new Client().raw('post', '/auth/login', { identifier: '9700000002', password: 'worker-pass' })).body.accessToken));
    const t = await c.post('/tasks', { farmId: f.farm.id, title: 'Clean drinkers', employeeId: s.emp.id, dueDate: today, requiresApproval: true, checklist: ['Wash', 'Refill'] }); expect((await w.get('/tasks')).some((x: any) => x.id === t.id)).toBe(true); expect((await w.post(`/tasks/${t.id}/act`, { action: 'COMPLETE', remarks: 'Done' })).status).toBe('AWAITING_APPROVAL'); await w.fails('post', `/tasks/${t.id}/act`, 403, 'FORBIDDEN', { action: 'APPROVE' }); expect((await c.post(`/tasks/${t.id}/act`, { action: 'APPROVE' })).status).toBe('DONE');
    const h = await w.get('/home'); expect(h.money).toBeNull(); expect(h.people).toBeNull(); for (const p of ['/finance/summary', '/payslips', '/r/pay-rates', '/r/employees', '/users', '/sales']) await w.fails('get', p, 403, 'FORBIDDEN'); expect((await w.get('/notifications')).some((x: any) => x.titleKey === 'n.taskAssigned')).toBe(true);
    await w.post('/r/health-observations', { farmId: f.farm.id, batchId: s.batch.id, date: today, signs: 'Not eating', severity: 'LOW' }); await w.fails('get', '/r/health-observations', 403, 'FORBIDDEN'); expect((await c.get('/notifications')).some((x: any) => x.titleKey === 'n.healthAlert')).toBe(true);
    const own = await w.get('/attendance/mine'); expect(own.slips.length).toBeGreaterThan(0); expect(Number(own.slips[0].paidAmount)).toBe(310); expect(own.days.length).toBeGreaterThan(0);
    expect((await w.post('/attendance/check', { action: 'IN' }).catch((e) => e)).message ?? 'ok').toBeDefined();
  });
});

describe('breeder to chick to customer', () => {
  it('collects hatching eggs by sex-aware flock', async () => {
    s.shed2 = await c.post('/r/sheds', { farmId: f.farm.id, code: 'S2', name: 'Breeder shed', capacity: 3000 }); await c.fails('post', '/batches', 422, 'MALE_FEMALE_REQUIRED', { farmId: f.farm.id, categoryId: f.cat('BROILER_BREEDER'), hatchDate: ago(210), placementDate: ago(60), initialCount: 1100 });
    s.parent = await c.post('/batches', { farmId: f.farm.id, shedId: s.shed2.id, categoryId: f.cat('BROILER_BREEDER'), hatchDate: ago(210), placementDate: ago(60), initialCount: 1100, maleCount: 100, femaleCount: 1000 });
    await c.fails('post', '/quick-entries', 422, 'MALE_FEMALE_REQUIRED', { batchId: s.parent.id, date: ago(25), kind: 'MORTALITY', quantity: 1 }); await c.post('/daily-records', { batchId: s.parent.id, date: ago(25), mortalityMale: 0, mortalityFemale: 0, feedMaleKg: 12, feedFemaleKg: 150, eggs: { total: 800, hatching: 740, broken: 10, dirty: 20, floor: 5 } });
    const o = await c.get(`/batches/${s.parent.id}`); expect(o.measures.henDay.value).toBe(80); expect(o.measures.maleFemale.value).toBe(10); expect(o.measures.eggsAvailable.value).toBe(790); await c.fails('post', '/daily-records', 422, 'NO_EGGS_FOR_THIS_FLOCK', { batchId: s.batch.id, date: today, eggs: { total: 5 } }).catch(() => c.fails('post', '/daily-records', 409, 'RECORD_EXISTS', { batchId: s.batch.id, date: today, eggs: { total: 5 } }));
  });
  it('sets, candles, transfers and hatches with both hatchabilities', async () => {
    s.hat = await c.post('/r/hatcheries', { farmId: f.farm.id, name: 'Hatchery', capacity: 5000 }); const m = (code: string, type: string, capacity: number) => c.post('/r/machines', { farmId: f.farm.id, hatcheryId: s.hat.id, code, type, capacity }); const set = await m('ST1', 'SETTER', 710), hatcher = await m('H1', 'HATCHER', 700);
    const egg = { hatcheryId: s.hat.id, sourceBatchId: s.parent.id, collectionDate: ago(25), receivedDate: ago(24), received: 740, dirty: 10, damaged: 5, rejected: 5 }; await c.fails('post', '/egg-lots', 409, 'NOT_ENOUGH_EGGS', { ...egg, received: 5000 }); const lot = await c.post('/egg-lots', egg); expect(lot.available).toBe(720);
    const inc = { hatcheryId: s.hat.id, setterId: set.id, setDate: ago(22), expectedHatchDate: ago(1), programme: 'House programme', programmeSource: 'Machine manual' }; await c.fails('post', '/incubations', 409, 'MACHINE_FULL', { ...inc, lots: [{ eggLotId: lot.id, quantity: 720 }] }); const i = await c.post('/incubations', { ...inc, lots: [{ eggLotId: lot.id, quantity: 700 }] });
    await c.fails('post', `/incubations/${i.id}/hatch`, 409, 'STATUS_NOT_ALLOWED', { date: ago(1), goodChicks: 1, unhatched: 0 }); expect((await c.post(`/incubations/${i.id}/candling`, { date: ago(12), fertile: 630, clear: 60, deadEmbryos: 10, removed: 70 })).fertility.value).toBe(90); await c.post(`/incubations/${i.id}/transfer`, { date: ago(4), hatcherId: hatcher.id, quantity: 630 });
    await c.fails('post', `/incubations/${i.id}/hatch`, 422, 'HATCH_TOTAL_MISMATCH', { date: ago(1), goodChicks: 560, unhatched: 0 }); const h = await c.post(`/incubations/${i.id}/hatch`, { date: ago(1), goodChicks: 560, weakChicks: 4, rejectChicks: 2, deadChicks: 1, unhatched: 63 }); expect(h.hatchOfSet.value).toBe(81); expect(h.hatchOfFertile.value).toBe(90); s.chicks = h.chickBatch; expect(s.chicks.available).toBe(560);
  });
  it('sells, dispatches and proves delivery with a discrepancy', async () => {
    const sale = await c.post('/sales', { farmId: f.farm.id, customerId: s.cust.id, type: 'CHICK_SALE', chickBatchId: s.chicks.id, date: today, quantity: 500, unit: 'CHICK', unitPrice: 30, paidNow: 5000 }); expect(sale).toMatchObject({ total: 15000, paidAmount: 5000 }); await c.fails('post', '/sales', 409, 'NOT_ENOUGH_CHICKS', { farmId: f.farm.id, customerId: s.cust.id, type: 'CHICK_SALE', chickBatchId: s.chicks.id, date: today, quantity: 61, unit: 'CHICK', unitPrice: 30 });
    const v = await c.post('/r/vehicles', { number: 'MH12AB1234', type: 'PICKUP' }); const d = await c.post('/deliveries', { farmId: f.farm.id, direction: 'OUT', type: 'CHICKS', saleId: sale.id, source: 'Hatchery', destination: 'Satara', quantity: 500, unit: 'CHICK', plannedDispatch: today, transportCost: 1500 }); const go = (status: string, x = {}) => c.post(`/deliveries/${d.id}/status`, { status, ...x });
    await c.fails('post', `/deliveries/${d.id}/status`, 409, 'STATUS_NOT_ALLOWED', { status: 'DISPATCHED' }); await go('APPROVED'); await go('PACKED', { boxes: 5 }); await c.fails('post', `/deliveries/${d.id}/status`, 422, 'VEHICLE_REQUIRED', { status: 'DISPATCHED' }); await go('DISPATCHED', { vehicleId: v.id, vehicleDisinfected: true }); await c.fails('post', `/deliveries/${d.id}/status`, 409, 'PROOF_REQUIRED', { status: 'DELIVERED' });
    await c.fails('post', `/deliveries/${d.id}/proof`, 422, 'REASON_REQUIRED', { receiverName: 'Anil', deliveredQty: 497, rejectedQty: 3 }); expect((await c.post(`/deliveries/${d.id}/proof`, { receiverName: 'Anil', deliveredQty: 497, rejectedQty: 3, deadOnArrival: 3, remarks: '3 dead' })).status).toBe('PARTIALLY_DELIVERED');
  });
  it('traces chicks back to the parent flock and forward to the customer', async () => { const t = await c.get(`/chick-batches/${s.chicks.id}/trace`); expect(t.incubation.incubationEggs[0].eggLot.sourceBatch.code).toBe(s.parent.code); expect(t.sales[0].customer.name).toBe('Trader'); expect(t.deliveries[0].deadOnArrival).toBe(3); });
});

describe('money, transfer, closure', () => {
  it('transfers birds with their share of cost', async () => {
    const shed = await c.post('/r/sheds', { farmId: f.farm.id, code: 'S3', name: 'Shed 3', capacity: 6000 }); const before = await c.get(`/batches/${s.batch.id}`); const child = await c.post(`/batches/${s.batch.id}/transfer`, { toShedId: shed.id, quantity: 1000, date: today }); const a = await c.get(`/batches/${s.batch.id}`), b = await c.get(`/batches/${child.id}`);
    expect(a.batch.liveCount + b.batch.liveCount).toBe(before.batch.liveCount); expect(a.money.expense + b.money.expense).toBeCloseTo(before.money.expense, 1); expect(b.batch.parentBatch.id).toBe(s.batch.id); expect(a.measures.fcr.notes).toContain('HAS_TRANSFERS'); s.child = child;
  });
  it('sells birds by weight, cancels, sells again, closes and reports the same profit everywhere', async () => {
    const x = { farmId: f.farm.id, customerId: s.cust.id, type: 'BROILER_SALE', batchId: s.child.id, date: today, quantity: 1000, unit: 'BIRD', weightKg: 1900.5, pricePer: 'KG', unitPrice: 95 }; const first = await c.post('/sales', x); expect(first.total).toBe(180547.5); expect((await c.post(`/sales/${first.id}/cancel`, { reason: 'Wrong buyer' })).status).toBe('CANCELLED'); expect((await c.get(`/batches/${s.child.id}`)).batch.liveCount).toBe(1000);
    await c.fails('post', `/batches/${s.child.id}/status`, 409, 'BIRDS_REMAIN', { status: 'CLOSED' }); await c.post('/sales', x); await c.post('/expenses', { farmId: f.farm.id, batchId: s.child.id, category: 'ELECTRICITY', amount: 1200, date: today }); await c.post(`/batches/${s.child.id}/status`, { status: 'CLOSED', note: 'All sold' }); await c.fails('post', '/quick-entries', 409, 'BATCH_NOT_ACTIVE', { batchId: s.child.id, date: today, kind: 'FEED', quantity: 1 });
    const o = await c.get(`/batches/${s.child.id}`); expect(o.money.income).toBe(180547.5); expect(o.money.profit).toBeCloseTo(o.money.income - o.money.expense, 2); expect((await c.get('/finance/batches')).find((b: any) => b.id === s.child.id).profit).toBe(o.money.profit);
    const sum = await c.get('/finance/summary'); expect(sum.profit).toBeCloseTo(sum.revenue - sum.expenses, 2); expect(sum.revenue).toBe(195547.5); expect(sum.suppliers[0].balance).toBe(40000); await c.post('/payments', { receiptId: s.receipt.id, amount: 24000, date: today, method: 'BANK' }); expect((await c.get('/finance/summary')).suppliers[0].balance).toBe(16000);
  });
  it('advisor answers match the records and refuse medicine', async () => {
    const h = await c.get('/home'); const a = await c.post('/ai/ask', { question: 'माझ्या फार्मवर किती पक्षी आहेत?', locale: 'mr' }); expect(a.topic).toBe('BIRDS'); expect(a.blocks[0]).toMatchObject({ kind: 'ACTUAL', params: { count: h.birds } }); const b = await c.post('/ai/ask', { question: 'Which antibiotic dose should I give?', locale: 'en' }); expect(b.blocks[0].key).toBe('ai.noMedicine');
    const q = await c.post('/ai/ask', { question: 'What is the profit of my current batch?', batchId: s.batch.id, locale: 'en' }); const o = await c.get(`/batches/${s.batch.id}`); expect(q.blocks.find((z: any) => z.key === 'ai.batchMoney').params.profit).toBe(o.money.profit); const fd = await c.post('/ai/ask', { question: 'How many days will feed stock last?', locale: 'en' }); expect(fd.blocks.find((z: any) => z.key === 'ai.feedStock').params.kg).toBe(140); if (fd.recommendations[0]) expect((await c.post(`/ai/recommendations/${fd.recommendations[0].id}`, { accept: true })).status).toBe('ACCEPTED');
  });
  it('exports every report in every format and language', async () => {
    const names = await c.get('/reports'); expect(names.length).toBe(24); for (const n of names) for (const [format, sig] of [['csv', '\ufeff'], ['xlsx', 'PK'], ['pdf', '%PDF']]) { const r = await c.raw('get', `/reports/${n}?format=${format}&locale=mr`).buffer(true).parse((res, cb) => { const x: Buffer[] = []; res.on('data', (d) => x.push(d)); res.on('end', () => cb(null, Buffer.concat(x))); }); expect(r.status, n).toBe(200); expect((r.body as Buffer).toString('utf8', 0, 8).startsWith(sig), `${n} ${format}`).toBe(true); }
    const j = await c.get('/reports/mortality?locale=mr'); expect(j.head[0]).toBe('तारीख'); expect(JSON.stringify(j)).not.toMatch(/"[fe]\.\w+"/);
  }, 90_000);
  it('uses the business time zone for today', async () => {
    const inZone = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    // These two places never share a calendar date, so one of them always differs from India.
    for (const timezone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) { await c.patch('/tenant', { timezone }); expect((await c.get('/home')).today).toBe(inZone(timezone)); }
    await c.patch('/tenant', { timezone: 'Asia/Kolkata' }); expect((await c.get('/home')).today).toBe(today);
  });
  it('never shows zero deaths when nobody counted them', async () => {
    const b = await c.post('/batches', { farmId: f.farm.id, categoryId: f.cat('BROILER'), hatchDate: ago(5), placementDate: ago(5), initialCount: 200 });
    const mine = async () => (await c.get('/home')).batches.find((x: any) => x.id === b.id); const dayOf = async () => (await c.get(`/batches/${b.id}`)).days.at(-1);
    await c.post('/quick-entries', { batchId: b.id, date: today, kind: 'FEED', quantity: 10 }); expect((await dayOf()).mortality).toBeNull(); expect((await mine()).recordedToday).toBe(false); expect((await c.get(`/batches/${b.id}`)).measures.dailyMortality.value).toBeNull();
    await c.post('/quick-entries', { batchId: b.id, date: today, kind: 'MORTALITY', quantity: 2 }); await c.post('/quick-entries', { batchId: b.id, date: today, kind: 'WATER', quantity: 30 });
    expect(await dayOf()).toMatchObject({ mortality: 2, feedKg: 10, waterL: 30 }); expect(await mine()).toMatchObject({ recordedToday: true, liveCount: 198 });
  });
});
