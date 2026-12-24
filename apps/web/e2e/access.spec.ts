import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { day, farm, owner } from './kit';

const PAGES = ['/app', '/app/entry', '/app/tasks', '/app/batches', '/app/batches/new', '/app/health', '/app/stock', '/app/hatchery', '/app/people/attendance', '/app/finance', '/app/advisor', '/app/guides/FEED_DISTRIBUTION', '/app/reports/mortality', '/app/settings', '/app/more'];
for (const [mode, theme, width] of [['SIMPLE', 'light', 360], ['PROFESSIONAL', 'dark', 1280]] as const) test(`${mode} ${theme}: no accessibility errors or sideways scrolling`, async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' }); await page.setViewportSize({ width, height: 800 }); const c = await owner(context, 'mr', mode); const { batch } = await farm(c); await c.send('POST', 'daily-records', { batchId: batch.id, date: day(-1), mortality: 1, feedKg: 50 }); const found: string[] = [];
  for (const p of [...PAGES, `/app/batches/${batch.id}`]) { await page.goto(p); await page.waitForLoadState('networkidle'); const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze(); for (const v of r.violations) found.push(`${p}: ${v.id} ${v.nodes.slice(0, 2).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' ; ')}`); if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) found.push(`${p}: scrolls sideways`); }
  expect(found).toEqual([]);
});
test('public pages are accessible', async ({ page }) => { for (const p of ['/', '/login', '/register', '/forgot']) { await page.goto(p); const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze(); expect(r.violations.map((v) => `${p} ${v.id} ${v.nodes[0].target} ${v.nodes[0].any[0]?.message}`)).toEqual([]); } });
test('buttons are large enough to touch in Simple Mode', async ({ page, context }) => {
  const c = await owner(context); await farm(c); for (const p of ['/app', '/app/entry', '/app/tasks']) { await page.goto(p); await page.waitForLoadState('networkidle'); const small = await page.locator('main button:visible, main a[class]:visible, nav button:visible, nav a:visible').evaluateAll((e) => e.map((x) => [x.textContent, x.getBoundingClientRect()] as const).filter(([, r]) => r.height < 40).map(([t, r]) => `${t} ${Math.round(r.height)}`)); expect(small, p).toEqual([]); }
});
