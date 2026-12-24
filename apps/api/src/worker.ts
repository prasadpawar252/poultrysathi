import 'reflect-metadata';
import { createServer } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { Queue, Worker } from 'bullmq';
import { CoreModule } from './app.js';
import { config } from './core/config.js';
import { Db } from './core/db.js';
import { metrics } from './core/metrics.js';
import { AutomationService } from './insight/automation.js';

const app = await NestFactory.createApplicationContext(CoreModule, { logger: ['warn', 'error'] });
const auto = app.get(AutomationService); const db = app.get(Db); const url = new URL(config.redisUrl);
const connection = { host: url.hostname, port: Number(url.port || 6379), username: url.username || undefined, password: decodeURIComponent(url.password) || undefined, tls: url.protocol === 'rediss:' ? {} : undefined, maxRetriesPerRequest: null };
const queue = new Queue('poultrysaathi', { connection }); const opts = { attempts: 3, backoff: { type: 'exponential' as const, delay: 5000 }, removeOnComplete: 200, removeOnFail: 500 };
await queue.upsertJobScheduler('plan', { pattern: '5 * * * *' }, { name: 'plan', opts }); await queue.upsertJobScheduler('deliver', { every: 60_000 }, { name: 'deliver', opts }); await queue.upsertJobScheduler('weather', { pattern: '10 */3 * * *' }, { name: 'weather', opts });
const worker = new Worker('poultrysaathi', async (job) => {
  // One business failing must not stop the others.
  let failed = 0; for (const t of await auto.tenants()) try { if (job.name === 'plan') await db.tenant(t.id, () => auto.plan(t.id)); else if (job.name === 'deliver') await auto.deliver(t.id); else if (job.name === 'weather') await auto.weather(t.id); } catch (e) { failed++; console.error(JSON.stringify({ level: 'error', msg: 'job failed for a tenant', job: job.name, tenant: t.id, error: (e as Error).message })); }
  if (failed) throw new Error(`${job.name} failed for ${failed} tenants`);
}, { connection, concurrency: 1 });
worker.on('completed', (j) => metrics.jobs.inc({ job: j.name, result: 'ok' })); worker.on('failed', (j) => metrics.jobs.inc({ job: j?.name ?? '-', result: 'failed' })); worker.on('error', (e) => console.error(JSON.stringify({ level: 'error', msg: e.message })));
const http = createServer(async (req, res) => { if (req.url === '/metrics') { res.setHeader('content-type', metrics.register.contentType); return res.end(await metrics.register.metrics()); } res.statusCode = worker.isRunning() ? 200 : 503; res.end('ok'); }).listen(Number(process.env.METRICS_PORT ?? 9465), '0.0.0.0');
for (const s of ['SIGTERM', 'SIGINT'] as const) process.once(s, async () => { await worker.close(); await queue.close(); http.close(); await app.close(); process.exit(0); });
console.log(JSON.stringify({ level: 'info', msg: 'PoultrySaathi worker ready' }));
