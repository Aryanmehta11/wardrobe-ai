import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:4173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL, channel: 'msedge', viewport: { width: 390, height: 844 } },
  webServer: { command: 'node e2e/serve.js', url: baseURL },
});
