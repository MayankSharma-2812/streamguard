import fs from 'node:fs'
import { defineConfig } from '@playwright/test'

const hasSystemChrome = fs.existsSync('/usr/bin/google-chrome')

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    ...(hasSystemChrome && !process.env.CI ? { channel: 'chrome' } : {}),
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})
