import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../dist/app.js';

let app: INestApplication;
export const start = async () => { app ??= await (await createApp()).init(); return app; };
export const stop = async () => { await app?.close(); };
export const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const ago = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
export class Client {
  constructor(public token = '') {}
  private go(m: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, body?: object, headers: Record<string, string> = {}) { const r = request(app.getHttpServer())[m](`/api/v1${url}`).set({ ...(this.token ? { authorization: `Bearer ${this.token}` } : {}), ...headers }); return body ? r.send(body) : r; }
  raw(m: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, body?: object, headers?: Record<string, string>) { return this.go(m, url, body, headers); }
  private async ok(p: request.Test) { const r = await p; expect(r.status, `${(p as any).method} ${(p as any).url} ${JSON.stringify(r.body)}`).toBeLessThan(300); return r.body; }
  get(u: string): Promise<any> { return this.ok(this.go('get', u)); }
  post(u: string, b: object = {}, h?: Record<string, string>): Promise<any> { return this.ok(this.go('post', u, b, h)); }
  put(u: string, b: object): Promise<any> { return this.ok(this.go('put', u, b)); }
  patch(u: string, b: object): Promise<any> { return this.ok(this.go('patch', u, b)); }
  async fails(m: 'get' | 'post' | 'put' | 'patch' | 'delete', u: string, status: number, code?: string, b?: object) { const r = await this.go(m, u, b); expect({ status: r.status, code: r.body.code }, `${m} ${u} ${JSON.stringify(r.body)}`).toEqual({ status, code: code ?? r.body.code }); return r.body; }
}
let n = 0;
export async function newOwner(name = 'Test') { const c = new Client(); const phone = `9${String(800000000 + ++n + Math.floor(Math.random() * 1e8)).slice(-9)}`; const r = await c.raw('post', '/auth/register', { name, businessName: `${name} Poultry`, phone, password: 'saathi-1234', locale: 'mr' }); expect(r.status, JSON.stringify(r.body)).toBe(201); c.token = r.body.accessToken; return Object.assign(c, { phone, cookie: r.headers['set-cookie'][0] as string }); }
export async function newFarm(c: Client, name = 'Farm A') {
  const farm = await c.post('/r/farms', { name, village: 'Baramati', district: 'Pune', state: 'Maharashtra' }); const shed = await c.post('/r/sheds', { farmId: farm.id, code: 'S1', name: 'Shed 1', capacity: 6000 }); const store = await c.post('/r/locations', { farmId: farm.id, name: 'Main store', type: 'STORE' });
  const cats = (await c.get('/r/categories')).rows; const cat = (code: string) => cats.find((x: any) => x.code === code).id; return { farm, shed, store, cat };
}
