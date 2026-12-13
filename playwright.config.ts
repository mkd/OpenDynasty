// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5182'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  // Each test decodes the complete atlas. Avoid parallel pressure on the GPU.
  workers: 1,
  use: { baseURL, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run dev -- --port 5182 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
})
