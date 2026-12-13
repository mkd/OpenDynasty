// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'study.html'] } },
})
