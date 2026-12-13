// SPDX-License-Identifier: AGPL-3.0-only
import { channels, continents, deserts, inlandWaters, islands, mountainChains, waterways, type Shape } from './land.ts'

export const WIDTH = 720, HEIGHT = 360
export const MAP_VERSION=`${WIDTH}x${HEIGHT}`
export const CELL_DEGREES = 360 / WIDTH
export type Terrain = 'ocean' | 'coast' | 'plains' | 'forest' | 'desert' | 'hills' |
  'mountains' | 'tundra' | 'ice' | 'grass' | 'jungle'

const cells = WIDTH * HEIGHT
const row = (tile:number) => Math.floor(tile / WIDTH)
const col = (tile:number) => tile % WIDTH
const wrap = (x:number) => (x % WIDTH + WIDTH) % WIDTH
const valid = (i:number) => Number.isInteger(i) && i>=0 && i<cells

/** North and south are bounded. Longitude wraps across the date line. */
export function coord(lon:number, lat:number) {
  const x = wrap(Math.floor((180 + lon)/CELL_DEGREES))
  const y = Math.min(HEIGHT-1, Math.max(0, Math.floor((90-lat)/CELL_DEGREES)))
  return y * WIDTH + x
}

/** Return the center of the cell, in degrees east and north. */
export function coordinates(tile:number) {
  if (!valid(tile)) throw new RangeError('Outside the Earth grid')
  return {lon:(col(tile)+.5)*CELL_DEGREES-180, lat:90-(row(tile)+.5)*CELL_DEGREES}
}

export function neighbors(i:number) {
  if (!valid(i)) return []
  const output:number[] = []
  for (let y=Math.max(0,row(i)-1); y<=Math.min(HEIGHT-1,row(i)+1); y++) {
    for (let x=col(i)-1; x<=col(i)+1; x++) {
      const other = y*WIDTH+wrap(x)
      if (other!==i) output.push(other)
    }
  }
  return output
}

/** One straight-line step without considering terrain or occupation. */
export function directStep(from:number,to:number) {
  const east=wrap(col(to)-col(from))
  const dx=east>WIDTH/2?east-WIDTH:east
  const y=row(from)+Math.sign(row(to)-row(from))
  return y*WIDTH+wrap(col(from)+Math.sign(dx))
}

export function distance(a:number, b:number) {
  const dx = Math.abs(col(a)-col(b))
  return Math.max(Math.min(dx, WIDTH-dx), Math.abs(row(a)-row(b)))
}

/** Intersect closed coastline polygons with the center of each row. */
function raster(polygons: Shape[]) {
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

/** Sample closely enough that two successive points never skip a cell. */
function trace(lines:Shape[]) {
  const mask=new Uint8Array(cells)
  for (const line of lines) {
    let [x,y]=line[0]
    for (const [u,v] of line) {
      const steps=Math.max(1, Math.ceil(2*Math.hypot(u-x,v-y)/CELL_DEGREES))
      for (let j=1;j<=steps;j++) mask[coord(x+(u-x)*j/steps, y+(v-y)*j/steps)]=1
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

// Do the neighborhood expansion once, while loading the atlas.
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

export const { terrain, rivers } = buildEarth()

export function land(i:number) {
  return valid(i) && terrain[i]!=='ice' && terrain[i]!=='coast' && terrain[i]!=='ocean'
}

/** Search wrapped Chebyshev rings, tie-breaking by straight-line distance. */
export function nearestTile(i:number,accept:(tile:number)=>boolean) {
  if (!valid(i)) throw new RangeError('Outside the Earth grid')
  if (accept(i)) return i
  const x=col(i), y=row(i)
  for(let r=1;r<=Math.max(WIDTH/2,HEIGHT-1);r++) {
    let best=-1, shortest=Infinity
    for(let dy=-r;dy<=r;dy++) {
      if(y+dy<0 || y+dy>=HEIGHT) continue
      const step=Math.abs(dy)===r ? 1 : r*2
      for(let dx=-r;dx<=r;dx+=step) {
        const tile=(y+dy)*WIDTH+wrap(x+dx)
        const d=dx*dx+dy*dy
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
