// SPDX-License-Identifier: AGPL-3.0-only
import { CLASSIC_SEATS, generateWorld } from './newworld.ts'
import { civs } from './content.ts'
import { channels, continents, deserts, inlandWaters, islands, mountainChains, waterways, type Shape } from './land.ts'

import { WIDTH, HEIGHT, CELL_DEGREES, coord, coordinates, validMapSeed, type Terrain } from './grid.ts'
export * from './grid.ts'

const cells = WIDTH * HEIGHT
const row = (tile:number) => Math.floor(tile / WIDTH)
const col = (tile:number) => tile % WIDTH
const wrap = (x:number) => (x % WIDTH + WIDTH) % WIDTH
const valid = (i:number) => Number.isInteger(i) && i>=0 && i<cells

/** Intersect closed coastline polygons with the center of each row. */
export function raster(polygons: Shape[]) {
  const mask = new Uint8Array(cells)
  for (const shape of polygons) {
    for (let y=0;y<HEIGHT;y++) {
      const lat = 90 - CELL_DEGREES*(y+.5)
      const hits:number[] = []
      let [ax,ay]=shape[shape.length-1]
      for (const [bx,by] of shape) {
        if ((ay>lat)!==(by>lat)) hits.push(ax + (bx-ax)*(lat-ay)/(by-ay))
        ax=bx
        ay=by
      }
      hits.sort((a,b)=>a-b)
      for (let j=0;j<hits.length;j+=2) {
        const edge = (lon:number) => y*WIDTH+Math.ceil((lon+180)/CELL_DEGREES-.5)
        mask.fill(1,edge(hits[j]),edge(hits[j+1]))
      }
    }
  }
  return mask
}

/** Follow atlas samples in order. A raster diagonal can cross two hex edges. */
export function trace(lines:Shape[],link?:(from:number,to:number)=>void) {
  const mask=new Uint8Array(cells)
  for (const line of lines) {
    let [x,y]=line[0]
    let previous=coord(x,y)
    for (const [u,v] of line) {
      const steps=Math.max(1, Math.ceil(2*Math.hypot(u-x,v-y)/CELL_DEGREES))
      for (let j=1;j<=steps;j++) {
        const tile=coord(x+(u-x)*j/steps, y+(v-y)*j/steps)
        mask[tile]=1
        if(previous!==tile) link?.(previous,tile)
        previous=tile
      }
      x=u
      y=v
    }
  }
  return mask
}

// Fixed relief variation. Changing opponent count or restarting a game never
// moves the coast or changes the terrain underneath a saved settlement.
function noise(i:number) {
  let n = Math.imul(i+1, 0x7feb352d)
  n = Math.imul(n ^ (n>>>15), 0x846ca68b)
  return ((n ^ (n>>>16)) >>> 0) / 4294967296
}

// Preserve the original atlas's shore and peak masks for saved worlds.
// This is a one-cell dilation of a geographic raster, independent of movement.
function adjacent(mask:Uint8Array) {
  const result=new Uint8Array(cells)
  for(let i=0;i<cells;i++) if(mask[i]) {
    const x=col(i), left=x===0?WIDTH-1:-1, right=x===WIDTH-1?1-WIDTH:1
    for(let j=i-WIDTH;j<=i+WIDTH;j+=WIDTH) if(j>=0 && j<cells) {
      result[j+left]=result[j]=result[j+right]=1
    }
  }
  return result
}

function buildEarth() {
  const dry = raster(continents)
  for (const point of islands) dry[coord(...point)]=1
  for (const point of channels) dry[coord(...point)]=0
  const lakes=raster(inlandWaters)
  for(let i=0;i<cells;i++) if(lakes[i]) dry[i]=0
  const arid=raster(deserts), peaks=trace(mountainChains), streams=trace(waterways)
  const shore=adjacent(dry), foothills=adjacent(peaks)
  const terrain:Terrain[] = Array(cells).fill('ocean')
  const rivers:number[]=[]
  for (let i=0;i<cells;i++) {
    const {lat,lon}=coordinates(i), abs=Math.abs(lat)
    if (!dry[i]) {
      if (lat>=83) terrain[i]='ice'
      else if (shore[i]) terrain[i]='coast'
      continue
    }
    const variation=noise(i)
    const greenland=lon>=-60 && lon<=-23 && lat>=67
    if (lat < -60 || lat>74 || greenland) terrain[i]='ice'
    else if (streams[i]) {
      rivers.push(i)
      terrain[i]=abs>64 ? 'tundra' : 'grass'
    }
    else if (peaks[i]) terrain[i]=variation<.71?'mountains':'hills'
    else if (abs > (lon>=5 && lon<=40 ? 67:63)) terrain[i]='tundra'
    else if (arid[i]) terrain[i]='desert'
    else if (variation<.1 || (variation<.56 && foothills[i])) terrain[i]='hills'
    else if (abs<11 || (lon>95 && abs<21) || (lon<-70 && lat>0 && lat<20)) terrain[i]='jungle'
    else if ((lat>=50 && variation<.8) || (abs>=23 && variation<.41)) terrain[i]='forest'
    else if (abs<23 || variation<.66) terrain[i]='plains'
    else terrain[i]='grass'
  }
  return {terrain,rivers}
}

// ES module live bindings let the existing hex algorithms share one map
// without copying 259,200 cells into every saved game or command.
type World = {
  seed?:number, terrain:Terrain[], rivers:number[], riverTiles:ReadonlySet<number>,
  starts:number[], flow?:[number,number][]
}
const earthData=buildEarth()
const earth:World={...earthData,starts:[],riverTiles:new Set(earthData.rivers)}
const cache=new Map<number,World>()
export let world=earth
export let {terrain,rivers,riverTiles}=earth

function atlas(seed:number|undefined,seats:number):World {
  if(seed===undefined) return earth
  if(!validMapSeed(seed)) throw new Error('Choose a valid map seed.')
  // Seeds are positive. Negative cache keys isolate the larger rooms'
  // starting districts without changing the saved seed.
  const key=seats>CLASSIC_SEATS?-seed:seed
  let result=cache.get(key)
  if(result) cache.delete(key)
  else {
    const generation=generateWorld(seed,seats)
    result={seed,...generation,riverTiles:new Set(generation.rivers)}
    if(cache.size>=6) cache.delete(cache.keys().next().value!)
  }
  cache.set(key,result)
  return result
}
function activate(next:World) {
  world=next
  terrain=next.terrain
  rivers=next.rivers
  riverTiles=next.riverTiles
}

/** Browser only. Exactly one lobby preview or campaign owns the canvas. */
export function displayWorld(seed?:number,seats=0) {
  activate(atlas(seed,seats))
}

/** An asynchronous job may carry this descriptor across an await. Never
 * capture mutable map arrays or the active browser/engine world in that job. */
export type WorldContext=Readonly<{seed:number|undefined,seats:number}>
export function worldContext(seed:number|undefined,seats=0):WorldContext {
  return Object.freeze({seed,seats})
}

/** Bind the atlas only for a synchronous operation, including nested bot views.
 * Check both native async functions and an accidental returned thenable.
 * Always restore the caller's bindings, even on failure or a nested switch. */
export function inWorld<T>({seed,seats}:WorldContext,run:()=>T):T {
  if(Object.prototype.toString.call(run)==='[object AsyncFunction]')
    throw new TypeError('World operations must be synchronous.')
  const previous=world, next=atlas(seed,seats)
  if(next!==previous) activate(next)
  try {
    const result=run()
    if(result && typeof (result as Partial<PromiseLike<unknown>>).then==='function')
      throw new TypeError('World operations must be synchronous.')
    return result
  } finally {
    if(world!==previous) activate(previous)
  }
}

export function withWorld<T>(seed:number|undefined,run:()=>T,seats=0):T {
  return inWorld(worldContext(seed,seats),run)
}

export function land(i:number) {
  return valid(i) && terrain[i]!=='ice' && terrain[i]!=='coast' && terrain[i]!=='ocean'
}

/** Search wrapped hex rings, tie-breaking by geometric distance. */
export function nearestTile(i:number,accept:(tile:number)=>boolean) {
  if(!valid(i)) throw new RangeError('Outside the Earth grid')
  if(accept(i)) return i
  const x=col(i), y=row(i)
  for(let r=1;r<=Math.ceil((WIDTH+HEIGHT-1)/2);r++) {
    let best=-1, shortest=Infinity
    for(let dy=Math.max(-y,-r);dy<=Math.min(HEIGHT-1-y,r);dy++) {
      const span=2*r-Math.abs(dy)
      // Only the two extreme rows lie entirely on the ring. Other rows
      // contribute one cell from each end until they pass the date line.
      const stride=Math.abs(dy)===r ? 2 : 2*span
      for(let dx=-span;dx<=span;dx+=stride) {
        if(dx< -WIDTH || dx>=WIDTH) continue
        const c=x+(dx+(y&1)-((y+dy)&1))/2
        const tile=(y+dy)*WIDTH+wrap(c)
        const d=dx*dx+3*dy*dy
        if(d<shortest && accept(tile)) {best=tile;shortest=d}
      }
    }
    if(best!==-1) return best
  }
  throw new RangeError('No matching tile on this map')
}

export function nearestLand(i:number) {
  return nearestTile(i,land)
}

export function origin(civ:string,seat=0) {
  if(world.seed!==undefined) return world.starts[seat]
  const location=civs[civ], center=coord(location.lon,location.lat)
  return nearestTile(center,i=>land(i)&&terrain[i]!=='mountains')
}
