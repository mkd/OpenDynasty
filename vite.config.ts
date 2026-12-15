// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig } from 'vite'
import { mediaDefine, mediaManifest } from './deploy/media.mjs'

const media = mediaManifest()
export default defineConfig({
  define: mediaDefine(media),
  plugins: [{
    name:'opendynasty-media',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'media.json',source:JSON.stringify(media)})
    },
  }],
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'atlas.html', 'study.html'] } },
})
