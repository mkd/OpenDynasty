// SPDX-License-Identifier: AGPL-3.0-only
// This recipe chooses sites on the original generated atlas. It never writes
// to the world cache or puts a rival's starting hex in the player projection.
import { distance, land, neighbors, radius, riverTiles, terrain, validMapSeed, withWorld, world } from './geography.ts'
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
type Sites={frontier:Frontier,rival:number}
const sites=new WeakMap<typeof world,Sites>()
const pairs=new WeakMap<typeof world,Sites>()

// The first legal inland rival often had almost twice the working land of the
// harbor. Compare both districts before assigning starts in the second ruleset.
// No resources are added. Scores are independent of seat and civilization.
function district(t:number) {
  const ring=[t,...neighbors(t)]
  const deposits=ring.map(resourceAt)
  const food=Number(['grass','plains','jungle'].includes(terrain[t]))+Number(riverTiles.has(t))+
    Number(deposits.some(id=>id==='fruit'||id==='deer'))
  const production=Number(['forest','hills'].includes(terrain[t]))+
    Number(deposits.includes('cattle'))+Number(deposits.includes('stone'))
  const room=radius(t,3).filter(land).length
  return {food,production,room}
}
function pairedSites() {
  let best:Sites|undefined, score=Infinity
  const districts=new Map<number,ReturnType<typeof district>>()
  function get(t:number) {
    if(!districts.has(t)) districts.set(t,district(t))
    return districts.get(t)!
  }
  for(const crossing of world.starts) {
    if(!riverTiles.has(crossing)||neighbors(crossing).filter(land).length<5) continue
    const steps=walking(crossing,11)
    const ports=[...steps].filter(([t,n])=>n>=6&&habitable(t)&&neighbors(t).filter(land).length>=3&&coastal(t))
    for(const [harbor,n] of ports) {
      if(n>9||!neighbors(harbor).some(t=>resourceAt(t)==='fish')) continue
      const inland=[...walking(harbor,2).keys()].find(t=>
        habitable(t)&&!coastal(t)&&steps.get(t)!<n&&neighbors(t).some(x=>resourceAt(x)==='stone'))
      if(inland===undefined) continue
      for(const [rival,m] of ports) {
        if(m<7||distance(harbor,rival)<n+m-2||!neighbors(rival).some(t=>resourceAt(t)==='fish')) continue
        const a=get(harbor), b=get(rival)
        const gap=Math.abs(a.room-b.room)+Math.abs(n-m)+4*Math.abs(a.food-b.food)+
          5*Math.abs(a.production-b.production)+Math.max(0,20-Math.min(a.room,b.room))
        if(gap>=score) continue
        score=gap
        best={frontier:{crossing,harbor,inland},rival}
        if(!score) return best
      }
    }
  }
  return best
}
export function frontierSites(modern=false):Sites {
  if(modern) {
    if(!pairs.has(world)) pairs.set(world,pairedSites()??frontierSites())
    return pairs.get(world)!
  }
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
export function campaignRecipe(seed?:number,frontier=false,rules:boolean|'living'=false) {
  return {
    rulesVersion:rules==='living'?(frontier?'frontier-v3':'classic-v3'):rules?(frontier?'frontier-v2':'classic-v2'):(frontier?'frontier-v1':'classic-v1'),
    mapVersion:seed===undefined?'earth-hex-4':'new-world-v1'
  } as const
}
export function supportedRecipe(g:Pick<Game,'mapSeed'|'players'|'rulesVersion'|'mapVersion'|'frontier'|'modern'>) {
  const f=g.frontier
  if(g.modern!==undefined&&g.modern!==true||g.players.some(p=>p.modern!==g.modern)) return false
  // A v3 world must have the new rules on every seat. A stale release
  // will reject its unrecognized version instead of silently changing yields.
  const living=g.rulesVersion==='classic-v3'||g.rulesVersion==='frontier-v3'
  if((living&&!g.modern)||g.players.some(p=>p.living!==(living?true:undefined))) return false
  if(g.rulesVersion===undefined&&g.mapVersion===undefined) return f===undefined&&!g.modern
  const recipe=campaignRecipe(g.mapSeed,!!f,living?'living':!!g.modern)
  if(g.rulesVersion!==recipe.rulesVersion||g.mapVersion!==recipe.mapVersion) return false
  if(!f) return f===undefined
  if(!validMapSeed(g.mapSeed)||g.players.length!==2||!g.players.some(p=>p.bot)) return false
  return withWorld(g.mapSeed,()=>{
    const expected=frontierSites(g.modern).frontier
    return f.harbor===expected.harbor&&f.inland===expected.inland&&f.crossing===expected.crossing
  },2)
}
export const recipeError='Unsupported campaign rules or map recipe. Load this world with a compatible release.'
