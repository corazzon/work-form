import { defineConfig } from '@playwright/test';

const port = process.env.PORT || '4173';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', headless: true, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', env: { PORT: port }, url: baseURL, reuseExistingServer: !process.env.CI, timeout: 10000 },
});
