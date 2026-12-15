// SPDX-License-Identifier: AGPL-3.0-only
// Node renders the UI markup without Vite's CSS loader.
import { registerHooks } from 'node:module'

registerHooks({
  load(url,context,next) {
    return url.endsWith('.css') ? {format:'module',source:'',shortCircuit:true} : next(url,context)
  }
})
