import { Controller, Get, Injectable, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { FarmQuery, amount, count, date, id, n, need, positive, txt, type FarmQ } from '../core/fields.js';
import { ZBody, ZQuery } from '../core/http.js';
import { HatcheryService } from '../hatchery/hatchery.js';
import { PoultryService } from '../poultry/poultry.js';

const method = z.enum(S.PAYMENT_METHODS);
const NewSale = z.object({ farmId: id, customerId: id, type: z.enum(S.SALE_TYPES), batchId: n(id), chickBatchId: n(id), eggLotId: n(id), date, quantity: positive, unit: z.enum(S.UNITS), weightKg: n(amount), pricePer: z.enum(['UNIT', 'KG']).default('UNIT'), unitPrice: positive, taxRate: n(z.coerce.number().min(0).max(100)), sex: n(z.enum(['MALE', 'FEMALE'])), paidNow: n(amount), method: method.default('CASH'), notes: txt(2000) });
const Pay = z.object({ saleId: n(id), receiptId: n(id), amount: positive, date, method, reference: txt(100) }).refine((x) => !x.saleId !== !x.receiptId, { message: 'REQUIRED', path: ['saleId'] });
const Expense = z.object({ farmId: id, batchId: n(id), category: z.enum(S.EXPENSE_CATEGORIES), amount: positive, date, description: txt(300), method: method.default('CASH') });
const Reason = z.object({ reason: need(500) });
const NewDelivery = z.object({ farmId: id, direction: z.enum(['IN', 'OUT']), type: z.enum(['CHICKS', 'HATCHING_EGGS', 'TABLE_EGGS', 'BIRDS', 'FEED', 'VACCINE', 'MEDICINE', 'EQUIPMENT', 'PACKAGING', 'MANURE', 'OTHER_ITEM']), saleId: n(id), customerId: n(id), supplierId: n(id), batchId: n(id), chickBatchId: n(id), vehicleId: n(id), driverId: n(id), source: need(), destination: need(300), contactPhone: txt(20), quantity: positive, unit: z.enum(S.UNITS), boxes: n(count), plannedDispatch: date, plannedArrival: n(date), transportCost: n(amount) });
const Step = z.object({ status: z.enum(S.DELIVERY_STATUSES), note: txt(500), vehicleId: n(id), driverId: n(id), boxes: n(count), vehicleDisinfected: z.boolean().optional() });
const Proof = z.object({ receiverName: need(120), signature: n(z.string().max(300_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, 'INVALID_VALUE')), deliveredQty: amount, rejectedQty: amount.default(0), deadOnArrival: n(count), remarks: txt(2000) });

@Injectable()
export class CommerceService {
  constructor(private db: Db, private books: Books, private poultry: PoultryService, private hatchery: HatcheryService) {}
  sales(ctx: Ctx, q: FarmQ) { return this.db.tx.sale.findMany({ where: { ...ctx.where('finance:read', q.farmId), ...(q.batchId ? { batchId: q.batchId } : {}), ...(q.from || q.to ? { date: { ...(q.from ? { gte: day(q.from) } : {}), ...(q.to ? { lte: day(q.to) } : {}) } } : {}) }, include: { customer: { select: { name: true, phone: true, address: true, gstin: true } }, batch: { select: { code: true } }, chickBatch: { select: { code: true } }, farm: { select: { name: true, address: true, phone: true } }, payments: true }, orderBy: { createdAt: 'desc' }, take: 300 }); }
  async sell(ctx: Ctx, x: z.infer<typeof NewSale>) {
    ctx.need('finance:write', x.farmId); if (x.date > todayIn()) throw new AppError('FUTURE_DATE', 422);
    const birds = S.BIRD_SALE_TYPES.includes(x.type); const eggs = ['TABLE_EGG_SALE', 'HATCHING_EGG_SALE'].includes(x.type);
    if (birds && !x.batchId) throw new AppError('BATCH_REQUIRED', 422); if (x.type === 'CHICK_SALE' && !x.chickBatchId) throw new AppError('CHICK_BATCH_REQUIRED', 422); if (eggs && !x.batchId && !x.eggLotId) throw new AppError('BATCH_REQUIRED', 422);
    if ((birds || eggs || x.type === 'CHICK_SALE') && !Number.isInteger(x.quantity)) throw new AppError('VALIDATION', 422, [{ field: 'quantity', code: 'WHOLE_NUMBER' }]);
    if (x.pricePer === 'KG' && !x.weightKg) throw new AppError('WEIGHT_REQUIRED', 422);
    const batch = x.batchId ? await this.books.batch(ctx, x.batchId, 'batch:read') : null; if (batch && batch.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM');
    // Food safety: nothing leaves for eating while a medicine's withdrawal period is running.
    if (batch && ((birds && x.type !== 'PULLET_SALE') || x.type === 'TABLE_EGG_SALE')) { const h = await this.db.tx.healthAdministration.findFirst({ where: { batchId: batch.id, withdrawalUntil: { gte: day(x.date) } }, include: { product: true }, orderBy: { withdrawalUntil: 'desc' } }); if (h) throw new AppError('WITHDRAWAL_PERIOD', 409, { until: iso(h.withdrawalUntil!), product: h.product.name }); }
    const t = S.invoiceTotals(x.pricePer === 'KG' ? x.weightKg! : x.quantity, x.unitPrice, x.taxRate ?? 0);
    const tenant = await this.db.tx.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const { sex, paidNow, method: how, ...r } = x;
    const s = await this.db.tx.sale.create({ data: { ...r, taxRate: x.taxRate ?? 0, tenantId: ctx.tenantId, code: await this.books.code(ctx, 'sale', (tenant.settings as any)?.invoicePrefix ?? 'INV'), date: day(x.date), ...t } });
    if (birds) { if (batch!.liveMale && batch!.liveFemale && !sex) throw new AppError('MALE_FEMALE_REQUIRED', 422); await this.books.birds(ctx, batch!.id, { type: 'SALE', quantity: -x.quantity, date: x.date, refType: 'SALE', refId: s.id, sex: sex ?? (batch!.liveMale ? 'MALE' : batch!.liveFemale ? 'FEMALE' : 'MIXED') }); }
    if (eggs && x.eggLotId) await this.hatchery.takeEggs(ctx, x.eggLotId, -x.quantity, x.date, s.id);
    else if (eggs) { const free = await this.poultry.eggsAvailable(batch!.id); if (free < 0) throw new AppError('NOT_ENOUGH_EGGS', 409, { available: free + x.quantity }); }
    if (x.type === 'CHICK_SALE') { await this.db.tx.$queryRaw`select id from "ChickBatch" where id = ${x.chickBatchId}::uuid for update`; const c = await this.db.tx.chickBatch.findUnique({ where: { id: x.chickBatchId! } }); if (!c || c.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM'); if (c.available < x.quantity) throw new AppError('NOT_ENOUGH_CHICKS', 409, { available: c.available }); await this.db.tx.chickBatch.update({ where: { id: c.id }, data: { available: { decrement: x.quantity } } }); }
    // Tax collected is owed to the government, so revenue is the amount before tax.
    await this.books.money(ctx, { farmId: x.farmId, batchId: x.batchId, type: 'INCOME', category: x.type, amount: t.subtotal, date: x.date, refType: 'SALE', refId: s.id, description: s.code });
    if (paidNow) await this.pay(ctx, { saleId: s.id, receiptId: null, amount: paidNow, date: x.date, method: how, reference: null });
    await this.books.audit(ctx, 'CREATE', 'sale', s.id, null, x); return this.db.tx.sale.findUniqueOrThrow({ where: { id: s.id } });
  }
  async cancelSale(ctx: Ctx, sid: string, reason: string) {
    await this.db.tx.$queryRaw`select id from "Sale" where id = ${sid}::uuid for update`;
    const s = await this.db.tx.sale.findUnique({ where: { id: sid }, include: { deliveries: true } }); if (!s) throw notFound(); ctx.need('finance:write', s.farmId);
    if (s.status === 'CANCELLED') throw new AppError('ALREADY_DECIDED', 409); if (num(s.paidAmount)) throw new AppError('SALE_HAS_PAYMENTS', 409); if (s.deliveries.some((d) => !['CANCELLED', 'PLANNED', 'APPROVED', 'PACKED', 'REJECTED'].includes(d.status))) throw new AppError('ALREADY_DISPATCHED', 409);
    const today = todayIn();
    if (S.BIRD_SALE_TYPES.includes(s.type)) { const b = await this.books.batch(ctx, s.batchId!, 'batch:read'); if (['CLOSED', 'ARCHIVED'].includes(b.status)) throw new AppError('BATCH_NOT_ACTIVE', 409); for (const m of await this.db.tx.birdMovement.findMany({ where: { refType: 'SALE', refId: sid } })) await this.books.birds(ctx, b.id, { type: 'SALE', quantity: -m.quantity, date: today, sex: m.sex, refType: 'SALE', refId: sid, reason }); }
    if (s.eggLotId) await this.hatchery.takeEggs(ctx, s.eggLotId, num(s.quantity), today, sid); if (s.chickBatchId) await this.db.tx.chickBatch.update({ where: { id: s.chickBatchId }, data: { available: { increment: num(s.quantity) } } });
    await this.books.reverseMoney(ctx, 'SALE', sid, reason); await this.db.tx.delivery.updateMany({ where: { saleId: sid, status: { in: ['PLANNED', 'APPROVED', 'PACKED'] } }, data: { status: 'CANCELLED' } });
    await this.books.audit(ctx, 'CANCEL', 'sale', sid, { status: s.status }, { status: 'CANCELLED' }, reason); return this.db.tx.sale.update({ where: { id: sid }, data: { status: 'CANCELLED' } });
  }
  async pay(ctx: Ctx, x: z.infer<typeof Pay>) {
    if (x.saleId) await this.db.tx.$queryRaw`select id from "Sale" where id = ${x.saleId}::uuid for update`; else await this.db.tx.$queryRaw`select id from "GoodsReceipt" where id = ${x.receiptId}::uuid for update`;
    const d = x.saleId ? await this.db.tx.sale.findUnique({ where: { id: x.saleId } }) : await this.db.tx.goodsReceipt.findUnique({ where: { id: x.receiptId! } }); if (!d) throw notFound(); ctx.need('finance:write', d.farmId);
    if ('status' in d && d.status === 'CANCELLED') throw new AppError('STATUS_NOT_ALLOWED', 409); const total = 'total' in d ? num(d.total) : num(d.amount); const paid = S.round(num(d.paidAmount) + x.amount);
    if (paid > total) throw new AppError('OVER_PAYMENT', 409, { due: S.round(total - num(d.paidAmount)) });
    const p = await this.db.tx.payment.create({ data: { ...x, tenantId: ctx.tenantId, farmId: d.farmId, direction: x.saleId ? 'IN' : 'OUT', date: day(x.date), userId: ctx.userId } });
    if (x.saleId) await this.db.tx.sale.update({ where: { id: x.saleId }, data: { paidAmount: paid } }); else await this.db.tx.goodsReceipt.update({ where: { id: x.receiptId! }, data: { paidAmount: paid } }); return p;
  }
  async expense(ctx: Ctx, x: z.infer<typeof Expense>) {
    ctx.need('finance:write', x.farmId); if (x.batchId) { const b = await this.db.tx.batch.findUnique({ where: { id: x.batchId } }); if (b?.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM'); }
    const p = await this.db.tx.payment.create({ data: { tenantId: ctx.tenantId, farmId: x.farmId, direction: 'OUT', date: day(x.date), amount: x.amount, method: x.method, reference: x.description?.slice(0, 100), userId: ctx.userId } });
    return this.books.money(ctx, { farmId: x.farmId, batchId: x.batchId, type: 'EXPENSE', category: x.category, amount: x.amount, date: x.date, description: x.description ?? undefined, refType: 'DIRECT', refId: p.id });
  }
  async reverseExpense(ctx: Ctx, lid: string, reason: string) {
    const l = await this.db.tx.ledgerEntry.findUnique({ where: { id: lid } }); if (!l) throw notFound(); ctx.need('finance:write', l.farmId); if (l.refType !== 'DIRECT' || l.reversalOf) throw new AppError('REVERSE_SOURCE_DOCUMENT', 409);
    if (await this.db.tx.ledgerEntry.findFirst({ where: { reversalOf: lid } })) throw new AppError('ALREADY_DECIDED', 409);
    await this.books.reverseMoney(ctx, 'DIRECT', l.refId!, reason); await this.db.tx.payment.create({ data: { tenantId: ctx.tenantId, farmId: l.farmId, direction: 'IN', date: day(todayIn()), amount: l.amount, method: 'CASH', reference: 'REVERSAL', userId: ctx.userId } }); await this.books.audit(ctx, 'REVERSE', 'ledgerEntry', lid, null, null, reason); return { ok: true };
  }
  ledger(ctx: Ctx, q: FarmQ) { return this.db.tx.ledgerEntry.findMany({ where: { ...ctx.where('finance:read', q.farmId), ...(q.batchId ? { batchId: q.batchId } : {}), date: { gte: day(q.from ?? '2000-01-01'), lte: day(q.to ?? '2999-12-31') } }, include: { batch: { select: { code: true } }, farm: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 1000 }); }
  async summary(ctx: Ctx, q: FarmQ) {
    const w = { ...ctx.where('finance:read', q.farmId), date: { gte: day(q.from ?? todayIn().slice(0, 4) + '-01-01'), lte: day(q.to ?? todayIn()) } }; const tx = this.db.tx;
    const led = await tx.ledgerEntry.findMany({ where: w, include: { farm: { select: { name: true } } } }); const sum = (a: { amount: unknown }[]) => S.round(a.reduce((t, x) => t + num(x.amount), 0));
    const inc = led.filter((l) => l.type === 'INCOME'), exp = led.filter((l) => l.type === 'EXPENSE'); const DIRECT = ['CHICKS', 'FEED', 'VACCINE', 'MEDICINE', 'LITTER', 'HATCHING_EGGS', 'TRANSFER_COST', 'CONSUMABLES'];
    const group = (f: (l: (typeof led)[number]) => string) => Object.entries(Object.groupBy(led, f)).map(([key, r]) => { const income = sum(r!.filter((x) => x.type === 'INCOME')), expense = sum(r!.filter((x) => x.type === 'EXPENSE')); return { key, income, expense, profit: S.round(income - expense) }; }).sort((a, b) => a.key.localeCompare(b.key));
    const cat = (a: typeof led) => Object.entries(Object.groupBy(a, (l) => l.category)).map(([category, r]) => ({ category, amount: sum(r!) })).filter((x) => x.amount).sort((a, b) => b.amount - a.amount);
    const pay = await tx.payment.findMany({ where: w }); const cashIn = sum(pay.filter((p) => p.direction === 'IN')), cashOut = sum(pay.filter((p) => p.direction === 'OUT'));
    const revenue = sum(inc), expenses = sum(exp), direct = sum(exp.filter((l) => DIRECT.includes(l.category))); const { date: _d, ...scope } = w;
    const cust = await tx.sale.findMany({ where: { ...scope, status: { not: 'CANCELLED' } }, include: { customer: { select: { name: true } } } }); const sup = await tx.goodsReceipt.findMany({ where: scope, include: { supplier: { select: { name: true } } } });
    const owe = (r: [string, number][]) => Object.entries(Object.groupBy(r, (x) => x[0])).map(([name, v]) => ({ name, balance: S.round(v!.reduce((t, x) => t + x[1], 0)) })).filter((x) => x.balance > 0).sort((a, b) => b.balance - a.balance);
    return { revenue, expenses, grossProfit: S.round(revenue - direct), profit: S.round(revenue - expenses), cashIn, cashOut, cashNet: S.round(cashIn - cashOut), incomeBy: cat(inc), expenseBy: cat(exp), months: group((l) => iso(l.date).slice(0, 7)), farms: group((l) => l.farm.name), customers: owe(cust.map((s) => [s.customer.name, num(s.total) - num(s.paidAmount)])), suppliers: owe(sup.map((s) => [s.supplier.name, num(s.amount) - num(s.paidAmount)])) };
  }
  /** Direct profit per batch, plus an estimated share of farm-wide costs split by bird-days. */
  async batches(ctx: Ctx, q: FarmQ) {
    const tx = this.db.tx; const list = await tx.batch.findMany({ where: { ...ctx.where('finance:read', q.farmId), status: { notIn: ['PLANNED', 'ORDERED'] } }, include: { farm: { select: { name: true } }, category: { select: { nameEn: true, nameMr: true, nameHi: true, purpose: true } } }, orderBy: { placementDate: 'desc' }, take: 100 });
    const farms = [...new Set(list.map((b) => b.farmId))]; const led = await tx.ledgerEntry.findMany({ where: { farmId: { in: farms } } }); const rec = await tx.dailyRecord.findMany({ where: { farmId: { in: farms } }, select: { farmId: true, batchId: true, date: true, openingBirds: true } });
    return list.map((b) => {
      const mine = led.filter((l) => l.batchId === b.id); const s = (t: string) => mine.filter((l) => l.type === t).reduce((a, l) => a + num(l.amount), 0); const end = b.closedAt ?? day(todayIn());
      const within = rec.filter((r) => r.farmId === b.farmId && r.date >= b.placementDate && r.date <= end); const all = within.reduce((a, r) => a + r.openingBirds, 0); const own = within.filter((r) => r.batchId === b.id).reduce((a, r) => a + r.openingBirds, 0);
      const pool = led.filter((l) => l.farmId === b.farmId && !l.batchId && l.type === 'EXPENSE' && l.date >= b.placementDate && l.date <= end).reduce((a, l) => a + num(l.amount), 0); const share = all ? S.round((pool * own) / all) : 0; const income = S.round(s('INCOME')), expense = S.round(s('EXPENSE'));
      return { id: b.id, code: b.code, farm: b.farm.name, category: b.category, status: b.status, placementDate: b.placementDate, liveCount: b.liveCount, income, expense, profit: S.round(income - expense), sharedCostEstimate: share, profitAfterShared: S.round(income - expense - share) };
    });
  }

  private async mine(ctx: Ctx) { return ctx.can('logistics:write') ? null : ctx.roles.includes('DRIVER') ? ((await this.db.tx.employee.findFirst({ where: { userId: ctx.userId } }))?.id ?? '00000000-0000-0000-0000-000000000000') : null; }
  async deliveries(ctx: Ctx, q: FarmQ) { const me = await this.mine(ctx); return this.db.tx.delivery.findMany({ where: { ...ctx.where('logistics:read', q.farmId), ...(me ? { driverId: me } : {}), ...(q.status ? { status: { in: q.status.split(',') } } : {}) }, include: { customer: { select: { name: true, phone: true, address: true } }, supplier: { select: { name: true, phone: true } }, vehicle: { select: { number: true } }, driver: { select: { name: true, phone: true } }, batch: { select: { code: true } }, chickBatch: { select: { code: true } }, sale: { select: { code: true } }, deliveryEvents: { orderBy: { createdAt: 'asc' } }, proofOfDeliveries: true }, orderBy: { createdAt: 'desc' }, take: 200 }).then((r) => r.map((d) => ({ ...d, late: !!d.plannedArrival && iso(d.plannedArrival) < todayIn() && !['DELIVERED', 'PARTIALLY_DELIVERED', 'REJECTED', 'CANCELLED'].includes(d.status) }))); }
  async plan(ctx: Ctx, x: z.infer<typeof NewDelivery>) {
    ctx.need('logistics:write', x.farmId);
    if (x.saleId) { const s = await this.db.tx.sale.findUnique({ where: { id: x.saleId }, include: { deliveries: { where: { status: { not: 'CANCELLED' } } } } }); if (!s || s.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM'); const sent = s.deliveries.reduce((t, d) => t + num(d.receivedQty ?? d.quantity), 0); if (sent + x.quantity > num(s.quantity)) throw new AppError('MORE_THAN_ORDERED', 409, { remaining: num(s.quantity) - sent }); x.customerId = s.customerId; x.batchId = s.batchId; x.chickBatchId = s.chickBatchId; }
    const d = await this.db.tx.delivery.create({ data: { ...x, tenantId: ctx.tenantId, code: await this.books.code(ctx, 'delivery', 'D'), plannedDispatch: day(x.plannedDispatch), plannedArrival: x.plannedArrival ? day(x.plannedArrival) : null, transportCost: x.transportCost ?? 0 } });
    await this.db.tx.deliveryEvent.create({ data: { tenantId: ctx.tenantId, deliveryId: d.id, status: 'PLANNED', userId: ctx.userId } }); return d;
  }
  private async del(ctx: Ctx, did: string) {
    await this.db.tx.$queryRaw`select id from "Delivery" where id = ${did}::uuid for update`; const d = await this.db.tx.delivery.findUnique({ where: { id: did } }); if (!d) throw notFound(); ctx.need('logistics:read', d.farmId);
    const me = await this.mine(ctx); if (!ctx.can('logistics:write', d.farmId) && (!me || d.driverId !== me)) throw new AppError('FORBIDDEN', 403); return { d, driver: !!me };
  }
  async step(ctx: Ctx, did: string, x: z.infer<typeof Step>) {
    const { d, driver } = await this.del(ctx, did); if (!S.DELIVERY_FLOW[d.status].includes(x.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: d.status, to: x.status });
    if (['DELIVERED', 'PARTIALLY_DELIVERED'].includes(x.status)) throw new AppError('PROOF_REQUIRED', 409); if (driver && !['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(x.status)) throw new AppError('FORBIDDEN', 403); if (x.status === 'REJECTED' && !x.note) throw new AppError('REASON_REQUIRED', 422);
    const vehicleId = x.vehicleId ?? d.vehicleId; if (x.status === 'DISPATCHED') { if (!vehicleId) throw new AppError('VEHICLE_REQUIRED', 422); if (d.type === 'CHICKS' && !(x.boxes ?? d.boxes)) throw new AppError('BOXES_REQUIRED', 422); await this.db.tx.vehicle.update({ where: { id: vehicleId }, data: { status: 'IN_USE', ...(x.vehicleDisinfected ? { lastDisinfectedAt: new Date() } : {}) } }); }
    if (x.status === 'REJECTED' && d.vehicleId) await this.db.tx.vehicle.update({ where: { id: d.vehicleId }, data: { status: 'AVAILABLE' } });
    await this.db.tx.deliveryEvent.create({ data: { tenantId: ctx.tenantId, deliveryId: did, status: x.status, note: x.note, userId: ctx.userId } });
    if (x.status === 'DELAYED') await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, d.farmId, ['BUSINESS_OWNER', 'FARM_OWNER', 'DELIVERY_MANAGER']), { titleKey: 'n.deliveryDelayed', severity: 'HIGH', farmId: d.farmId, params: { code: d.code }, link: '/app/deliveries', dedupeKey: `delay:${did}:${todayIn()}` });
    return this.db.tx.delivery.update({ where: { id: did }, data: { status: x.status, vehicleId, driverId: x.driverId ?? d.driverId, boxes: x.boxes ?? d.boxes, ...(x.status === 'DISPATCHED' ? { dispatchedAt: new Date() } : {}) } });
  }
  async proof(ctx: Ctx, did: string, x: z.infer<typeof Proof>) {
    const { d } = await this.del(ctx, did); if (!['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(d.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: d.status });
    const got = S.round(x.deliveredQty + x.rejectedQty, 3); if (got > num(d.quantity)) throw new AppError('MORE_THAN_DISPATCHED', 409, { dispatched: num(d.quantity) }); if ((x.deadOnArrival ?? 0) > got) throw new AppError('MORE_THAN_DISPATCHED', 409);
    const short = S.round(num(d.quantity) - x.deliveredQty, 3); if (short > 0 && !x.remarks) throw new AppError('REASON_REQUIRED', 422); const status = !x.deliveredQty ? 'REJECTED' : short > 0 ? 'PARTIALLY_DELIVERED' : 'DELIVERED'; const at = new Date();
    await this.db.tx.proofOfDelivery.create({ data: { tenantId: ctx.tenantId, deliveryId: did, at, receiverName: x.receiverName, signature: x.signature, deliveredQty: x.deliveredQty, rejectedQty: x.rejectedQty, remarks: x.remarks } }); await this.db.tx.deliveryEvent.create({ data: { tenantId: ctx.tenantId, deliveryId: did, status, note: x.remarks, userId: ctx.userId } });
    if (d.vehicleId) await this.db.tx.vehicle.update({ where: { id: d.vehicleId }, data: { status: 'AVAILABLE' } });
    await this.books.money(ctx, { farmId: d.farmId, batchId: d.batchId, type: 'EXPENSE', category: 'TRANSPORT', amount: num(d.transportCost), date: todayIn(), refType: 'DELIVERY', refId: did, description: d.code }); await this.books.audit(ctx, 'PROOF', 'delivery', did, { status: d.status }, { ...x, signature: x.signature ? 'captured' : null, status });
    return this.db.tx.delivery.update({ where: { id: did }, data: { status, arrivedAt: at, receivedQty: x.deliveredQty, rejectedQty: x.rejectedQty, deadOnArrival: x.deadOnArrival, discrepancyNote: short > 0 ? x.remarks : null } });
  }
}
@ApiTags('commerce') @ApiBearerAuth() @Controller()
export class CommerceController {
  constructor(private s: CommerceService) {}
  @Get('sales') sales(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.sales(c, q); }
  @Post('sales') sell(@Me() c: Ctx, @ZBody(NewSale) b: z.infer<typeof NewSale>) { return this.s.sell(c, b); }
  @Post('sales/:id/cancel') cancel(@Me() c: Ctx, @Param('id') i: string, @ZBody(Reason) b: { reason: string }) { return this.s.cancelSale(c, i, b.reason); }
  @Post('payments') pay(@Me() c: Ctx, @ZBody(Pay) b: z.infer<typeof Pay>) { return this.s.pay(c, b); }
  @Post('expenses') expense(@Me() c: Ctx, @ZBody(Expense) b: z.infer<typeof Expense>) { return this.s.expense(c, b); }
  @Post('ledger/:id/reverse') reverse(@Me() c: Ctx, @Param('id') i: string, @ZBody(Reason) b: { reason: string }) { return this.s.reverseExpense(c, i, b.reason); }
  @Get('ledger') ledger(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.ledger(c, q); }
  @Get('finance/summary') summary(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.summary(c, q); }
  @Get('finance/batches') batches(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.batches(c, q); }
  @Get('deliveries') deliveries(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.deliveries(c, q); }
  @Post('deliveries') plan(@Me() c: Ctx, @ZBody(NewDelivery) b: z.infer<typeof NewDelivery>) { return this.s.plan(c, b); }
  @Post('deliveries/:id/status') step(@Me() c: Ctx, @Param('id') i: string, @ZBody(Step) b: z.infer<typeof Step>) { return this.s.step(c, i, b); }
  @Post('deliveries/:id/proof') proof(@Me() c: Ctx, @Param('id') i: string, @ZBody(Proof) b: z.infer<typeof Proof>) { return this.s.proof(c, i, b); }
}
