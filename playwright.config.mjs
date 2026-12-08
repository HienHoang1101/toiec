import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:8123',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'python server.py',
    url: 'http://127.0.0.1:8123/api/health',
    reuseExistingServer: true,
    timeout: 60000,
  },
});
