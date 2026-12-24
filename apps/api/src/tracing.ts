/** Loaded with `node --import ./dist/tracing.js`. Does nothing unless OTEL_EXPORTER_OTLP_ENDPOINT is set. */
import { register } from 'node:module';

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  register('@opentelemetry/instrumentation/hook.mjs', import.meta.url);
  const [{ NodeSDK }, { OTLPTraceExporter }, { HttpInstrumentation }, { ExpressInstrumentation }, { PgInstrumentation }, { IORedisInstrumentation }] = await Promise.all([import('@opentelemetry/sdk-node'), import('@opentelemetry/exporter-trace-otlp-http'), import('@opentelemetry/instrumentation-http'), import('@opentelemetry/instrumentation-express'), import('@opentelemetry/instrumentation-pg'), import('@opentelemetry/instrumentation-ioredis')]);
  const quiet = /\/health\/|\/metrics$/;
  // SQL text is recorded without its values, so farm data does not reach the trace store.
  const sdk = new NodeSDK({ serviceName: process.env.OTEL_SERVICE_NAME ?? 'poultrysaathi-api', traceExporter: new OTLPTraceExporter(), instrumentations: [new HttpInstrumentation({ ignoreIncomingRequestHook: (r) => quiet.test(r.url ?? '') }), new ExpressInstrumentation(), new PgInstrumentation({ enhancedDatabaseReporting: false }), new IORedisInstrumentation({ dbStatementSerializer: (c) => c })] });
  sdk.start(); for (const s of ['SIGTERM', 'SIGINT'] as const) process.once(s, () => void sdk.shutdown().catch(() => undefined));
}
