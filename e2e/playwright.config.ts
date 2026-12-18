import { defineConfig } from '@playwright/test';

// One worker: the fake panel listens on localhost:3000, the only panel origin a development
// build accepts besides ext.competer.xyz (extension/core/app/registry.ts).
export default defineConfig({
  testDir: './specs',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: process.env.E2E_JSON_OUT || 'e2e-results.json' }]],
  use: { trace: 'off' },
});
