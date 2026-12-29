import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

/** The browser tests run the real server, with its data in memory, and drive it in Chromium. */
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  // The tests share one server and its public room, where the spam limit counts
  // messages in a row, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx tsx src/main.ts',
    env: { PORT: String(PORT), DATABASE_URL: '' },
    url: `http://localhost:${PORT}/api/health`,
  },
});
