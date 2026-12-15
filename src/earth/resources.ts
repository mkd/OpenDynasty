// SPDX-License-Identifier: AGPL-3.0-only
// The client and the authoritative server derive deposits from the same
// immutable Earth. A save needs no resource table and changing seats has no effect.
import { coordinates, neighbors, origin, terrain, world, radius, land, type Terrain } from './geography.ts'
import type { City, Empire } from './types.ts'

type Bonus = {food:number,production:number,gold:number,defense:number}
function deposit(name:string,requires:string,bonus:Partial<Bonus>) {
  return {name,requires,food:0,production:0,gold:0,defense:0,...bonus}
}
export const resources={
  fish:deposit('Fish','sailing',{food:1}),
  fruit:deposit('Fruit','',{food:1}),
  cattle:deposit('Cattle','farming',{food:1,production:1}),
  deer:deposit('Deer','',{food:1}),
  stone:deposit('Stone','stone',{production:1,defense:1}),
  iron:deposit('Iron','metal',{production:1,defense:1}),
  copper:deposit('Copper','metal',{production:1,gold:1}),
  gold:deposit('Gold','stone',{gold:2}),
  horses:deposit('Horses','wheel',{defense:1,gold:1})
}
export type ResourceId=keyof typeof resources

export function resourceEffect(source:ResourceId|Bonus) {
  const values=typeof source==='string'?resources[source]:source
  return (['food','production','gold','defense'] as const)
    .filter(key=>values[key]).map(key=>'+'+values[key]+' '+key).join(' · ')
}

// The first number is the chance per hundred hexes. Repeated entries weight
// the choice of deposit within that terrain. Sea life is denser near coasts.
const biomes:Record<Terrain,[number,ResourceId[]]>={
  ice:[0,[]],
  ocean:[4,['fish']],
  coast:[33,['fish']],
  grass:[30,['fruit','fruit','cattle','cattle','horses','deer','gold']],
  plains:[30,['horses','horses','cattle','cattle','fruit','deer','stone']],
  forest:[28,['deer','deer','deer','fruit','iron','stone']],
  jungle:[30,['fruit','fruit','fruit','deer','stone','gold']],
  hills:[32,['stone','stone','iron','iron','copper','copper','gold','deer']],
  mountains:[31,['iron','iron','stone','stone','gold','copper']],
  desert:[15,['copper','stone','stone','gold','iron','fruit']],
  tundra:[17,['deer','deer','iron','stone']]
}

// Starting areas are hand-balanced features of the atlas, present whether
// or not that civilization plays. Put both deposits beside the capital so
// that founding a city never obscures its two starting resources.
const homelands:Record<string,[ResourceId,ResourceId]>={
  egypt:['stone','fruit'], rome:['fish','fruit'], china:['cattle','deer'],
  maya:['stone','fruit'], india:['cattle','fruit'], greece:['copper','fruit'],
  persia:['iron','fruit'], mali:['gold','fruit'], japan:['fish','deer'],
  inca:['copper','deer'], norse:['iron','deer'], haudenosaunee:['stone','deer'],
  swahili:['fish','fruit'], khmer:['stone','fruit'], ethiopia:['cattle','fruit'],
  mongolia:['horses','deer'],
  spain:['horses','fruit'], england:['stone','deer'], america:['cattle','deer'],
  france:['cattle','fruit'], finland:['fish','deer'], sweden:['iron','deer'],
  portugal:['fish','fruit'], vietnam:['fish','fruit'], indonesia:['stone','fruit']
}
const landmarks=new Map<number,ResourceId|undefined>()
for(const [civ,pair] of Object.entries(homelands)) {
  const center=origin(civ), adjacent=neighbors(center).reverse()
  landmarks.set(center,undefined)
  for(const tile of adjacent) landmarks.set(tile,undefined)
  for(const id of pair) {
    const tile=adjacent.find(t=>!landmarks.get(t)&&biomes[terrain[t]][1].includes(id))
    if(tile!==undefined) landmarks.set(tile,id)
  }
}

// Reserve every district in this map's start list, even on unoccupied sites.
// Keep generation local to this atlas. Earth landmarks must not leak into a
// random continent, and reloading a game cannot re-roll nearby deposits.
type Landmarks=Map<number,ResourceId|undefined>
const districts=new WeakMap<typeof world,Landmarks>()
function startingDistricts() {
  const cached=districts.get(world)
  if(cached) return cached
  const result:Landmarks=new Map()
  for(const start of world.starts) {
    const ring=neighbors(start)
    const food=ring.find(t=>terrain[t]==='grass'||terrain[t]==='plains')
    const quarry=ring.find(t=>terrain[t]==='forest'||terrain[t]==='hills'||terrain[t]==='mountains')
      ??ring.find(t=>t!==food && land(t))
    if(food===undefined || quarry===undefined) throw new Error('Missing starting district.')
    result.set(start,undefined)
    for(const t of ring) result.set(t,undefined)
    result.set(food,'fruit')
    result.set(quarry,'stone')
  }
  for(const start of world.starts) {
    // Nearby deposits can lie across an inlet. The radius measures hexes, not a land route.
    const options=radius(start,4).filter(t=>!result.has(t))
    for(const id of ['cattle','iron','horses','fish'] as const) {
      const t=options.find(t=>!result.has(t)&&biomes[terrain[t]][1].includes(id))
      if(t!==undefined) result.set(t,id)
    }
  }
  districts.set(world,result)
  return result
}

export function resourceAt(tile:number):ResourceId|undefined {
  if(!Number.isInteger(tile)||tile<0||tile>=terrain.length) return
  const fixed=world.seed===undefined?landmarks:startingDistricts()
  if(fixed.has(tile)) return fixed.get(tile)
  const [chance,options]=biomes[terrain[tile]]
  // Independent of the terrain noise. One uniform draw determines whether
  // a deposit exists, then its rank within the weighted list above.
  let hash=Math.imul(tile+(world.seed??0)+0x9e3779b9,0x85ebca6b)
  hash=Math.imul(hash^(hash>>>13),0xc2b2ae35)
  const roll=((hash^(hash>>>16))>>>0)*100/4294967296
  if(roll>=chance) return
  const id=options[Math.floor(roll*options.length/chance)]
  // Keep the original draw and its yield. In regions without native deer,
  // the same food hex supplies fruit instead. Starting districts are fixed above.
  if(world.seed===undefined && id==='deer' && terrain[tile]!=='tundra') {
    const {lon,lat}=coordinates(tile)
    const africa=lon>=-18 && lon<60 && lat<24
    const oceania=(lon>112 && lat< -10) || (lon>130 && lat<0) || (lon< -145 && lat<25)
    if(africa||oceania) return 'fruit'
  }
  return id
}

type LocalDeposit={tile:number,id:ResourceId,locked:boolean,active:boolean}
function priority(a:LocalDeposit,b:LocalDeposit) {
  const x=resources[a.id],y=resources[b.id]
  return Number(a.locked)-Number(b.locked)||y.food-x.food||y.production-x.production||
    y.defense-x.defense||y.gold-x.gold||a.tile-b.tile
}

// A three-hex minimum between city centers makes these districts disjoint.
// One resident can work one deposit. Recalculate after growth, discovery or
// conquest so benefits always follow the current population and owner.
export function cityResources(city:Pick<City,'tile'|'population'|'pin'|'mandate'> & Partial<Pick<City,'building'>>,empire:Pick<Empire,'techs'|'modern'>) {
  const deposits:LocalDeposit[]=[]
  for(const tile of [city.tile,...neighbors(city.tile)]) {
    const id=resourceAt(tile)
    if(!id) continue
    const tech=resources[id].requires
    deposits.push({id,tile,locked:!!tech&&!empire.techs.includes(tech),active:false})
  }
  if(empire.modern) {
    const {pin,mandate}=city
    const industrial=mandate==='industry'||(mandate!=='growth'&&city.building==='research')
    deposits.sort((a,b)=>Number(a.locked)-Number(b.locked)||Number(b.tile===pin)-Number(a.tile===pin)||
      (industrial?resources[b.id].production-resources[a.id].production:0)||priority(a,b))
  } else deposits.sort(priority)
  const result={food:0,production:0,gold:0,defense:0,deposits}
  for(const [i,d] of deposits.entries()) {
    if(i>=city.population||d.locked) break
    d.active=true
    const bonus=resources[d.id]
    result.food+=bonus.food
    result.production+=bonus.production
    result.gold+=bonus.gold
    result.defense+=bonus.defense
  }
  return result
}
