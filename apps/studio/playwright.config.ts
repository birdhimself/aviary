import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// The browser is $CHROMIUM if set; otherwise, outside CI, /usr/bin/chromium
// if it exists; otherwise Playwright's own Chromium, which CI installs
// (`playwright install chromium`).
const executablePath =
  process.env.CHROMIUM ||
  (!process.env.CI && existsSync('/usr/bin/chromium')
    ? '/usr/bin/chromium'
    : undefined)

const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Desktop Chrome'],
    launchOptions: executablePath ? { executablePath } : {},
  },
  // The production build, as it is deployed.
  webServer: {
    command: `vite build && vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
})
