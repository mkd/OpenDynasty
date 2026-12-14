// SPDX-License-Identifier: AGPL-3.0-only
// Ambient animals belong to the atlas. They have no orders, yields or save data.
import { civs } from './content.ts'
import { coord, coordinates, neighbors, origin, radius, raster, terrain, world } from './geography.ts'
import { inlandWaters, type Shape } from './land.ts'
import { resourceAt } from './resources.ts'

export type Animal = 'elephant'|'zebra'|'tiger'|'kangaroo'|'bison'|'bear'|'fox'|'boar'|
  'ibex'|'llama'|'polar'|'yak'|'whale'|'dolphins'
type Density = 'quiet'|'natural'|'abundant'

// Compact the existing Earth scan converter's result into one bit per hex.
// Shapes use the atlas convention [longitude, latitude] and split at ±180°.
export function region(...shapes:Shape[]) {
  const cells=raster(shapes), bits=new Uint8Array(Math.ceil(cells.length/8))
  for(let i=0;i<cells.length;i++) if(cells[i]) bits[i>>>3]|=1<<(i&7)
  return (tile:number)=>!!(bits[tile>>>3]&(1<<(tile&7)))
}

// The Bosporus is narrower than one cell. The atlas cuts out the Black Sea
// alongside inland lakes, but its dolphins still have access to the ocean.
const basin=region(...inlandWaters)
const blackSea=region([[26,41],[42,41],[42,47],[26,47]])
export const tibetanPlateau=region([[78,34],[87,29],[96,30],[99,36],[83,36]])
const sheltered=region(
  [[-5.5,35],[-5.5,37],[5,46],[42,47],[42,30],[10,30]],       // Mediterranean
  [[12,54],[19,53],[31,55],[31,67],[14,67]],                  // Baltic
  [[46,24],[55,24],[57,27],[52,32],[46,30]],                  // Persian Gulf
  [[100,8],[105,8],[105,14],[100,14]],                        // Gulf of Thailand
  [[31,29],[39,16],[42,16],[36,30]]                           // Northern Red Sea
)

function water(tile:number) {
  return terrain[tile]==='coast'||terrain[tile]==='ocean'
}

// Large open basins host marine life. Isolated lakes get freshwater fish.
// Cache the component once per body of water on the displayed map.
const waters=new WeakMap<typeof world,Uint8Array>()
function openWater(tile:number) {
  let mask=waters.get(world)
  if(!mask) waters.set(world,mask=new Uint8Array(terrain.length))
  if(!mask[tile]) {
    const basin=[tile]
    mask[tile]=1
    for(const at of basin) for(const next of neighbors(at)) {
      if(!mask[next] && water(next)) {
        mask[next]=1
        basin.push(next)
      }
    }
    if(basin.length>=1500) for(const at of basin) mask[at]=2
  }
  return mask[tile]===2
}

export function marineWater(tile:number) {
  if(world.seed!==undefined) return water(tile) && openWater(tile)
  return water(tile) && (!basin(tile)||blackSea(tile))
}

// Historical ranges at game scale. Separate outlines keep species off islands
// and on the correct side of mountain chains, straits and major deserts.
const range={
  elephant:region(
    [[-17,14],[-5,16],[20,12],[37,15],[42,7],[41,-11],[33,-27],[27,-34],
      [20,-33],[16,-18],[11,-8],[6,4],[-14,7]],
    [[73,17],[77,21],[80,25],[79,28],[88,28],[96,29],[103,22],[109,16],
      [106,10],[101,10],[104,2],[101,1],[95,16],[87,21],[80,15],[77,8],[75,10]],
    [[79,5],[82,5],[82,10],[79,10]], [[94,6],[99,5],[106,-5],[104,-6],[95,3]]),
  zebra:region(
    [[35,14],[40,14],[42,2],[39,-14],[33,-25],[27,-34],[17,-32],[13,-16],
      [25,-9],[31,1],[33,7]]),
  tiger:region(
    [[72,23],[76,30],[89,28],[101,33],[109,37],[118,38],[122,32],
      [116,23],[107,11],[101,10],[104,2],[101,1],[95,16],[87,21],[77,8],[74,13]],
    [[95,6],[99,5],[106,-5],[114,-8],[114,-9],[105,-7],[95,2]],
    [[125,41],[129,43],[132,50],[138,51],[139,46],[133,42],[128,37]]),
  kangaroo:region([[115,-21],[131,-15],[141,-15],[149,-25],[146,-36],
    [130,-33],[115,-32]]),
  bison:region([[-120,60],[-110,61],[-98,54],[-96,48],[-77,44],[-77,38],
    [-88,35],[-102,30],[-109,32],[-109,43],[-116,48]]),
  bear:region(
    [[-169,68],[-129,70],[-99,62],[-109,49],[-107,42],[-115,43],[-130,55],[-164,54]],
    [[5,58],[27,69],[152,70],[179,62],[159,50],[138,43],[129,43],[118,50],
      [90,49],[68,53],[47,50],[40,44],[22,44],[12,45],[26,52],[13,56]],
    [[140,42],[146,42],[146,46],[140,46]]),
  fox:region(
    [[-168,68],[-130,68],[-70,63],[-57,48],[-75,33],[-89,31],[-124,39],[-162,55]],
    [[-11,50],[-8,36],[-11,30],[18,26],[34,27],[50,24],[67,29],[96,34],
      [119,27],[146,37],[180,60],[180,70],[15,69],[-11,58]]),
  boar:region(
    [[-10,36],[-7,44],[2,50],[22,59],[35,60],[67,56],[84,52],[120,52],
      [141,46],[143,38],[119,25],[106,10],[103,2],[94,15],[85,18],[77,8],
      [71,22],[73,31],[56,36],[42,36],[33,30],[30,30],[23,33],[5,37]]),
  ibex:region(
    [[-9,36],[2,36],[4,43],[-8,43]], [[5,45],[15,45],[15,48],[5,48]],
    [[35,11],[41,11],[41,16],[35,16]], [[32,20],[40,20],[38,31],[33,31]],
    [[69,32],[78,32],[89,42],[107,43],[107,49],[90,52],[74,43]]),
  llama:region([[-79,-5],[-75,-8],[-69,-13],[-65,-17],[-65,-27],[-69,-26],
    [-70,-18],[-76,-14]]),
  yak:region(
    [[74,35],[85,28],[100,27],[104,34],[97,38],[83,37]],
    [[88,48],[96,44],[105,45],[104,49],[92,51]])
}
type Terrestrial=keyof typeof range
const woods:Terrestrial[]=['elephant','tiger','bear','fox','boar']
const grass:Terrestrial[]=['elephant','zebra','kangaroo','bison','fox','boar','llama','yak']
const hills:Terrestrial[]=['zebra','bear','ibex','llama','yak']
const mountains:Terrestrial[]=['ibex','llama','yak']

// Curated sites and random sightings use exactly the same suitability rules.
function habitat(tile:number):Animal[] {
  const {lat,lon}=coordinates(tile),ground=terrain[tile]
  if(water(tile)) {
    if(!marineWater(tile)||Math.abs(lat)>70) return []
    if(world.seed===undefined && sheltered(tile)) return Math.abs(lat)<=56?['dolphins']:[]
    if(Math.abs(lat)>56) return ['whale']
    return ground==='coast'?['dolphins','dolphins','whale']:['dolphins','whale']
  }
  if(world.seed!==undefined) {
    const climate=Math.abs(lat)
    if(ground==='ice'||ground==='tundra')
      return lat>=62 && neighbors(tile).some(marineWater)?['polar']:[]
    if(ground==='mountains'||ground==='hills') return climate>36?['ibex','yak']:['llama','ibex']
    if(ground==='desert') return climate<36?['kangaroo']:['fox']
    if(ground==='jungle') return ['elephant','tiger']
    if(climate<27) return ground==='forest'?['boar','tiger']:['zebra','elephant']
    return ground==='forest'?['bear','fox','boar']:['fox','bison']
  }
  if(ground==='ice'||ground==='tundra') {
    // Arctic coast and the edge of pack ice. Exclude Fennoscandia and Iceland.
    return lat>=65 && (lon < -25 || lon>40 || lat>=74)
      && neighbors(tile).some(marineWater)?['polar']:[]
  }
  if(ground==='desert') {
    if(range.kangaroo(tile)) return ['kangaroo']
    return range.fox(tile) && lat<34?['fox']:[]
  }
  if(tibetanPlateau(tile)) return ['yak']
  const options=ground==='mountains'?mountains:ground==='hills'?hills:
    ground==='forest'||ground==='jungle'?woods:grass
  return options.filter(id=>range[id](tile))
}

// Deliberate encounters in starting regions and along nearby sea lanes.
// The first of each group survives quiet mode, independent of the players.
const encounters:Record<string,[number,number,Animal][]>={
  egypt:[[31.75,30.25,'boar'],[30.25,29.25,'fox'],[30.25,32.25,'dolphins']],
  rome:[[11.75,41.25,'dolphins'],[13.75,42.25,'boar'],[11.25,42.75,'fox']],
  china:[[112.25,34.75,'fox'],[113.75,35.75,'tiger']],
  maya:[[-87.25,17.75,'dolphins'],[-86.75,16.75,'whale']],
  india:[[79.25,25.75,'tiger'],[81.25,26.25,'elephant']],
  greece:[[22.25,37.25,'fox'],[24.25,37.75,'dolphins'],[23.75,38.75,'boar']],
  persia:[[52.25,30.25,'fox'],[51.75,26.75,'dolphins']],
  mali:[[-7.25,13.25,'elephant']],
  japan:[[135.25,36.25,'dolphins'],[136.75,34.75,'fox'],[134.75,34.75,'boar'],[136.75,33.75,'whale']],
  inca:[[-72.75,-13.25,'llama']],
  norse:[[12.25,59.25,'bear'],[10.25,58.25,'whale'],[10.25,59.75,'fox']],
  haudenosaunee:[[-77.25,43.25,'bison'],[-74.75,43.25,'fox']],
  swahili:[[38.25,-6.75,'elephant'],[40.25,-6.25,'dolphins'],[40.25,-7.75,'whale']],
  khmer:[[103.25,12.75,'elephant'],[104.75,12.25,'tiger'],[102.75,11.25,'dolphins']],
  ethiopia:[[38.25,13.75,'zebra'],[39.75,12.75,'ibex']],
  mongolia:[[102.25,46.25,'yak'],[104.25,47.75,'ibex']],
  spain:[[-4.25,41.75,'ibex'],[-2.75,41.75,'boar'],[-2.75,43.25,'dolphins']],
  england:[[-2.25,51.25,'fox'],[-.75,50.25,'dolphins']],
  america:[[-76.25,40.25,'fox'],[-74.25,38.75,'dolphins']],
  france:[[1.25,48.75,'boar'],[2.75,49.25,'fox']],
  finland:[[21.25,61.25,'bear'],[23.25,61.75,'fox']],
  sweden:[[16.75,59.25,'fox'],[17.75,60.75,'bear']],
  portugal:[[-9.75,41.25,'dolphins'],[-7.75,40.75,'boar'],[-8.25,42.25,'fox']],
  vietnam:[[105.25,20.75,'tiger'],[107.25,20.75,'dolphins'],[106.25,22.25,'boar']],
  indonesia:[[113.25,-7.75,'tiger'],[111.75,-8.75,'dolphins']]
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
    if(reserved.has(tile)||resourceAt(tile)||!habitat(tile).includes(id)) continue
    fixed.set(tile,{id,quiet:index===0})
    for(const t of radius(tile,1)) reserved.add(t)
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
  if(world.seed===undefined && reserved.has(tile)) {
    const site=fixed.get(tile)
    if(density==='quiet' && !site?.quiet) return
    return site?.id
  }
  if(world.seed===undefined && density!=='abundant' && opening.has(tile)) return
  const score=rank(tile)
  const limit=chance[density]*(terrain[tile]==='ocean' ? .15 : 1)
  if(score>=limit||resourceAt(tile)||neighbors(tile).some(t=>rank(t)<score)) return
  const local=habitat(tile)
  return local[Math.floor(rank(tile+terrain.length)*local.length)]
}
