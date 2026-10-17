import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30 * 1000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173',
    storageState: 'e2e/storageState.json',
    extraHTTPHeaders: { 'cache-control': 'no-cache' },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: true,
  },
  expect: { timeout: 10 * 1000 },
  globalSetup: './e2e/global-setup.js',
  webServer: [
    {
      command:
        "bash -lc \"mkdir -p /tmp/vybe-mongo && (mongosh --quiet --host 127.0.0.1 --port 27017 --eval 'db.runCommand({ping:1})' >/dev/null 2>&1 || mongod --dbpath /tmp/vybe-mongo --port 27017 --bind_ip 127.0.0.1 --fork --logpath /tmp/vybe-mongo/mongod.log) && PORT=5001 NODE_ENV=test TOPIC_ACCESS_TEST_BYPASS=true DISABLE_RATE_LIMIT=true REDIS_DISABLED=true MONGO_URI='mongodb://127.0.0.1:27017/vybe' JWT_ACCESS_SECRET='playwright_test_access_secret_32_chars_min__' JWT_REFRESH_SECRET='playwright_test_refresh_secret_32_chars_min_' LOG_IP_SALT='playwright_test_salt_32_chars_minimum__' MASTER_ENCRYPTION_KEY='0000000000000000000000000000000000000000000000000000000000000000' npm run start\"",
      url: 'http://127.0.0.1:5001/api/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './backend',
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173/',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './frontend',
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
