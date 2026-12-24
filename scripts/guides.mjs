// Builds the printed user guides (PDF, 3 languages) with fresh pictures from a running demo farm.
//   node scripts/guides.mjs            pictures + PDF      WEB_URL and CHROME_PATH are optional
//   node scripts/guides.mjs --no-shots PDF only
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
const LOC = ['en', 'mr', 'hi'], B = process.env.WEB_URL ?? 'http://localhost:3000', out = 'docs/guides'; mkdirSync(`${out}/img`, { recursive: true });
const words = Object.fromEntries(readFileSync('packages/shared/catalog/ui.txt', 'utf8').split('\n').filter((l) => l.includes('|') && l[0] !== '#').map((l) => { const [k, ...v] = l.split('|'); return [k, v]; }));
const fill = (s, i) => s.replace(/\[\[(.+?)\]\]/g, (_, k) => { if (!words[k]) throw new Error(`No label ${k}`); return words[k][i]; });
const guides = []; for (const l of readFileSync('scripts/guide-text.txt', 'utf8').split('\n').slice(1)) { if (!l) continue; if (l[0] === '=') { const [id, ...t] = l.slice(1).split('|'); guides.push({ id, t, parts: [] }); continue; } const g = guides.at(-1); if (l[0] === '+') g.pic = l.slice(1); else if (l[0] === '-') { g.parts.push({ pic: g.pic, h: l.slice(1).split('|'), steps: [] }); g.pic = null; } else { const s = l.split('|'); if (s.length !== 3) throw new Error(`3 languages needed: ${l}`); g.parts.at(-1).steps.push(s); } }
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
if (!process.argv.includes('--no-shots')) for (const loc of LOC) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'en-IN', timezoneId: 'Asia/Kolkata' }); await c.addCookies([{ name: 'ps_locale', value: loc, url: B }]);
  const r = await c.request.post(`${B}/api/v1/auth/login`, { data: { identifier: process.env.DEMO_PHONE ?? '9000000001', password: process.env.DEMO_PASSWORD ?? 'demo-saathi' } }); if (!r.ok()) throw new Error('Load the demo farm first'); await c.request.patch(`${B}/api/v1/me`, { headers: { authorization: `Bearer ${(await r.json()).accessToken}` }, data: { uiMode: 'SIMPLE', locale: loc } });
  const p = await c.newPage(); const i = LOC.indexOf(loc);
  for (const [name, path] of Object.entries({ home: '', entry: '/entry', tasks: '/tasks', advisor: '/advisor', sync: '/sync', hatchery: '/hatchery', incubation: '/hatchery?tab=incubation' })) {
    await p.goto(`${B}/app${path}`); await p.waitForLoadState('networkidle'); if (name === 'entry') { const first = p.locator('main').getByRole('button', { name: /B-\d/ }).first(); if (await first.count()) await first.click(); }
    if (name === 'incubation') await p.locator('main').getByRole('button', { name: /IN-\d/ }).first().click({ timeout: 4000 }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/img/${name}.${loc}.png` });
    if (name === 'home') { await p.locator('nav').getByRole('button', { name: words['nav.speak'][i] }).first().click(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/img/voice.${loc}.png` }); }
  }
  await c.close();
}
const font = (f, w, s) => `@font-face{font-family:${f};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/mukta/files/mukta-${s}-${w}-normal.woff2`).toString('base64')})}`;
const fonts = ['400', '600'].map((w) => font('ML', w, 'latin') + font('MD', w, 'devanagari')).join(''); const page = await b.newPage(); const img = (n, l) => `data:image/png;base64,${readFileSync(`${out}/img/${n}.${l}.png`).toString('base64')}`;
for (const g of guides) for (const [i, l] of LOC.entries()) {
  await page.setContent(`<!doctype html><html lang="${l}"><meta charset="utf-8"><title>${g.t[i]}</title><style>${fonts}*{box-sizing:border-box}body{font:400 13.5pt/1.5 ML,MD;color:#22301f;margin:0}header{border-bottom:3px solid #1c7438;margin-bottom:8mm}h1{font-size:28pt;line-height:1.25;margin:0;color:#14532b}header p{margin:0 0 4mm}section{display:grid;grid-template-columns:1fr 46mm;gap:8mm;break-inside:avoid;margin-bottom:9mm}section.t{grid-template-columns:1fr}h2{font-size:18pt;line-height:1.3;margin:0 0 2mm;color:#14532b}ol{margin:0;padding-left:7mm}li{margin-bottom:2.5mm}img{width:46mm;border:1px solid #cfd8c9;border-radius:4mm}</style><header><h1>${g.t[i]}</h1><p>PoultrySaathi</p></header>${g.parts.map((s) => `<section class="${s.pic ? '' : 't'}"><div><h2>${s.h[i]}</h2><ol>${s.steps.map((x) => `<li>${fill(x[i], i)}</li>`).join('')}</ol></div>${s.pic ? `<img src="${img(s.pic, l)}" alt="">` : ''}</section>`).join('')}</html>`);
  await page.evaluate(() => document.fonts.ready); await page.pdf({ path: `${out}/${g.id}-${l}.pdf`, format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' } });
}
await b.close(); console.log('Guides ready');
