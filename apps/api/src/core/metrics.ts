import client from 'prom-client';
client.collectDefaultMetrics({ prefix: 'ps_' });
export const metrics = {
  http: new client.Histogram({ name: 'ps_http_request_seconds', help: 'API response time', labelNames: ['method', 'route', 'status'], buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5] }),
  errors: new client.Counter({ name: 'ps_unhandled_errors_total', help: 'Unexpected server errors' }),
  jobs: new client.Counter({ name: 'ps_jobs_total', help: 'Background jobs', labelNames: ['job', 'result'] }),
  notifications: new client.Counter({ name: 'ps_notification_deliveries_total', help: 'Notification deliveries', labelNames: ['channel', 'result'] }),
  sync: new client.Counter({ name: 'ps_offline_sync_total', help: 'Entries sent from a device outbox', labelNames: ['result'] }),
  ai: new client.Counter({ name: 'ps_ai_requests_total', help: 'Advisor requests', labelNames: ['provider', 'result'] }),
  register: client.register,
};
