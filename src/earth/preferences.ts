// SPDX-License-Identifier: AGPL-3.0-only
// Preferences only. Accounts, credentials and worlds never go into local storage.
export function readPref(key:string) {
  try {return localStorage.getItem('od.'+key)} catch {return null}
}
export function writePref(key:string,value:string) {
  try {localStorage.setItem('od.'+key,value)} catch { /* private browsing */ }
}
export const formations=['vanguard','company','column'] as const
export const displays=['cinematic','sculpted','tactical'] as const
export const densities=['quiet','natural','abundant'] as const
const choice=readPref('formation')
export const qualities=['low','auto','ultra'] as const
export const prefs={
  graphics:qualities.find(x=>x===readPref('graphics'))??'auto',
  dayNight:readPref('dayNight')==='true',
  reduceMotion:readPref('reduceMotion')==='true',
  contrast:readPref('contrast')==='true',
  formation:formations.find(id=>id===choice)??'vanguard',
  wildlife:densities.find(id=>id===readPref('wildlife'))??'natural',
  calendar:readPref('calendar')!=='false',
  grid:readPref('grid')!=='false',
  display:displays.find(id=>id===readPref('display'))??'cinematic',
  ambience:Math.min(1,Math.max(0,Number(readPref('ambience')??.62))),
  music:Math.min(1,Math.max(0,Number(readPref('music')??.75))),
  effects:Math.min(1,Math.max(0,Number(readPref('effects')??.8))),
}
