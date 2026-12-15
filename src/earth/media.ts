// SPDX-License-Identifier: AGPL-3.0-only
// Build-time hashes avoid an extra request before the first screen. The
// standalone engine and source tests work without a Vite transform.
declare const __OD_MEDIA__: Record<string,string>
const versions = typeof __OD_MEDIA__ === 'undefined' ? null : __OD_MEDIA__

export function mediaPath(path:string) {
  const sha = versions?.[path]
  return './' + path + (sha ? '?v=' + sha : '')
}

export function audioPath(name:string): string | null {
  const path = 'audio/' + name + '.mp3'
  return versions && !versions[path] ? null : mediaPath(path)
}
