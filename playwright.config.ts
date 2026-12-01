import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  globalSetup: './tests/browser/preview.ts',
  use: {
    baseURL: 'http://127.0.0.1:4175',
    channel: 'chrome',
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
  },
})
