import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import Anthropic from '@anthropic-ai/sdk';
import { Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { config } from '../core/config.js';

const log = new Logger('Adapters');

export interface Storage { put(key: string, data: Buffer, mime: string): Promise<void>; get(key: string): Promise<Readable> }
const localStorage: Storage = {
  async put(key, data) { const p = join(resolve(config.storage.dir), key); await mkdir(dirname(p), { recursive: true }); await writeFile(p, data); },
  async get(key) { return createReadStream(join(resolve(config.storage.dir), key)); },
};
function s3Storage(): Storage {
  const s3 = new S3Client({ region: config.storage.region, endpoint: config.storage.endpoint, forcePathStyle: !!config.storage.endpoint });
  const Bucket = config.storage.bucket;
  return {
    async put(Key, Body, ContentType) { await s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType, ServerSideEncryption: config.storage.endpoint ? undefined : 'AES256' })); },
    async get(Key) { return (await s3.send(new GetObjectCommand({ Bucket, Key }))).Body as Readable; },
  };
}
export const storage: Storage = config.storage.driver === 's3' ? s3Storage() : localStorage;

export interface Message { to: string; subject: string; text: string; link?: string }
const mailer = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;
/** Without credentials these are DEVELOPMENT MOCKS: they log that a message would be sent and report `mock: true`. */
export async function sendEmail(m: Message): Promise<{ mock: boolean }> {
  if (!mailer) { log.warn(`[MOCK EMAIL] ${m.subject}${config.prod ? '' : ` | ${m.link ?? ''}`}`); return { mock: true }; }
  await mailer.sendMail({ from: config.mailFrom, to: m.to, subject: m.subject, text: m.link ? `${m.text}\n\n${m.link}` : m.text }); return { mock: false };
}
async function webhook(url: string | undefined, kind: string, m: Message) {
  if (!url) { log.warn(`[MOCK ${kind}] ${m.subject}`); return { mock: true }; }
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(config.webhookToken ? { authorization: `Bearer ${config.webhookToken}` } : {}) }, body: JSON.stringify(m), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`${kind} provider answered ${r.status}`);
  return { mock: false };
}
export const sendSms = (m: Message) => webhook(config.smsWebhook, 'SMS', m);
export const sendWhatsapp = (m: Message) => webhook(config.whatsappWebhook, 'WHATSAPP', m);

if (config.vapid.publicKey && config.vapid.privateKey) webpush.setVapidDetails(config.vapid.subject, config.vapid.publicKey, config.vapid.privateKey);
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: object) {
  if (!config.vapid.publicKey) return { mock: true };
  await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload)); return { mock: false };
}

export interface Weather { temperatureC: number; feelsLikeC: number; humidityPct: number; rainMm: number; windKph: number; forecast: { date: string; minC: number; maxC: number; rainMm: number }[] }
export async function fetchWeather(lat: number, lon: number, tz: string): Promise<Weather> {
  const q = new URLSearchParams({ latitude: String(lat), longitude: String(lon), timezone: tz, current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m', daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', forecast_days: '5' });
  const r = await fetch(`${config.weatherUrl}?${q}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Weather provider answered ${r.status}`);
  const j: any = await r.json();
  return { temperatureC: j.current.temperature_2m, feelsLikeC: j.current.apparent_temperature, humidityPct: j.current.relative_humidity_2m, rainMm: j.current.precipitation, windKph: j.current.wind_speed_10m, forecast: j.daily.time.map((date: string, i: number) => ({ date, minC: j.daily.temperature_2m_min[i], maxC: j.daily.temperature_2m_max[i], rainMm: j.daily.precipitation_sum[i] })) };
}

export interface Llm { name: string; complete(system: string, user: string): Promise<string> }
function anthropic(): Llm {
  const client = new Anthropic({ apiKey: config.llm.key, timeout: 40_000, maxRetries: 1 });
  return { name: config.llm.model, async complete(system, user) {
    const r = await client.messages.create({ model: config.llm.model, max_tokens: 1200, system, messages: [{ role: 'user', content: user }] });
    return r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
  } };
}
/** null: no key configured. The advisor then answers with its rule-based explainer. */
export const llm: Llm | null = config.llm.provider === 'anthropic' && config.llm.key ? anthropic() : null;
