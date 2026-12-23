import { defineConfig, devices } from '@playwright/test';

// Runs against the real production build, so the service worker and security policy are in place too.
const url = process.env.BASE_URL ?? 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'node_modules/.tmp/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /phone/ },
    { name: 'safari', use: { ...devices['Desktop Safari'] }, testIgnore: /phone|extension/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /phone/ },
    { name: 'iphone', use: { ...devices['iPhone 15'] }, testMatch: /phone/ },
  ],
  webServer: process.env.BASE_URL ? undefined : { command: 'npx vite preview --port 4173 --strictPort', url, reuseExistingServer: !process.env.CI },
});
