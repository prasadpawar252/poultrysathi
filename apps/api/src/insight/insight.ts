import { randomUUID } from 'node:crypto';
import { Controller, Delete, Get, Injectable, Param, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { fetchWeather, storage } from '../adapters/providers.js';
import { Books } from '../core/books.js';
import { config } from '../core/config.js';
import { Ctx, Me, NoTx } from '../core/context.js';
import { Db, addDays, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { FarmQuery, amount, date, id, n, need, txt, type FarmQ } from '../core/fields.js';
import { ZBody, ZQuery } from '../core/http.js';
import { HatcheryService } from '../hatchery/hatchery.js';
import { InventoryService } from '../inventory/inventory.js';
import { WorkforceService } from '../workforce/workforce.js';
import { AutomationService } from './automation.js';

const Reading = z.object({ shedId: id, temperatureC: n(z.coerce.number().min(-30).max(80)), humidityPct: n(z.coerce.number().min(0).max(100)), ammoniaPpm: n(amount), note: txt(300) }).refine((x) => x.temperatureC != null || x.humidityPct != null || x.ammoniaPpm != null, { message: 'REQUIRED', path: ['temperatureC'] });
const Sop = z.object({ code: need(60), locale: z.enum(S.LOCALES), title: need(200), objective: need(1000), body: need(20000), source: need(300), kind: z.enum(['SOP', 'BREED_MANUAL', 'VET_PROTOCOL']) });
const Done = z.object({ farmId: id, code: need(60), date, checklist: n(z.array(z.string().max(300)).max(50)), doneBy: txt(120) });

@Injectable()
export class InsightService {
  private planned = new Map<string, string>();
  constructor(readonly db: Db, readonly books: Books, private auto: AutomationService, private inventory: InventoryService, private workforce: WorkforceService, private hatchery: HatcheryService) {}

  /** Today's tasks exist even if the background worker is down. */
  async ensurePlanned(ctx: Ctx) { const t = todayIn(); if (this.planned.get(ctx.tenantId) === t) return; await this.auto.plan(ctx.tenantId, t); this.db.afterCommit(() => this.planned.set(ctx.tenantId, t)); }
  replan(ctx: Ctx) { this.planned.delete(ctx.tenantId); return this.ensurePlanned(ctx); }

  /** The sixteen questions of a farmer, on one screen. Sections the caller may not see are null. */
  async home(ctx: Ctx, q: FarmQ) {
    await this.ensurePlanned(ctx); const tx = this.db.tx; const today = todayIn(); const d = day(today);
    const w = ctx.where('farm:read', q.farmId); const farms = await tx.farm.findMany({ where: { status: 'ACTIVE', ...(w.farmId ? { id: w.farmId } : {}) }, orderBy: { createdAt: 'asc' } });
    const scope = { farmId: { in: farms.map((f) => f.id) } }; const see = (p: S.Permission) => ctx.can(p, q.farmId);
    const sheds = await tx.shed.findMany({ where: { ...scope, status: { not: 'ARCHIVED' } } }); const batches = await tx.batch.findMany({ where: { ...scope, status: 'ACTIVE' }, include: { category: true, shed: { select: { name: true } }, farm: { select: { name: true } }, breed: { select: { name: true } } }, orderBy: { placementDate: 'desc' } });
    const from = addDays(d, -13); const rec = see('daily:read') ? await tx.dailyRecord.findMany({ where: { ...scope, date: { gte: from } } }) : []; const eggs = see('daily:read') ? await tx.eggCollection.findMany({ where: { ...scope, date: { gte: from } } }) : [];
    const weights = await tx.weightSample.findMany({ where: { ...scope, batchId: { in: batches.map((b) => b.id) } }, orderBy: { date: 'desc' } });
    const sum = <T,>(a: T[], f: (x: T) => unknown) => S.round(a.reduce((t, x) => t + num(f(x)), 0), 3); const on = <T extends { date: Date }>(a: T[], x: Date) => a.filter((r) => +r.date === +x);
    const trend = Array.from({ length: 14 }, (_, i) => { const x = addDays(from, i); const r = on(rec, x); return { date: iso(x), mortality: r.some((y) => y.deathsCounted) ? sum(r, (y) => y.mortality) : null, feedKg: r.some((y) => y.feedKg !== null) ? sum(r, (y) => y.feedKg) : null, waterL: r.some((y) => y.waterL !== null) ? sum(r, (y) => y.waterL) : null, eggs: on(eggs, x).length ? sum(on(eggs, x), (y) => y.total) : null }; });
    const now = on(rec, d); const stock = see('inventory:read') ? await this.inventory.stock(ctx, q) : null; const feed = stock?.filter((p) => p.category === 'FEED' && p.unit === 'KG') ?? [];
    const feedUse = trend.slice(-7).map((t) => t.feedKg ?? 0); const feedStock = sum(feed, (f) => f.usable);
    const tasks = await this.workforce.tasks(ctx, { ...q, status: 'TODAY' }); const overdue = await this.workforce.tasks(ctx, { ...q, status: 'OVERDUE' });
    const recorded = new Set(now.filter((r) => r.deathsCounted).map((r) => r.batchId)); const problems: { key: string; params?: object; link?: string; severity: string }[] = [];
    for (const b of batches) if (!recorded.has(b.id)) problems.push({ key: 'p.noRecordToday', params: { batch: b.code }, link: `/app/entry?batch=${b.id}`, severity: 'INFO' });
    if (overdue.length) problems.push({ key: 'p.overdue', params: { count: overdue.length }, link: '/app/tasks?tab=OVERDUE', severity: 'WARN' });
    for (const p of stock ?? []) { if (p.lots.some((l) => l.status === 'QUARANTINED')) problems.push({ key: 'p.onHold', params: { product: p.name }, link: '/app/stock', severity: 'HIGH' }); if (p.lots.some((l) => l.status === 'EXPIRED')) problems.push({ key: 'p.expired', params: { product: p.name }, link: '/app/stock', severity: 'HIGH' }); if (p.low) problems.push({ key: 'p.low', params: { product: p.name, quantity: p.usable, unit: p.unit }, link: '/app/stock', severity: 'WARN' }); if (p.expiringSoon) problems.push({ key: 'p.expiring', params: { product: p.name }, link: '/app/stock', severity: 'WARN' }); }
    for (const s of sheds) { const live = sum(batches.filter((b) => b.shedId === s.id), (b) => b.liveCount); if (live > s.capacity) problems.push({ key: 'p.overCapacity', params: { shed: s.name, birds: live, capacity: s.capacity }, link: '/app/farms', severity: 'HIGH' }); }
    const y = on(rec, addDays(d, -1)); for (const b of batches) { const a = now.find((r) => r.batchId === b.id && r.deathsCounted)?.mortality, p = y.find((r) => r.batchId === b.id && r.deathsCounted)?.mortality; if (a !== undefined && p !== undefined && a >= 5 && a >= p * 2) problems.push({ key: 'p.mortalityUp', params: { batch: b.code, today: a, yesterday: p }, link: `/app/batches/${b.id}`, severity: 'HIGH' }); }
    const obs = see('health:read') ? await tx.healthObservation.count({ where: { ...scope, status: { not: 'RESOLVED' }, vetRequired: true } }) : 0; if (obs) problems.push({ key: 'p.vet', params: { count: obs }, link: '/app/health', severity: 'HIGH' });
    const health = see('health:read') ? (await this.inventory.due(ctx, q)).filter((h) => h.state !== 'DONE') : null;
    const deliveries = see('logistics:read') ? await tx.delivery.findMany({ where: { ...scope, status: { notIn: ['DELIVERED', 'PARTIALLY_DELIVERED', 'REJECTED', 'CANCELLED'] } }, select: { status: true, plannedArrival: true } }) : null;
    const money = see('finance:read') ? await tx.ledgerEntry.findMany({ where: { ...scope, date: { gte: day(today.slice(0, 7) + '-01'), lte: d } } }) : null; const flow = (t: string, only?: boolean) => S.round(sum((money ?? []).filter((m) => m.type === t && (!only || +m.date === +d)), (m) => m.amount));
    const weather = farms.length ? await tx.weatherObservation.findFirst({ where: { farmId: farms[0].id }, orderBy: { at: 'desc' } }) : null;
    const order: Record<string, number> = { HIGH: 0, WARN: 1, INFO: 2 };
    return {
      today, farms: farms.map((f) => ({ id: f.id, name: f.name, birds: sum(batches.filter((b) => b.farmId === f.id), (b) => b.liveCount) })), sheds: sheds.map((s) => ({ id: s.id, name: s.name, farmId: s.farmId, capacity: s.capacity, birds: sum(batches.filter((b) => b.shedId === s.id), (b) => b.liveCount) })),
      birds: sum(batches, (b) => b.liveCount), recorded: { done: recorded.size, of: batches.length }, mortality: now.some((r) => r.deathsCounted) ? sum(now, (r) => r.mortality) : null, feedKg: now.some((r) => r.feedKg !== null) ? sum(now, (r) => r.feedKg) : null, waterL: now.some((r) => r.waterL !== null) ? sum(now, (r) => r.waterL) : null, eggs: on(eggs, d).length ? sum(on(eggs, d), (e) => e.total) : null, layingBatches: batches.filter((b) => b.category.tracksEggs).length,
      feed: stock ? { stockKg: feedStock, cover: S.stockCoverDays(feedStock, feedUse) } : null,
      batches: batches.map((b) => { const wt = weights.filter((x) => x.batchId === b.id); const age = S.birdAgeDays(b.hatchDate, today); return { id: b.id, code: b.code, farmId: b.farmId, farm: b.farm.name, shed: b.shed?.name ?? null, breed: b.breed?.name ?? null, category: { purpose: b.category.purpose, nameEn: b.category.nameEn, nameMr: b.category.nameMr, nameHi: b.category.nameHi, tracksEggs: b.category.tracksEggs, tracksSex: b.category.tracksSex }, liveCount: b.liveCount, liveMale: b.liveMale, liveFemale: b.liveFemale, ageDays: age, week: S.birdWeek(age), weightG: wt[0] ? num(wt[0].averageG) : null, weightOn: wt[0] ? iso(wt[0].date) : null, recordedToday: recorded.has(b.id) }; }),
      tasks: { today: tasks.filter((t) => t.status === 'PENDING').length, done: tasks.filter((t) => t.status !== 'PENDING').length, overdue: overdue.length, next: tasks.filter((t) => t.status === 'PENDING').slice(0, 5) }, health: health && { due: health.length, next: health.slice(0, 3).map((h) => ({ name: h.item.name, planned: h.planned, batch: h.batch })) },
      people: see('employee:read') ? await this.workforce.dashboard(ctx, q) : null, hatchery: see('hatchery:read') ? await this.hatchery.dashboard(ctx, q) : null, deliveries: deliveries && { open: deliveries.length, onRoad: deliveries.filter((x) => ['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(x.status)).length, late: deliveries.filter((x) => x.plannedArrival && x.plannedArrival < d).length },
      money: money && { spentToday: flow('EXPENSE', true), earnedToday: flow('INCOME', true), spentMonth: flow('EXPENSE'), earnedMonth: flow('INCOME'), profitMonth: S.round(flow('INCOME') - flow('EXPENSE')) }, stockValue: stock ? S.round(sum(stock, (s) => s.value)) : null, vaccines: stock ? stock.filter((s) => s.category === 'VACCINE' && s.usable > 0).length : null,
      weather: weather && { temperatureC: weather.temperatureC, feelsLikeC: weather.feelsLikeC, humidityPct: weather.humidityPct, rainMm: weather.rainMm, windKph: weather.windKph, at: weather.at, forecast: weather.forecast, source: weather.source, farm: farms[0].name }, trend, problems: problems.sort((a, b) => order[a.severity] - order[b.severity]),
    };
  }
  async reading(ctx: Ctx, x: z.infer<typeof Reading>) {
    const s = await this.db.tx.shed.findUnique({ where: { id: x.shedId } }); if (!s) throw notFound('SHED_NOT_FOUND'); ctx.need('daily:write', s.farmId);
    const row = await this.db.tx.shedReading.create({ data: { ...x, tenantId: ctx.tenantId, farmId: s.farmId, at: new Date() } }); const alerts = [];
    for (const [metric, v] of [['SHED_TEMPERATURE', x.temperatureC], ['SHED_HUMIDITY', x.humidityPct], ['SHED_AMMONIA', x.ammoniaPpm]] as const) {
      const t = v == null ? null : await this.db.tx.alertThreshold.findFirst({ where: { metric, active: true, OR: [{ farmId: s.farmId }, { farmId: null }] } }); if (!t || v == null) continue;
      if ((t.maxValue != null && v > t.maxValue) || (t.minValue != null && v < t.minValue)) { alerts.push({ metric, value: v, min: t.minValue, max: t.maxValue, source: t.source }); await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, s.farmId, ['FARM_MANAGER', 'FARM_OWNER', 'BUSINESS_OWNER', 'SHED_SUPERVISOR']), { titleKey: 'n.shedReading', severity: 'HIGH', farmId: s.farmId, params: { shed: s.name, value: v }, link: '/app/farms', dedupeKey: `shed:${s.id}:${metric}:${new Date().toISOString().slice(0, 13)}` }); }
    }
    return { ...row, alerts };
  }
}

const MAGIC: [string, (b: Buffer) => boolean][] = [['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], ['image/png', (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))], ['image/webp', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'], ['application/pdf', (b) => b.toString('latin1', 0, 5) === '%PDF-']];
/** What a file is attached to decides who may read it. */
const FILE_RULES: Record<string, { model: string; module: S.Module }> = { farm: { model: 'farm', module: 'farm' }, batch: { model: 'batch', module: 'batch' }, dailyRecord: { model: 'dailyRecord', module: 'daily' }, employee: { model: 'employee', module: 'employee' }, delivery: { model: 'delivery', module: 'logistics' }, task: { model: 'task', module: 'task' }, goodsReceipt: { model: 'goodsReceipt', module: 'purchase' } };

@ApiTags('insight') @ApiBearerAuth() @Controller()
export class InsightController {
  constructor(private s: InsightService, private db: Db, private books: Books, private auto: AutomationService) {}
  @Get('home') home(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.home(c, q); }
  @Post('tasks/plan') async plan(@Me() c: Ctx) { c.need('batch:read'); await this.s.replan(c); return { ok: true }; }
  @Post('shed-readings') reading(@Me() c: Ctx, @ZBody(Reading) b: z.infer<typeof Reading>) { return this.s.reading(c, b); }
  @Get('shed-readings') readings(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.db.tx.shedReading.findMany({ where: c.where('farm:read', q.farmId), include: { shed: { select: { name: true } } }, orderBy: { at: 'desc' }, take: 200 }); }
  @Post('weather/refresh') @NoTx() async weather(@Me() c: Ctx, @ZBody(z.object({ farmId: id })) b: { farmId: string }) {
    c.need('farm:read', b.farmId); const f = await this.db.tenant(c.tenantId, () => this.db.tx.farm.findUnique({ where: { id: b.farmId } })); if (!f) throw notFound(); if (f.latitude == null || f.longitude == null) throw new AppError('FARM_LOCATION_MISSING', 409);
    const w = await fetchWeather(f.latitude, f.longitude, f.timezone).catch(() => { throw new AppError('WEATHER_UNAVAILABLE', 502); });
    const r = await this.db.tenant(c.tenantId, () => this.db.tx.weatherObservation.create({ data: { ...w, tenantId: c.tenantId, farmId: f.id, at: new Date(), source: new URL(config.weatherUrl).host } })); return { temperatureC: r.temperatureC, humidityPct: r.humidityPct };
  }
  @Get('notifications') notifications(@Me() c: Ctx) { return this.db.tx.notification.findMany({ where: { userId: c.userId }, include: { notificationDeliveries: { select: { channel: true, status: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }); }
  @Post('notifications/read') async read(@Me() c: Ctx, @ZBody(z.object({ id: n(id) })) b: { id?: string | null }) { await this.db.tx.notification.updateMany({ where: { userId: c.userId, readAt: null, ...(b.id ? { id: b.id } : {}) }, data: { readAt: new Date() } }); return { ok: true }; }
  @Get('push/key') key() { return { key: config.vapid.publicKey ?? null }; }
  @Post('push/subscribe') async subscribe(@Me() c: Ctx, @ZBody(z.object({ endpoint: z.url().max(1000), keys: z.object({ p256dh: z.string().max(300), auth: z.string().max(100) }) })) b: any) { const d = { tenantId: c.tenantId, endpoint: b.endpoint }; const v = { userId: c.userId, ...b.keys }; await this.db.tx.pushSubscription.upsert({ where: { tenantId_endpoint: d }, create: { ...d, ...v }, update: v }); return { ok: true }; }

  @Get('sops') sops(@Me() c: Ctx) { c.need('farm:read'); return this.db.tx.sopDocument.findMany({ where: { status: 'PUBLISHED' }, orderBy: { createdAt: 'desc' } }); }
  @Post('sops') async sop(@Me() c: Ctx, @ZBody(Sop) b: z.infer<typeof Sop>) {
    if (b.kind === 'VET_PROTOCOL') c.need('authorize:write'); else c.need('farm:write', null); const key = { tenantId: c.tenantId, code: b.code, locale: b.locale }; const v = { title: b.title, objective: b.objective, body: b.body.split('\n').map((s) => s.trim()).filter(Boolean), source: b.source, kind: b.kind, approvedBy: c.userName, approvedAt: new Date(), searchText: `${b.title}\n${b.objective}\n${b.body}` };
    await this.books.audit(c, 'PUBLISH', 'sopDocument', null, null, b); return this.db.tx.sopDocument.upsert({ where: { tenantId_code_locale: key }, create: { ...key, ...v }, update: v });
  }
  @Post('sops/complete') async done(@Me() c: Ctx, @ZBody(Done) b: z.infer<typeof Done>) { c.need('farm:read', b.farmId); return this.db.tx.sopCompletion.create({ data: { ...b, tenantId: c.tenantId, date: day(b.date), checklist: b.checklist ?? undefined, userId: c.userId } }); }

  private async owner(c: Ctx, entity: string, entityId: string, mode: 'read' | 'write') { const r = Object.hasOwn(FILE_RULES, entity) ? FILE_RULES[entity] : null; if (!r) throw new AppError('BAD_REQUEST'); const row = await (this.db.tx as any)[r.model].findUnique({ where: { id: entityId } }); if (!row) throw notFound(); const farm = entity === 'farm' ? row.id : row.farmId; if (!(mode === 'write' && ['delivery', 'task'].includes(entity) && c.can(`${r.module}:read`, farm))) c.need(`${r.module}:${mode}`, farm); }
  @Post('files') @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024, files: 1 } }))
  async upload(@Me() c: Ctx, @UploadedFile() f: { buffer: Buffer; originalname: string; size: number } | undefined, @Query('entity') entity: string, @Query('entityId') entityId: string, @Query('category') category?: string) {
    await this.owner(c, entity, z.uuid().parse(entityId), 'write'); if (!f) throw new AppError('FILE_REQUIRED'); const mime = MAGIC.find(([, t]) => t(f.buffer))?.[0]; if (!mime) throw new AppError('FILE_TYPE', 415); // content decides, not the name
    const storageKey = `${c.tenantId}/${randomUUID()}`; await storage.put(storageKey, f.buffer, mime);
    const a = await this.db.tx.attachment.create({ data: { tenantId: c.tenantId, entity, entityId, fileName: Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[^\p{L}\p{M}\p{N}. _-]/gu, '_').slice(0, 120), mime, size: f.size, storageKey, uploadedById: c.userId, category: category?.slice(0, 60) } }); return { id: a.id, fileName: a.fileName, mime, size: a.size };
  }
  @Get('files') async files(@Me() c: Ctx, @Query('entity') entity: string, @Query('entityId') entityId: string) { await this.owner(c, entity, z.uuid().parse(entityId), 'read'); return this.db.tx.attachment.findMany({ where: { entity, entityId }, select: { id: true, fileName: true, mime: true, size: true, category: true, createdAt: true } }); }
  @Get('files/:id') async file(@Me() c: Ctx, @Param('id') i: string, @Res() res: Response) { const a = await this.db.tx.attachment.findUnique({ where: { id: i } }); if (!a) throw notFound(); await this.owner(c, a.entity, a.entityId, 'read'); const body = await storage.get(a.storageKey); res.set({ 'content-type': a.mime, 'content-disposition': `${a.mime === 'application/pdf' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(a.fileName)}`, 'cache-control': 'private, max-age=300', 'content-security-policy': "default-src 'none'" }); await new Promise<void>((ok, bad) => { body.on('error', bad); res.on('close', ok); body.pipe(res); }); }
  @Delete('files/:id') async remove(@Me() c: Ctx, @Param('id') i: string) { const a = await this.db.tx.attachment.findUnique({ where: { id: i } }); if (!a) throw notFound(); await this.owner(c, a.entity, a.entityId, 'write'); await this.books.audit(c, 'DELETE_FILE', a.entity, a.entityId, { fileName: a.fileName, storageKey: a.storageKey }); await this.db.tx.attachment.delete({ where: { id: i } }); return { ok: true }; }
}
