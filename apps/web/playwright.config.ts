import { defineConfig } from '@playwright/test';
/** Needs the API (port 4000) and the built web app (port 3000) running. CI starts both; see .github/workflows/ci.yml. */
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, expect: { timeout: 10_000 }, fullyParallel: false, workers: process.env.CI ? 2 : 3, retries: 0, reporter: [['list']],
  use: { actionTimeout: 8_000, baseURL: process.env.WEB_URL ?? 'http://localhost:3000', viewport: { width: 390, height: 844 }, locale: 'en-IN', timezoneId: 'Asia/Kolkata', trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {} },
});
