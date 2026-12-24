import { Controller, Get, Injectable, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { FarmQuery, amount, count, date, id, n, need, txt, type FarmQ } from '../core/fields.js';
import { ZBody, ZQuery } from '../core/http.js';
import { PoultryService } from '../poultry/poultry.js';

const temp = n(z.coerce.number().min(-10).max(60)); const hum = n(z.coerce.number().min(0).max(100));
const Receive = z.object({ hatcheryId: id, sourceBatchId: n(id), supplierId: n(id), breedId: n(id), collectionDate: date, receivedDate: date, received: count.min(1, 'REQUIRED'), dirty: count.default(0), damaged: count.default(0), rejected: count.default(0), storageRoom: txt(100), storageTempC: temp, storageHumidityPct: hum, unitCost: n(amount), inspection: txt(2000) });
const Discard = z.object({ quantity: count.min(1, 'REQUIRED'), reason: need(500), date });
const SetEggs = z.object({ hatcheryId: id, setterId: id, setDate: date, expectedHatchDate: date, programme: need(200), programmeSource: need(200), operator: txt(120), lots: z.array(z.object({ eggLotId: id, quantity: count.min(1, 'REQUIRED') })).min(1, 'REQUIRED').max(50) });
const Reading = z.object({ temperatureC: temp, humidityPct: hum, turned: z.boolean().default(false), ventilation: txt(100), note: txt(500) });
const Candle = z.object({ date, fertile: count, clear: count, deadEmbryos: count.default(0), removed: count, operator: txt(120), remarks: txt(2000) });
const ToHatcher = z.object({ date, hatcherId: id, quantity: count.min(1, 'REQUIRED'), checklist: n(z.array(z.string().max(200)).max(30)) });
const Hatch = z.object({ date, goodChicks: count, weakChicks: count.default(0), rejectChicks: count.default(0), deadChicks: count.default(0), unhatched: count, sampleWeightG: n(amount), sex: z.enum(S.SEXES).default('MIXED'), quality: txt(500), vaccination: txt(500), remarks: txt(2000) });

@Injectable()
export class HatcheryService {
  constructor(private db: Db, private books: Books, private poultry: PoultryService) {}
  private async egg(ctx: Ctx, eggLotId: string, type: string, quantity: number, dt: string, ref?: { refType: string; refId: string }, reason?: string) {
    await this.db.tx.$queryRaw`select id from "EggLot" where id = ${eggLotId}::uuid for update`;
    const l = await this.db.tx.eggLot.findUnique({ where: { id: eggLotId } }); if (!l) throw notFound('EGG_LOT_NOT_FOUND');
    if (l.available + quantity < 0) throw new AppError('NOT_ENOUGH_EGGS', 409, { available: l.available });
    await this.db.tx.eggLot.update({ where: { id: eggLotId }, data: { available: l.available + quantity } });
    await this.db.tx.eggMovement.create({ data: { tenantId: ctx.tenantId, eggLotId, type, quantity, date: day(dt), ...ref, reason, userId: ctx.userId } }); return l;
  }
  takeEggs = (ctx: Ctx, lot: string, q: number, dt: string, saleId: string) => this.egg(ctx, lot, q < 0 ? 'SALE' : 'SALE_CANCELLED', q, dt, { refType: 'SALE', refId: saleId });
  lots(ctx: Ctx, q: FarmQ) { return this.db.tx.eggLot.findMany({ where: ctx.where('hatchery:read', q.farmId), include: { sourceBatch: { select: { id: true, code: true } }, supplier: { select: { name: true } }, breed: { select: { name: true } }, hatchery: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }); }
  async receive(ctx: Ctx, x: z.infer<typeof Receive>) {
    const h = await this.db.tx.hatchery.findUnique({ where: { id: x.hatcheryId } }); if (!h) throw notFound('HATCHERY_NOT_FOUND'); ctx.need('hatchery:write', h.farmId);
    if (!x.sourceBatchId === !x.supplierId) throw new AppError('ONE_EGG_SOURCE', 422);
    if (x.receivedDate > todayIn()) throw new AppError('FUTURE_DATE', 422); if (x.receivedDate < x.collectionDate) throw new AppError('INVALID_DATE', 422);
    const clean = x.received - x.dirty - x.damaged - x.rejected; if (clean < 0) throw new AppError('EGG_TOTAL_MISMATCH', 422);
    let extra: object = {};
    if (x.sourceBatchId) {
      const b = await this.books.batch(ctx, x.sourceBatchId, 'batch:read'); if (!b.category.tracksHatchingEggs) throw new AppError('NOT_A_BREEDER_FLOCK', 422);
      const free = await this.poultry.eggsAvailable(b.id); if (x.received > free) throw new AppError('NOT_ENOUGH_EGGS', 409, { available: free });
      extra = { breedId: x.breedId ?? b.breedId, shellColour: b.eggShellColour };
    }
    const l = await this.db.tx.eggLot.create({ data: { ...x, ...extra, unitCost: x.unitCost ?? 0, tenantId: ctx.tenantId, farmId: h.farmId, code: await this.books.code(ctx, 'eggLot', 'EL'), collectionDate: day(x.collectionDate), receivedDate: day(x.receivedDate), clean, available: clean, userId: ctx.userId } });
    await this.db.tx.eggMovement.create({ data: { tenantId: ctx.tenantId, eggLotId: l.id, type: 'RECEIPT', quantity: clean, date: l.receivedDate, userId: ctx.userId } });
    if (x.supplierId) await this.books.money(ctx, { farmId: h.farmId, type: 'EXPENSE', category: 'HATCHING_EGGS', amount: x.received * (x.unitCost ?? 0), date: x.receivedDate, refType: 'EGG_LOT', refId: l.id, description: l.code });
    await this.books.audit(ctx, 'CREATE', 'eggLot', l.id, null, x); return l;
  }
  async discard(ctx: Ctx, lid: string, x: z.infer<typeof Discard>) { const l = await this.db.tx.eggLot.findUnique({ where: { id: lid } }); if (!l) throw notFound(); ctx.need('hatchery:write', l.farmId); await this.egg(ctx, lid, 'DISCARD', -x.quantity, x.date, undefined, x.reason); return this.db.tx.eggLot.findUnique({ where: { id: lid } }); }

  private async machine(mid: string, type: string, hatcheryId: string, extra: number, status: string[], self?: string) {
    await this.db.tx.$queryRaw`select id from "HatcheryMachine" where id = ${mid}::uuid for update`;
    const m = await this.db.tx.hatcheryMachine.findUnique({ where: { id: mid } }); if (!m || m.hatcheryId !== hatcheryId || m.type !== type) throw new AppError('WRONG_MACHINE', 422);
    if (m.status === 'BROKEN' || m.status === 'RETIRED') throw new AppError('MACHINE_NOT_WORKING', 409);
    const busy = await this.db.tx.incubationBatch.findMany({ where: { [type === 'SETTER' ? 'setterId' : 'hatcherId']: mid, status: { in: status }, ...(self ? { id: { not: self } } : {}) }, include: { hatcherTransfers: true } });
    const used = busy.reduce((t, b) => t + (type === 'SETTER' ? b.eggsSet : b.hatcherTransfers.reduce((a, h) => a + h.quantity, 0)), 0);
    if (used + extra > m.capacity) throw new AppError('MACHINE_FULL', 409, { free: m.capacity - used }); return m;
  }
  incubations(ctx: Ctx, q: FarmQ) {
    return this.db.tx.incubationBatch.findMany({ where: { ...ctx.where('hatchery:read', q.farmId), ...(q.hatcheryId ? { hatcheryId: q.hatcheryId } : {}) }, include: { hatchery: { select: { name: true } }, setter: { select: { code: true } }, hatcher: { select: { code: true } }, candlings: { orderBy: { date: 'asc' } }, hatchResults: true, chickBatches: true, hatcherTransfers: true, incubationEggs: { include: { eggLot: { select: { id: true, code: true, sourceBatchId: true } } } }, incubationReadings: { orderBy: { at: 'desc' }, take: 10 } }, orderBy: { setDate: 'desc' }, take: 200 })
      .then((r) => r.map((i) => { const c = i.candlings.at(-1); const h = i.hatchResults[0]; const removed = i.candlings.reduce((t, k) => t + k.removed, 0); return { ...i, day: S.daysBetween(i.setDate, h?.date ?? todayIn()), eggsLeft: i.eggsSet - removed, fertility: S.fertilityPct(c?.fertile, c?.checked), hatchOfSet: S.hatchOfSetPct(h?.hatched, i.eggsSet), hatchOfFertile: S.hatchOfFertilePct(h?.hatched, c?.fertile) }; }));
  }
  async set(ctx: Ctx, x: z.infer<typeof SetEggs>) {
    const h = await this.db.tx.hatchery.findUnique({ where: { id: x.hatcheryId } }); if (!h) throw notFound('HATCHERY_NOT_FOUND'); ctx.need('hatchery:write', h.farmId);
    if (x.expectedHatchDate <= x.setDate) throw new AppError('INVALID_DATE', 422); if (x.setDate > todayIn()) throw new AppError('FUTURE_DATE', 422);
    if (new Set(x.lots.map((l) => l.eggLotId)).size !== x.lots.length) throw new AppError('DUPLICATE', 422);
    const eggsSet = x.lots.reduce((t, l) => t + l.quantity, 0); await this.machine(x.setterId, 'SETTER', h.id, eggsSet, ['SETTING', 'CANDLED']);
    const { lots, ...r } = x;
    const i = await this.db.tx.incubationBatch.create({ data: { ...r, tenantId: ctx.tenantId, farmId: h.farmId, code: await this.books.code(ctx, 'incubationBatch', 'IN'), eggsSet, setDate: day(x.setDate), expectedHatchDate: day(x.expectedHatchDate) } });
    for (const l of lots) { const lot = await this.egg(ctx, l.eggLotId, 'SET', -l.quantity, x.setDate, { refType: 'INCUBATION', refId: i.id }); if (lot.hatcheryId !== h.id) throw new AppError('WRONG_HATCHERY', 422); await this.db.tx.incubationEgg.create({ data: { tenantId: ctx.tenantId, incubationId: i.id, ...l } }); }
    await this.books.audit(ctx, 'CREATE', 'incubationBatch', i.id, null, x); return i;
  }
  private async inc(ctx: Ctx, iid: string, status: string[]) {
    await this.db.tx.$queryRaw`select id from "IncubationBatch" where id = ${iid}::uuid for update`;
    const i = await this.db.tx.incubationBatch.findUnique({ where: { id: iid }, include: { candlings: { orderBy: { date: 'asc' } }, hatcherTransfers: true, incubationEggs: { include: { eggLot: true } } } }); if (!i) throw notFound(); ctx.need('hatchery:write', i.farmId);
    if (!status.includes(i.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: i.status }); return { ...i, left: i.eggsSet - i.candlings.reduce((t, c) => t + c.removed, 0) };
  }
  async reading(ctx: Ctx, iid: string, x: z.infer<typeof Reading>) { const i = await this.inc(ctx, iid, ['SETTING', 'CANDLED', 'IN_HATCHER']); return this.db.tx.incubationReading.create({ data: { ...x, tenantId: ctx.tenantId, farmId: i.farmId, incubationId: iid, at: new Date(), userId: ctx.userId } }); }
  async candle(ctx: Ctx, iid: string, x: z.infer<typeof Candle>) {
    const i = await this.inc(ctx, iid, ['SETTING', 'CANDLED']); const checked = x.fertile + x.clear + x.deadEmbryos;
    if (checked > i.left) throw new AppError('MORE_THAN_EGGS_SET', 409, { available: i.left }); if (x.removed > checked) throw new AppError('EGG_TOTAL_MISMATCH', 422); if (x.date < iso(i.setDate) || x.date > todayIn()) throw new AppError('INVALID_DATE', 422);
    const c = await this.db.tx.candling.create({ data: { ...x, date: day(x.date), checked, tenantId: ctx.tenantId, farmId: i.farmId, incubationId: iid } }); await this.db.tx.incubationBatch.update({ where: { id: iid }, data: { status: 'CANDLED' } });
    return { ...c, fertility: S.fertilityPct(c.fertile, c.checked) };
  }
  async toHatcher(ctx: Ctx, iid: string, x: z.infer<typeof ToHatcher>) {
    const i = await this.inc(ctx, iid, ['SETTING', 'CANDLED']); if (x.quantity > i.left) throw new AppError('MORE_THAN_EGGS_SET', 409, { available: i.left }); if (x.date < iso(i.setDate) || x.date > todayIn()) throw new AppError('INVALID_DATE', 422);
    await this.machine(x.hatcherId, 'HATCHER', i.hatcheryId, x.quantity, ['IN_HATCHER'], iid);
    await this.db.tx.hatcherTransfer.create({ data: { tenantId: ctx.tenantId, farmId: i.farmId, incubationId: iid, setterId: i.setterId, hatcherId: x.hatcherId, quantity: x.quantity, date: day(x.date), checklist: x.checklist ?? undefined, userId: ctx.userId } });
    return this.db.tx.incubationBatch.update({ where: { id: iid }, data: { status: 'IN_HATCHER', hatcherId: x.hatcherId } });
  }
  async hatch(ctx: Ctx, iid: string, x: z.infer<typeof Hatch>) {
    const i = await this.inc(ctx, iid, ['IN_HATCHER']); const moved = i.hatcherTransfers.reduce((t, h) => t + h.quantity, 0); const hatched = x.goodChicks + x.weakChicks + x.rejectChicks + x.deadChicks;
    if (hatched + x.unhatched !== moved) throw new AppError('HATCH_TOTAL_MISMATCH', 422, { expected: moved, entered: hatched + x.unhatched }); if (x.date < iso(i.setDate) || x.date > todayIn()) throw new AppError('INVALID_DATE', 422);
    const base = { tenantId: ctx.tenantId, farmId: i.farmId, incubationId: iid }; const { sampleWeightG, sex, quality, vaccination, ...r } = x;
    const result = await this.db.tx.hatchResult.create({ data: { ...r, ...base, date: day(x.date), hatched } }); const breeds = [...new Set(i.incubationEggs.map((e) => e.eggLot.breedId))];
    const chicks = x.goodChicks ? await this.db.tx.chickBatch.create({ data: { ...base, hatcheryId: i.hatcheryId, code: await this.books.code(ctx, 'chickBatch', 'CB'), breedId: breeds.length === 1 ? breeds[0] : null, hatchDate: day(x.date), quantity: x.goodChicks, available: x.goodChicks, sex, sampleWeightG, quality, vaccination } }) : null;
    await this.db.tx.incubationBatch.update({ where: { id: iid }, data: { status: 'HATCHED' } }); await this.books.audit(ctx, 'HATCH', 'incubationBatch', iid, null, x);
    return { result, chickBatch: chicks, hatchOfSet: S.hatchOfSetPct(hatched, i.eggsSet), hatchOfFertile: S.hatchOfFertilePct(hatched, i.candlings.at(-1)?.fertile) };
  }
  chicks(ctx: Ctx, q: FarmQ) { return this.db.tx.chickBatch.findMany({ where: { ...(ctx.can('hatchery:read') ? ctx.where('hatchery:read', q.farmId) : ctx.where('batch:read', q.farmId)) }, include: { breed: { select: { name: true } }, incubation: { select: { code: true } }, hatchery: { select: { name: true } } }, orderBy: { hatchDate: 'desc' }, take: 200 }); }
  async dashboard(ctx: Ctx, q: FarmQ) {
    const w = ctx.where('hatchery:read', q.farmId); const tx = this.db.tx; const list = await this.incubations(ctx, q);
    const lots = await tx.eggLot.aggregate({ where: w, _sum: { received: true, available: true } }); const done = list.filter((i) => i.hatchResults.length); const s = (f: (i: (typeof done)[number]) => number) => done.reduce((t, i) => t + f(i), 0);
    const candled = list.filter((i) => i.candlings.length); const last = (i: (typeof list)[number]) => i.candlings.at(-1)!; const both = done.filter((i) => i.candlings.length);
    const byMachine = Object.entries(Object.groupBy(done, (i) => i.setter.code)).map(([machine, r]) => ({ machine, eggsSet: r!.reduce((t, i) => t + i.eggsSet, 0), hatchOfSet: S.hatchOfSetPct(r!.reduce((t, i) => t + i.hatchResults[0].hatched, 0), r!.reduce((t, i) => t + i.eggsSet, 0)).value }));
    return { eggsReceived: num(lots._sum.received), eggsInStore: num(lots._sum.available), eggsSet: list.reduce((t, i) => t + i.eggsSet, 0), incubating: list.filter((i) => i.status !== 'HATCHED').map((i) => ({ id: i.id, code: i.code, day: i.day, eggs: i.eggsLeft, status: i.status, expectedHatchDate: i.expectedHatchDate })), fertility: S.fertilityPct(candled.reduce((t, i) => t + last(i).fertile, 0) || null, candled.reduce((t, i) => t + last(i).checked, 0)), hatchOfSet: S.hatchOfSetPct(done.length ? s((i) => i.hatchResults[0].hatched) : null, s((i) => i.eggsSet)), hatchOfFertile: S.hatchOfFertilePct(both.length ? both.reduce((t, i) => t + i.hatchResults[0].hatched, 0) : null, both.reduce((t, i) => t + last(i).fertile, 0)), goodChicks: s((i) => i.hatchResults[0].goodChicks), rejectPct: S.costPer(100 * s((i) => i.hatchResults[0].rejectChicks + i.hatchResults[0].weakChicks), s((i) => i.hatchResults[0].hatched) || null, 'chicksHatched'), byMachine, history: done.slice(0, 20).reverse().map((i) => ({ code: i.code, date: i.hatchResults[0].date, hatchOfSet: i.hatchOfSet.value, fertility: i.fertility.value })) };
  }
  /** Parent flock > egg lots > incubation > chicks > flocks, sales, deliveries. */
  async trace(ctx: Ctx, cid: string) {
    const c = await this.db.tx.chickBatch.findUnique({ where: { id: cid }, include: { breed: true, hatchery: { select: { name: true } }, incubation: { include: { candlings: true, hatchResults: true, incubationEggs: { include: { eggLot: { include: { sourceBatch: { select: { id: true, code: true, hatchDate: true, farm: { select: { name: true } } } }, supplier: { select: { name: true } } } } } } } }, batches: { select: { id: true, code: true, initialCount: true, farm: { select: { name: true } } } }, sales: { include: { customer: { select: { name: true } } } }, deliveries: { include: { customer: { select: { name: true } }, proofOfDeliveries: true } } } });
    if (!c) throw notFound(); ctx.need('hatchery:read', c.farmId); return c;
  }
}
@ApiTags('hatchery') @ApiBearerAuth() @Controller()
export class HatcheryController {
  constructor(private s: HatcheryService) {}
  @Get('hatchery/dashboard') dash(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.dashboard(c, q); }
  @Get('egg-lots') lots(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.lots(c, q); }
  @Post('egg-lots') receive(@Me() c: Ctx, @ZBody(Receive) b: z.infer<typeof Receive>) { return this.s.receive(c, b); }
  @Post('egg-lots/:id/discard') discard(@Me() c: Ctx, @Param('id') i: string, @ZBody(Discard) b: z.infer<typeof Discard>) { return this.s.discard(c, i, b); }
  @Get('incubations') list(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.incubations(c, q); }
  @Post('incubations') set(@Me() c: Ctx, @ZBody(SetEggs) b: z.infer<typeof SetEggs>) { return this.s.set(c, b); }
  @Post('incubations/:id/readings') reading(@Me() c: Ctx, @Param('id') i: string, @ZBody(Reading) b: z.infer<typeof Reading>) { return this.s.reading(c, i, b); }
  @Post('incubations/:id/candling') candle(@Me() c: Ctx, @Param('id') i: string, @ZBody(Candle) b: z.infer<typeof Candle>) { return this.s.candle(c, i, b); }
  @Post('incubations/:id/transfer') transfer(@Me() c: Ctx, @Param('id') i: string, @ZBody(ToHatcher) b: z.infer<typeof ToHatcher>) { return this.s.toHatcher(c, i, b); }
  @Post('incubations/:id/hatch') hatch(@Me() c: Ctx, @Param('id') i: string, @ZBody(Hatch) b: z.infer<typeof Hatch>) { return this.s.hatch(c, i, b); }
  @Get('chick-batches') chicks(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.chicks(c, q); }
  @Get('chick-batches/:id/trace') trace(@Me() c: Ctx, @Param('id') i: string) { return this.s.trace(c, i); }
}
