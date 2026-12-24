import { Body, Catch, HttpException, Injectable, Logger, Query, StreamableFile, type ArgumentsHost, type CallHandler, type CanActivate, type ExceptionFilter, type ExecutionContext, type NestInterceptor, type PipeTransform } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBody } from '@nestjs/swagger';
import prismaPkg from '@prisma/client';
import { jwtVerify } from 'jose';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { z } from 'zod';
import type { Role } from '@ps/shared';
import { config } from './config.js';
import { Ctx } from './context.js';
import { Db } from './db.js';
import { AppError } from './errors.js';
import { metrics } from './metrics.js';

export class ZodPipe implements PipeTransform {
  constructor(private schema: z.ZodType) {}
  transform(v: unknown) { return parse(this.schema, v ?? {}); }
}
export function parse<S extends z.ZodType>(schema: S, v: unknown): z.infer<S> {
  const r = schema.safeParse(v);
  if (!r.success) throw new AppError('VALIDATION', 422, r.error.issues.map((i) => ({ field: i.path.join('.'), code: /^[A-Z_]+$/.test(i.message) ? i.message : 'INVALID_VALUE' })));
  return r.data;
}
/** Validates the body and documents it in OpenAPI from the same schema. */
export const ZBody = (schema: z.ZodType): ParameterDecorator => (target, key, index) => {
  Body(new ZodPipe(schema))(target, key, index);
  const d = Object.getOwnPropertyDescriptor(target, key as string);
  if (d) ApiBody({ schema: z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', target: 'openapi-3.0' }) as never })(target, key as string, d);
};
export const ZQuery = (schema: z.ZodType): ParameterDecorator => Query(new ZodPipe(schema));

@Injectable()
export class AuthGuard implements CanActivate {
  private key = new TextEncoder().encode(config.jwtSecret);
  constructor(private reflector: Reflector, private db: Db) {}
  async canActivate(c: ExecutionContext) {
    if (this.reflector.getAllAndOverride('public', [c.getHandler(), c.getClass()])) return true;
    const req = c.switchToHttp().getRequest();
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new AppError('UNAUTHENTICATED', 401);
    let p;
    try { p = (await jwtVerify(token, this.key, { algorithms: ['HS256'], audience: 'poultrysaathi' })).payload; } catch { throw new AppError('UNAUTHENTICATED', 401); }
    // Read on every request, so a removed role or a closed session takes effect immediately.
    const s = await this.db.system(() => this.db.tx.session.findFirst({ where: { id: String(p.sid), revokedAt: null, expiresAt: { gt: new Date() } }, include: { user: { include: { memberships: { where: { active: true, tenantId: String(p.tid) } } } } } }));
    if (!s || s.tenantId !== p.tid) throw new AppError('UNAUTHENTICATED', 401);
    req.ctx = new Ctx(s.userId, s.tenantId, s.id, s.user.memberships.map((m) => ({ role: m.role as Role, farmId: m.farmId })), s.user.name, s.user.isSuperAdmin);
    return true;
  }
}

/** One transaction per request, tenant isolation, idempotent retries, and plain-number JSON. */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private reflector: Reflector, private db: Db) {}
  intercept(c: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = c.switchToHttp().getRequest(); const ctx: Ctx | undefined = req.ctx;
    const run = async () => plain(await lastValueFrom(next.handle(), { defaultValue: null }));
    if (!ctx || this.reflector.getAllAndOverride('noTx', [c.getHandler(), c.getClass()])) return from(run());
    const key = req.method === 'POST' ? (req.headers['x-client-id'] as string | undefined)?.slice(0, 100) : undefined;
    if (!key) return from(this.db.tenant(ctx.tenantId, run));
    const route = `${req.method} ${req.path}`; const where = { tenantId_key: { tenantId: ctx.tenantId, key } };
    const replay = async () => {
      const hit = await this.db.tx.idempotencyKey.findUnique({ where });
      if (!hit) return null;
      if (hit.userId !== ctx.userId || hit.route !== route) throw new AppError('CLIENT_ID_REUSED', 409);
      return { response: hit.response };
    };
    return from(this.db.tenant(ctx.tenantId, async () => {
      const hit = await replay(); if (hit) return hit.response;
      const response = (await run()) as never;
      await this.db.tx.idempotencyKey.create({ data: { tenantId: ctx.tenantId, key, userId: ctx.userId, route, response: response ?? undefined } });
      return response;
    }).catch(async (e) => {
      // Two copies of the same offline entry raced. The loser rolled back completely; return the winner's result.
      if (e?.code === 'P2002') { const hit = await this.db.tenant(ctx.tenantId, replay); if (hit) return hit.response; }
      throw e;
    }));
  }
}
export function plain(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return typeof v === 'bigint' ? Number(v) : v;
  if (prismaPkg.Prisma.Decimal.isDecimal(v)) return Number(v);
  if (v instanceof Date) return v.toISOString();
  if (Buffer.isBuffer(v) || v instanceof StreamableFile) return v;
  if (Array.isArray(v)) return v.map(plain);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private log = new Logger('Error');
  catch(e: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse(); const req = host.switchToHttp().getRequest();
    let status = 500, code = 'SERVER_ERROR', details: unknown;
    const dbText = `${e?.message ?? ''} ${JSON.stringify(e?.meta ?? {})}`;
    if (e instanceof AppError) ({ status, code, details } = e);
    else if (e instanceof HttpException) { status = e.getStatus(); code = status === 404 ? 'NOT_FOUND' : status === 413 ? 'FILE_TOO_LARGE' : 'BAD_REQUEST'; }
    else if (e?.type === 'entity.too.large') { status = 413; code = 'FILE_TOO_LARGE'; }
    else if (e?.code === 'P2002') { status = 409; code = 'DUPLICATE'; }
    else if (e?.code === 'P2003') { status = 400; code = 'INVALID_REFERENCE'; }
    else if (e?.code === 'P2025') { status = 404; code = 'NOT_FOUND'; }
    else if (/ck_\w+/.test(dbText)) { status = 409; code = 'NOT_ENOUGH_BALANCE'; }
    else if (/invalid input syntax for type uuid|P2023/.test(dbText + e?.code)) { status = 404; code = 'NOT_FOUND'; }
    if (status >= 500) { metrics.errors.inc(); this.log.error(`${req.method} ${req.path} ${req.id ?? ''} ${e?.stack ?? e}`); }
    res.status(status).json({ code, message: code, details, requestId: req.id });
  }
}
