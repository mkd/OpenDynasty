// SPDX-License-Identifier: AGPL-3.0-only
import { buildings, neighbors, sites, type City, type Game, type Side, type Stock } from './rules.ts'

export function owned(g: Game, side: Side) {
  return g.cities.flatMap((city, i) => city?.owner === side ? [i] : [])
}
export function adjacent(g: Game, side: Side, site: number) {
  return neighbors(site).some(i => g.cities[i]?.owner === side)
}
export function sight(g: Game, side: Side, site: number) {
  return site < 3 || g.cities[site]?.owner === side || g.nations[side].known.includes(site)
}
export function tier(city:City) {
  return ['Village', 'Town', 'Town', 'City', 'City', 'Metropolis'][city.buildings.length]
}
export function era(g:Game, side:Side = 0) {
  const count = g.nations[side].tech.length
  return count < 2 ? 'Age of Rivers' : count < 5 ? 'Age of Sail' : 'Age of Scholars'
}
function empty():Stock {
  return {grain:0, wood:0, coin:0, lore:0, guard:0}
}
export function production(g:Game, id:number) {
  const city = g.cities[id], out = empty()
  if (!city) return out
  const n = g.nations[city.owner]
  if (id < 2) {
    Object.assign(out, id === 0 ? {grain:3, wood:1, coin:1, lore:1} : {grain:1, wood:2, coin:2, lore:1})
  } else out[sites[id].bonus]++
  out[city.priority] += id < 2 ? 2 : 1
  if (city.priority === 'grain' && n.tech.includes('irrigation')) out.grain++
  for (const b of city.buildings) {
    if (b === 'walls') continue
    out[buildings[b].yield] += 2
    if (b === 'market' && n.tech.includes('banking')) out.coin += 2
    if (b === 'library' && n.tech.includes('writing')) out.lore += 2
  }
  return out
}
export function income(g:Game, side:Side = 0) {
  const out = empty()
  const cities = owned(g, side)
  for (const i of cities) {
    const yieldHere = production(g, i)
    for (const key of Object.keys(out) as (keyof Stock)[]) out[key] += yieldHere[key]
  }
  if (cities.length) {
    if (g.peaceUntil >= g.turn) out.coin += 2
    switch (g.climate[g.turn]) {
      case 1: out.grain += 2; break
      case 2: out.wood = Math.max(0, out.wood - 1); break
      case 3: out.coin += 2; break
      case 4: out.lore += 2; break
    }
  }
  return out
}
export function capacity(g:Game, side:Side) {
  const n = g.nations[side]
  return (g.mode === 'winter' ? 2 : 3) + (n.tech.includes('navigation') ? 2 : 0) + (n.tech.includes('engineering') ? 2 : 0)
    + (g.cities[3]?.owner === side ? 1 : 0)
}
export function toll(g:Game, side:Side) {
  const n = g.nations[side]
  return n.capital === 0 && !n.tech.includes('navigation') && g.peaceUntil < g.turn ? 1 : 0
}
export function defense(g:Game, i:number) {
  const c = g.cities[i]
  if (!c) return 0
  const n = g.nations[c.owner]
  return n.stock.guard + (i === 1 ? 7 : i === 0 ? 6 : 1) +
    (n.tech.includes('masonry') ? 2 : 0) + (c.buildings.includes('walls') ? 4 : 0)
}
export function renown(g:Game, side:Side) {
  const n = g.nations[side]
  return n.sent + 3*n.tech.length + owned(g, side).reduce((sum,id) => sum + 4 + g.cities[id]!.buildings.length, 0)
}
