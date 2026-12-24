import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { allocateLots, round, type Permission } from '@ps/shared';
import type { Ctx } from './context.js';
import { Db, day, iso, num, todayIn } from './db.js';
import { AppError, notFound } from './errors.js';

/** The only place that changes bird counts, stock balances and money. Each change writes its ledger row in the same transaction. */
@Injectable()
export class Books {
  constructor(private db: Db) {}

  async audit(ctx: Ctx, action: string, entity: string, entityId: string | null, before?: unknown, after?: unknown, reason?: string) {
    const j = (x: unknown) => (x === undefined || x === null ? undefined : (JSON.parse(JSON.stringify(x)) as Prisma.InputJsonValue));
    await this.db.tx.auditLog.create({ data: { tenantId: ctx.tenantId, userId: ctx.userId, action, entity, entityId, before: j(before), after: j(after), reason } });
  }
  /** Readable running numbers such as PO-2026-0007, serialized per business. */
  async code(ctx: Ctx, table: 'batch' | 'purchaseOrder' | 'goodsReceipt' | 'eggLot' | 'incubationBatch' | 'chickBatch' | 'sale' | 'delivery', prefix: string) {
    await this.db.tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${ctx.tenantId + table}))`;
    const p = `${prefix}-${todayIn().slice(0, 4)}-`;
    const last = await (this.db.tx[table] as any).findFirst({ where: { code: { startsWith: p } }, orderBy: { code: 'desc' }, select: { code: true } });
    return p + String((last ? Number(last.code.slice(p.length)) || 0 : 0) + 1).padStart(4, '0');
  }
  /** Reads and locks a batch, after checking the caller's right on its farm. */
  async batch(ctx: Ctx, id: string, perm: Permission, opts: { open?: boolean } = {}) {
    await this.db.tx.$queryRaw`select id from "Batch" where id = ${id}::uuid for update`;
    const b = await this.db.tx.batch.findUnique({ where: { id }, include: { category: true } });
    if (!b) throw notFound('BATCH_NOT_FOUND');
    ctx.need(perm, b.farmId);
    if (opts.open && b.status !== 'ACTIVE') throw new AppError('BATCH_NOT_ACTIVE', 409, { status: b.status });
    return b;
  }
  /** quantity is signed: + in, - out. The batch must already be locked by `batch()`. */
  async birds(ctx: Ctx, batchId: string, m: { date: string; type: string; quantity: number; sex?: string; refType?: string; refId?: string; reason?: string }) {
    if (!m.quantity) return;
    const b = await this.db.tx.batch.findUniqueOrThrow({ where: { id: batchId } });
    const sex = m.sex ?? 'MIXED';
    if (b.liveCount + m.quantity < 0) throw new AppError('NOT_ENOUGH_BIRDS', 409, { available: b.liveCount });
    const male = sex === 'MALE' ? b.liveMale + m.quantity : b.liveMale; const female = sex === 'FEMALE' ? b.liveFemale + m.quantity : b.liveFemale;
    if (male < 0 || female < 0) throw new AppError('NOT_ENOUGH_BIRDS', 409, { available: male < 0 ? b.liveMale : b.liveFemale });
    await this.db.tx.birdMovement.create({ data: { tenantId: ctx.tenantId, batchId, farmId: b.farmId, userId: ctx.userId, ...m, sex, date: day(m.date) } });
    await this.db.tx.batch.update({ where: { id: batchId }, data: { liveCount: b.liveCount + m.quantity, liveMale: male, liveFemale: female } });
  }
  async stock(ctx: Ctx, m: { lotId: string; locationId: string; quantity: number; type: string; date: string; batchId?: string | null; refType?: string; refId?: string; reason?: string }) {
    const lot = await this.db.tx.stockLot.findUnique({ where: { id: m.lotId } }); if (!lot) throw notFound('LOT_NOT_FOUND');
    const loc = await this.db.tx.stockLocation.findUnique({ where: { id: m.locationId } }); if (!loc) throw notFound('LOCATION_NOT_FOUND');
    const key = { tenantId: ctx.tenantId, lotId: m.lotId, locationId: m.locationId };
    await this.db.tx.stockBalance.createMany({ data: [{ ...key, productId: lot.productId }], skipDuplicates: true });
    await this.db.tx.$queryRaw`select id from "StockBalance" where "lotId" = ${m.lotId}::uuid and "locationId" = ${m.locationId}::uuid for update`;
    const bal = await this.db.tx.stockBalance.findUniqueOrThrow({ where: { tenantId_lotId_locationId: key } });
    const next = round(num(bal.quantity) + m.quantity, 3);
    if (next < 0) throw new AppError('NOT_ENOUGH_STOCK', 409, { available: num(bal.quantity) });
    await this.db.tx.stockBalance.update({ where: { id: bal.id }, data: { quantity: next } });
    return this.db.tx.stockMovement.create({ data: { ...key, productId: lot.productId, farmId: loc.farmId, batchId: m.batchId, date: day(m.date), type: m.type, quantity: m.quantity, unitCost: lot.unitCost, refType: m.refType, refId: m.refId, reason: m.reason, userId: ctx.userId } });
  }
  /** Takes stock out of a location using the product's FEFO or FIFO rule. Returns the value removed. */
  async consume(ctx: Ctx, m: { productId: string; locationId: string; quantity: number; type: string; date: string; batchId?: string | null; lotId?: string | null; refType?: string; refId?: string; reason?: string; includeHeld?: boolean }) {
    const product = await this.db.tx.product.findUnique({ where: { id: m.productId } }); if (!product) throw notFound('PRODUCT_NOT_FOUND');
    const rows = await this.db.tx.stockBalance.findMany({ where: { productId: m.productId, locationId: m.locationId, quantity: { gt: 0 }, ...(m.lotId ? { lotId: m.lotId } : {}) }, include: { lot: true }, orderBy: { createdAt: 'asc' } });
    const today = todayIn();
    const lots = rows.map((r) => ({ id: r.lotId, lot: r.lot, available: num(r.quantity), status: m.includeHeld ? 'AVAILABLE' : r.lot.status, expiresOn: m.includeHeld || !r.lot.expiresOn ? null : iso(r.lot.expiresOn), receivedAt: r.createdAt.toISOString() }));
    const { picks, shortfall } = allocateLots(lots, m.quantity, product.issueRule, today);
    if (shortfall > 0) {
      const held = lots.filter((l) => l.status !== 'AVAILABLE').length; const expired = lots.filter((l) => l.expiresOn && l.expiresOn < today).length;
      throw new AppError(held ? 'STOCK_ON_HOLD' : expired ? 'STOCK_EXPIRED' : 'NOT_ENOUGH_STOCK', 409, { available: round(m.quantity - shortfall, 3), product: product.name });
    }
    let cost = 0;
    for (const p of picks) { await this.stock(ctx, { ...m, lotId: p.lot.id, quantity: -p.quantity }); cost += p.quantity * num(p.lot.lot.unitCost); }
    return { cost: round(cost), product, picks: picks.map((p) => ({ lotId: p.lot.id, quantity: p.quantity })) };
  }
  async money(ctx: Ctx, m: { farmId: string; type: 'INCOME' | 'EXPENSE'; category: string; amount: number; date: string; batchId?: string | null; description?: string; refType?: string; refId?: string; reversalOf?: string }) {
    if (!round(m.amount)) return null;
    return this.db.tx.ledgerEntry.create({ data: { tenantId: ctx.tenantId, userId: ctx.userId, ...m, amount: round(m.amount), date: day(m.date) } });
  }
  /** Cancels every open ledger entry of a document by adding equal and opposite rows. */
  async reverseMoney(ctx: Ctx, refType: string, refId: string, reason: string) {
    const rows = await this.db.tx.ledgerEntry.findMany({ where: { refType, refId } });
    const done = new Set(rows.map((r) => r.reversalOf).filter(Boolean));
    for (const r of rows) if (!r.reversalOf && !done.has(r.id)) await this.money(ctx, { farmId: r.farmId, type: r.type as 'INCOME', category: r.category, amount: -num(r.amount), date: todayIn(), batchId: r.batchId, description: reason, refType, refId, reversalOf: r.id });
  }
  async notify(tenantId: string, userIds: string[], n: { titleKey: string; params?: Record<string, unknown>; severity?: string; farmId?: string | null; link?: string; dedupeKey: string }) {
    for (const userId of new Set(userIds)) {
      const { count } = await this.db.tx.notification.createMany({ data: [{ tenantId, userId, farmId: n.farmId, severity: n.severity ?? 'INFO', titleKey: n.titleKey, params: (n.params ?? {}) as Prisma.InputJsonValue, link: n.link, dedupeKey: n.dedupeKey }], skipDuplicates: true });
      if (!count) continue; // already told
      const row = await this.db.tx.notification.findFirstOrThrow({ where: { userId, dedupeKey: n.dedupeKey } });
      const tenant = await this.db.tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const channels = ((tenant.settings as any)?.channels ?? ['PUSH']) as string[];
      await this.db.tx.notificationDelivery.createMany({ data: channels.map((channel) => ({ tenantId, notificationId: row.id, channel })) });
    }
  }
  /** People who should hear about a farm: anyone holding the right on it. */
  async listeners(tenantId: string, farmId: string, roles: string[]) {
    const m = await this.db.tx.membership.findMany({ where: { tenantId, active: true, role: { in: roles }, OR: [{ farmId: null }, { farmId }] } });
    return m.map((x) => x.userId);
  }
}
