// SPDX-License-Identifier: AGPL-3.0-only
// Ambient animals belong to the atlas. They have no orders, yields or save data.
import { civs } from './content.ts'
import { coord, coordinates, neighbors, origin, radius, terrain } from './geography.ts'
import { inlandWaters } from './land.ts'
import { resourceAt } from './resources.ts'

export type Animal = 'elephant'|'zebra'|'tiger'|'kangaroo'|'bison'|'bear'|'fox'|'boar'|
  'ibex'|'llama'|'polar'|'yak'|'whale'|'dolphins'
type Density = 'quiet'|'natural'|'abundant'

// Deliberate encounters in starting regions and along nearby sea lanes.
// The first of each group survives quiet mode, independent of the players.
const encounters:Record<string,[number,number,Animal][]>={
  egypt:[[31.75,30.25,'boar'],[30.25,29.25,'fox'],[30.25,32.25,'whale']],
  rome:[[11.75,41.25,'dolphins'],[13.75,42.25,'boar'],[11.25,42.75,'fox'],[10.75,41.75,'whale']],
  china:[[112.25,34.75,'fox'],[113.75,35.75,'tiger']],
  maya:[[-87.25,17.75,'dolphins'],[-86.75,16.75,'whale']],
  india:[[79.25,25.75,'tiger'],[81.25,26.25,'elephant']],
  greece:[[22.25,37.25,'fox'],[24.25,37.75,'dolphins'],[23.75,38.75,'boar'],[24.25,36.25,'whale']],
  persia:[[52.25,30.25,'fox'],[51.75,26.75,'whale']],
  mali:[[-7.25,13.25,'elephant']],
  japan:[[135.25,36.25,'dolphins'],[136.75,34.75,'fox'],[134.75,34.75,'boar'],[136.75,33.75,'whale']],
  inca:[[-72.75,-13.25,'llama']],
  norse:[[12.25,59.25,'bear'],[10.25,58.25,'whale'],[10.25,59.75,'fox']],
  haudenosaunee:[[-77.25,43.25,'bison'],[-74.75,43.25,'fox']],
  swahili:[[38.25,-6.75,'elephant'],[40.25,-6.25,'dolphins'],[40.25,-7.75,'whale']],
  khmer:[[103.25,12.75,'elephant'],[104.75,12.25,'tiger'],[102.75,11.25,'whale']],
  ethiopia:[[38.25,13.75,'zebra'],[39.75,12.75,'ibex']],
  mongolia:[[102.25,46.25,'yak'],[104.25,47.75,'ibex']]
}
const fixed=new Map<number,{id:Animal,quiet:boolean}>()
const reserved=new Set<number>(),opening=new Set<number>()
for(const civ in civs) {
  const start=origin(civ)
  for(const t of radius(start,1)) reserved.add(t)
  for(const t of radius(start,4)) opening.add(t)
}
for(const sites of Object.values(encounters)) {
  for(const [index,[lon,lat,id]] of sites.entries()) {
    const tile=coord(lon,lat)
    if(reserved.has(tile)||resourceAt(tile)) continue
    fixed.set(tile,{id,quiet:index===0})
    for(const t of radius(tile,1)) reserved.add(t)
  }
}

// The terrain raster also labels large lakes as coast or ocean. Keep marine
// mammals away from their basins, including the Canadian and Siberian lakes.
const lakes=inlandWaters.map(shape=>{
  const x=shape.map(p=>p[0]),y=shape.map(p=>p[1])
  return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]
})

function water(tile:number) {
  return terrain[tile]==='coast'||terrain[tile]==='ocean'
}

// Approximate historical ranges at half-degree resolution. Restrict animals
// to their regions even when another continent has the same terrain.
function habitat(tile:number,roll:number):Animal|undefined {
  const {lon:x,lat:y}=coordinates(tile),ground=terrain[tile]
  const inRange=(west:number,east:number,south:number,north:number)=>
    x>=west && x<=east && y>=south && y<=north
  if(water(tile)) {
    if(Math.abs(y)>76||lakes.some(([w,e,s,n])=>inRange(w,e,s,n))) return
    const dolphins=ground==='coast' ? .75 : .45
    return Math.abs(y)<=56 && roll<dolphins?'dolphins':'whale'
  }
  if(ground==='ice'||ground==='tundra') {
    if(y>=65 && ((y>=83 && roll<.05)||neighbors(tile).some(water))) return 'polar'
    return
  }
  const ridge=ground==='mountains'||ground==='hills'
  const woods=ground==='forest'||ground==='jungle'
  const open=ground==='plains'||ground==='grass'
  if(inRange(113,154,-44,-10)) return !ridge && !woods?'kangaroo':undefined
  if(inRange(-79,-69,-17,-5)||inRange(-71,-65,-29,-17)) return ridge||open?'llama':undefined
  if(inRange(-169,-60,28,69)) {
    if(x<-105 && (ridge||woods) && y>42) return 'bear'
    if(inRange(-117,-77,30,58) && open && roll<.78) return 'bison'
    if(!ridge && y>32) return 'fox'
    return
  }
  if(inRange(-18,50,-34,16) && !(x>42 && y<0)) {
    if(ridge && inRange(36,41,11,15)) return 'ibex'
    if(x>15 && x<42 && (open||ground==='hills') && roll<.58) return 'zebra'
    if((woods||open) && x<42) return 'elephant'
    return
  }
  if(woods && inRange(95,108,-6,6)) return roll<.35?'elephant':'tiger'
  if(inRange(-11,180,4,68)) {
    if(ridge && (inRange(-9,16,36,49)||inRange(35,42,16,32)||inRange(44,106,28,50))) {
      if(x>76 && y<38 && roll<.55) return 'yak'
      return 'ibex'
    }
    if(inRange(74,105,30,37) && open) return 'yak'
    if(woods && inRange(79,82,5,10)) return 'elephant'
    if(woods && (inRange(72,113,6,36)||inRange(125,139,42,52))) {
      if(y<28 && roll<.42) return 'elephant'
      return 'tiger'
    }
    if(woods && y>45 && x>5 && roll<.6) return 'bear'
    if(woods || (open && y<55 && roll<.33)) return 'boar'
    if(!ridge && y>23) return 'fox'
  }
}

// Independent rolls for placement and species. A local minimum leaves a clear
// hex between neighbors, and all densities keep the same animal at each site.
function rank(tile:number) {
  let n=Math.imul(tile+0x165667b1,0x7feb352d)
  n=Math.imul(n^(n>>>16),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
const chance={quiet:.035,natural:.115,abundant:.30}

export function animalAt(tile:number,density:Density='natural'):Animal|undefined {
  if(!Number.isInteger(tile)||tile<0||tile>=terrain.length) return
  if(reserved.has(tile)) {
    const site=fixed.get(tile)
    if(density==='quiet' && !site?.quiet) return
    return site?.id
  }
  if(density!=='abundant' && opening.has(tile)) return
  const score=rank(tile)
  const limit=chance[density]*(terrain[tile]==='ocean' ? .15 : 1)
  if(score>=limit||resourceAt(tile)||neighbors(tile).some(t=>rank(t)<score)) return
  return habitat(tile,rank(tile+terrain.length))
}
