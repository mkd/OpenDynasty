// SPDX-License-Identifier: AGPL-3.0-only
// This recipe chooses sites on the original generated atlas. It never writes
// to the world cache or puts a rival's starting hex in the player projection.
import { distance, land, neighbors, riverTiles, terrain, validMapSeed, withWorld, world } from './geography.ts'
import { resourceAt } from './resources.ts'
import type { Frontier, Game } from './types.ts'

export function validFrontier(frontier:unknown,humans:number,bots:number,seed?:number) {
  return frontier===undefined || frontier===false ||
    (frontier===true && humans===1 && bots===1 && validMapSeed(seed))
}
export const frontierRequirement='Living Frontiers needs a solo player, one AI rival and a positive map seed.'

// Every distance used for the opening is a walk over land, including the seam.
function walking(start:number,limit:number) {
  const tiles=new Map([[start,0]])
  for(const [from,n] of tiles) if(n<limit)
    for(const to of neighbors(from)) if(land(to)&&!tiles.has(to)) tiles.set(to,n+1)
  return tiles
}
const habitable=(t:number)=>land(t)&&terrain[t]!=='mountains'
const coastal=(t:number)=>neighbors(t).some(n=>terrain[n]==='coast')
const sites=new WeakMap<typeof world,{frontier:Frontier,rival:number}>()

export function frontierSites() {
  const cached=sites.get(world)
  if(cached) return cached
  // The river districts provide guaranteed access to the sea on New World.
  // Leave enough land around the fair for merchants to walk around it.
  for(const crossing of world.starts) {
    if(!riverTiles.has(crossing)||neighbors(crossing).filter(land).length<5) continue
    const steps=walking(crossing,11)
    for(const [harbor,n] of steps) {
      if(n<6||n>9||!habitable(harbor)||neighbors(harbor).filter(land).length<3) continue
      if(!neighbors(harbor).some(t=>terrain[t]==='coast'&&resourceAt(t)==='fish')) continue
      const inland=[...walking(harbor,2).keys()].find(t=>
        habitable(t)&&!coastal(t)&&steps.get(t)!<n&&neighbors(t).some(x=>resourceAt(x)==='stone'))
      if(inland===undefined) continue
      const rival=[...steps.keys()].find(t=>steps.get(t)!>=7&&habitable(t)&&
        distance(t,harbor)>=steps.get(t)!+n-2&&neighbors(t).filter(land).length>=4&&
        (terrain[t]==='grass'||terrain[t]==='plains'||riverTiles.has(t)))
      if(rival===undefined) continue
      const result={frontier:{crossing,harbor,inland},rival}
      sites.set(world,result)
      return result
    }
  }
  throw new Error('No suitable frontier on this map. Generate another world.')
}

// Older saves without a pin are always classic. A missing frontier definition
// must never silently turn a new scenario back into a classic game.
export function campaignRecipe(seed?:number,frontier=false,modern=false) {
  return {
    rulesVersion:modern?(frontier?'frontier-v2':'classic-v2'):(frontier?'frontier-v1':'classic-v1'),
    mapVersion:seed===undefined?'earth-hex-4':'new-world-v1'
  } as const
}
export function supportedRecipe(g:Pick<Game,'mapSeed'|'players'|'rulesVersion'|'mapVersion'|'frontier'|'modern'>) {
  const f=g.frontier
  if(g.modern!==undefined&&g.modern!==true||g.players.some(p=>p.modern!==g.modern)) return false
  if(g.rulesVersion===undefined&&g.mapVersion===undefined) return f===undefined&&!g.modern
  const recipe=campaignRecipe(g.mapSeed,!!f,!!g.modern)
  if(g.rulesVersion!==recipe.rulesVersion||g.mapVersion!==recipe.mapVersion) return false
  if(!f) return f===undefined
  if(!validMapSeed(g.mapSeed)||g.players.length!==2||!g.players.some(p=>p.bot)) return false
  return withWorld(g.mapSeed,()=>{
    const expected=frontierSites().frontier
    return f.harbor===expected.harbor&&f.inland===expected.inland&&f.crossing===expected.crossing
  },2)
}
export const recipeError='Unsupported campaign rules or map recipe. Load this world with a compatible release.'
