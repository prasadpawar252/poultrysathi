import { Injectable, Logger } from '@nestjs/common';
import * as S from '@ps/shared';
import { fetchWeather, sendEmail, sendPush, sendSms, sendWhatsapp } from '../adapters/providers.js';
import { Books } from '../core/books.js';
import { config } from '../core/config.js';
import { Db, addDays, day, iso, num, todayIn } from '../core/db.js';
import { translate } from '../core/i18n.js';
import { metrics } from '../core/metrics.js';

const BOSSES = ['BUSINESS_OWNER', 'FARM_OWNER', 'FARM_MANAGER'];

/** Creates tasks and alerts. Every item has a dedupe key, so running it twice changes nothing. */
@Injectable()
export class AutomationService {
  private log = new Logger('Automation');
  constructor(private db: Db, private books: Books) {}

  /** Call inside a tenant transaction. */
  async plan(tenantId: string, today = todayIn()) {
    const tx = this.db.tx; const rows: any[] = []; const d = day(today);
    const batches = await tx.batch.findMany({ where: { status: 'ACTIVE', placementDate: { lte: d } }, include: { category: true } });
    const staff = await tx.employee.findMany({ where: { status: 'ACTIVE' } }); const off = new Set((await tx.leaveRequest.findMany({ where: { status: 'APPROVED', fromDate: { lte: d }, toDate: { gte: d } } })).map((l) => l.employeeId));
    const free = staff.filter((e) => !off.has(e.id));
    // Work goes to a person of that shed if there is one and they are not on leave; otherwise anyone on the farm may take it.
    const person = (farmId: string, shedId?: string | null) => free.find((e) => e.farmId === farmId && shedId && e.shedId === shedId && ['FARM_WORKER', 'SUPERVISOR', 'FEED_OPERATOR'].includes(e.position))?.id ?? null;
    for (const b of batches) {
      const age = S.birdAgeDays(b.hatchDate, today); const who = person(b.farmId, b.shedId);
      for (const a of S.activitiesOn(b.category.purpose, age)) rows.push({ farmId: b.farmId, shedId: b.shedId, batchId: b.id, employeeId: who, titleKey: `act.${a.code}`, title: a.code, reason: `why.${a.code}`, params: { batch: b.code, week: S.birdWeek(age) }, sopCode: a.sop, priority: a.priority ?? 'NORMAL', dueDate: d, ageDays: age, source: 'AUTO', dedupeKey: `act:${b.id}:${a.code}:${today}` });
    }
    // Approved health work only, announced three days ahead.
    for (const p of await tx.healthProgrammeItem.findMany({ where: { status: 'AUTHORIZED' } })) for (const b of batches) {
      if ((p.farmId && p.farmId !== b.farmId) || (p.categoryId && p.categoryId !== b.categoryId) || (p.breedId && p.breedId !== b.breedId)) continue;
      const due = addDays(b.hatchDate, p.ageDays); const gap = S.daysBetween(today, due); if (gap > 3 || gap < -14 || due < b.placementDate) continue;
      if (await tx.healthAdministration.findFirst({ where: { batchId: b.id, programmeItemId: p.id } })) continue;
      const have = p.productId ? await tx.stockBalance.count({ where: { productId: p.productId, quantity: { gt: 0 }, location: { farmId: b.farmId }, lot: { status: 'AVAILABLE', OR: [{ expiresOn: null }, { expiresOn: { gte: d } }] } } }) : 1;
      rows.push({ farmId: b.farmId, shedId: b.shedId, batchId: b.id, titleKey: 'act.HEALTH', title: p.name, reason: 'why.HEALTH', params: { name: p.name, batch: b.code, source: p.sourceProtocol }, instructions: p.instructions, sopCode: 'VACCINE_HANDLING', priority: 'HIGH', dueDate: due, ageDays: p.ageDays, source: 'AUTO', dedupeKey: `health:${b.id}:${p.id}` });
      if (!have) await this.books.notify(tenantId, await this.books.listeners(tenantId, b.farmId, [...BOSSES, 'VETERINARIAN', 'INVENTORY_MANAGER']), { titleKey: 'n.vaccineMissing', severity: 'HIGH', farmId: b.farmId, link: '/app/health', params: { name: p.name, batch: b.code }, dedupeKey: `vacstock:${b.id}:${p.id}` });
    }
    for (const r of await tx.reminderRule.findMany({ where: { active: true } })) {
      const start = r.startDate ?? r.createdAt; const n = S.daysBetween(start, today); if (n < 0 || (r.endDate && r.endDate < d)) continue;
      const base = { farmId: r.farmId, employeeId: r.employeeId && !off.has(r.employeeId) ? r.employeeId : null, title: r.title, instructions: r.instructions, dueDate: d, source: 'RULE' };
      if (r.frequency === 'BIRD_AGE') { for (const b of batches) { const age = S.birdAgeDays(b.hatchDate, today); const from = r.fromAgeDays ?? 0; if (b.farmId === r.farmId && (!r.categoryId || r.categoryId === b.categoryId) && age >= from && age <= (r.toAgeDays ?? from) && (age - from) % (r.everyDays ?? 1) === 0) rows.push({ ...base, batchId: b.id, shedId: b.shedId, ageDays: age, dedupeKey: `rule:${r.id}:${b.id}:${today}` }); } continue; }
      const every = { ONCE: 0, DAILY: 1, WEEKLY: 7 }[r.frequency] ?? r.everyDays ?? 1; if (every === 0 ? n === 0 : n % every === 0) rows.push({ ...base, dedupeKey: `rule:${r.id}:${today}` });
    }
    for (const i of await tx.incubationBatch.findMany({ where: { status: { not: 'HATCHED' } } })) {
      const add = (code: string, key: string) => rows.push({ farmId: i.farmId, hatcheryId: i.hatcheryId, titleKey: `act.${code}`, title: code, reason: `why.${code}`, params: { batch: i.code }, dueDate: d, priority: 'HIGH', sopCode: code === 'HATCH_DUE' ? 'CHICK_GRADING' : 'EGG_SETTING', source: 'AUTO', dedupeKey: `inc:${i.id}:${key}` });
      add('INCUBATION_READING', today); if (iso(i.expectedHatchDate) <= today) add('HATCH_DUE', 'hatch');
    }
    for (const v of await tx.vehicle.findMany({ where: { status: { not: 'RETIRED' } } })) for (const [f, code] of [['insuranceExpiry', 'n.insuranceExpiry'], ['permitExpiry', 'n.permitExpiry']] as const) if (v[f] && v[f]! <= addDays(d, 15)) await this.books.notify(tenantId, (await tx.membership.findMany({ where: { role: { in: ['BUSINESS_OWNER', 'DELIVERY_MANAGER'] }, active: true } })).map((m) => m.userId), { titleKey: code, params: { vehicle: v.number, date: iso(v[f]!) }, link: '/app/r/vehicles', dedupeKey: `${code}:${v.id}:${iso(v[f]!)}` });
    const { count } = await tx.task.createMany({ data: rows.map((r) => ({ tenantId, ...r })), skipDuplicates: true });
    await this.alerts(tenantId, today, staff); return count;
  }
  private async alerts(tenantId: string, today: string, staff: { id: string; userId: string | null }[]) {
    const tx = this.db.tx; const d = day(today);
    const farms = await tx.farm.findMany({ where: { status: 'ACTIVE' } });
    for (const f of farms) {
      const bosses = await this.books.listeners(tenantId, f.id, BOSSES); const stockists = await this.books.listeners(tenantId, f.id, [...BOSSES, 'INVENTORY_MANAGER', 'FEED_STORE_MANAGER']);
      const bal = await tx.stockBalance.findMany({ where: { quantity: { gt: 0 }, location: { farmId: f.id } }, include: { lot: true, product: true } });
      for (const b of bal) if (b.lot.expiresOn && b.lot.expiresOn <= addDays(d, 30) && b.lot.status !== 'BLOCKED') { const past = b.lot.expiresOn < d; await this.books.notify(tenantId, stockists, { titleKey: past ? 'n.expired' : 'n.expiring', severity: past ? 'HIGH' : 'WARN', farmId: f.id, link: '/app/stock', params: { product: b.product.name, lot: b.lot.lotNumber, date: iso(b.lot.expiresOn) }, dedupeKey: `exp:${b.lotId}:${past}` }); }
      const used = await tx.stockMovement.findMany({ where: { farmId: f.id }, distinct: ['productId'], select: { productId: true } });
      for (const p of await tx.product.findMany({ where: { id: { in: used.map((u) => u.productId) }, reorderLevel: { gt: 0 } } })) { const q = bal.filter((b) => b.productId === p.id && b.lot.status === 'AVAILABLE' && (!b.lot.expiresOn || b.lot.expiresOn >= d)).reduce((t, b) => t + num(b.quantity), 0); if (q <= num(p.reorderLevel)) await this.books.notify(tenantId, stockists, { titleKey: 'n.lowStock', severity: 'WARN', farmId: f.id, link: '/app/stock', params: { product: p.name, quantity: S.round(q, 1), unit: p.unit }, dedupeKey: `low:${f.id}:${p.id}:${today.slice(0, 8)}${Math.floor(+today.slice(8) / 7)}` }); }
      const late = await tx.task.findMany({ where: { farmId: f.id, status: 'PENDING', dueDate: { lt: d } }, select: { employeeId: true } });
      if (late.length) { await this.books.notify(tenantId, bosses, { titleKey: 'n.overdue', severity: 'WARN', farmId: f.id, link: '/app/tasks?tab=OVERDUE', params: { count: late.length }, dedupeKey: `late:${f.id}:${today}` }); for (const e of new Set(late.map((t) => t.employeeId))) { const u = staff.find((s) => s.id === e)?.userId; if (u) await this.books.notify(tenantId, [u], { titleKey: 'n.overdue', severity: 'WARN', farmId: f.id, link: '/app/tasks?tab=OVERDUE', params: { count: late.filter((t) => t.employeeId === e).length }, dedupeKey: `late:${f.id}:${today}` }); } }
      const w = await tx.weatherObservation.findFirst({ where: { farmId: f.id }, orderBy: { at: 'desc' } }); const t = await tx.alertThreshold.findFirst({ where: { metric: 'OUTSIDE_TEMPERATURE', active: true, OR: [{ farmId: f.id }, { farmId: null }] } }); const max = (w?.forecast as any[] | null)?.find((x) => x.date === today)?.maxC;
      if (t?.maxValue != null && max > t.maxValue) await this.books.notify(tenantId, bosses, { titleKey: 'n.hotDay', severity: 'WARN', farmId: f.id, params: { max, limit: t.maxValue }, dedupeKey: `hot:${f.id}:${today}` });
    }
  }
  /** Refreshes weather outside any transaction, because the provider can be slow. */
  async weather(tenantId: string) {
    const farms = await this.db.tenant(tenantId, () => this.db.tx.farm.findMany({ where: { status: 'ACTIVE', latitude: { not: null }, longitude: { not: null } } })); let n = 0;
    for (const f of farms) try { const w = await fetchWeather(f.latitude!, f.longitude!, f.timezone); await this.db.tenant(tenantId, () => this.db.tx.weatherObservation.create({ data: { ...w, tenantId, farmId: f.id, at: new Date(), source: new URL(config.weatherUrl).host } })); n++; } catch (e) { metrics.jobs.inc({ job: 'weather', result: 'failed' }); this.log.warn(`Weather failed for one farm: ${(e as Error).message}`); }
    return n;
  }
  /** Sends queued notifications. A failure is retried up to five times and stays visible with its last error. */
  async deliver(tenantId: string) {
    const jobs = await this.db.tenant(tenantId, () => this.db.tx.notificationDelivery.findMany({ where: { status: { in: ['PENDING', 'RETRY'] }, attempts: { lt: 5 } }, include: { notification: true }, take: 100, orderBy: { createdAt: 'asc' } }));
    for (const j of jobs) {
      const { user, subs } = await this.db.tenant(tenantId, async () => ({ user: await this.db.tx.user.findUnique({ where: { id: j.notification.userId } }), subs: await this.db.tx.pushSubscription.findMany({ where: { userId: j.notification.userId } }) }));
      let status = 'SENT', lastError: string | null = null;
      try {
        const text = translate(user?.locale ?? 'en', j.notification.titleKey, j.notification.params as Record<string, unknown>); const m = { subject: 'PoultrySaathi', text, link: config.publicUrl + (j.notification.link ?? '/app') }; let r = { mock: false };
        if (j.channel === 'PUSH') { if (!subs.length) status = 'SKIPPED'; for (const s of subs) try { r = await sendPush(s, { title: 'PoultrySaathi', body: text, url: j.notification.link ?? '/app' }); } catch (e: any) { if ([404, 410].includes(e?.statusCode)) await this.db.tenant(tenantId, () => this.db.tx.pushSubscription.deleteMany({ where: { id: s.id } })); else throw e; } }
        else if (j.channel === 'EMAIL') { if (user?.email) r = await sendEmail({ to: user.email, ...m }); else status = 'SKIPPED'; }
        else if (user?.phone) r = await (j.channel === 'SMS' ? sendSms : sendWhatsapp)({ to: user.phone, ...m }); else status = 'SKIPPED';
        if (r.mock && status === 'SENT') status = 'MOCK';
      } catch (e) { status = j.attempts + 1 >= 5 ? 'FAILED' : 'RETRY'; lastError = String((e as Error).message).slice(0, 300); }
      metrics.notifications.inc({ channel: j.channel, result: status });
      await this.db.tenant(tenantId, () => this.db.tx.notificationDelivery.update({ where: { id: j.id }, data: { status, lastError, attempts: { increment: 1 }, sentAt: status === 'SENT' ? new Date() : null } }));
    }
    return jobs.length;
  }
  tenants() { return this.db.system(() => this.db.tx.tenant.findMany({ select: { id: true } })); }
}
