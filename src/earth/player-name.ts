// SPDX-License-Identifier: AGPL-3.0-only
// A public alias belongs to a world seat. Never use it to identify an
// account, authorize an order or find a host. Empty text removes the alias.
export const PLAYER_NAME_LIMIT=24
export const playerNameError='Use up to 24 letters, numbers, spaces or simple punctuation.'

export function playerName(value:unknown):string|null {
  if(typeof value!=='string'||/[\p{C}\p{Zl}\p{Zp}]/u.test(value))return null
  const name=value.normalize('NFC').trim().replace(/\p{Zs}+/gu,' ')
  if(!name)return ''
  if(name.length>PLAYER_NAME_LIMIT||!/[\p{L}\p{N}]/u.test(name))return null
  return /^[\p{L}\p{M}\p{N} ._'’‘·&()‐‑–-]+$/u.test(name)?name:null
}
