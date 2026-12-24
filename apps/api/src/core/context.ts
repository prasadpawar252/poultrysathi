import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import { ROLE_PERMISSIONS, type Permission, type Role } from '@ps/shared';
import { AppError } from './errors.js';

export interface Grant { role: Role; farmId: string | null }

/** Who is calling, for which business, and what they may do on which farm. */
export class Ctx {
  constructor(readonly userId: string, readonly tenantId: string, readonly sessionId: string, readonly grants: Grant[], readonly userName: string, readonly isSuperAdmin = false) {}
  can(p: Permission, farmId?: string | null): boolean {
    return this.grants.some((g) => ROLE_PERMISSIONS[g.role]?.includes(p) && (g.farmId === null || farmId === undefined || g.farmId === farmId));
  }
  /** farmId undefined: any farm is enough (shared lists). null: business-wide right is needed. */
  need(p: Permission, farmId?: string | null) { if (!this.can(p, farmId)) throw new AppError('FORBIDDEN', 403); }
  /** null means every farm. */
  farms(p: Permission): string[] | null {
    const g = this.grants.filter((x) => ROLE_PERMISSIONS[x.role]?.includes(p));
    if (!g.length) throw new AppError('FORBIDDEN', 403);
    return g.some((x) => x.farmId === null) ? null : [...new Set(g.map((x) => x.farmId as string))];
  }
  /** Prisma filter for rows with a farmId, optionally narrowed to one requested farm. */
  where(p: Permission, farmId?: string): { farmId?: string | { in: string[] } } {
    if (farmId) { this.need(p, farmId); return { farmId }; }
    const f = this.farms(p);
    return f ? { farmId: { in: f } } : {};
  }
  get roles() { return [...new Set(this.grants.map((g) => g.role))]; }
}
export const Me = createParamDecorator((_: unknown, c: ExecutionContext): Ctx => c.switchToHttp().getRequest().ctx);
export const Public = () => SetMetadata('public', true);
/** The handler opens its own transactions (sign-in, or work that calls slow outside services). */
export const NoTx = () => SetMetadata('noTx', true);
