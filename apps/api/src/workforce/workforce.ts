import { Controller, Get, Injectable, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as S from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, day, iso, num, todayIn } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { FarmQuery, amount, date, id, month, n, need, txt, type FarmQ } from '../core/fields.js';
import { ZBody, ZQuery } from '../core/http.js';

const Mark = z.object({ farmId: id, date, rows: z.array(z.object({ employeeId: id, status: z.enum(S.ATTENDANCE_STATUSES), overtimeHours: amount.default(0), hours: n(amount) })).min(1).max(500), reason: txt() });
const Check = z.object({ action: z.enum(['IN', 'OUT']), consent: z.boolean().default(false), latitude: n(z.number().min(-90).max(90)), longitude: n(z.number().min(-180).max(180)) });
const Leave = z.object({ employeeId: id, type: z.enum(['CASUAL', 'SICK', 'EARNED', 'UNPAID']), fromDate: date, toDate: date, reason: txt() });
const Decide = z.object({ approve: z.boolean(), note: txt() });
const Run = z.object({ farmId: id, month });
const Adjust = z.object({ bonus: amount.default(0), deductions: amount.default(0), notes: txt() });
const Pay = z.object({ amount, date, method: z.enum(S.PAYMENT_METHODS), reference: txt(100) });
const NewTask = z.object({ farmId: id, title: need(), instructions: txt(2000), shedId: n(id), batchId: n(id), hatcheryId: n(id), employeeId: n(id), priority: z.enum(['LOW', 'NORMAL', 'HIGH']).default('NORMAL'), dueDate: date, checklist: n(z.array(z.string().max(200)).max(30)), requiresApproval: z.boolean().default(false), sopCode: n(z.string().max(60)) });
const TaskAct = z.object({ action: z.enum(['COMPLETE', 'APPROVE', 'REJECT', 'CANCEL', 'ASSIGN', 'REOPEN']), remarks: txt(2000), employeeId: n(id), checklist: n(z.array(z.object({ text: z.string().max(200), done: z.boolean() })).max(30)) });

@Injectable()
export class WorkforceService {
  constructor(private db: Db, private books: Books) {}
  me(ctx: Ctx) { return this.db.tx.employee.findFirst({ where: { userId: ctx.userId, status: { not: 'LEFT' } } }); }

  async attendance(ctx: Ctx, q: FarmQ) {
    const w = ctx.where('attendance:read', q.farmId); const d = day(q.date ?? todayIn());
    const staff = await this.db.tx.employee.findMany({ where: { ...w, status: { not: 'LEFT' }, joiningDate: { lte: d } }, orderBy: { name: 'asc' }, select: { id: true, code: true, name: true, position: true, farmId: true, payBasis: true } });
    const marks = await this.db.tx.attendance.findMany({ where: { ...w, date: d } });
    return staff.map((e) => ({ ...e, attendance: marks.find((m) => m.employeeId === e.id) ?? null }));
  }
  async month(ctx: Ctx, q: FarmQ) {
    const m = q.month ?? todayIn().slice(0, 7); const from = day(`${m}-01`); const to = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0));
    const rows = await this.db.tx.attendance.findMany({ where: { ...ctx.where('attendance:read', q.farmId), date: { gte: from, lte: to } }, include: { employee: { select: { name: true, code: true } } } });
    const by = Object.groupBy(rows, (r) => r.employeeId);
    return Object.values(by).map((r) => ({ employeeId: r![0].employeeId, name: r![0].employee.name, code: r![0].employee.code, ...Object.fromEntries(S.ATTENDANCE_STATUSES.map((s) => [s, r!.filter((x) => x.status === s).length])), overtimeHours: r!.reduce((a, x) => a + num(x.overtimeHours), 0), days: r!.map((x) => ({ date: iso(x.date), status: x.status })) }));
  }
  async mark(ctx: Ctx, x: z.infer<typeof Mark>) {
    ctx.need('attendance:write', x.farmId); if (x.date > todayIn()) throw new AppError('FUTURE_DATE', 422);
    const slip = await this.db.tx.payslip.findFirst({ where: { farmId: x.farmId, month: x.date.slice(0, 7), status: { in: ['APPROVED', 'PAID', 'PART_PAID'] }, employeeId: { in: x.rows.map((r) => r.employeeId) } } });
    if (slip) throw new AppError('PAYROLL_LOCKED', 409);
    for (const r of x.rows) {
      const e = await this.db.tx.employee.findUnique({ where: { id: r.employeeId } }); if (!e || e.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM');
      const key = { tenantId: ctx.tenantId, employeeId: r.employeeId, date: day(x.date) };
      const old = await this.db.tx.attendance.findUnique({ where: { tenantId_employeeId_date: key } });
      if (old && old.status === r.status && num(old.overtimeHours) === r.overtimeHours && old.approval === 'APPROVED') continue;
      if (old && old.approval === 'APPROVED' && !x.reason) throw new AppError('REASON_REQUIRED', 422);
      const data = { status: r.status, overtimeHours: r.overtimeHours, hours: r.hours, approval: 'APPROVED', approvedById: ctx.userId, correctionReason: old ? x.reason : null };
      await this.db.tx.attendance.upsert({ where: { tenantId_employeeId_date: key }, create: { ...key, farmId: x.farmId, ...data }, update: data });
      if (old) await this.books.audit(ctx, 'CORRECTION', 'attendance', old.id, old, data, x.reason ?? undefined);
    }
    return this.attendance(ctx, { farmId: x.farmId, date: x.date });
  }
  /** An employee's own check-in. Location is stored only with consent, and is never required. */
  async check(ctx: Ctx, x: z.infer<typeof Check>) {
    const e = await this.me(ctx); if (!e) throw new AppError('NOT_AN_EMPLOYEE', 409);
    const key = { tenantId: ctx.tenantId, employeeId: e.id, date: day(todayIn()) };
    const old = await this.db.tx.attendance.findUnique({ where: { tenantId_employeeId_date: key } });
    const gps = x.consent ? { latitude: x.latitude, longitude: x.longitude, gpsConsent: true } : {};
    if (x.action === 'IN') { if (old?.checkIn) throw new AppError('ALREADY_CHECKED_IN', 409); return this.db.tx.attendance.upsert({ where: { tenantId_employeeId_date: key }, create: { ...key, farmId: e.farmId, status: 'PRESENT', checkIn: new Date(), ...gps }, update: { checkIn: new Date(), ...gps } }); }
    if (!old?.checkIn) throw new AppError('CHECK_IN_FIRST', 409);
    return this.db.tx.attendance.update({ where: { id: old.id }, data: { checkOut: new Date(), hours: S.round((Date.now() - +old.checkIn) / 3_600_000) } });
  }
  /** What a worker may always see: their own month and their own approved salary. Drafts stay with the office. */
  async mine(ctx: Ctx) {
    const e = await this.me(ctx); if (!e) return null; const now = todayIn();
    const days = await this.db.tx.attendance.findMany({ where: { employeeId: e.id, date: { gte: day(`${now.slice(0, 7)}-01`) } }, orderBy: { date: 'desc' } }); const t = days.find((x) => iso(x.date) === now);
    const slips = await this.db.tx.payslip.findMany({ where: { employeeId: e.id, status: { not: 'DRAFT' } }, orderBy: { month: 'desc' }, take: 6, select: { id: true, month: true, payableDays: true, netPay: true, paidAmount: true, status: true } });
    return { checkIn: t?.checkIn ?? null, checkOut: t?.checkOut ?? null, days: days.map((x) => ({ date: iso(x.date), status: x.status })), slips };
  }
  async balance(e: { id: string; annualLeaveDays: number }, year: number) {
    const used = await this.db.tx.leaveRequest.aggregate({ where: { employeeId: e.id, status: 'APPROVED', type: { not: 'UNPAID' }, fromDate: { gte: day(`${year}-01-01`), lte: day(`${year}-12-31`) } }, _sum: { days: true } });
    return e.annualLeaveDays - num(used._sum.days);
  }
  async leaves(ctx: Ctx, q: FarmQ) {
    const own = await this.me(ctx); const all = ctx.can('attendance:read');
    const rows = await this.db.tx.leaveRequest.findMany({ where: all && !q.mine ? ctx.where('attendance:read', q.farmId) : { employeeId: own?.id ?? '00000000-0000-0000-0000-000000000000' }, include: { employee: { select: { id: true, name: true, annualLeaveDays: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
    const out = []; for (const r of rows) out.push({ ...r, balance: await this.balance(r.employee, r.fromDate.getUTCFullYear()) }); return out;
  }
  async requestLeave(ctx: Ctx, x: z.infer<typeof Leave>) {
    const e = await this.db.tx.employee.findUnique({ where: { id: x.employeeId } }); if (!e) throw notFound();
    if (e.userId !== ctx.userId) ctx.need('attendance:write', e.farmId);
    if (x.toDate < x.fromDate) throw new AppError('INVALID_DATE', 422);
    if (await this.db.tx.leaveRequest.findFirst({ where: { employeeId: e.id, status: { in: ['PENDING', 'APPROVED'] }, fromDate: { lte: day(x.toDate) }, toDate: { gte: day(x.fromDate) } } })) throw new AppError('LEAVE_OVERLAP', 409);
    const holidays = await this.db.tx.holiday.count({ where: { date: { gte: day(x.fromDate), lte: day(x.toDate) }, OR: [{ farmId: null }, { farmId: e.farmId }] } });
    const days = S.daysBetween(x.fromDate, x.toDate) + 1 - holidays; if (days <= 0) throw new AppError('INVALID_DATE', 422);
    if (x.type !== 'UNPAID' && days > (await this.balance(e, +x.fromDate.slice(0, 4)))) throw new AppError('NOT_ENOUGH_LEAVE', 409);
    const r = await this.db.tx.leaveRequest.create({ data: { tenantId: ctx.tenantId, farmId: e.farmId, ...x, fromDate: day(x.fromDate), toDate: day(x.toDate), days } });
    await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, e.farmId, ['FARM_MANAGER', 'FARM_OWNER', 'BUSINESS_OWNER']), { titleKey: 'n.leaveRequest', params: { name: e.name, days }, farmId: e.farmId, link: '/app/people/leave', dedupeKey: `leave:${r.id}` });
    return r;
  }
  async decideLeave(ctx: Ctx, lid: string, x: z.infer<typeof Decide>) {
    const l = await this.db.tx.leaveRequest.findUnique({ where: { id: lid }, include: { employee: true } }); if (!l) throw notFound();
    ctx.need('attendance:write', l.farmId); if (l.status !== 'PENDING') throw new AppError('ALREADY_DECIDED', 409);
    const r = await this.db.tx.leaveRequest.update({ where: { id: lid }, data: { status: x.approve ? 'APPROVED' : 'REJECTED', decidedById: ctx.userId, decisionNote: x.note } });
    if (x.approve) for (let d = l.fromDate; d <= l.toDate; d = new Date(+d + 86_400_000)) {
      const key = { tenantId: ctx.tenantId, employeeId: l.employeeId, date: d };
      await this.db.tx.attendance.upsert({ where: { tenantId_employeeId_date: key }, create: { ...key, farmId: l.farmId, status: 'ON_LEAVE', approval: 'APPROVED', approvedById: ctx.userId, correctionReason: l.type }, update: { status: 'ON_LEAVE', correctionReason: l.type } });
    }
    if (l.employee.userId) await this.books.notify(ctx.tenantId, [l.employee.userId], { titleKey: x.approve ? 'n.leaveApproved' : 'n.leaveRejected', farmId: l.farmId, dedupeKey: `leave:${lid}:done` });
    await this.books.audit(ctx, 'DECISION', 'leaveRequest', lid, null, x); return r;
  }

  /** Drafts can be recalculated freely; an approved slip is fixed and has posted its expense. */
  async runPayroll(ctx: Ctx, x: z.infer<typeof Run>) {
    ctx.need('payroll:write', x.farmId);
    const from = day(`${x.month}-01`); const to = new Date(Date.UTC(+x.month.slice(0, 4), +x.month.slice(5), 0)); const dim = to.getUTCDate();
    const tenant = await this.db.tx.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } }); const cap = (tenant.settings as any)?.maxAdvanceRecoveryPct ?? 50;
    for (const e of await this.db.tx.employee.findMany({ where: { farmId: x.farmId, joiningDate: { lte: to }, OR: [{ status: { not: 'LEFT' } }, { attendances: { some: { date: { gte: from, lte: to } } } }] } })) {
      const key = { tenantId: ctx.tenantId, employeeId: e.id, month: x.month };
      const old = await this.db.tx.payslip.findUnique({ where: { tenantId_employeeId_month: key } }); if (old && old.status !== 'DRAFT') continue;
      const a = await this.db.tx.attendance.findMany({ where: { employeeId: e.id, date: { gte: from, lte: to } } });
      const c = (s: string) => a.filter((r) => r.status === s).length; const unpaid = a.filter((r) => r.status === 'ON_LEAVE' && r.correctionReason === 'UNPAID').length;
      // Monthly staff are paid for weekly offs, paid leave and holidays; daily staff for days worked.
      const holidays = await this.db.tx.holiday.count({ where: { date: { gte: from, lte: to }, OR: [{ farmId: null }, { farmId: e.farmId }] } });
      const worked = c('PRESENT') + c('HALF_DAY') * 0.5; const paid = c('WEEKLY_OFF') + c('ON_LEAVE') - unpaid;
      const payableDays = e.payBasis === 'MONTHLY' ? Math.min(dim, worked + paid + holidays) : worked;
      const adv = await this.db.tx.employeeAdvance.aggregate({ where: { employeeId: e.id }, _sum: { amount: true, recovered: true } });
      const rate = num(e.payRate), hours = a.reduce((t, r) => t + num(r.hours), 0), ot = a.reduce((t, r) => t + num(r.overtimeHours), 0), allowances = S.round(e.payBasis === 'MONTHLY' ? (num(e.monthlyAllowance) * payableDays) / dim : num(e.monthlyAllowance)), bonus = num(old?.bonus), deductions = num(old?.deductions);
      const p = S.payslip({ basis: e.payBasis as 'MONTHLY', rate, daysInMonth: dim, payableDays, hours, overtimeHours: ot, overtimeRate: num(e.overtimeRate), allowances, bonus, deductions, advanceOutstanding: num(adv._sum.amount) - num(adv._sum.recovered), maxAdvanceRecoveryPct: cap });
      const data = { basis: e.payBasis, rate, payableDays, hours, allowances, ...p };
      await this.db.tx.payslip.upsert({ where: { tenantId_employeeId_month: key }, create: { ...key, farmId: e.farmId, ...data }, update: data });
    }
    return this.payslips(ctx, x);
  }
  payslips(ctx: Ctx, q: FarmQ) { return this.db.tx.payslip.findMany({ where: { ...ctx.where('payroll:read', q.farmId), ...(q.month ? { month: q.month } : {}) }, include: { employee: { select: { name: true, code: true, position: true } }, farm: { select: { name: true } } }, orderBy: [{ month: 'desc' }, { createdAt: 'asc' }], take: 500 }); }
  private async slip(ctx: Ctx, sid: string) { await this.db.tx.$queryRaw`select id from "Payslip" where id = ${sid}::uuid for update`; const s = await this.db.tx.payslip.findUnique({ where: { id: sid }, include: { employee: true } }); if (!s) throw notFound(); ctx.need('payroll:write', s.farmId); return s; }
  async adjust(ctx: Ctx, sid: string, x: z.infer<typeof Adjust>) {
    const s = await this.slip(ctx, sid); if (s.status !== 'DRAFT') throw new AppError('PAYROLL_LOCKED', 409);
    await this.db.tx.payslip.update({ where: { id: sid }, data: x }); await this.books.audit(ctx, 'ADJUST', 'payslip', sid, { bonus: s.bonus, deductions: s.deductions }, x);
    return this.runPayroll(ctx, { farmId: s.farmId, month: s.month });
  }
  async approveSlip(ctx: Ctx, sid: string) {
    const s = await this.slip(ctx, sid); if (s.status !== 'DRAFT') throw new AppError('ALREADY_DECIDED', 409);
    let left = num(s.advanceRecovery);
    for (const a of await this.db.tx.employeeAdvance.findMany({ where: { employeeId: s.employeeId }, orderBy: { date: 'asc' } })) { const due = num(a.amount) - num(a.recovered); const take = Math.min(due, left); if (take > 0) { await this.db.tx.employeeAdvance.update({ where: { id: a.id }, data: { recovered: { increment: take } } }); left = S.round(left - take); } }
    if (left > 0) throw new AppError('RECALCULATE_FIRST', 409);
    const end = new Date(Date.UTC(+s.month.slice(0, 4), +s.month.slice(5), 0)); const dt = iso(end) > todayIn() ? todayIn() : iso(end);
    // The expense is the full earned pay; an advance was already paid in cash earlier.
    await this.books.money(ctx, { farmId: s.farmId, type: 'EXPENSE', category: 'SALARY', amount: num(s.netPay) + num(s.advanceRecovery), date: dt, refType: 'PAYSLIP', refId: s.id, description: `${s.employee.name} ${s.month}` });
    await this.books.audit(ctx, 'APPROVE', 'payslip', sid); return this.db.tx.payslip.update({ where: { id: sid }, data: { status: num(s.netPay) ? 'APPROVED' : 'PAID', approvedById: ctx.userId } });
  }
  async paySlip(ctx: Ctx, sid: string, x: z.infer<typeof Pay>) {
    const s = await this.slip(ctx, sid); if (!['APPROVED', 'PART_PAID'].includes(s.status)) throw new AppError('STATUS_NOT_ALLOWED', 409);
    const paid = S.round(num(s.paidAmount) + x.amount); if (!x.amount || paid > num(s.netPay)) throw new AppError('OVER_PAYMENT', 409, { due: S.round(num(s.netPay) - num(s.paidAmount)) });
    await this.db.tx.payment.create({ data: { tenantId: ctx.tenantId, farmId: s.farmId, direction: 'OUT', payslipId: sid, ...x, date: day(x.date), userId: ctx.userId } });
    return this.db.tx.payslip.update({ where: { id: sid }, data: { paidAmount: paid, status: paid === num(s.netPay) ? 'PAID' : 'PART_PAID' } });
  }

  async tasks(ctx: Ctx, q: FarmQ) {
    const w = ctx.where('task:read', q.farmId); const today = day(todayIn()); const me = await this.me(ctx);
    const onlyMine = q.mine || !ctx.can('task:write', q.farmId); const s = q.status ?? 'TODAY';
    const when = s === 'TODAY' ? { dueDate: today, status: { not: 'CANCELLED' } } : s === 'OVERDUE' ? { dueDate: { lt: today }, status: 'PENDING' } : s === 'UPCOMING' ? { dueDate: { gt: today }, status: 'PENDING' } : s === 'DONE' ? { status: { in: ['DONE', 'AWAITING_APPROVAL'] } } : { status: 'PENDING' };
    // Workers see their own work plus work that nobody has been given yet.
    return this.db.tx.task.findMany({ where: { ...w, ...when, ...(q.batchId ? { batchId: q.batchId } : {}), ...(onlyMine ? { OR: [{ employeeId: me?.id ?? '00000000-0000-0000-0000-000000000000' }, ...(q.mine ? [] : [{ employeeId: null }])] } : {}) }, include: { batch: { select: { code: true } }, shed: { select: { name: true } }, farm: { select: { name: true } }, employee: { select: { name: true } } }, orderBy: s === 'DONE' ? { completedAt: 'desc' } : [{ priority: 'asc' }, { dueDate: 'asc' }], take: 300 });
  }
  async addTask(ctx: Ctx, x: z.infer<typeof NewTask>) {
    ctx.need('task:write', x.farmId);
    if (x.batchId && (await this.db.tx.batch.findUnique({ where: { id: x.batchId } }))?.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM');
    if (x.employeeId && (await this.db.tx.employee.findUnique({ where: { id: x.employeeId } }))?.farmId !== x.farmId) throw new AppError('DIFFERENT_FARM');
    const t = await this.db.tx.task.create({ data: { tenantId: ctx.tenantId, createdById: ctx.userId, ...x, dueDate: day(x.dueDate), checklist: x.checklist?.map((text) => ({ text, done: false })) } });
    await this.tellAssignee(ctx, t); return t;
  }
  private async tellAssignee(ctx: Ctx, t: any) {
    if (!t.employeeId) return; const e = await this.db.tx.employee.findUnique({ where: { id: t.employeeId } });
    if (e?.userId) await this.books.notify(ctx.tenantId, [e.userId], { titleKey: 'n.taskAssigned', params: { task: t.title, taskKey: t.titleKey }, farmId: t.farmId, link: '/app/tasks', dedupeKey: `task:${t.id}:${t.employeeId}` });
  }
  async act(ctx: Ctx, tid: string, x: z.infer<typeof TaskAct>) {
    const t = await this.db.tx.task.findUnique({ where: { id: tid } }); if (!t) throw notFound();
    ctx.need('task:read', t.farmId); const boss = ctx.can('task:write', t.farmId); const me = await this.me(ctx);
    if (!boss && (x.action !== 'COMPLETE' || (t.employeeId && t.employeeId !== me?.id))) throw new AppError('FORBIDDEN', 403);
    const from: Record<string, string[]> = { COMPLETE: ['PENDING'], APPROVE: ['AWAITING_APPROVAL'], REJECT: ['AWAITING_APPROVAL'], CANCEL: ['PENDING'], ASSIGN: ['PENDING'], REOPEN: ['DONE', 'CANCELLED'] };
    if (!from[x.action].includes(t.status)) throw new AppError('STATUS_NOT_ALLOWED', 409, { from: t.status });
    if (x.action === 'ASSIGN' && x.employeeId && (await this.db.tx.employee.findUnique({ where: { id: x.employeeId } }))?.farmId !== t.farmId) throw new AppError('DIFFERENT_FARM');
    const done = { completedAt: new Date(), completedById: ctx.userId, remarks: x.remarks, employeeId: t.employeeId ?? me?.id };
    const data: any = { COMPLETE: { ...done, status: t.requiresApproval && !boss ? 'AWAITING_APPROVAL' : 'DONE', ...(x.checklist ? { checklist: x.checklist } : {}) }, APPROVE: { status: 'DONE', approvedById: ctx.userId }, REJECT: { status: 'PENDING', remarks: x.remarks, completedAt: null }, CANCEL: { status: 'CANCELLED', remarks: x.remarks }, ASSIGN: { employeeId: x.employeeId }, REOPEN: { status: 'PENDING', completedAt: null } }[x.action];
    const out = await this.db.tx.task.update({ where: { id: tid }, data }); if (x.action === 'ASSIGN') await this.tellAssignee(ctx, out);
    await this.books.audit(ctx, x.action, 'task', tid, { status: t.status }, { status: out.status }); return out;
  }
  async dashboard(ctx: Ctx, q: FarmQ) {
    const w = ctx.where('employee:read', q.farmId); const today = day(todayIn());
    const staff = await this.db.tx.employee.count({ where: { ...w, status: { not: 'LEFT' } } }); const a = await this.db.tx.attendance.findMany({ where: { ...w, date: today }, select: { status: true } });
    const c = (...s: string[]) => a.filter((x) => s.includes(x.status)).length;
    const pending = await this.db.tx.task.groupBy({ by: ['employeeId'], where: { ...w, status: 'PENDING', dueDate: { lte: today }, employeeId: { not: null } }, _count: true });
    const names = await this.db.tx.employee.findMany({ where: { id: { in: pending.map((p) => p.employeeId!) } }, select: { id: true, name: true } });
    const done = await this.db.tx.task.count({ where: { ...w, status: 'DONE', completedAt: { gte: today } } });
    return { total: staff, present: c('PRESENT', 'HALF_DAY'), absent: c('ABSENT'), onLeave: c('ON_LEAVE'), notMarked: Math.max(0, staff - a.length), tasksDoneToday: done, pendingBy: pending.map((p) => ({ employeeId: p.employeeId, name: names.find((x) => x.id === p.employeeId)?.name, count: p._count })), payrollDue: ctx.can('payroll:read', q.farmId) ? num((await this.db.tx.payslip.findMany({ where: { ...ctx.where('payroll:read', q.farmId), status: { in: ['APPROVED', 'PART_PAID'] } } })).reduce((t, s) => t + num(s.netPay) - num(s.paidAmount), 0)) : null };
  }
  async link(ctx: Ctx, eid: string, userId: string | null) {
    const e = await this.db.tx.employee.findUnique({ where: { id: eid } }); if (!e) throw notFound(); ctx.need('admin:write', null);
    if (userId && !(await this.db.tx.membership.findFirst({ where: { userId } }))) throw notFound('USER_NOT_FOUND');
    await this.books.audit(ctx, 'LINK_USER', 'employee', eid, { userId: e.userId }, { userId }); await this.db.tx.employee.update({ where: { id: eid }, data: { userId } }); return { ok: true };
  }
}
@ApiTags('workforce') @ApiBearerAuth() @Controller()
export class WorkforceController {
  constructor(private s: WorkforceService) {}
  @Get('workforce/dashboard') dash(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.dashboard(c, q); }
  @Get('attendance') attendance(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.attendance(c, q); }
  @Get('attendance/month') month(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.month(c, q); }
  @Get('attendance/mine') mine(@Me() c: Ctx) { return this.s.mine(c); }
  @Post('attendance') mark(@Me() c: Ctx, @ZBody(Mark) b: z.infer<typeof Mark>) { return this.s.mark(c, b); }
  @Post('attendance/check') check(@Me() c: Ctx, @ZBody(Check) b: z.infer<typeof Check>) { return this.s.check(c, b); }
  @Get('leaves') leaves(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.leaves(c, q); }
  @Post('leaves') leave(@Me() c: Ctx, @ZBody(Leave) b: z.infer<typeof Leave>) { return this.s.requestLeave(c, b); }
  @Post('leaves/:id/decision') decide(@Me() c: Ctx, @Param('id') i: string, @ZBody(Decide) b: z.infer<typeof Decide>) { return this.s.decideLeave(c, i, b); }
  @Get('payslips') slips(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.payslips(c, q); }
  @Post('payroll/run') run(@Me() c: Ctx, @ZBody(Run) b: z.infer<typeof Run>) { return this.s.runPayroll(c, b); }
  @Post('payslips/:id/adjust') adjust(@Me() c: Ctx, @Param('id') i: string, @ZBody(Adjust) b: z.infer<typeof Adjust>) { return this.s.adjust(c, i, b); }
  @Post('payslips/:id/approve') approve(@Me() c: Ctx, @Param('id') i: string) { return this.s.approveSlip(c, i); }
  @Post('payslips/:id/pay') pay(@Me() c: Ctx, @Param('id') i: string, @ZBody(Pay) b: z.infer<typeof Pay>) { return this.s.paySlip(c, i, b); }
  @Get('tasks') tasks(@Me() c: Ctx, @ZQuery(FarmQuery) q: FarmQ) { return this.s.tasks(c, q); }
  @Post('tasks') add(@Me() c: Ctx, @ZBody(NewTask) b: z.infer<typeof NewTask>) { return this.s.addTask(c, b); }
  @Post('tasks/:id/act') act(@Me() c: Ctx, @Param('id') i: string, @ZBody(TaskAct) b: z.infer<typeof TaskAct>) { return this.s.act(c, i, b); }
  @Post('employees/:id/link') link(@Me() c: Ctx, @Param('id') i: string, @ZBody(z.object({ userId: id.nullable() })) b: { userId: string | null }) { return this.s.link(c, i, b.userId); }
}
