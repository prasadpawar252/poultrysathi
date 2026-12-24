import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import prismaPkg from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { config } from './config.js';

export type Tx = Prisma.TransactionClient;
const { PrismaClient } = prismaPkg;

/** The time zone of the business whose request or job is running. */
const zone = new AsyncLocalStorage<string>();

/** All data access goes through `db.tx`, the transaction of the current request, which has row-level security applied. */
@Injectable()
export class Db implements OnModuleDestroy {
  readonly client = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.databaseUrl, max: Number(process.env.DB_POOL ?? 10) }) });
  private als = new AsyncLocalStorage<{ tx: Tx; after: (() => void)[] }>();

  get tx(): Tx {
    const s = this.als.getStore();
    if (!s) throw new Error('Database used outside a tenant transaction');
    return s.tx;
  }
  /** Runs `fn` once the current transaction has committed. */
  afterCommit(fn: () => void) { this.als.getStore()?.after.push(fn); }

  private async run<T>(setting: string, value: string, fn: () => Promise<T>): Promise<T> {
    const after: (() => void)[] = [];
    const out = await this.client.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config(${setting}, ${value}, true)`;
      return this.als.run({ tx, after }, fn);
    }, { timeout: 30_000, maxWait: 10_000 });
    after.forEach((f) => f());
    return out;
  }
  tenant<T>(tenantId: string, fn: () => Promise<T>) {
    return this.run('app.tenant_id', tenantId, async () => {
      const t = await this.tx.tenant.findUnique({ where: { id: tenantId }, select: { timezone: true } });
      return zone.run(t?.timezone ?? 'Asia/Kolkata', fn);
    });
  }
  /** Sign-in and scheduled jobs only: reads across tenants before a tenant is known. */
  system<T>(fn: () => Promise<T>) { return this.run('app.system', 'on', fn); }
  onModuleDestroy() { return this.client.$disconnect(); }
}

export const day = (s: string | Date) => new Date((typeof s === 'string' ? s : s.toISOString()).slice(0, 10) + 'T00:00:00.000Z');
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
/** Today's date for the business (or for the given zone). */
export const todayIn = (tz = zone.getStore() ?? 'Asia/Kolkata') => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const num = (d: unknown): number => (d == null ? 0 : Number(d));
