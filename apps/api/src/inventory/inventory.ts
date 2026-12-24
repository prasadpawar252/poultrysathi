import { Controller, Get, Injectable, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, addDays, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { FarmQuery, amount, count, date, id, n, need, positive, txt, type FarmQ } from '../core/fields.js';
import { ZBody, ZQuery } from '../core/http.js';
import { PoultryService } from '../poultry/poultry.js';

const Lot = { lotNumber: need(80), manufacturedOn: n(date), expiresOn: n(date) };
const Opening = z.object({ productId: id, locationId: id, quantity: positive, unitCost: amount, date, ...Lot });
const Issue = z.object({ productId: id, locationId: id, lotId: n(id), batchId: id, quantity: positive, date });
const Move = z.object({ productId: id, locationId: id, toLocationId: id, lotId: n(id), quantity: positive, date, reason: txt() });
const Waste = z.object({ productId: id, locationId: id, lotId: n(id), quantity: positive, date, reason: need(500) });
const Count = z.object({ lotId: id, locationId: id, counted: amount, reason: need(500), date });
const NewPO = z.object({ farmId: id, supplierId: id, orderDate: date, expectedDate: n(date), notes: txt(2000), lines: z.array(z.object({ productId: n(id), description: txt(200), quantity: positive, unitPrice: amount }).refine((l) => l.productId || l.description, { message: 'REQUIRED', path: ['productId'] })).min(1, 'REQUIRED').max(100) });
const POAct = z.object({ action: z.enum(['APPROVE', 'REJECT', 'ORDER', 'CANCEL']), note: txt() });
const Receive = z.object({ orderId: id, locationId: id, date, invoiceNo: txt(80), qualityOk: z.boolean().default(true), arrivalTempC: n(z.coerce.number().min(-100).max(80)), notes: txt(2000), lines: z.array(z.object({ orderLineId: id, receivedQty: amount, rejectedQty: amount.default(0), lotNumber: txt(80), manufacturedOn: n(date), expiresOn: n(date) })).min(1).max(100) });
const Temp = z.object({ locationId: id, temperatureC: z.coerce.number().min(-100).max(80), at: n(z.iso.datetime()), action: txt() });
const Review = z.object({ decision: z.enum(['RELEASE', 'BLOCK']), manufacturerGuidance: need(2000) });
const Administer = z.object({ batchId: id, productId: id, locationId: id, lotId: id, programmeItemId: n(id), date, quantity: positive, birdsTreated: count.min(1, 'REQUIRED'), route: txt(100), authorizedBy: need(120), administeredBy: txt(120), remarks: txt(2000) });
const COLD = ['VACCINE', 'MEDICINE'];

@Injectable()
export class InventoryService {
  constructor(private db: Db, private books: Books, private poultry: PoultryService) {}
  private async loc(ctx: Ctx, lid: string, p: S.Permission) { const l = await this.db.tx.stockLocation.findUnique({ where: { id: lid } }); if (!l) throw notFound('LOCATION_NOT_FOUND'); ctx.need(p, l.farmId); return l; }

  async stock(ctx: Ctx, q: FarmQ) {
    const w = ctx.where('inventory:read', q.farmId); const today = todayIn();
    const bal = await this.db.tx.stockBalance.findMany({ where: { quantity: { gt: 0 }, ...(w.farmId ? { location: w } : {}) }, include: { lot: true, location: { select: { id: true, name: true, farmId: true } } } });
    const products = await this.db.tx.product.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
    const since = addDays(day(today), -7);
    const use = await this.db.tx.stockMovement.findMany({ where: { ...w, type: { in: ['ISSUE', 'ADMINISTERED'] }, date: { gt: since } }, select: { productId: true, quantity: true, date: true } });
    return products.map((p) => {
      const rows = bal.filter((b) => b.productId === p.id); const onHand = S.round(rows.reduce((t, b) => t + num(b.quantity), 0), 3);
      const state = (b: (typeof rows)[number]) => (b.lot.expiresOn && iso(b.lot.expiresOn) < today ? 'EXPIRED' : b.lot.status);
      const usable = S.round(rows.filter((b) => state(b) === 'AVAILABLE').reduce((t, b) => t + num(b.quantity), 0), 3);
      const daily = Object.values(Object.groupBy(use.filter((u) => u.productId === p.id), (u) => iso(u.date))).map((g) => Math.abs(g!.reduce((t, u) => t + num(u.quantity), 0)));
      const soon = rows.filter((b) => b.lot.expiresOn && iso(b.lot.expiresOn) >= today && b.lot.expiresOn <= addDays(day(today), 30));
      return { id: p.id, code: p.code, name: p.name, category: p.category, unit: p.unit, packSize: p.packSize, reorderLevel: num(p.reorderLevel), onHand, usable, value: S.round(rows.reduce((t, b) => t + num(b.quantity) * num(b.lot.unitCost), 0)), cover: S.stockCoverDays(usable, daily), low: usable <= num(p.reorderLevel) && (num(p.reorderLevel) > 0 || onHand > 0 || daily.length > 0), expiringSoon: soon.length, lots: rows.map((b) => ({ balanceId: b.id, lotId: b.lotId, lotNumber: b.lot.lotNumber, expiresOn: b.lot.expiresOn && iso(b.lot.expiresOn), status: state(b), statusReason: b.lot.statusReason, quantity: b.quantity, unitCost: b.lot.unitCost, locationId: b.locationId, location: b.location.name })) };
    });
  }
  ledger(ctx: Ctx, q: FarmQ & { productId?: string }) {
    return this.db.tx.stockMovement.findMany({ where: { ...ctx.where('inventory:read', q.farmId), ...(q.productId ? { productId: q.productId } : {}), ...(q.batchId ? { batchId: q.batchId } : {}), ...(q.from || q.to ? { date: { ...(q.from ? { gte: day(q.from) } : {}), ...(q.to ? { lte: day(q.to) } : {}) } } : {}) }, include: { product: { select: { name: true, unit: true } }, lot: { select: { lotNumber: true } }, location: { select: { name: true } }, batch: { select: { code: true } } }, orderBy: { createdAt: 'desc' }, take: 500 });
  }
  private async lot(ctx: Ctx, productId: string, x: { lotNumber?: string | null; manufacturedOn?: string | null; expiresOn?: string | null }, unitCost: number, supplierId: string | null) {
    const p = await this.db.tx.product.findUnique({ where: { id: productId } }); if (!p) throw notFound('PRODUCT_NOT_FOUND');
    if (['VACCINE', 'MEDICINE', 'FEED'].includes(p.category) && !x.lotNumber) throw new AppError('LOT_REQUIRED', 422, { product: p.name });
    if (COLD.includes(p.category) && !x.expiresOn) throw new AppError('EXPIRY_REQUIRED', 422, { product: p.name });
    if (x.expiresOn && x.expiresOn < todayIn()) throw new AppError('STOCK_EXPIRED', 422, { product: p.name });
    const lotNumber = x.lotNumber || `L-${todayIn()}`; const key = { tenantId: ctx.tenantId, productId, lotNumber };
    const old = await this.db.tx.stockLot.findUnique({ where: { tenantId_productId_lotNumber: key } });
    if (!old) return { p, lot: await this.db.tx.stockLot.create({ data: { ...key, supplierId, unitCost, manufacturedOn: x.manufacturedOn ? day(x.manufacturedOn) : null, expiresOn: x.expiresOn ? day(x.expiresOn) : null } }) };
    if (x.expiresOn && old.expiresOn && iso(old.expiresOn) !== x.expiresOn) throw new AppError('LOT_EXPIRY_MISMATCH', 409);
    // Same lot at another price: keep a weighted average so that the stock value stays right.
    return { p, lot: old, average: async (qty: number) => { const h = num((await this.db.tx.stockBalance.aggregate({ where: { lotId: old.id }, _sum: { quantity: true } }))._sum.quantity); await this.db.tx.stockLot.update({ where: { id: old.id }, data: { unitCost: (h * num(old.unitCost) + qty * unitCost) / (h + qty) } }); } };
  }
  async opening(ctx: Ctx, x: z.infer<typeof Opening>) {
    await this.loc(ctx, x.locationId, 'inventory:write'); const { lot, average } = await this.lot(ctx, x.productId, x, x.unitCost, null); await average?.(x.quantity);
    const m = await this.books.stock(ctx, { lotId: lot.id, locationId: x.locationId, quantity: x.quantity, type: 'OPENING', date: x.date }); await this.books.audit(ctx, 'OPENING', 'stockLot', lot.id, null, x); return m;
  }
  async issue(ctx: Ctx, x: z.infer<typeof Issue>) {
    const l = await this.loc(ctx, x.locationId, 'inventory:write'); const b = await this.books.batch(ctx, x.batchId, 'batch:read', { open: true }); if (l.farmId !== b.farmId) throw new AppError('DIFFERENT_FARM');
    const p = await this.db.tx.product.findUnique({ where: { id: x.productId } }); if (p && COLD.includes(p.category)) throw new AppError('USE_HEALTH_RECORD', 409);
    return this.poultry.issue(ctx, b, x.productId, x.locationId, x.quantity, x.date);
  }
  async transfer(ctx: Ctx, x: z.infer<typeof Move>) {
    if (x.locationId === x.toLocationId) throw new AppError('SAME_LOCATION', 409);
    await this.loc(ctx, x.locationId, 'inventory:write'); await this.loc(ctx, x.toLocationId, 'inventory:write');
    const r = await this.books.consume(ctx, { ...x, type: 'TRANSFER_OUT', refType: 'LOCATION', refId: x.toLocationId, reason: x.reason ?? undefined });
    for (const p of r.picks) await this.books.stock(ctx, { lotId: p.lotId, locationId: x.toLocationId, quantity: p.quantity, type: 'TRANSFER_IN', date: x.date, refType: 'LOCATION', refId: x.locationId });
    return { moved: x.quantity };
  }
  async waste(ctx: Ctx, x: z.infer<typeof Waste>) {
    const l = await this.loc(ctx, x.locationId, 'inventory:write'); const r = await this.books.consume(ctx, { ...x, type: 'WASTAGE', includeHeld: true });
    await this.books.money(ctx, { farmId: l.farmId, type: 'EXPENSE', category: S.EXPENSE_CATEGORIES.includes(r.product.category as 'FEED') ? r.product.category : 'CONSUMABLES', amount: r.cost, date: x.date, refType: 'WASTAGE', refId: x.locationId, description: `${r.product.name}: ${x.reason}` });
    await this.books.audit(ctx, 'WASTAGE', 'product', x.productId, null, x, x.reason); return { cost: r.cost };
  }
  /** Physical count. Posts the difference; a balance can never be typed over. */
  async count(ctx: Ctx, x: z.infer<typeof Count>) {
    const l = await this.loc(ctx, x.locationId, 'inventory:write');
    const b = await this.db.tx.stockBalance.findUnique({ where: { tenantId_lotId_locationId: { tenantId: ctx.tenantId, lotId: x.lotId, locationId: x.locationId } }, include: { lot: true } }); if (!b) throw notFound('LOT_NOT_FOUND');
    const diff = S.round(x.counted - num(b.quantity), 3); if (!diff) return { difference: 0 };
    await this.books.stock(ctx, { lotId: x.lotId, locationId: x.locationId, quantity: diff, type: 'ADJUSTMENT', date: x.date, reason: x.reason });
    await this.books.money(ctx, { farmId: l.farmId, type: 'EXPENSE', category: 'STOCK_ADJUSTMENT', amount: -diff * num(b.lot.unitCost), date: x.date, refType: 'ADJUSTMENT', refId: b.id, description: x.reason });
    await this.books.audit(ctx, 'STOCK_COUNT', 'stockBalance', b.id, { quantity: b.quantity }, { quantity: x.counted }, x.reason); return { difference: diff };
  }

  orders(ctx: Ctx, q: FarmQ) { return this.db.tx.purchaseOrder.findMany({ where: { ...ctx.where('purchase:read', q.farmId), ...(q.status ? { status: { in: q.status.split(',') } } : {}) }, include: { supplier: { select: { name: true } }, farm: { select: { name: true } }, purchaseOrderLines: { include: { product: { select: { name: true, unit: true, category: true } } } }, goodsReceipts: { select: { id: true, code: true, date: true, amount: true, paidAmount: true, invoiceNo: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }); }
  async order(ctx: Ctx, x: z.infer<typeof NewPO>) {
    ctx.need('purchase:write', x.farmId); const { lines, ...h } = x; const total = S.round(lines.reduce((t, l) => t + S.round(l.quantity * l.unitPrice), 0));
    const o = await this.db.tx.purchaseOrder.create({ data: { ...h, tenantId: ctx.tenantId, code: await this.books.code(ctx, 'purchaseOrder', 'PO'), orderDate: day(x.orderDate), expectedDate: x.expectedDate ? day(x.expectedDate) : null, total } });
    await this.db.tx.purchaseOrderLine.createMany({ data: lines.map((l) => ({ ...l, tenantId: ctx.tenantId, orderId: o.id })) });
    await this.books.audit(ctx, 'CREATE', 'purchaseOrder', o.id, null, x); return (await this.orders(ctx, { farmId: x.farmId })).find((r) => r.id === o.id);
  }
  async actOrder(ctx: Ctx, oid: string, x: z.infer<typeof POAct>) {
    const o = await this.db.tx.purchaseOrder.findUnique({ where: { id: oid } }); if (!o) throw notFound(); ctx.need('purchase:write', o.farmId);
    // Approving money leaves the store: it needs an owner, a manager or the accountant, not the storekeeper.
    if (['APPROVE', 'REJECT'].includes(x.action) && !ctx.can('batch:write', o.farmId) && !ctx.can('finance:write', o.farmId)) throw new AppError('FORBIDDEN', 403);
    const map = { APPROVE: ['REQUESTED', 'APPROVED'], REJECT: ['REQUESTED', 'REJECTED'], ORDER: ['APPROVED', 'ORDERED'], CANCEL: ['REQUESTED,APPROVED,ORDERED', 'CANCELLED'] }[x.action];
    if (!map[0].split(',').includes(o.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: o.status });
    await this.books.audit(ctx, x.action, 'purchaseOrder', oid, { status: o.status }, { status: map[1] }, x.note ?? undefined);
    return this.db.tx.purchaseOrder.update({ where: { id: oid }, data: { status: map[1], ...(x.action === 'APPROVE' ? { approvedById: ctx.userId, approvedAt: new Date() } : {}) } });
  }
  async receive(ctx: Ctx, x: z.infer<typeof Receive>) {
    await this.db.tx.$queryRaw`select id from "PurchaseOrder" where id = ${x.orderId}::uuid for update`;
    const o = await this.db.tx.purchaseOrder.findUnique({ where: { id: x.orderId }, include: { purchaseOrderLines: true } }); if (!o) throw notFound(); ctx.need('purchase:write', o.farmId);
    if (!['APPROVED', 'ORDERED', 'PART_RECEIVED'].includes(o.status)) throw new AppError('ORDER_NOT_APPROVED', 409);
    const l = await this.loc(ctx, x.locationId, 'purchase:write'); if (l.farmId !== o.farmId) throw new AppError('DIFFERENT_FARM');
    if (x.date > todayIn()) throw new AppError('FUTURE_DATE', 422);
    const { lines, orderId, ...h } = x;
    const g = await this.db.tx.goodsReceipt.create({ data: { ...h, tenantId: ctx.tenantId, farmId: o.farmId, orderId, supplierId: o.supplierId, code: await this.books.code(ctx, 'goodsReceipt', 'GR'), date: day(x.date), amount: 0, receivedById: ctx.userId } });
    let total = 0;
    for (const r of lines) {
      const line = o.purchaseOrderLines.find((z) => z.id === r.orderLineId); if (!line) throw new AppError('INVALID_REFERENCE');
      if (r.rejectedQty > r.receivedQty) throw new AppError('REJECTED_MORE_THAN_RECEIVED', 422);
      const good = S.round(r.receivedQty - r.rejectedQty, 3);
      if (num(line.receivedQty) + good > num(line.quantity) * 1.0001) throw new AppError('MORE_THAN_ORDERED', 409, { remaining: S.round(num(line.quantity) - num(line.receivedQty), 3) });
      let lotId: string | null = null;
      if (line.productId && good > 0) {
        const { p, lot, average } = await this.lot(ctx, line.productId, r, num(line.unitPrice), o.supplierId); await average?.(good); lotId = lot.id;
        await this.books.stock(ctx, { lotId, locationId: x.locationId, quantity: good, type: 'RECEIPT', date: x.date, refType: 'RECEIPT', refId: g.id });
        // Cold stock that arrives warm, or fails inspection, waits for a veterinarian.
        const warm = COLD.includes(p.category) && x.arrivalTempC != null && ((p.storageMaxC != null && x.arrivalTempC > p.storageMaxC) || (p.storageMinC != null && x.arrivalTempC < p.storageMinC));
        if (warm || !x.qualityOk) await this.hold(ctx, lotId, warm ? 'COLD_CHAIN' : 'QUALITY', o.farmId, p.name);
      }
      total += S.round(good * num(line.unitPrice));
      await this.db.tx.goodsReceiptLine.create({ data: { tenantId: ctx.tenantId, receiptId: g.id, orderLineId: line.id, productId: line.productId ?? (await this.service(ctx, line.description ?? '-')), lotId, receivedQty: r.receivedQty, rejectedQty: r.rejectedQty, unitPrice: line.unitPrice } });
      await this.db.tx.purchaseOrderLine.update({ where: { id: line.id }, data: { receivedQty: { increment: good }, rejectedQty: { increment: r.rejectedQty } } });
    }
    const after = await this.db.tx.purchaseOrderLine.findMany({ where: { orderId } });
    await this.db.tx.purchaseOrder.update({ where: { id: orderId }, data: { status: after.every((z) => num(z.receivedQty) >= num(z.quantity)) ? 'RECEIVED' : 'PART_RECEIVED' } });
    await this.books.audit(ctx, 'RECEIVE', 'goodsReceipt', g.id, null, x); return this.db.tx.goodsReceipt.update({ where: { id: g.id }, data: { amount: S.round(total) } });
  }
  /** Order lines without a stock item (chicks, services) still need a product for the receipt document. */
  private async service(ctx: Ctx, name: string) { const key = { tenantId: ctx.tenantId, code: 'NON-STOCK' }; return (await this.db.tx.product.upsert({ where: { tenantId_code: key }, create: { ...key, name: 'Non-stock item', category: 'OTHER_ITEM', unit: 'PIECE', active: false, specification: name }, update: {} })).id; }

  private async hold(ctx: Ctx, lotId: string, reason: string, farmId: string, product: string) {
    const lot = await this.db.tx.stockLot.findUniqueOrThrow({ where: { id: lotId } }); if (lot.status !== 'AVAILABLE') return;
    await this.db.tx.stockLot.update({ where: { id: lotId }, data: { status: 'QUARANTINED', statusReason: reason } }); await this.books.audit(ctx, 'QUARANTINE', 'stockLot', lotId, { status: lot.status }, { status: 'QUARANTINED' }, reason);
    await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, farmId, ['BUSINESS_OWNER', 'FARM_OWNER', 'FARM_MANAGER', 'VETERINARIAN', 'INVENTORY_MANAGER']), { titleKey: 'n.stockOnHold', severity: 'HIGH', farmId, link: '/app/stock', params: { product, lot: lot.lotNumber }, dedupeKey: `hold:${lotId}:${todayIn()}` });
  }
  async temperature(ctx: Ctx, x: z.infer<typeof Temp>) {
    const l = await this.db.tx.stockLocation.findUnique({ where: { id: x.locationId } }); if (!l) throw notFound('LOCATION_NOT_FOUND'); if (!ctx.can('inventory:write', l.farmId)) ctx.need('health:write', l.farmId);
    const out = (l.minC != null && x.temperatureC < l.minC) || (l.maxC != null && x.temperatureC > l.maxC);
    const row = await this.db.tx.temperatureLog.create({ data: { tenantId: ctx.tenantId, farmId: l.farmId, locationId: l.id, at: x.at ? new Date(x.at) : new Date(), temperatureC: x.temperatureC, outOfRange: out, action: x.action, userId: ctx.userId } });
    let held = 0;
    if (out) for (const b of await this.db.tx.stockBalance.findMany({ where: { locationId: l.id, quantity: { gt: 0 }, product: { category: { in: COLD } } }, include: { product: true } })) { await this.hold(ctx, b.lotId, 'COLD_CHAIN', l.farmId, b.product.name); held++; }
    return { ...row, lotsHeld: held };
  }
  temperatures(ctx: Ctx, q: FarmQ) { return this.db.tx.temperatureLog.findMany({ where: ctx.where('inventory:read', q.farmId), include: { location: { select: { name: true, minC: true, maxC: true } } }, orderBy: { at: 'desc' }, take: 200 }); }
  async review(ctx: Ctx, lotId: string, x: z.infer<typeof Review>) {
    const lot = await this.db.tx.stockLot.findUnique({ where: { id: lotId } }); if (!lot) throw notFound('LOT_NOT_FOUND'); ctx.need('authorize:write');
    if (lot.status !== 'QUARANTINED') throw new AppError('STATUS_NOT_ALLOWED', 409);
    const status = x.decision === 'RELEASE' ? 'AVAILABLE' : 'BLOCKED'; await this.books.audit(ctx, x.decision, 'stockLot', lotId, { status: lot.status }, { status }, x.manufacturerGuidance);
    return this.db.tx.stockLot.update({ where: { id: lotId }, data: { status, reviewedById: ctx.userId, reviewNote: x.manufacturerGuidance } });
  }

  async authorize(ctx: Ctx, pid: string) {
    const p = await this.db.tx.healthProgrammeItem.findUnique({ where: { id: pid } }); if (!p) throw notFound(); ctx.need('authorize:write', p.farmId);
    await this.books.audit(ctx, 'AUTHORIZE', 'healthProgrammeItem', pid, null, p); return this.db.tx.healthProgrammeItem.update({ where: { id: pid }, data: { status: 'AUTHORIZED', authorizedById: ctx.userId, authorizedByName: ctx.userName, authorizedAt: new Date() } });
  }
  /** Planned health work per flock with the checks that must pass before anyone opens a vial. */
  async due(ctx: Ctx, q: FarmQ) {
    const batches = await this.db.tx.batch.findMany({ where: { ...ctx.where('health:read', q.farmId), status: 'ACTIVE' }, include: { category: true } }); const items = await this.db.tx.healthProgrammeItem.findMany({ include: { product: true } });
    const done = await this.db.tx.healthAdministration.findMany({ where: { batchId: { in: batches.map((b) => b.id) }, programmeItemId: { not: null } } }); const today = todayIn(); const out = [];
    for (const b of batches) for (const p of items) {
      if ((p.farmId && p.farmId !== b.farmId) || (p.categoryId && p.categoryId !== b.categoryId) || (p.breedId && p.breedId !== b.breedId)) continue;
      const planned = iso(addDays(b.hatchDate, p.ageDays)); const gap = S.daysBetween(today, planned); if (planned < iso(b.placementDate)) continue;
      const adm = done.find((d) => d.batchId === b.id && d.programmeItemId === p.id); if (!adm && gap > 14) continue;
      const bal = p.productId ? await this.db.tx.stockBalance.findMany({ where: { productId: p.productId, quantity: { gt: 0 }, location: { farmId: b.farmId } }, include: { lot: true, location: true } }) : [];
      const lots = bal.map((z) => ({ lotId: z.lotId, lotNumber: z.lot.lotNumber, locationId: z.locationId, location: z.location.name, quantity: z.quantity, expiresOn: z.lot.expiresOn && iso(z.lot.expiresOn), ok: z.lot.status === 'AVAILABLE' && (!z.lot.expiresOn || iso(z.lot.expiresOn) >= today), status: z.lot.status }));
      const ok = lots.filter((z) => z.ok);
      out.push({ batchId: b.id, batch: b.code, birds: b.liveCount, item: { id: p.id, name: p.name, kind: p.kind, route: p.route, sourceProtocol: p.sourceProtocol, instructions: p.instructions, authorizedByName: p.authorizedByName, product: p.product && { id: p.product.id, name: p.product.name, unit: p.product.unit } }, planned, daysLeft: gap, state: adm ? 'DONE' : gap < 0 ? 'OVERDUE' : gap === 0 ? 'TODAY' : 'UPCOMING', givenOn: adm && iso(adm.date), checks: { authorized: p.status === 'AUTHORIZED', stock: ok.length > 0, notExpired: !lots.length || lots.some((z) => !z.expiresOn || z.expiresOn >= today), storage: !lots.some((z) => z.status === 'QUARANTINED') }, lots });
    }
    return out.sort((a, b) => a.planned.localeCompare(b.planned));
  }
  async administer(ctx: Ctx, x: z.infer<typeof Administer>) {
    const b = await this.books.batch(ctx, x.batchId, 'health:write', { open: true }); const l = await this.db.tx.stockLocation.findUnique({ where: { id: x.locationId } }); if (l?.farmId !== b.farmId) throw new AppError('DIFFERENT_FARM');
    if (x.date > todayIn() || x.date < iso(b.placementDate)) throw new AppError('INVALID_DATE', 422); if (x.birdsTreated > b.liveCount) throw new AppError('NOT_ENOUGH_BIRDS', 409, { available: b.liveCount });
    if (x.programmeItemId) { const p = await this.db.tx.healthProgrammeItem.findUnique({ where: { id: x.programmeItemId } }); if (p?.status !== 'AUTHORIZED') throw new AppError('PROTOCOL_NOT_AUTHORIZED', 409); if (p.productId && p.productId !== x.productId) throw new AppError('WRONG_PRODUCT', 409); if (await this.db.tx.healthAdministration.findFirst({ where: { batchId: b.id, programmeItemId: p.id } })) throw new AppError('ALREADY_RECORDED', 409); }
    const p = await this.db.tx.product.findUnique({ where: { id: x.productId } }); if (!p || !COLD.includes(p.category)) throw new AppError('WRONG_PRODUCT', 409);
    const { locationId, ...given } = x;
    const r = await this.db.tx.healthAdministration.create({ data: { ...given, tenantId: ctx.tenantId, farmId: b.farmId, kind: p.category, date: day(x.date), route: x.route, withdrawalUntil: p.withdrawalDays ? addDays(day(x.date), p.withdrawalDays) : null, userId: ctx.userId } });
    const c = await this.books.consume(ctx, { productId: p.id, locationId: x.locationId, lotId: x.lotId, quantity: x.quantity, type: 'ADMINISTERED', date: x.date, batchId: b.id, refType: 'HEALTH', refId: r.id });
    await this.books.money(ctx, { farmId: b.farmId, batchId: b.id, type: 'EXPENSE', category: p.category, amount: c.cost, date: x.date, refType: 'HEALTH', refId: r.id, description: p.name });
    if (x.programmeItemId) await this.db.tx.task.updateMany({ where: { batchId: b.id, dedupeKey: `health:${b.id}:${x.programmeItemId}`, status: 'PENDING' }, data: { status: 'DONE', completedAt: new Date(), completedById: ctx.userId } });
    await this.books.audit(ctx, 'ADMINISTER', 'healthAdministration', r.id, null, x); return r;
  }
  history(ctx: Ctx, q: FarmQ) { return this.db.tx.healthAdministration.findMany({ where: { ...ctx.where('health:read', q.farmId), ...(q.batchId ? { batchId: q.batchId } : {}) }, include: { product: { select: { name: true, unit: true } }, lot: { select: { lotNumber: true, expiresOn: true } }, batch: { select: { code: true } } }, orderBy: { date: 'desc' }, take: 300 }); }
}
@ApiTags('inventory') @ApiBearerAuth() @Controller()
export class InventoryController {
  constructor(private s: InventoryService) {}
  @Get('stock') stock(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.stock(c, q); }
  @Get('stock/ledger') ledger(@Me() c: Ctx, @ZQuery(FarmQuery.extend({ productId: z.uuid().optional() })) q: FarmQ) { return this.s.ledger(c, q); }
  @Post('stock/opening') opening(@Me() c: Ctx, @ZBody(Opening) b: z.infer<typeof Opening>) { return this.s.opening(c, b); }
  @Post('stock/issue') issue(@Me() c: Ctx, @ZBody(Issue) b: z.infer<typeof Issue>) { return this.s.issue(c, b); }
  @Post('stock/transfer') transfer(@Me() c: Ctx, @ZBody(Move) b: z.infer<typeof Move>) { return this.s.transfer(c, b); }
  @Post('stock/wastage') waste(@Me() c: Ctx, @ZBody(Waste) b: z.infer<typeof Waste>) { return this.s.waste(c, b); }
  @Post('stock/count') count(@Me() c: Ctx, @ZBody(Count) b: z.infer<typeof Count>) { return this.s.count(c, b); }
  @Get('purchase-orders') orders(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.orders(c, q); }
  @Post('purchase-orders') order(@Me() c: Ctx, @ZBody(NewPO) b: z.infer<typeof NewPO>) { return this.s.order(c, b); }
  @Post('purchase-orders/:id/act') act(@Me() c: Ctx, @Param('id') i: string, @ZBody(POAct) b: z.infer<typeof POAct>) { return this.s.actOrder(c, i, b); }
  @Post('goods-receipts') receive(@Me() c: Ctx, @ZBody(Receive) b: z.infer<typeof Receive>) { return this.s.receive(c, b); }
  @Get('cold-chain') temps(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.temperatures(c, q); }
  @Post('cold-chain') temp(@Me() c: Ctx, @ZBody(Temp) b: z.infer<typeof Temp>) { return this.s.temperature(c, b); }
  @Post('lots/:id/review') review(@Me() c: Ctx, @Param('id') i: string, @ZBody(Review) b: z.infer<typeof Review>) { return this.s.review(c, i, b); }
  @Post('health-programmes/:id/authorize') authorize(@Me() c: Ctx, @Param('id') i: string) { return this.s.authorize(c, i); }
  @Get('health/due') due(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.due(c, q); }
  @Get('health/history') history(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.history(c, q); }
  @Post('health/administrations') administer(@Me() c: Ctx, @ZBody(Administer) b: z.infer<typeof Administer>) { return this.s.administer(c, b); }
}
