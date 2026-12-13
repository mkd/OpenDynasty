// SPDX-License-Identifier: AGPL-3.0-only
import { serve } from '../server/edge.mjs'

// ASSET_DATA is embedded at build time by worker.mjs. Defer decoding the archive
// until the first request for its contents. API requests do not need the assets.
let source
function archive() {
  if (!source) {
    const data=atob(ASSET_DATA.source)
    source=new Uint8Array(data.length)
    for (let i=0;i<data.length;i++) source[i]=data.charCodeAt(i)
  }
  return source
}
export default {
  async fetch(request, env) {
    const path=new URL(request.url).pathname
    if (path.startsWith('/api/')) return serve(request,env)
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405})
    const name=path==='/'?'/index.html':path
    let content
    if (Object.hasOwn(ASSET_DATA.pages,name)) content=ASSET_DATA.pages[name]
    if (Object.hasOwn(ASSET_DATA.ranges,name)) content=[name.endsWith('.webp')?'image/webp':'image/png',archive().subarray(...ASSET_DATA.ranges[name])]
    if (name==='/source.zip') content=['application/zip',archive()]
    if (!content) return new Response('Not found',{status:404})
    return new Response(request.method==='HEAD'?null:content[1],{headers:{
      'Content-Type':content[0], 'X-Content-Type-Options':'nosniff',
      'Cache-Control':name.startsWith('/assets/')?'private, max-age=86400':'private, no-cache'
    }})
  }
}
