import { Controller, Get, Injectable, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { ZBody, ZQuery } from '../core/http.js';

const count = z.coerce.number().int('WHOLE_NUMBER').min(0, 'TOO_SMALL').max(10_000_000, 'TOO_LARGE');
const amount = z.coerce.number().min(0, 'TOO_SMALL').max(99_999_999, 'TOO_LARGE');
const n = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' ? null : v), s.nullish());
const txt = (m = 500) => n(z.string().trim().max(m, 'TOO_LONG'));
const id = z.uuid('REQUIRED'); const date = S.isoDate;

const NewBatch = z.object({ farmId: id, shedId: n(id), categoryId: id, breedId: n(id), supplierId: n(id), purchaseOrderId: n(id), sourceChickBatchId: n(id), stage: n(z.enum(S.STAGES)), sex: n(z.enum(S.SEXES)), eggShellColour: n(z.enum(S.SHELL_COLOURS)), hatchDate: date, placementDate: date, initialCount: count.min(1, 'REQUIRED'), maleCount: n(count), femaleCount: n(count), purchaseCost: n(amount), feedProgramme: txt(2000), vetProgramme: txt(2000), targetWeightG: n(count), notes: txt(2000), status: z.enum(['PLANNED', 'ORDERED', 'RECEIVED', 'ACTIVE']).default('ACTIVE'), acceptOverCapacity: z.boolean().default(false) });
const Transfer = z.object({ toShedId: id, quantity: count.min(1, 'REQUIRED'), sex: z.enum(S.SEXES).default('MIXED'), date, reason: txt(), acceptOverCapacity: z.boolean().default(false), stage: n(z.enum(S.STAGES)) });
const Weighing = z.object({ sex: z.enum(S.SEXES).default('MIXED'), averageG: n(amount), sampleSize: n(count), weightsG: n(z.array(z.coerce.number().positive().max(20_000)).max(2000)) });
const Eggs = z.object({ total: count, hatching: count.default(0), floor: count.default(0), dirty: count.default(0), broken: count.default(0), reject: count.default(0), gradeLarge: count.default(0), gradeMedium: count.default(0), gradeSmall: count.default(0) });
const DayBody = z.object({
  mortality: n(count), mortalityMale: n(count), mortalityFemale: n(count), culls: n(count), cullsMale: n(count), cullsFemale: n(count), mortalityReason: txt(), feedKg: n(amount), feedMaleKg: n(amount), feedFemaleKg: n(amount), waterL: n(amount),
  tempMinC: n(z.coerce.number().min(-30).max(70)), tempMaxC: n(z.coerce.number().min(-30).max(70)), humidityPct: n(z.coerce.number().min(0).max(100)), litter: txt(), health: txt(2000), remarks: txt(2000),
  weighings: n(z.array(Weighing).max(3)), eggs: n(Eggs), feedFrom: n(z.object({ productId: id, locationId: id })),
});
const NewDay = DayBody.extend({ batchId: id, date });
const EditDay = DayBody.extend({ version: z.coerce.number().int(), reason: z.string().trim().min(3, 'REASON_REQUIRED').max(500) });
const Quick = z.object({ batchId: id, date, kind: z.enum(['MORTALITY', 'CULLS', 'FEED', 'WATER', 'EGGS', 'WEIGHT']), quantity: amount.refine((x) => x > 0, 'TOO_SMALL'), sex: n(z.enum(['MALE', 'FEMALE'])), sampleSize: n(count), broken: n(count), source: z.enum(['FORM', 'VOICE']).default('FORM'), feedFrom: n(z.object({ productId: id, locationId: id })) });
const StatusBody = z.object({ status: z.enum(S.BATCH_STATUSES), note: txt(2000), acceptOverCapacity: z.boolean().default(false) });
const BatchQuery = z.object({ farmId: z.uuid().optional(), shedId: z.uuid().optional(), purpose: z.string().max(40).optional(), status: z.string().max(100).optional() });
type DayIn = z.infer<typeof DayBody>;

const FLOW: Record<string, string[]> = { PLANNED: ['ORDERED', 'RECEIVED', 'ACTIVE', 'ARCHIVED'], ORDERED: ['RECEIVED', 'ACTIVE', 'ARCHIVED'], RECEIVED: ['ACTIVE'], ACTIVE: ['COMPLETED', 'SOLD', 'CLOSED'], TRANSFERRED: ['CLOSED'], COMPLETED: ['CLOSED', 'ACTIVE'], SOLD: ['CLOSED'], CLOSED: ['ARCHIVED'], ARCHIVED: [] };

/** A day where nobody counted deaths shows as empty, never as zero. */
const counted = (r: { deathsCounted: boolean; mortality: number; openingBirds: number }) => (r.deathsCounted ? { mortality: r.mortality, mortalityPct: S.dailyMortalityPct(r.mortality, r.openingBirds).value } : { mortality: null, mortalityMale: null, mortalityFemale: null, mortalityPct: null });

@Injectable()
export class PoultryService {
  constructor(private db: Db, private books: Books) {}

  private async checkCapacity(shedId: string | null | undefined, farmId: string, extra: number, accept: boolean) {
    if (!shedId) return;
    const shed = await this.db.tx.shed.findUnique({ where: { id: shedId } });
    if (!shed) throw notFound('SHED_NOT_FOUND'); if (shed.farmId !== farmId) throw new AppError('DIFFERENT_FARM');
    const live = num((await this.db.tx.batch.aggregate({ where: { shedId, status: 'ACTIVE' }, _sum: { liveCount: true } }))._sum.liveCount);
    if (live + extra > shed.capacity && !accept) throw new AppError('SHED_OVER_CAPACITY', 409, { capacity: shed.capacity, birds: live + extra });
  }
  private async place(ctx: Ctx, b: any) {
    const base = { date: iso(b.placementDate), type: 'PLACEMENT', refType: 'BATCH', refId: b.id };
    if (b.maleCount || b.femaleCount) { await this.books.birds(ctx, b.id, { ...base, sex: 'MALE', quantity: b.maleCount }); await this.books.birds(ctx, b.id, { ...base, sex: 'FEMALE', quantity: b.femaleCount }); }
    else await this.books.birds(ctx, b.id, { ...base, quantity: b.initialCount });
    await this.books.money(ctx, { farmId: b.farmId, batchId: b.id, type: 'EXPENSE', category: 'CHICKS', amount: num(b.purchaseCost), date: iso(b.placementDate), refType: 'BATCH', refId: b.id, description: b.code });
    if (b.sourceChickBatchId) {
      const c = await this.db.tx.chickBatch.findUniqueOrThrow({ where: { id: b.sourceChickBatchId } });
      if (c.available < b.initialCount) throw new AppError('NOT_ENOUGH_CHICKS', 409, { available: c.available });
      await this.db.tx.chickBatch.update({ where: { id: c.id }, data: { available: { decrement: b.initialCount } } });
    }
  }
  async create(ctx: Ctx, x: z.infer<typeof NewBatch>) {
    ctx.need('batch:write', x.farmId);
    const cat = await this.db.tx.poultryCategory.findUnique({ where: { id: x.categoryId } }); if (!cat) throw notFound('CATEGORY_NOT_FOUND');
    if (x.placementDate < x.hatchDate) throw new AppError('PLACED_BEFORE_HATCH', 422);
    const today = todayIn(); if (x.status === 'ACTIVE' && x.placementDate > today) throw new AppError('FUTURE_DATE', 422);
    const sex = x.sex ?? cat.defaultSex; const eggShellColour = x.eggShellColour ?? cat.eggShellColour;
    const bad = S.classificationError({ purpose: cat.purpose, sex, eggShellColour }); if (bad) throw new AppError(bad, 422);
    let male = x.maleCount ?? 0, female = x.femaleCount ?? 0;
    if (!male && !female) { if (sex === 'MALE') male = x.initialCount; if (sex === 'FEMALE') female = x.initialCount; }
    if (cat.tracksSex && !male && !female) throw new AppError('MALE_FEMALE_REQUIRED', 422);
    if ((male || female) && male + female !== x.initialCount) throw new AppError('MALE_FEMALE_TOTAL', 422);
    await this.checkCapacity(x.shedId, x.farmId, x.status === 'ACTIVE' ? x.initialCount : 0, x.acceptOverCapacity);
    const { acceptOverCapacity, purchaseCost, ...rest } = x;
    const b = await this.db.tx.batch.create({ data: { ...rest, tenantId: ctx.tenantId, code: await this.books.code(ctx, 'batch', 'B'), stage: x.stage ?? cat.defaultStage, sex, eggShellColour, maleCount: male, femaleCount: female, purchaseCost: purchaseCost ?? 0, housedHens: cat.tracksEggs ? female || x.initialCount : null, hatchDate: day(x.hatchDate), placementDate: day(x.placementDate) } });
    if (b.status === 'ACTIVE') await this.place(ctx, b);
    await this.books.audit(ctx, 'CREATE', 'batch', b.id, null, x);
    return this.db.tx.batch.findUniqueOrThrow({ where: { id: b.id }, include: { category: true, breed: true, shed: true, farm: true } });
  }
  list(ctx: Ctx, q: z.infer<typeof BatchQuery>) {
    return this.db.tx.batch.findMany({ where: { ...ctx.where('batch:read', q.farmId), ...(q.shedId ? { shedId: q.shedId } : {}), ...(q.purpose ? { category: { purpose: q.purpose } } : {}), ...(q.status ? { status: { in: q.status.split(',') } } : { status: { not: 'ARCHIVED' } }) }, include: { category: true, breed: { select: { name: true } }, shed: { select: { name: true } }, farm: { select: { name: true } } }, orderBy: [{ status: 'asc' }, { placementDate: 'desc' }], take: 300 })
      .then((r) => r.map((b) => { const age = S.birdAgeDays(b.hatchDate, todayIn()); return { ...b, ageDays: age, week: S.birdWeek(age) }; }));
  }
  async setStatus(ctx: Ctx, bid: string, x: z.infer<typeof StatusBody>) {
    const b = await this.books.batch(ctx, bid, 'batch:write');
    if (!FLOW[b.status]?.includes(x.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: b.status, to: x.status });
    if (x.status === 'ACTIVE' && b.status !== 'COMPLETED') { if (iso(b.placementDate) > todayIn()) throw new AppError('FUTURE_DATE', 422); await this.checkCapacity(b.shedId, b.farmId, b.initialCount, x.acceptOverCapacity); await this.place(ctx, b); }
    if (['CLOSED', 'SOLD'].includes(x.status)) {
      if (b.liveCount > 0) throw new AppError('BIRDS_REMAIN', 409, { birds: b.liveCount });
      if (x.status === 'CLOSED') await this.books.audit(ctx, 'CLOSURE', 'batch', bid, null, await this.overview(ctx, bid), x.note ?? undefined);
    }
    await this.db.tx.task.updateMany({ where: ['CLOSED', 'SOLD', 'COMPLETED', 'ARCHIVED'].includes(x.status) ? { batchId: bid, status: 'PENDING', source: 'AUTO' } : { id: { in: [] } }, data: { status: 'CANCELLED' } });
    const out = await this.db.tx.batch.update({ where: { id: bid }, data: { status: x.status, ...(x.status === 'CLOSED' ? { closedAt: new Date(), closeNote: x.note } : {}) } });
    await this.books.audit(ctx, 'STATUS', 'batch', bid, { status: b.status }, { status: x.status }, x.note ?? undefined);
    return out;
  }
  /** Birds that move become a child batch, so growth and mortality of the two groups stay separate and traceable. */
  async transfer(ctx: Ctx, bid: string, x: z.infer<typeof Transfer>) {
    const b = await this.books.batch(ctx, bid, 'batch:write', { open: true });
    const shed = await this.db.tx.shed.findUnique({ where: { id: x.toShedId } }); if (!shed) throw notFound('SHED_NOT_FOUND');
    ctx.need('batch:write', shed.farmId);
    if (shed.id === b.shedId) throw new AppError('SAME_SHED', 409);
    if (x.date > todayIn() || x.date < iso(b.placementDate)) throw new AppError('INVALID_DATE', 422);
    if (x.quantity > b.liveCount) throw new AppError('NOT_ENOUGH_BIRDS', 409, { available: b.liveCount });
    const split = b.liveMale > 0 && b.liveFemale > 0;
    if (split && !['MALE', 'FEMALE'].includes(x.sex)) throw new AppError('MALE_FEMALE_REQUIRED', 422);
    const sex = split ? x.sex : b.liveMale ? 'MALE' : b.liveFemale ? 'FEMALE' : 'MIXED';
    await this.checkCapacity(shed.id, shed.farmId, x.quantity, x.acceptOverCapacity);
    const costs = await this.db.tx.ledgerEntry.aggregate({ where: { batchId: bid, type: 'EXPENSE' }, _sum: { amount: true } });
    const share = S.round((num(costs._sum.amount) * x.quantity) / b.liveCount);
    const child = await this.db.tx.batch.create({ data: { tenantId: ctx.tenantId, code: await this.books.code(ctx, 'batch', 'B'), farmId: shed.farmId, shedId: shed.id, categoryId: b.categoryId, breedId: b.breedId, supplierId: b.supplierId, sourceChickBatchId: b.sourceChickBatchId, parentBatchId: b.id, stage: x.stage ?? b.stage, sex: sex === 'MIXED' ? b.sex : sex, eggShellColour: sex === 'MALE' ? 'NOT_APPLICABLE' : b.eggShellColour, hatchDate: b.hatchDate, placementDate: day(x.date), initialCount: x.quantity, maleCount: sex === 'MALE' ? x.quantity : 0, femaleCount: sex === 'FEMALE' ? x.quantity : 0, housedHens: b.category.tracksEggs && sex !== 'MALE' ? x.quantity : null, status: 'ACTIVE', notes: x.reason } });
    const move = { sex, date: x.date, reason: x.reason ?? undefined };
    await this.books.birds(ctx, bid, { ...move, type: 'TRANSFER_OUT', quantity: -x.quantity, refType: 'BATCH', refId: child.id });
    await this.books.birds(ctx, child.id, { ...move, type: 'TRANSFER_IN', quantity: x.quantity, refType: 'BATCH', refId: bid });
    const money = { type: 'EXPENSE' as const, category: 'TRANSFER_COST', date: x.date, refType: 'TRANSFER', refId: child.id, description: `${b.code} > ${child.code}` };
    await this.books.money(ctx, { ...money, farmId: b.farmId, batchId: bid, amount: -share }); await this.books.money(ctx, { ...money, farmId: shed.farmId, batchId: child.id, amount: share });
    if (x.quantity === b.liveCount) await this.db.tx.batch.update({ where: { id: bid }, data: { status: 'TRANSFERRED' } });
    await this.books.audit(ctx, 'TRANSFER', 'batch', bid, null, x);
    return child;
  }

  private async openingOn(batchId: string, d: Date) {
    const r = await this.db.tx.birdMovement.findMany({ where: { batchId, date: { lte: d } } });
    // Birds that arrive during the day are present for that day's record; losses of the day are not deducted yet.
    return r.filter((m) => m.date < d || (m.quantity > 0 && ['PLACEMENT', 'TRANSFER_IN'].includes(m.type))).reduce((a, m) => a + m.quantity, 0);
  }
  private checkDay(b: any, dt: string) {
    if (dt > todayIn()) throw new AppError('FUTURE_DATE', 422); if (dt < iso(b.placementDate)) throw new AppError('BEFORE_PLACEMENT', 422);
  }
  /** Writes one day's record and posts only the difference to the bird ledger. */
  private async saveDay(ctx: Ctx, b: any, dt: string, x: DayIn, existing: any | null, source: string, reason?: string) {
    const d = day(dt); const bothSexes = b.liveMale > 0 && b.liveFemale > 0;
    const single = b.liveMale > 0 && !b.liveFemale ? 'MALE' : b.liveFemale > 0 && !b.liveMale ? 'FEMALE' : null;
    const resolve = (total: number | null | undefined, m: number | null | undefined, f: number | null | undefined) => {
      if (m != null || f != null) { const t = (m ?? 0) + (f ?? 0); if (total != null && total !== t) throw new AppError('MALE_FEMALE_TOTAL', 422); return { t, m: m ?? 0, f: f ?? 0 }; }
      const t = total ?? 0; if (t && bothSexes) throw new AppError('MALE_FEMALE_REQUIRED', 422);
      return { t, m: single === 'MALE' ? t : null, f: single === 'FEMALE' ? t : null };
    };
    const dead = resolve(x.mortality, x.mortalityMale, x.mortalityFemale); const cull = resolve(x.culls, x.cullsMale, x.cullsFemale);
    const opening = await this.openingOn(b.id, d);
    if (dead.t + cull.t > opening) throw new AppError('NOT_ENOUGH_BIRDS', 409, { available: opening });
    const feedKg = x.feedMaleKg != null || x.feedFemaleKg != null ? S.round((x.feedMaleKg ?? 0) + (x.feedFemaleKg ?? 0), 3) : x.feedKg ?? null;
    const data = { openingBirds: opening, ageDays: S.birdAgeDays(b.hatchDate, dt), mortality: dead.t, mortalityMale: dead.m, mortalityFemale: dead.f, deathsCounted: x.mortality != null || x.mortalityMale != null || x.mortalityFemale != null, culls: cull.t, cullsMale: cull.m, cullsFemale: cull.f, mortalityReason: x.mortalityReason, feedKg, feedMaleKg: x.feedMaleKg, feedFemaleKg: x.feedFemaleKg, waterL: x.waterL, tempMinC: x.tempMinC, tempMaxC: x.tempMaxC, humidityPct: x.humidityPct, litter: x.litter, health: x.health, remarks: x.remarks };
    const rec = existing ? await this.db.tx.dailyRecord.update({ where: { id: existing.id }, data: { ...data, version: { increment: 1 } } })
      : await this.db.tx.dailyRecord.create({ data: { ...data, tenantId: ctx.tenantId, farmId: b.farmId, batchId: b.id, date: d, source, createdById: ctx.userId } });
    for (const [type, now, was] of [['MORTALITY', dead, { t: existing?.mortality ?? 0, m: existing?.mortalityMale, f: existing?.mortalityFemale }], ['CULL', cull, { t: existing?.culls ?? 0, m: existing?.cullsMale, f: existing?.cullsFemale }]] as const) {
      const post = (sex: string, delta: number) => this.books.birds(ctx, b.id, { date: dt, type, sex, quantity: -delta, refType: 'DAILY', refId: rec.id, reason: reason ?? x.mortalityReason ?? undefined });
      if (now.m != null || now.f != null) { await post('MALE', (now.m ?? 0) - (was.m ?? 0)); await post('FEMALE', (now.f ?? 0) - (was.f ?? 0)); } else await post('MIXED', now.t - was.t);
    }
    const key = { tenantId: ctx.tenantId, batchId: b.id, date: d };
    for (const w of x.weighings ?? []) {
      const list = w.weightsG?.length ? w.weightsG : null; const averageG = list ? S.averageWeight(list).value! : w.averageG; const sampleSize = list ? list.length : w.sampleSize;
      if (!averageG) continue; if (!sampleSize) throw new AppError('SAMPLE_SIZE_REQUIRED', 422);
      const v = { averageG, sampleSize, weightsG: list ?? undefined };
      await this.db.tx.weightSample.upsert({ where: { tenantId_batchId_date_sex: { ...key, sex: w.sex } }, create: { ...key, farmId: b.farmId, sex: w.sex, ...v }, update: v });
    }
    if (x.eggs) await this.saveEggs(ctx, b, d, x.eggs);
    if (x.feedFrom && feedKg) {
      const delta = S.round(feedKg - num(existing?.feedKg), 3);
      if (delta > 0) await this.issue(ctx, b, x.feedFrom.productId, x.feedFrom.locationId, delta, dt, rec.id);
    }
    if (dead.t > (existing?.mortality ?? 0)) await this.mortalityAlert(ctx, b, rec);
    return this.dayView(rec.id);
  }
  async issue(ctx: Ctx, b: any, productId: string, locationId: string, quantity: number, dt: string, refId?: string) {
    const r = await this.books.consume(ctx, { productId, locationId, quantity, type: 'ISSUE', date: dt, batchId: b.id, refType: 'BATCH', refId: refId ?? b.id });
    const category = r.product.category === 'FEED' ? 'FEED' : r.product.category === 'VACCINE' ? 'VACCINE' : r.product.category === 'MEDICINE' ? 'MEDICINE' : r.product.category === 'LITTER' ? 'LITTER' : 'CONSUMABLES';
    await this.books.money(ctx, { farmId: b.farmId, batchId: b.id, type: 'EXPENSE', category, amount: r.cost, date: dt, refType: 'ISSUE', refId: refId ?? b.id, description: r.product.name });
    return r;
  }
  private async saveEggs(ctx: Ctx, b: any, d: Date, e: z.infer<typeof Eggs>) {
    if (!b.category.tracksEggs) throw new AppError('NO_EGGS_FOR_THIS_FLOCK', 422);
    if (e.broken + e.reject + e.hatching > e.total || e.gradeLarge + e.gradeMedium + e.gradeSmall > e.total || e.dirty > e.total || e.floor > e.total) throw new AppError('EGG_TOTAL_MISMATCH', 422);
    const key = { tenantId: ctx.tenantId, batchId: b.id, date: d };
    await this.db.tx.eggCollection.upsert({ where: { tenantId_batchId_date: key }, create: { ...key, farmId: b.farmId, shellColour: b.eggShellColour, ...e }, update: e });
    if ((await this.eggsAvailable(b.id)) < 0) throw new AppError('EGGS_ALREADY_USED', 409);
  }
  /** Sound eggs collected, minus eggs sold or sent to the hatchery. */
  async eggsAvailable(batchId: string) {
    const c = await this.db.tx.eggCollection.aggregate({ where: { batchId }, _sum: { total: true, broken: true, reject: true } });
    const sold = await this.db.tx.sale.aggregate({ where: { batchId, type: { in: ['TABLE_EGG_SALE', 'HATCHING_EGG_SALE'] }, eggLotId: null, status: { not: 'CANCELLED' } }, _sum: { quantity: true } });
    const sent = await this.db.tx.eggLot.aggregate({ where: { sourceBatchId: batchId }, _sum: { received: true } });
    return num(c._sum.total) - num(c._sum.broken) - num(c._sum.reject) - num(sold._sum.quantity) - num(sent._sum.received);
  }
  private async mortalityAlert(ctx: Ctx, b: any, rec: any) {
    const t = await this.db.tx.alertThreshold.findFirst({ where: { metric: 'DAILY_MORTALITY_PCT', active: true, maxValue: { not: null }, OR: [{ farmId: b.farmId }, { farmId: null }] }, orderBy: { farmId: { sort: 'asc', nulls: 'last' } } });
    const pct = S.dailyMortalityPct(rec.mortality, rec.openingBirds).value;
    if (t && pct !== null && pct > t.maxValue!) await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, b.farmId, ['BUSINESS_OWNER', 'FARM_OWNER', 'FARM_MANAGER', 'VETERINARIAN']), { titleKey: 'n.highMortality', severity: 'HIGH', farmId: b.farmId, link: `/app/batches/${b.id}`, params: { batch: b.code, count: rec.mortality, pct }, dedupeKey: `mort:${b.id}:${iso(rec.date)}` });
  }
  async createDay(ctx: Ctx, x: z.infer<typeof NewDay>) {
    const b = await this.books.batch(ctx, x.batchId, 'daily:write', { open: true }); this.checkDay(b, x.date);
    const old = await this.db.tx.dailyRecord.findUnique({ where: { tenantId_batchId_date: { tenantId: ctx.tenantId, batchId: b.id, date: day(x.date) } } });
    if (old) throw new AppError('RECORD_EXISTS', 409, await this.dayView(old.id).then((r) => JSON.parse(JSON.stringify(r))));
    return this.saveDay(ctx, b, x.date, x, null, 'FORM');
  }
  async editDay(ctx: Ctx, rid: string, x: z.infer<typeof EditDay>) {
    const old = await this.db.tx.dailyRecord.findUnique({ where: { id: rid } }); if (!old) throw notFound();
    const b = await this.books.batch(ctx, old.batchId, 'daily:write', { open: true });
    const cur = await this.db.tx.dailyRecord.findUniqueOrThrow({ where: { id: rid } });
    if (cur.version !== x.version) throw new AppError('CHANGED_BY_SOMEONE', 409, await this.dayView(rid).then((r) => JSON.parse(JSON.stringify(r))));
    const before = await this.dayView(rid); const { version, reason, ...rest } = x;
    const out = await this.saveDay(ctx, b, iso(cur.date), rest, cur, 'FORM', reason);
    await this.books.audit(ctx, 'CORRECTION', 'dailyRecord', rid, before, rest, reason); return out;
  }
  /** Adds to the day (eggs are collected several times). Used by the picture buttons and by voice. */
  async quick(ctx: Ctx, x: z.infer<typeof Quick>) {
    const b = await this.books.batch(ctx, x.batchId, 'daily:write', { open: true }); this.checkDay(b, x.date);
    if (['MORTALITY', 'CULLS', 'EGGS'].includes(x.kind) && !Number.isInteger(x.quantity)) throw new AppError('VALIDATION', 422, [{ field: 'quantity', code: 'WHOLE_NUMBER' }]);
    const d = day(x.date); const key = { tenantId: ctx.tenantId, batchId: b.id, date: d };
    const old = await this.db.tx.dailyRecord.findUnique({ where: { tenantId_batchId_date: key } });
    const cur: DayIn = old ? { ...(old.deathsCounted ? { mortality: old.mortality, mortalityMale: old.mortalityMale, mortalityFemale: old.mortalityFemale } : {}), culls: old.culls, cullsMale: old.cullsMale, cullsFemale: old.cullsFemale, mortalityReason: old.mortalityReason, feedKg: old.feedKg === null ? null : num(old.feedKg), feedMaleKg: old.feedMaleKg === null ? null : num(old.feedMaleKg), feedFemaleKg: old.feedFemaleKg === null ? null : num(old.feedFemaleKg), waterL: old.waterL === null ? null : num(old.waterL), tempMinC: old.tempMinC, tempMaxC: old.tempMaxC, humidityPct: old.humidityPct, litter: old.litter, health: old.health, remarks: old.remarks } : {};
    const add = (a: string, m: string, f: string, dp = 0) => {
      const c = cur as any; const both = b.liveMale > 0 && b.liveFemale > 0;
      if (both && !x.sex) throw new AppError('MALE_FEMALE_REQUIRED', 422);
      if (both || c[m] != null || c[f] != null) { const k = both ? (x.sex === 'MALE' ? m : f) : b.liveMale ? m : f; c[k] = S.round((c[k] ?? 0) + x.quantity, dp); c[a] = null; } else c[a] = S.round((c[a] ?? 0) + x.quantity, dp);
    };
    if (x.kind === 'MORTALITY') add('mortality', 'mortalityMale', 'mortalityFemale');
    if (x.kind === 'CULLS') add('culls', 'cullsMale', 'cullsFemale');
    if (x.kind === 'FEED') { if (x.sex || cur.feedMaleKg != null) add('feedKg', 'feedMaleKg', 'feedFemaleKg', 3); else cur.feedKg = S.round((cur.feedKg ?? 0) + x.quantity, 3); cur.feedFrom = x.feedFrom; }
    if (x.kind === 'WATER') cur.waterL = S.round((cur.waterL ?? 0) + x.quantity, 3);
    if (x.kind === 'WEIGHT') cur.weighings = [{ sex: x.sex ?? 'MIXED', averageG: x.quantity, sampleSize: x.sampleSize, weightsG: null }];
    if (x.kind === 'EGGS') {
      const e = await this.db.tx.eggCollection.findUnique({ where: { tenantId_batchId_date: key } });
      cur.eggs = { total: (e?.total ?? 0) + x.quantity, hatching: e?.hatching ?? 0, floor: e?.floor ?? 0, dirty: e?.dirty ?? 0, broken: (e?.broken ?? 0) + (x.broken ?? 0), reject: e?.reject ?? 0, gradeLarge: e?.gradeLarge ?? 0, gradeMedium: e?.gradeMedium ?? 0, gradeSmall: e?.gradeSmall ?? 0 };
    }
    const out = await this.saveDay(ctx, b, x.date, cur, old, x.source);
    await this.books.audit(ctx, 'QUICK_ENTRY', 'dailyRecord', out.id, null, x); return out;
  }
  async dayView(rid: string) {
    const r = await this.db.tx.dailyRecord.findUniqueOrThrow({ where: { id: rid }, include: { batch: { select: { code: true } } } });
    const w = { batchId: r.batchId, date: r.date };
    const weighings = await this.db.tx.weightSample.findMany({ where: w }); const eggs = await this.db.tx.eggCollection.findFirst({ where: w });
    return { ...r, ...counted(r), closingBirds: S.birdBalance({ opening: r.openingBirds, mortality: r.mortality, culls: r.culls }), weighings, eggs };
  }
  async days(ctx: Ctx, bid: string, dt?: string) {
    const b = await this.db.tx.batch.findUnique({ where: { id: bid } }); if (!b) throw notFound('BATCH_NOT_FOUND'); ctx.need('daily:read', b.farmId);
    const rows = await this.db.tx.dailyRecord.findMany({ where: { batchId: bid, ...(dt ? { date: day(dt) } : {}) }, orderBy: { date: 'desc' }, take: 400 });
    if (dt) return rows.length ? [await this.dayView(rows[0].id)] : [];
    const w = await this.db.tx.weightSample.findMany({ where: { batchId: bid } }); const e = await this.db.tx.eggCollection.findMany({ where: { batchId: bid } });
    return rows.map((r) => ({ ...r, ...counted(r), averageG: num(w.find((x) => +x.date === +r.date)?.averageG) || null, eggs: e.find((x) => +x.date === +r.date)?.total ?? null }));
  }

  /** Every measure of a batch, each with the names of inputs that are missing. */
  async overview(ctx: Ctx, bid: string) {
    const tx = this.db.tx; const b = await tx.batch.findUnique({ where: { id: bid }, include: { category: true, breed: true, shed: true, farm: true, supplier: { select: { name: true } }, parentBatch: { select: { id: true, code: true } }, sourceChickBatch: { select: { id: true, code: true } } } });
    if (!b) throw notFound('BATCH_NOT_FOUND'); ctx.need('batch:read', b.farmId);
    const today = todayIn(b.farm.timezone); const end = ['ACTIVE', 'PLANNED', 'ORDERED', 'RECEIVED'].includes(b.status) ? today : iso(b.closedAt ?? b.updatedAt);
    const rec = await tx.dailyRecord.findMany({ where: { batchId: bid }, orderBy: { date: 'asc' } });
    const mv = await tx.birdMovement.findMany({ where: { batchId: bid } });
    const ws = await tx.weightSample.findMany({ where: { batchId: bid }, orderBy: { date: 'asc' } });
    const eggs = await tx.eggCollection.findMany({ where: { batchId: bid }, orderBy: { date: 'asc' } });
    const sales = await tx.sale.findMany({ where: { batchId: bid, status: { not: 'CANCELLED' } } });
    const sum = <T,>(a: T[], f: (x: T) => unknown) => a.reduce((t, x) => t + num(f(x)), 0);
    const moved = (t: string) => Math.abs(sum(mv.filter((m) => m.type === t), (m) => m.quantity));
    const birdsIn = moved('PLACEMENT') + moved('TRANSFER_IN'); const deaths = sum(rec, (r) => r.mortality); const culls = sum(rec, (r) => r.culls);
    const feedDays = rec.filter((r) => r.feedKg !== null); const feedKg = S.round(sum(feedDays, (r) => r.feedKg), 3); const waterL = sum(rec, (r) => r.waterL);
    const active = b.status !== 'PLANNED' && b.status !== 'ORDERED' && b.status !== 'RECEIVED';
    const expectedDays = active ? Math.max(0, S.daysBetween(b.placementDate, end)) : 0; // today may still be open
    const missingFeedDays = Math.max(0, expectedDays - feedDays.filter((r) => iso(r.date) < end).length);
    const dates = [...new Set(ws.map((w) => iso(w.date)))]; const points = dates.map((dt) => { const g = ws.filter((w) => iso(w.date) === dt); const c = sum(g, (w) => w.sampleSize); return { date: dt, ageDays: S.birdAgeDays(b.hatchDate, dt), averageG: S.round(sum(g, (w) => num(w.averageG) * w.sampleSize) / c, 1), sampleSize: c }; });
    const lastW = points.at(-1) ?? null; const first = points[0] ?? null;
    const lastSamples = lastW ? ws.filter((w) => iso(w.date) === lastW.date) : [];
    const birdSales = sales.filter((s) => S.BIRD_SALE_TYPES.includes(s.type)); const soldKg = sum(birdSales, (s) => s.weightKg); const soldBirds = sum(birdSales, (s) => s.quantity);
    const placedW = points.find((p) => p.date === iso(b.placementDate)) ?? null;
    const hasTransfers = moved('TRANSFER_IN') + moved('TRANSFER_OUT') > 0;
    const age = S.birdAgeDays(b.hatchDate, end < today ? end : today);
    const fcr = S.fcr({ feedKg: feedKg || null, liveBirds: b.liveCount, averageG: lastW && lastW !== placedW ? lastW.averageG : null, soldKg, placedBirds: birdsIn, placedAverageG: placedW?.averageG, missingFeedDays, hasTransfers });
    const hens = b.liveFemale || (b.category.tracksEggs ? b.liveCount : 0); const lastEgg = eggs.at(-1);
    const totalEggs = sum(eggs, (e) => e.total); const henDays = eggs.length && first !== undefined ? S.daysBetween(eggs[0].date, eggs.at(-1)!.date) + 1 : null;
    const canMoney = ctx.can('finance:read', b.farmId);
    const led = canMoney ? await tx.ledgerEntry.findMany({ where: { batchId: bid } }) : [];
    const income = S.round(sum(led.filter((l) => l.type === 'INCOME'), (l) => l.amount)); const expense = S.round(sum(led.filter((l) => l.type === 'EXPENSE'), (l) => l.amount));
    const feedCost = S.round(sum(led.filter((l) => l.category === 'FEED'), (l) => l.amount));
    const byCategory = Object.entries(Object.groupBy(led, (l) => `${l.type}:${l.category}`)).map(([k, v]) => ({ type: k.split(':')[0], category: k.split(':')[1], amount: S.round(sum(v!, (l) => l.amount)) })).filter((x) => x.amount);
    const liveKg = lastW ? (b.liveCount * lastW.averageG) / 1000 : 0;
    const issued = Math.abs(sum(await tx.stockMovement.findMany({ where: { batchId: bid, type: { in: ['ISSUE', 'RETURN'] }, product: { category: 'FEED' } } }), (m) => m.quantity));
    const targets = b.breedId ? await tx.breedTarget.findMany({ where: { breedId: b.breedId, sex: { in: ['MIXED', b.sex] }, ageDays: { lte: age } }, orderBy: { ageDays: 'desc' } }) : [];
    const target = (m: string, atAge = age) => { const t = targets.find((x) => x.metric === m && x.ageDays <= atAge); return t ? { value: num(t.value), ageDays: t.ageDays, source: t.source } : null; };
    return {
      batch: { ...b, ageDays: age, week: S.birdWeek(age) }, today,
      measures: {
        liveBirds: { value: b.liveCount, missing: [] }, birdsIn: { value: birdsIn, missing: [] }, deaths: { value: deaths, missing: [] }, culls: { value: culls, missing: [] },
        dailyMortality: S.dailyMortalityPct(rec.findLast((r) => r.deathsCounted)?.mortality, rec.findLast((r) => r.deathsCounted)?.openingBirds), cumulativeMortality: S.cumulativeMortalityPct(deaths, birdsIn), livability: S.livabilityPct(deaths, culls, birdsIn),
        averageWeight: lastW ? { value: lastW.averageG, missing: [] } : { value: null, missing: ['averageWeight'] }, dailyGain: S.averageDailyGain(first, lastW),
        uniformity: S.uniformityPct(lastSamples.length === 1 ? (lastSamples[0].weightsG as number[] | null) : null), feedKg: feedDays.length ? { value: feedKg, missing: missingFeedDays ? ['feedDays'] : [] } : { value: null, missing: ['feedKg'] },
        feedPerBird: S.feedPerBird(feedKg || null, b.liveCount || birdsIn), waterL: { value: waterL || null, missing: waterL ? [] : ['waterL'] }, fcr,
        ...(b.category.tracksEggs ? { eggs: { value: totalEggs, missing: [] }, henDay: S.henDayPct(lastEgg?.total, lastEgg ? hens : null), henHoused: S.henHousedPct(eggs.length ? totalEggs : null, b.housedHens, henDays), eggsAvailable: { value: await this.eggsAvailable(bid), missing: [] } } : {}),
        ...(b.category.tracksSex ? { maleFemale: S.costPer(b.liveMale * 100, b.liveFemale, 'females') } : {}),
      },
      missingFeedDays, feedIssuedKg: S.round(issued, 3), feedAtShedKg: S.round(issued - feedKg, 3), sold: { birds: soldBirds, kg: soldKg },
      benchmarks: { bodyWeight: lastW ? target('BODY_WEIGHT_G', lastW.ageDays) : null, fcr: target('FCR'), livability: target('LIVABILITY_PCT'), henDay: target('HEN_DAY_PCT') },
      money: canMoney ? { income, expense, profit: S.round(income - expense), byCategory, costPerBird: S.costPer(expense, birdsIn, 'birds'), costPerKg: S.costPer(expense, liveKg + soldKg || null, 'kg'), costPerEgg: b.category.tracksEggs ? S.costPer(expense, totalEggs, 'eggs') : null, feedCostPerBird: S.costPer(feedCost, birdsIn, 'birds'), feedCostPerKg: S.costPer(feedCost, liveKg + soldKg || null, 'kg'), feedCostPerEgg: b.category.tracksEggs ? S.costPer(feedCost, totalEggs, 'eggs') : null } : null,
      weights: points, days: rec.map((r) => ({ date: iso(r.date), ageDays: r.ageDays, mortality: counted(r).mortality, culls: r.culls, feedKg: r.feedKg, waterL: r.waterL, opening: r.openingBirds, eggs: eggs.find((e) => +e.date === +r.date)?.total ?? null })),
    };
  }
  async timeline(ctx: Ctx, bid: string) {
    const b = await this.db.tx.batch.findUnique({ where: { id: bid } }); if (!b) throw notFound('BATCH_NOT_FOUND'); ctx.need('batch:read', b.farmId);
    const q = { where: { batchId: bid }, orderBy: { createdAt: 'desc' as const }, take: 100 }; const tx = this.db.tx;
    const ev: { at: Date; kind: string; text: string; quantity?: unknown }[] = [];
    (await tx.birdMovement.findMany(q)).forEach((m) => ev.push({ at: m.createdAt, kind: m.type, text: m.reason ?? '', quantity: m.quantity }));
    (await tx.healthAdministration.findMany({ ...q, include: { product: true, lot: true } })).forEach((h) => ev.push({ at: h.createdAt, kind: h.kind, text: `${h.product.name} (${h.lot.lotNumber})`, quantity: h.quantity }));
    (await tx.healthObservation.findMany(q)).forEach((h) => ev.push({ at: h.createdAt, kind: 'HEALTH_CHECK', text: h.signs }));
    (await tx.stockMovement.findMany({ ...q, include: { product: true } })).forEach((h) => ev.push({ at: h.createdAt, kind: h.type, text: h.product.name, quantity: h.quantity }));
    (await tx.task.findMany({ where: { batchId: bid, status: 'DONE' }, take: 50, orderBy: { completedAt: 'desc' } })).forEach((t) => ev.push({ at: t.completedAt!, kind: 'TASK_DONE', text: t.titleKey ?? t.title }));
    (await tx.auditLog.findMany({ where: { entityId: bid, action: { in: ['STATUS', 'CLOSURE'] } } })).forEach((a) => ev.push({ at: a.createdAt, kind: 'STATUS', text: String((a.after as any)?.status ?? '') }));
    return ev.sort((a, c) => +c.at - +a.at).slice(0, 200);
  }
}

@ApiTags('poultry') @ApiBearerAuth() @Controller()
export class PoultryController {
  constructor(private s: PoultryService) {}
  @Get('batches') list(@Me() c: Ctx, @ZQuery(BatchQuery) q: z.infer<typeof BatchQuery>) { return this.s.list(c, q); }
  @Post('batches') create(@Me() c: Ctx, @ZBody(NewBatch) b: z.infer<typeof NewBatch>) { return this.s.create(c, b); }
  @Get('batches/:id') overview(@Me() c: Ctx, @Param('id') i: string) { return this.s.overview(c, i); }
  @Get('batches/:id/timeline') timeline(@Me() c: Ctx, @Param('id') i: string) { return this.s.timeline(c, i); }
  @Get('batches/:id/days') days(@Me() c: Ctx, @Param('id') i: string, @ZQuery(z.object({ date: date.optional() })) q: { date?: string }) { return this.s.days(c, i, q.date); }
  @Post('batches/:id/status') status(@Me() c: Ctx, @Param('id') i: string, @ZBody(StatusBody) b: z.infer<typeof StatusBody>) { return this.s.setStatus(c, i, b); }
  @Post('batches/:id/transfer') transfer(@Me() c: Ctx, @Param('id') i: string, @ZBody(Transfer) b: z.infer<typeof Transfer>) { return this.s.transfer(c, i, b); }
  @Post('daily-records') day(@Me() c: Ctx, @ZBody(NewDay) b: z.infer<typeof NewDay>) { return this.s.createDay(c, b); }
  @Put('daily-records/:id') edit(@Me() c: Ctx, @Param('id') i: string, @ZBody(EditDay) b: z.infer<typeof EditDay>) { return this.s.editDay(c, i, b); }
  @Post('quick-entries') quick(@Me() c: Ctx, @ZBody(Quick) b: z.infer<typeof Quick>) { return this.s.quick(c, b); }
}
