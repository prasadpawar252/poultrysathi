const env = process.env;
const prod = env.NODE_ENV === 'production';
function secret(name: string, dev: string): string {
  const v = env[name];
  if (v) return v;
  if (prod) throw new Error(`${name} must be set in production`);
  return dev;
}
export const config = {
  prod,
  port: Number(env.PORT ?? 4000),
  databaseUrl: secret('DATABASE_URL', 'postgresql://ps_app:ps_app@localhost:5432/poultrysaathi'),
  jwtSecret: secret('JWT_SECRET', 'development-only-secret-change-me-0123456789'),
  redisUrl: env.REDIS_URL ?? 'redis://localhost:6379',
  publicUrl: env.PUBLIC_URL ?? 'http://localhost:3000',
  secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : prod,
  apiDocs: env.API_DOCS ? env.API_DOCS === 'true' : !prod,
  loginAttemptsPerMinute: Number(env.LOGIN_ATTEMPTS_PER_MINUTE ?? 10),
  requestsPerMinute: Number(env.REQUESTS_PER_MINUTE ?? 600),
  storage: { driver: env.STORAGE_DRIVER ?? 'local', dir: env.STORAGE_DIR ?? './storage', bucket: env.S3_BUCKET ?? '', region: env.S3_REGION ?? 'ap-south-1', endpoint: env.S3_ENDPOINT },
  smtpUrl: env.SMTP_URL, mailFrom: env.MAIL_FROM ?? 'PoultrySaathi <no-reply@localhost>',
  smsWebhook: env.SMS_WEBHOOK_URL, whatsappWebhook: env.WHATSAPP_WEBHOOK_URL, webhookToken: env.MESSAGE_WEBHOOK_TOKEN,
  vapid: { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT ?? 'mailto:admin@localhost' },
  weatherUrl: env.WEATHER_API_URL ?? 'https://api.open-meteo.com/v1/forecast',
  llm: { provider: env.LLM_PROVIDER ?? (env.ANTHROPIC_API_KEY ? 'anthropic' : 'none'), key: env.ANTHROPIC_API_KEY, model: env.LLM_MODEL ?? 'claude-opus-5-6' },
};
