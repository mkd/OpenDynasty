// SPDX-License-Identifier: AGPL-3.0-only
import { civs } from './content.ts'
import type { City, Empire } from './types.ts'

export const CITY_NAME_LIMIT=32
const key=(name:string)=>name.normalize('NFC').toLowerCase()

// Keep ordinary city names in saves and messages. Escape once, only where
// player text enters HTML (including quoted attributes such as aria-label).
export function escapeHtml(text:string) {
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;')
}

export function cityName(input:unknown,owned:City[],except?:number) {
  if(typeof input!=='string' || /[\p{C}\p{Zl}\p{Zp}]/u.test(input))
    throw new Error('Enter a single line of text for the city name.')
  const name=input.normalize('NFC').trim().replace(/\p{Zs}+/gu,' ')
  if(!name || name.length>CITY_NAME_LIMIT)
    throw new Error(`Choose a city name of up to ${CITY_NAME_LIMIT} characters.`)
  if(!/[\p{L}\p{N}]/u.test(name) || !/^[\p{L}\p{M}\p{N} .'’‘·&()‐‑–-]+$/u.test(name))
    throw new Error('Use letters, numbers, spaces and simple punctuation in your city name.')
  if(owned.some(c=>c.id!==except && key(c.name)===key(name)))
    throw new Error('Another of your cities already has that name.')
  return name
}

// A custom name may have claimed a future default. Only compare with the
// player's own cities so the suggested name reveals nothing about rivals.
export function nextCityName(p:Pick<Empire,'civ'|'founded'>,owned:City[]) {
  const list=civs[p.civ].cities
  const used=new Set(owned.map(c=>key(c.name)))
  for(let i=p.founded; ; i++) {
    const name=list[i]??(list[i%list.length]+' '+(Math.floor(i/list.length)+1))
    if(!used.has(key(name))) return name
  }
}
