import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ago, Client, newFarm, newOwner, start, stop, today } from './helpers.js';

let a: Awaited<ReturnType<typeof newOwner>>, b: typeof a, fa: Awaited<ReturnType<typeof newFarm>>, fb: typeof fa; const x: Record<string, any> = {};
beforeAll(async () => {
  await start(); a = await newOwner('Alpha'); b = await newOwner('Beta'); fa = await newFarm(a); fb = await newFarm(b);
  x.batch = await a.post('/batches', { farmId: fa.farm.id, shedId: fa.shed.id, categoryId: fa.cat('BROILER'), hatchDate: ago(5), placementDate: ago(5), initialCount: 100 }); x.day = await a.post('/daily-records', { batchId: x.batch.id, date: today, mortality: 1, feedKg: 5 });
  x.emp = await a.post('/r/employees', { farmId: fa.farm.id, code: 'E1', name: 'Secret', position: 'DRIVER', joiningDate: ago(9) }); x.cust = await a.post('/r/customers', { name: 'Cust' }); x.sale = await a.post('/sales', { farmId: fa.farm.id, customerId: x.cust.id, type: 'MANURE_SALE', date: today, quantity: 5, unit: 'TONNE', unitPrice: 100 });
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(20)]); x.file = (await a.raw('post', `/files?entity=batch&entityId=${x.batch.id}`).attach('file', png, 'photo.png')).body;
});
afterAll(stop);
const app = () => new pg.Client({ connectionString: process.env.DATABASE_URL }); const owner = () => new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });

describe('one business can never reach another', () => {
  it('by changing ids in any address', async () => {
    for (const u of [`/batches/${x.batch.id}`, `/batches/${x.batch.id}/days`, `/batches/${x.batch.id}/timeline`, `/r/farms/${fa.farm.id}`, `/r/employees/${x.emp.id}`, `/r/sheds/${fa.shed.id}`, `/files/${x.file.id}`, `/files?entity=batch&entityId=${x.batch.id}`]) await b.fails('get', u, 404);
    await b.fails('post', `/sales/${x.sale.id}/cancel`, 404, undefined, { reason: 'steal' }); await b.fails('patch', `/r/employees/${x.emp.id}`, 404, undefined, { name: 'Changed' }); await b.fails('put', `/daily-records/${x.day.id}`, 404, undefined, { version: 1, reason: 'steal', mortality: 9 }); await b.fails('post', '/payments', 404, undefined, { saleId: x.sale.id, amount: 1, date: today, method: 'CASH' });
  });
  it('by naming foreign records inside its own', async () => {
    await b.fails('post', '/r/sheds', 403, 'FORBIDDEN', { farmId: fa.farm.id, code: 'X', name: 'X', capacity: 5 }).catch(() => b.fails('post', '/r/sheds', 400, 'INVALID_REFERENCE', { farmId: fa.farm.id, code: 'X', name: 'X', capacity: 5 }));
    await b.fails('post', '/batches', 404, 'SHED_NOT_FOUND', { farmId: fb.farm.id, shedId: fa.shed.id, categoryId: fb.cat('BROILER'), hatchDate: ago(1), placementDate: ago(1), initialCount: 5 }); await b.fails('post', '/sales', 400, 'INVALID_REFERENCE', { farmId: fb.farm.id, customerId: x.cust.id, type: 'MANURE_SALE', date: today, quantity: 1, unit: 'TONNE', unitPrice: 1 });
  });
  it('in lists, reports or the advisor', async () => { for (const u of ['/batches', '/sales', '/ledger', '/tasks', '/notifications', '/deliveries']) expect((await b.get(u)).length, u).toBe(0); expect((await b.get('/r/employees')).total).toBe(0); expect((await b.get('/reports/mortality')).rows).toEqual([]); expect((await b.post('/ai/ask', { question: 'how many birds', locale: 'en' })).blocks[0].kind).toBe('MISSING'); });
  it('and a farm filter for a foreign farm returns nothing', async () => { expect(await b.get(`/batches?farmId=${fa.farm.id}`)).toEqual([]); });
});
describe('database guarantees, without the application', () => {
  it('the application role sees nothing without a business', async () => { const c = app(); await c.connect(); expect((await c.query('select count(*)::int n from "Batch"')).rows[0].n).toBe(0); await c.end(); });
  it('every business table has row security, and the role cannot bypass it', async () => { const c = owner(); await c.connect(); const r = await c.query(`select c.relname from pg_class c join information_schema.columns k on k.table_name=c.relname and k.column_name='tenantId' and k.table_schema='public' where c.relkind='r' and not c.relrowsecurity`); expect(r.rows).toEqual([]); expect((await c.query(`select rolsuper or rolbypassrls bad from pg_roles where rolname='ps_app'`)).rows[0].bad).toBe(false); await c.end(); });
  it('ledgers cannot be edited or deleted, even by the owner', async () => { const c = owner(); await c.connect(); for (const t of ['BirdMovement', 'LedgerEntry', 'AuditLog']) { await expect(c.query(`delete from "${t}"`)).rejects.toThrow(/append-only/); await expect(c.query(`update "${t}" set "createdAt" = now()`)).rejects.toThrow(/append-only/); } await c.end(); });
  it('balances cannot go below zero', async () => { const c = owner(); await c.connect(); await expect(c.query('update "Batch" set "liveCount" = -1')).rejects.toThrow(/ck_birds_not_negative/); await c.end(); });
});
describe('farm-level rights and sign-in', () => {
  it('a manager of one farm cannot see or change another farm of the same business', async () => {
    const other = await a.post('/r/farms', { name: 'Farm B' }); await a.post('/users', { name: 'Mgr', phone: '9711111111', password: 'manager-1', locale: 'hi', grants: [{ role: 'FARM_MANAGER', farmId: other.id }] }); const m = new Client((await new Client().raw('post', '/auth/login', { identifier: '9711111111', password: 'manager-1' })).body.accessToken);
    expect((await m.get('/r/farms')).rows.map((f: any) => f.name)).toEqual(['Farm B']); expect(await m.get('/batches')).toEqual([]); await m.fails('get', `/batches/${x.batch.id}`, 403, 'FORBIDDEN'); await m.fails('post', '/quick-entries', 403, 'FORBIDDEN', { batchId: x.batch.id, date: today, kind: 'FEED', quantity: 5 }); await m.fails('get', `/files/${x.file.id}`, 403); await m.fails('get', '/finance/summary', 403); await m.fails('get', `/home?farmId=${fa.farm.id}`, 403);
    await m.fails('post', '/users', 403, 'FORBIDDEN', { name: 'x', phone: '9722222222', password: 'abcdefgh', locale: 'en', grants: [{ role: 'BUSINESS_OWNER' }] });
  });
  it('needs a valid token; rotates and closes sessions', async () => {
    await new Client().fails('get', '/me', 401, 'UNAUTHENTICATED'); await new Client('x.y.z').fails('get', '/me', 401); const cookie = a.cookie.split(';')[0]; expect(a.cookie).toMatch(/HttpOnly/i); expect(a.cookie).toMatch(/SameSite=Strict/i);
    const r = await new Client().raw('post', '/auth/refresh', {}, { cookie }); expect(r.status).toBe(200); expect((await new Client().raw('post', '/auth/refresh', {}, { cookie })).status).toBe(401); const n = r.headers['set-cookie'][0].split(';')[0]; await new Client().raw('post', '/auth/logout', {}, { cookie: n }); await a.fails('get', '/me', 401);
  });
  it('locks after repeated wrong passwords and hides whether an account exists', async () => { const v = await newOwner('Lock'); const l = (password: string) => new Client().raw('post', '/auth/login', { identifier: v.phone, password }); for (let i = 0; i < 8; i++) expect((await l('wrong')).body.code).toBe('WRONG_LOGIN'); expect((await l('saathi-1234')).body.code).toBe('ACCOUNT_LOCKED'); expect((await new Client().raw('post', '/auth/forgot', { identifier: '9000000000' })).body).toEqual({ ok: true }); });
  it('refuses disguised files, unknown fields and unknown resources', async () => { const c = await newOwner('Files'); const f = await newFarm(c); const r = await c.raw('post', `/files?entity=farm&entityId=${f.farm.id}`).attach('file', Buffer.from('<script>alert(1)</script>'), 'photo.png'); expect(r.body.code).toBe('FILE_TYPE'); await c.fails('post', '/r/customers', 422, 'VALIDATION', { name: 'x', tenantId: x.batch.id }); await c.fails('get', '/r/__proto__', 404); await c.fails('get', '/r/users', 404); });
});
