import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// Local Supabase keys (git-ignored). In CI the workflow writes this file from `supabase status`.
if (existsSync('.env.test.local')) process.loadEnvFile('.env.test.local')

const MOCK_ANTHROPIC_PORT = 5179

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'he-IL',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: `node tests/e2e/support/mock-anthropic.mjs ${MOCK_ANTHROPIC_PORT}`,
      port: MOCK_ANTHROPIC_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run dev',
      port: 5173,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_SUPABASE_URL: process.env.SUPABASE_URL ?? '',
        VITE_SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? '',
        SUPABASE_URL: process.env.SUPABASE_URL ?? '',
        SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? '',
        ANTHROPIC_BASE_URL: `http://127.0.0.1:${MOCK_ANTHROPIC_PORT}`,
      },
    },
  ],
})
