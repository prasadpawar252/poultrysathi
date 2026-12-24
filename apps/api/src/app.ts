import { randomUUID } from 'node:crypto';
import { ConsoleLogger, Controller, Get, Module, Res } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AccountController, AuthController, AuthService, PlatformController } from './auth/auth.js';
import { CommerceController, CommerceService } from './commerce/commerce.js';
import { Books } from './core/books.js';
import { config } from './core/config.js';
import { Public } from './core/context.js';
import { Db } from './core/db.js';
import { AuthGuard, ErrorFilter, TenantInterceptor } from './core/http.js';
import { metrics } from './core/metrics.js';
import { connectRedis, limit } from './core/ratelimit.js';
import { HatcheryController, HatcheryService } from './hatchery/hatchery.js';
import { AdvisorController, AdvisorService } from './insight/advisor.js';
import { AutomationService } from './insight/automation.js';
import { InsightController, InsightService } from './insight/insight.js';
import { ReportController, ReportService } from './insight/reports.js';
import { InventoryController, InventoryService } from './inventory/inventory.js';
import { PoultryController, PoultryService } from './poultry/poultry.js';
import { ResourceController, ResourceService } from './resources/resources.js';
import { WorkforceController, WorkforceService } from './workforce/workforce.js';

@Controller('health') @Public()
class HealthController {
  constructor(private db: Db) {}
  @Get('live') live() { return { ok: true }; }
  @Get('ready') async ready(@Res({ passthrough: true }) res: Response) { try { await this.db.client.$queryRaw`select 1`; return { ok: true }; } catch { res.status(503); return { ok: false }; } }
}
@Module({ providers: [Db, Books, AutomationService], exports: [Db, Books, AutomationService] })
export class CoreModule {}

@Module({
  imports: [CoreModule],
  controllers: [HealthController, AuthController, AccountController, PlatformController, ResourceController, PoultryController, WorkforceController, InventoryController, HatcheryController, CommerceController, InsightController, AdvisorController, ReportController],
  providers: [AuthService, ResourceService, PoultryService, WorkforceService, InventoryService, HatcheryService, CommerceService, InsightService, AdvisorService, ReportService, { provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_INTERCEPTOR, useClass: TenantInterceptor }, { provide: APP_FILTER, useClass: ErrorFilter }],
})
export class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: new ConsoleLogger({ json: config.prod, logLevels: ['warn', 'error'] }), bodyParser: false });
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.useBodyParser('json', { limit: '1mb' }); app.use(helmet()); app.use(cookieParser()); connectRedis();
  app.use((req: Request & { id?: string }, res: Response, next: NextFunction) => {
    req.id = randomUUID(); res.setHeader('x-request-id', req.id); res.setHeader('cache-control', 'no-store'); const end = metrics.http.startTimer();
    res.on('finish', () => { end({ method: req.method, route: req.route?.path ?? 'other', status: res.statusCode }); if (req.headers['x-offline-sync']) metrics.sync.inc({ result: res.statusCode < 400 ? 'ok' : String(res.statusCode) }); });
    if (req.path.includes('/health/')) return next(); limit(`ip:${req.ip}`, config.requestsPerMinute).then(() => next()).catch(() => res.status(429).json({ code: 'TOO_MANY_REQUESTS', message: 'TOO_MANY_REQUESTS' }));
  });
  app.setGlobalPrefix('api/v1'); app.enableShutdownHooks();
  if (config.apiDocs) SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('PoultrySaathi API').setDescription('Errors return { code, message, details }. Send X-Client-Id on POST for safe retries.').setVersion('1').addBearerAuth().build()), { jsonDocumentUrl: 'api/docs.json' });
  return app;
}
