// SPDX-License-Identifier: AGPL-3.0-only
// A save name belongs only to its owner. It never grants access to a room.
export const saveNameError='Enter a save name of up to 48 characters without angle brackets.'
export function gameTitle(value:unknown) {
  if(typeof value!=='string'||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069<>]/u.test(value))return null
  const name=value.trim()
  return name.length<=48&&/[^\p{Cf}\s]/u.test(name)?name:null
}
