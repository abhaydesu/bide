import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts so the service worker plugin doesn't run under test.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'extension/**/*.test.js'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
  },
});
