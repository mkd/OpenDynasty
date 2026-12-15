// SPDX-License-Identifier: AGPL-3.0-only
import { serve } from '../server/edge.mjs'
import { mediaResponse } from '../server/media.mjs'

// ASSET_DATA is embedded by worker.mjs. Decode only the requested slice, in
// bounded chunks. A short audio seek must never expand the entire source ZIP.
function archive(start, end) {
  const result = new Uint8Array(end-start)
  const first = Math.floor(start/3)*4, limit = Math.ceil(end/3)*4
  for (let at=first; at<limit; at+=65536) {
    const data = atob(ASSET_DATA.source.slice(at,Math.min(limit,at+65536)))
    const offset = (at/4)*3-start
    for (let i=Math.max(0,-offset); i<data.length && i+offset<result.length; i++)
      result[i+offset]=data.charCodeAt(i)
  }
  return result
}

export default {
  async fetch(request, env) {
    const url=new URL(request.url)
    if (url.pathname.startsWith('/api/')) return serve(request,env)
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405})
    const name=url.pathname==='/'?'/index.html':url.pathname
    if (Object.hasOwn(ASSET_DATA.ranges,name)) {
      const file=ASSET_DATA.ranges[name]
      const {status,headers,start,end}=mediaResponse(file,{
        method:request.method, version:url.searchParams.get('v'), range:request.headers.get('range'),
        ifRange:request.headers.get('if-range'), ifNoneMatch:request.headers.get('if-none-match'),
      })
      const body=request.method==='HEAD'||!end?null:archive(file.offset+start,file.offset+end)
      return new Response(body,{status,headers})
    }
    if (!Object.hasOwn(ASSET_DATA.pages,name)) return new Response('Not found',{status:404})
    const content=ASSET_DATA.pages[name]
    return new Response(request.method==='HEAD'?null:content[1],{headers:{
      'Content-Type':content[0], 'X-Content-Type-Options':'nosniff',
      'Cache-Control':name.startsWith('/assets/')?'private, max-age=86400':'private, no-cache'
    }})
  }
}
