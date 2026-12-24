import { Controller, Get, Injectable, Param, Patch, Post, Body } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { classificationError, isoDate, resourceSchema, RESOURCES, type Resource } from '@ps/shared';
import { z } from 'zod';
import { Books } from '../core/books.js';
import { Ctx, Me } from '../core/context.js';
import { Db, day, iso, num } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { parse, ZQuery } from '../core/http.js';

const ListQuery = z.object({ q: z.string().max(100).optional(), farmId: z.uuid().optional(), page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(200).default(50), all: z.string().optional(), filter: z.string().max(60).optional(), value: z.string().max(100).optional() });
type ListQ = z.infer<typeof ListQuery>;

@Injectable()
export class ResourceService {
  constructor(private db: Db, private books: Books) {}
  private get(key: string): Resource { const r = Object.hasOwn(RESOURCES, key) ? RESOURCES[key] : null; if (!r) throw notFound(); return r; }
  private table(r: Resource): any { return (this.db.tx as any)[r.model]; }
  private scope(ctx: Ctx, r: Resource, farmId?: string) {
    if (r.farm === 'none') { ctx.need(`${r.module}:read`); return {}; }
    const w = ctx.where(`${r.module}:read`, farmId);
    if (!w.farmId) return {};
    const ids = typeof w.farmId === 'string' ? [w.farmId] : w.farmId.in;
    return r.farm === 'self' ? { id: { in: ids } } : r.farm === 'optional' ? { OR: [{ farmId: null }, { farmId: { in: ids } }] } : { farmId: { in: ids } };
  }
  /** Only declared fields leave the server, so for example an employee's pay never appears in the employee list. */
  private async present(r: Resource, rows: any[]) {
    const labels: Record<string, Record<string, string>> = {};
    for (const f of r.fields.filter((x) => x.type === 'ref')) {
      const ids = [...new Set(rows.map((x) => x[f.name]).filter(Boolean))]; if (!ids.length) continue;
      const t = RESOURCES[f.ref!]; const title = t.key === 'batches' ? 'code' : t.title;
      labels[f.name] = Object.fromEntries((await this.table(t).findMany({ where: { id: { in: ids } }, select: { id: true, [title]: true } })).map((x: any) => [x.id, x[title]]));
    }
    return rows.map((x) => ({ id: x.id, createdAt: x.createdAt, ...Object.fromEntries(r.fields.map((f) => [f.name, f.type === 'date' && x[f.name] ? iso(x[f.name]) : x[f.name]])), _labels: Object.fromEntries(Object.entries(labels).map(([k, m]) => [k, m[x[k]] ?? null])) }));
  }
  async list(ctx: Ctx, key: string, q: ListQ) {
    const r = this.get(key); const and: object[] = [this.scope(ctx, r, q.farmId)];
    if (q.q && r.search.length) and.push({ OR: r.search.map((s) => ({ [s]: { contains: q.q, mode: 'insensitive' } })) });
    if (r.archive && !q.all) and.push({ status: { not: r.archive } });
    const f = q.filter && r.fields.find((x) => x.name === q.filter);
    if (f && q.value !== undefined) and.push({ [f.name]: f.type === 'bool' ? q.value === 'true' : f.type === 'date' ? day(parse(isoDate, q.value)) : f.type === 'int' ? Number(q.value) : q.value });
    const where = { AND: and };
    const rows = await this.table(r).findMany({ where, orderBy: r.order ? { [r.order]: r.order === 'ageDays' ? 'asc' : 'desc' } : { createdAt: 'asc' }, take: q.size, skip: (q.page - 1) * q.size });
    return { total: await this.table(r).count({ where }), rows: await this.present(r, rows) };
  }
  async one(ctx: Ctx, key: string, id: string) {
    const r = this.get(key); const row = await this.table(r).findFirst({ where: { AND: [{ id }, this.scope(ctx, r)] } });
    if (!row) throw notFound(); return (await this.present(r, [row]))[0];
  }
  private async prepare(ctx: Ctx, r: Resource, body: unknown, current: any | null) {
    const data: any = parse(resourceSchema(r, !!current), body);
    for (const f of r.fields) {
      if (f.type === 'date' && data[f.name]) data[f.name] = day(data[f.name]);
      // A blank value for a column with a default must fall back to the default, not to NULL.
      if (data[f.name] === null && (f.default !== undefined || f.type === 'enum' || f.type === 'bool' || f.name === 'overtimeRate' || f.name === 'monthlyAllowance')) { if (f.default !== undefined) data[f.name] = f.default; else delete data[f.name]; }
    }
    const next = { ...current, ...data };
    // Whoever is with the birds may report that they look sick, even without access to health records.
    if (!current && r.addWith && ctx.can(`${r.addWith}:write`, next.farmId ?? null)) { /* allowed */ }
    else if (r.farm === 'required' || r.farm === 'optional') { ctx.need(`${r.module}:write`, next.farmId ?? null); if (current) ctx.need(`${r.module}:write`, current.farmId ?? null); }
    else if (r.farm === 'self') ctx.need(`${r.module}:write`, current?.id ?? null);
    else ctx.need(`${r.module}:write`);
    for (const f of r.fields.filter((x) => x.type === 'ref' && data[x.name])) {
      const t = RESOURCES[f.ref!]; const row = await this.table(t).findUnique({ where: { id: data[f.name] } });
      if (!row) throw new AppError('INVALID_REFERENCE', 400, { field: f.name });
      if (t.farm === 'required' && next.farmId && row.farmId !== next.farmId) throw new AppError('DIFFERENT_FARM', 400, { field: f.name });
    }
    if (r.key === 'categories') { const e = classificationError({ purpose: next.purpose, sex: next.defaultSex ?? 'MIXED', eggShellColour: next.eggShellColour }); if (e) throw new AppError(e, 422); }
    if (r.key === 'employees' && next.managerId && next.managerId === current?.id) throw new AppError('INVALID_REFERENCE', 400);
    return data;
  }
  async create(ctx: Ctx, key: string, body: unknown) {
    const r = this.get(key); if (r.create === false) throw notFound();
    const data = await this.prepare(ctx, r, body, null); const auto = r.fields.find((x) => x.auto);
    if (auto && !data[auto.name]) data[auto.name] = await this.nextCode(ctx, r, auto.auto!);
    const row = await this.table(r).create({ data: { ...data, tenantId: ctx.tenantId } });
    if (key === 'advances') await this.db.tx.payment.create({ data: { tenantId: ctx.tenantId, farmId: row.farmId, direction: 'OUT', date: row.date, amount: num(row.amount), method: 'CASH', reference: `ADVANCE ${row.id}`, userId: ctx.userId } });
    if (key === 'health-observations') await this.books.notify(ctx.tenantId, await this.books.listeners(ctx.tenantId, row.farmId, ['BUSINESS_OWNER', 'FARM_OWNER', 'FARM_MANAGER', 'VETERINARIAN']), { titleKey: 'n.healthAlert', severity: row.vetRequired || row.severity === 'HIGH' ? 'HIGH' : 'MEDIUM', farmId: row.farmId, link: `/app/batches/${row.batchId}`, params: { signs: row.signs.slice(0, 80) }, dedupeKey: `health:${row.id}` });
    await this.books.audit(ctx, 'CREATE', r.model, row.id, null, data);
    return (await this.present(r, [row]))[0];
  }
  /** S-1, S-2, … so that nobody has to invent a code. */
  private async nextCode(ctx: Ctx, r: Resource, prefix: string) {
    await this.db.tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${ctx.tenantId + r.model}))`;
    const rows: { code: string }[] = await this.table(r).findMany({ where: { code: { startsWith: `${prefix}-` } }, select: { code: true } });
    return `${prefix}-${Math.max(0, ...rows.map((x) => Number(x.code.slice(prefix.length + 1)) || 0)) + 1}`;
  }
  async update(ctx: Ctx, key: string, id: string, body: unknown) {
    const r = this.get(key); if (r.update === false) throw notFound();
    const current = await this.table(r).findFirst({ where: { AND: [{ id }, this.scope(ctx, r)] } }); if (!current) throw notFound();
    const data = await this.prepare(ctx, r, body, current); for (const x of r.fields) if (x.auto && !data[x.name]) delete data[x.name];
    // Any edit to a health protocol withdraws its approval until a veterinarian looks again.
    if (key === 'health-programmes') Object.assign(data, { status: 'DRAFT', authorizedById: null, authorizedByName: null, authorizedAt: null });
    const row = await this.table(r).update({ where: { id }, data });
    await this.books.audit(ctx, 'UPDATE', r.model, id, Object.fromEntries(Object.keys(data).map((k) => [k, current[k]])), data);
    return (await this.present(r, [row]))[0];
  }
}

@ApiTags('master data') @ApiBearerAuth() @Controller('r')
export class ResourceController {
  constructor(private s: ResourceService) {}
  @Get(':key') list(@Me() c: Ctx, @Param('key') k: string, @ZQuery(ListQuery) q: ListQ) { return this.s.list(c, k, q); }
  @Get(':key/:id') one(@Me() c: Ctx, @Param('key') k: string, @Param('id') id: string) { return this.s.one(c, k, id); }
  @Post(':key') create(@Me() c: Ctx, @Param('key') k: string, @Body() b: unknown) { return this.s.create(c, k, b); }
  @Patch(':key/:id') update(@Me() c: Ctx, @Param('key') k: string, @Param('id') id: string, @Body() b: unknown) { return this.s.update(c, k, id, b); }
}
