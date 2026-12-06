import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/demo/**', '**/enterprise-*.spec.ts'],
  outputDir: './test-results/studio',
  timeout: 90000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/studio-report.json' }]],
  webServer: process.env.TEST_BASE_URL ? undefined : [
    { command: 'npx vite --host 127.0.0.1 --port 5174 --strictPort', url: 'http://127.0.0.1:5174', reuseExistingServer: !process.env.CI },
    { command: 'npm start', url: 'http://127.0.0.1:4311/api/health', reuseExistingServer: !process.env.CI },
  ],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://127.0.0.1:5174',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
