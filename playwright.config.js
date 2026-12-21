import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser', timeout: 120_000, workers: 1, fullyParallel: false,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { baseURL: process.env.TEST_BASE_URL || 'http://127.0.0.1:4173', browserName: 'chromium', channel: 'msedge', headless: true, actionTimeout: 15_000,
    viewport: { width: 1440, height: 1100 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    { command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI },
    { command: 'npm run dev -- --host localhost --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
  ],
})
