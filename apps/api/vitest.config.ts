import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['test/**/*.test.ts'], globalSetup: ['./test/setup.ts'], fileParallelism: true, testTimeout: 30_000, hookTimeout: 60_000, bail: 0 } });
