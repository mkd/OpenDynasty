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
    // On cold software WebKit runners, first room creation, sound decoding
    // and painting a new map can together exceed the default five seconds.
    { name: 'webkit', expect:{timeout:15_000}, use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run build && OD_DATA_DIR="$(mktemp -d)" node server/index.mjs',
    env: { OD_PORT: '5182', OD_ORIGIN: '', OD_BIND: '127.0.0.1', OD_GUEST: '1', OD_SIGNUP: '1' },
    url: baseURL,
    reuseExistingServer: false,
  },
})
