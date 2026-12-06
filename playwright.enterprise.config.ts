import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', testMatch: 'enterprise-*.spec.ts',
  outputDir: process.env.ENTERPRISE_OUTPUT_DIR || './test-results/enterprise',
  timeout: 90000, expect: { timeout: 15000 }, workers: 1,
  reporter: [['list'], ['json', { outputFile: process.env.ENTERPRISE_REPORT_PATH || 'test-results/enterprise-report.json' }]],
  use: { baseURL: 'http://127.0.0.1:5176', headless: true, actionTimeout: 15000, viewport: { width: 1440, height: 1000 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    { command: 'npx vite --host 127.0.0.1 --port 5176 --strictPort', url: 'http://127.0.0.1:5176', reuseExistingServer: !process.env.CI },
    { command: 'npm start', url: 'http://127.0.0.1:4311/api/health', reuseExistingServer: !process.env.CI },
  ],
});
