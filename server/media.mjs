// SPDX-License-Identifier: AGPL-3.0-only
export const mediaTypes = {'.png':'image/png', '.webp':'image/webp', '.mp3':'audio/mpeg'}

// Shared HTTP behavior for static media only. Slice end is exclusive.
// Ignore multipart requests, which neither player needs, and send the full file.
export function mediaResponse({type, bytes, sha256}, {method, version, range, ifRange, ifNoneMatch}) {
  const tag = sha256 && '"' + sha256 + '"'
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': sha256 && version === sha256 ? 'public, max-age=31536000, immutable' : 'public, no-cache',
    'X-Content-Type-Options': 'nosniff',
  }
  if (tag) {
    headers.ETag = tag
    if (ifNoneMatch?.split(',').some(value=>[tag,'W/'+tag,'*'].includes(value.trim())))
      return {status:304, headers}
  }
  const match = method==='GET' && (!ifRange || ifRange===tag) && /^bytes=(\d*)-(\d*)$/i.exec(range)
  let start=0, end=bytes
  if (match) {
    if (match[1]) {
      start=Number(match[1])
      if (match[2]) end=Math.min(bytes,Number(match[2])+1)
    } else start=Math.max(0,bytes-Number(match[2]))
    if (start>=end) {
      headers['Content-Range']='bytes */'+bytes
      headers['Content-Length']='0'
      return {status:416, headers}
    }
    headers['Content-Range']='bytes '+start+'-'+(end-1)+'/'+bytes
  }
  headers['Content-Length']=String(end-start)
  return {status:match?206:200, start, end, headers}
}
