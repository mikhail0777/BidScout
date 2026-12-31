import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: ['discover.spec.ts','accounts.spec.ts','prepare.spec.ts'],
  workers: 1,
  timeout: 35000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    channel: 'chrome',
    permissions: ['clipboard-read', 'clipboard-write'],
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run start',
    url: 'http://127.0.0.1:3000/discover',
    reuseExistingServer: true,
    timeout: 20000,
  },
})
