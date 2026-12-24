import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Controller, Delete, Get, HttpCode, Injectable, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SignJWT } from 'jose';
import { DEFAULT_CATEGORIES, LOCALES, PRO_ROLES, ROLE_PERMISSIONS, ROLES } from '@ps/shared';
import { z } from 'zod';
import { sendEmail, sendSms } from '../adapters/providers.js';
import { Books } from '../core/books.js';
import { config } from '../core/config.js';
import { Ctx, Me, NoTx, Public } from '../core/context.js';
import { Db } from '../core/db.js';
import { AppError, notFound } from '../core/errors.js';
import { ZBody } from '../core/http.js';
import { limit } from '../core/ratelimit.js';

const kdf = promisify(scrypt) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(p: string) { const s = randomBytes(16); return `scrypt$${s.toString('base64')}$${(await kdf(p.normalize('NFKC'), s, 32, COST)).toString('base64')}`; }
export async function checkPassword(p: string, stored: string) {
  const [, s, h] = stored.split('$'); const want = Buffer.from(h, 'base64');
  return timingSafeEqual(await kdf(p.normalize('NFKC'), Buffer.from(s, 'base64'), 32, COST), want);
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const DUMMY = hashPassword(randomBytes(12).toString('hex')); // equal work for unknown accounts

const password = z.string().min(8, 'PASSWORD_TOO_SHORT').max(200, 'TOO_LONG');
const phone = z.string().transform((s) => s.replace(/[\s-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '')).pipe(z.string().regex(/^\+?\d{10,15}$/, 'INVALID_PHONE'));
const mail = z.string().trim().toLowerCase().pipe(z.email('INVALID_EMAIL'));
const locale = z.enum(LOCALES);
const opt = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' || v === null ? undefined : v), s.optional());
const contact = { phone: opt(phone), email: opt(mail) };
const Register = z.object({ name: z.string().trim().min(1, 'REQUIRED').max(120), businessName: z.string().trim().max(160).nullish(), ...contact, password, locale }).refine((x) => x.phone || x.email, { message: 'PHONE_OR_EMAIL', path: ['phone'] });
const Login = z.object({ identifier: z.string().trim().min(3, 'REQUIRED').max(200), password: z.string().min(1, 'REQUIRED').max(200), locale: locale.optional() });
const Forgot = z.object({ identifier: z.string().trim().min(3, 'REQUIRED').max(200) });
const Reset = z.object({ token: z.string().min(20).max(200), password });
const Profile = z.strictObject({ name: z.string().trim().min(1).max(120), locale, uiMode: z.enum(['SIMPLE', 'PROFESSIONAL']) }).partial();
const Password = z.object({ current: z.string().max(200), password });
const Grants = z.array(z.object({ role: z.enum(ROLES), farmId: z.uuid().nullable().default(null) })).min(1, 'REQUIRED').max(50);
const NewUser = z.object({ name: z.string().trim().min(1, 'REQUIRED').max(120), ...contact, password, locale, grants: Grants }).refine((x) => x.phone || x.email, { message: 'PHONE_OR_EMAIL', path: ['phone'] });

const byIdentifier = (s: string) => { if (s.includes('@')) return { email: s.toLowerCase() }; const p = phone.safeParse(s); return p.success ? { phone: p.data } : { phone: '-' }; };

@Injectable()
export class AuthService {
  private key = new TextEncoder().encode(config.jwtSecret);
  constructor(private db: Db, private books: Books) {}

  private access(userId: string, tenantId: string, sessionId: string) {
    return new SignJWT({ tid: tenantId, sid: sessionId }).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setAudience('poultrysaathi').setIssuedAt().setExpirationTime('15m').sign(this.key);
  }
  private cookie(res: Response, value: string, maxAge = 30 * 86_400_000) {
    res.cookie('ps_refresh', value, { httpOnly: true, sameSite: 'strict', secure: config.secureCookies, path: '/api/v1/auth', maxAge });
  }
  async open(res: Response, userId: string, tenantId: string, userAgent?: string) {
    const secret = randomBytes(32).toString('base64url');
    const s = await this.db.tx.session.create({ data: { userId, tenantId, refreshHash: sha(secret), userAgent: userAgent?.slice(0, 200), expiresAt: new Date(Date.now() + 30 * 86_400_000) } });
    this.cookie(res, `${s.id}.${secret}`);
    return { accessToken: await this.access(userId, tenantId, s.id) };
  }
  async register(b: z.infer<typeof Register>, req: Request, res: Response) {
    await limit(`reg:${req.ip}`, config.loginAttemptsPerMinute);
    const passwordHash = await hashPassword(b.password);
    return this.db.system(async () => {
      const tx = this.db.tx;
      if (await tx.user.findFirst({ where: { OR: [...(b.phone ? [{ phone: b.phone }] : []), ...(b.email ? [{ email: b.email }] : [])] } })) throw new AppError('ACCOUNT_EXISTS', 409);
      const t = await tx.tenant.create({ data: { name: b.businessName || b.name, locale: b.locale } });
      const u = await tx.user.create({ data: { name: b.name, phone: b.phone, email: b.email, passwordHash, locale: b.locale } });
      await tx.membership.create({ data: { tenantId: t.id, userId: u.id, role: 'BUSINESS_OWNER' } });
      await tx.poultryCategory.createMany({ data: DEFAULT_CATEGORIES.map((c) => ({ ...c, tenantId: t.id })) });
      return this.open(res, u.id, t.id, req.headers['user-agent']);
    });
  }
  async login(b: z.infer<typeof Login>, req: Request, res: Response) {
    await limit(`login:${req.ip}:${sha(b.identifier.toLowerCase())}`, config.loginAttemptsPerMinute);
    const u = await this.db.system(() => this.db.tx.user.findFirst({ where: byIdentifier(b.identifier), include: { memberships: { where: { active: true }, orderBy: { createdAt: 'asc' } } } }));
    const good = await checkPassword(b.password, u?.passwordHash ?? (await DUMMY));
    if (u?.lockedUntil && u.lockedUntil > new Date()) throw new AppError('ACCOUNT_LOCKED', 423);
    if (!u || !good || !u.memberships.length) {
      if (u && !good) { const n = u.failedLogins + 1; await this.db.system(() => this.db.tx.user.update({ where: { id: u.id }, data: n >= 8 ? { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) } : { failedLogins: n } })); }
      throw new AppError('WRONG_LOGIN', 401);
    }
    return this.db.system(async () => {
      await this.db.tx.user.update({ where: { id: u.id }, data: { failedLogins: 0, lockedUntil: null, ...(b.locale ? { locale: b.locale } : {}) } });
      return this.open(res, u.id, u.memberships[0].tenantId, req.headers['user-agent']);
    });
  }
  async refresh(req: Request, res: Response) {
    const [id, secret] = String((req as any).cookies?.ps_refresh ?? '').split('.');
    if (!z.uuid().safeParse(id).success || !secret) throw new AppError('UNAUTHENTICATED', 401);
    const out = await this.db.system(async () => {
      await this.db.tx.$queryRaw`select id from "Session" where id = ${id}::uuid for update`;
      const s = await this.db.tx.session.findUnique({ where: { id } });
      if (!s || s.revokedAt || s.expiresAt < new Date()) return null;
      const fresh = Date.now() - s.lastUsedAt.getTime() < 30_000;
      if (s.refreshHash !== sha(secret)) {
        // An old token after the grace period means the cookie was copied: close the session everywhere.
        if (!fresh) await this.db.tx.session.update({ where: { id }, data: { revokedAt: new Date() } });
        return null;
      }
      const next = randomBytes(32).toString('base64url');
      await this.db.tx.session.update({ where: { id }, data: { refreshHash: sha(next), lastUsedAt: new Date() } });
      this.cookie(res, `${id}.${next}`);
      return { accessToken: await this.access(s.userId, s.tenantId, id) };
    });
    if (!out) throw new AppError('UNAUTHENTICATED', 401);
    return out;
  }
  async logout(req: Request, res: Response) {
    const [id, secret] = String((req as any).cookies?.ps_refresh ?? '').split('.');
    if (z.uuid().safeParse(id).success) await this.db.system(() => this.db.tx.session.updateMany({ where: { id, refreshHash: sha(secret ?? '') }, data: { revokedAt: new Date() } }));
    this.cookie(res, '', 0); return { ok: true };
  }
  async forgot(identifier: string, req: Request) {
    await limit(`forgot:${req.ip}`, 5);
    const u = await this.db.system(() => this.db.tx.user.findFirst({ where: byIdentifier(identifier) }));
    if (u) {
      const token = randomBytes(32).toString('base64url');
      await this.db.system(() => this.db.tx.passwordReset.create({ data: { userId: u.id, tokenHash: sha(token), expiresAt: new Date(Date.now() + 30 * 60_000) } }));
      const m = { subject: 'PoultrySaathi password reset', text: 'Open this link within 30 minutes to set a new password.', link: `${config.publicUrl}/reset?token=${token}` };
      void (u.email ? sendEmail({ to: u.email, ...m }) : sendSms({ to: u.phone!, ...m })).catch(() => undefined);
    }
    return { ok: true }; // same answer whether or not the account exists
  }
  async reset(b: z.infer<typeof Reset>) {
    const passwordHash = await hashPassword(b.password);
    return this.db.system(async () => {
      const r = await this.db.tx.passwordReset.findUnique({ where: { tokenHash: sha(b.token) } });
      if (!r || r.usedAt || r.expiresAt < new Date()) throw new AppError('RESET_LINK_EXPIRED', 400);
      await this.db.tx.passwordReset.updateMany({ where: { userId: r.userId, usedAt: null }, data: { usedAt: new Date() } });
      await this.db.tx.user.update({ where: { id: r.userId }, data: { passwordHash, failedLogins: 0, lockedUntil: null } });
      await this.db.tx.session.updateMany({ where: { userId: r.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      return { ok: true };
    });
  }
  async me(ctx: Ctx) {
    const u = await this.db.tx.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    const t = await this.db.tx.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const employee = await this.db.tx.employee.findFirst({ where: { userId: ctx.userId }, select: { id: true, farmId: true, name: true } });
    return { id: u.id, name: u.name, email: u.email, phone: u.phone, locale: u.locale, uiMode: u.uiMode, isSuperAdmin: u.isSuperAdmin, tenant: { id: t.id, name: t.name, currency: t.currency, timezone: t.timezone, settings: t.settings, isDemo: t.isDemo }, grants: ctx.grants, permissions: [...new Set(ctx.grants.flatMap((g) => ROLE_PERMISSIONS[g.role]))], canUsePro: ctx.roles.some((r) => PRO_ROLES.includes(r)), employee };
  }
  async saveGrants(ctx: Ctx, userId: string, grants: z.infer<typeof Grants>) {
    await this.db.tx.membership.deleteMany({ where: { userId } });
    await this.db.tx.membership.createMany({ data: grants.map((g) => ({ tenantId: ctx.tenantId, userId, role: g.role, farmId: g.farmId })) });
    if (!(await this.db.tx.membership.count({ where: { role: 'BUSINESS_OWNER', active: true, farmId: null } }))) throw new AppError('LAST_OWNER', 409);
  }
}

@ApiTags('auth') @Controller('auth') @Public() @NoTx()
export class AuthController {
  constructor(private s: AuthService) {}
  @Post('register') register(@ZBody(Register) b: z.infer<typeof Register>, @Req() q: Request, @Res({ passthrough: true }) r: Response) { return this.s.register(b, q, r); }
  @Post('login') @HttpCode(200) login(@ZBody(Login) b: z.infer<typeof Login>, @Req() q: Request, @Res({ passthrough: true }) r: Response) { return this.s.login(b, q, r); }
  @Post('refresh') @HttpCode(200) refresh(@Req() q: Request, @Res({ passthrough: true }) r: Response) { return this.s.refresh(q, r); }
  @Post('logout') @HttpCode(200) logout(@Req() q: Request, @Res({ passthrough: true }) r: Response) { return this.s.logout(q, r); }
  @Post('forgot') @HttpCode(200) forgot(@ZBody(Forgot) b: z.infer<typeof Forgot>, @Req() q: Request) { return this.s.forgot(b.identifier, q); }
  @Post('reset') @HttpCode(200) reset(@ZBody(Reset) b: z.infer<typeof Reset>) { return this.s.reset(b); }
}

const TenantSettings = z.strictObject({ name: z.string().trim().min(1).max(160), currency: z.string().length(3), timezone: z.string().max(60).refine((t) => { try { new Intl.DateTimeFormat('en', { timeZone: t }); return true; } catch { return false; } }, 'INVALID_VALUE'), settings: z.strictObject({ channels: z.array(z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP'])), defaultTaxRate: z.number().min(0).max(100), maxAdvanceRecoveryPct: z.number().min(0).max(100), gstin: z.string().max(20), invoicePrefix: z.string().regex(/^[A-Z]{1,5}$/, 'INVALID_VALUE') }).partial() }).partial();

@ApiTags('account') @ApiBearerAuth() @Controller()
export class AccountController {
  constructor(private s: AuthService, private db: Db, private books: Books) {}
  @Get('me') me(@Me() c: Ctx) { return this.s.me(c); }
  @Patch('me') async patch(@Me() c: Ctx, @ZBody(Profile) b: z.infer<typeof Profile>) {
    if (b.uiMode === 'PROFESSIONAL' && !c.roles.some((r) => PRO_ROLES.includes(r))) throw new AppError('FORBIDDEN', 403);
    await this.db.tx.user.update({ where: { id: c.userId }, data: b }); return this.s.me(c);
  }
  @Post('me/password') async password(@Me() c: Ctx, @ZBody(Password) b: z.infer<typeof Password>) {
    const u = await this.db.tx.user.findUniqueOrThrow({ where: { id: c.userId } });
    if (!(await checkPassword(b.current, u.passwordHash))) throw new AppError('WRONG_PASSWORD', 400);
    await this.db.tx.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(b.password) } });
    await this.db.tx.session.updateMany({ where: { userId: u.id, id: { not: c.sessionId }, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  }
  @Get('me/sessions') sessions(@Me() c: Ctx) { return this.db.tx.session.findMany({ where: { userId: c.userId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, userAgent: true, createdAt: true, lastUsedAt: true }, orderBy: { lastUsedAt: 'desc' } }); }
  @Delete('me/sessions/:id') async close(@Me() c: Ctx, @Param('id') id: string) { await this.db.tx.session.updateMany({ where: { id, userId: c.userId }, data: { revokedAt: new Date() } }); return { ok: true }; }

  @Patch('tenant') async tenant(@Me() c: Ctx, @ZBody(TenantSettings) b: z.infer<typeof TenantSettings>) {
    c.need('admin:write', null);
    const t = await this.db.tx.tenant.findUniqueOrThrow({ where: { id: c.tenantId } });
    const { settings, ...rest } = b;
    await this.db.tx.tenant.update({ where: { id: c.tenantId }, data: { ...rest, ...(settings ? { settings: { ...(t.settings as object), ...settings } } : {}) } });
    await this.books.audit(c, 'UPDATE', 'Tenant', c.tenantId, t, b); return this.s.me(c);
  }
  @Get('users') async users(@Me() c: Ctx) {
    c.need('admin:read', null);
    const m = await this.db.tx.membership.findMany({ include: { user: { select: { id: true, name: true, phone: true, email: true, locale: true } }, farm: { select: { name: true } } } });
    const by = new Map<string, any>();
    for (const x of m) { const u = by.get(x.userId) ?? { ...x.user, active: x.active, grants: [] }; u.grants.push({ role: x.role, farmId: x.farmId, farmName: x.farm?.name ?? null }); by.set(x.userId, u); }
    return [...by.values()];
  }
  @Post('users') async addUser(@Me() c: Ctx, @ZBody(NewUser) b: z.infer<typeof NewUser>) {
    c.need('admin:write', null);
    const { grants, password: pw, ...u } = b;
    const user = await this.db.tx.user.create({ data: { ...u, passwordHash: await hashPassword(pw) } });
    await this.s.saveGrants(c, user.id, grants); await this.books.audit(c, 'CREATE', 'User', user.id, null, { name: b.name, grants });
    return { id: user.id };
  }
  @Patch('users/:id') async grants(@Me() c: Ctx, @Param('id') id: string, @ZBody(z.object({ grants: Grants, active: z.boolean().optional() })) b: { grants: z.infer<typeof Grants>; active?: boolean }) {
    c.need('admin:write', null);
    const before = await this.db.tx.membership.findMany({ where: { userId: id } }); if (!before.length) throw notFound('USER_NOT_FOUND');
    await this.s.saveGrants(c, id, b.grants);
    if (b.active === false) { if (id === c.userId) throw new AppError('LAST_OWNER', 409); await this.db.tx.membership.updateMany({ where: { userId: id }, data: { active: false } }); }
    await this.books.audit(c, 'UPDATE', 'User', id, before, b); return { ok: true };
  }
  @Get('audit') audit(@Me() c: Ctx) { c.need('admin:read', null); return this.db.tx.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }); }
}

@ApiTags('platform') @ApiBearerAuth() @Controller('platform') @NoTx()
export class PlatformController {
  constructor(private db: Db) {}
  /** Platform administrators see businesses and their size, never their records. */
  @Get('tenants') tenants(@Me() c: Ctx) {
    if (!c.isSuperAdmin) throw new AppError('FORBIDDEN', 403);
    return this.db.system(async () => { const out = []; for (const t of await this.db.tx.tenant.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })) out.push({ id: t.id, name: t.name, createdAt: t.createdAt, isDemo: t.isDemo, farms: await this.db.tx.farm.count({ where: { tenantId: t.id } }), users: await this.db.tx.membership.count({ where: { tenantId: t.id } }) }); return out; });
  }
}
