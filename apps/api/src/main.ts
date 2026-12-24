import 'reflect-metadata';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './core/config.js';
import { metrics } from './core/metrics.js';

const app = await createApp();
await app.listen(config.port, '0.0.0.0');
// Metrics listen on their own port, which the Ingress never exposes.
createServer(async (_req, res) => { res.setHeader('content-type', metrics.register.contentType); res.end(await metrics.register.metrics()); }).listen(Number(process.env.METRICS_PORT ?? 9464), '0.0.0.0');
console.log(JSON.stringify({ level: 'info', msg: 'PoultrySaathi API ready', port: config.port }));
