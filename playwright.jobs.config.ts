import { randomUUID } from 'node:crypto'
import { defineConfig } from '@playwright/test'
import config from './playwright.config'
process.env.BIDSCOUT_JOB_TEST_DB ??= 'jobtest_' + randomUUID().replaceAll('-', '')
export default defineConfig({
  ...config,
  testMatch: ['jobs.spec.ts'],
  webServer: {
    command: 'npm run start',
    url: 'http://127.0.0.1:3000/discover',
    reuseExistingServer: false,
    env: { BIDSCOUT_JOB_TEST_DB: process.env.BIDSCOUT_JOB_TEST_DB },
  },
})
