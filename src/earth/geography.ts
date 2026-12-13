// SPDX-License-Identifier: AGPL-3.0-only
import { channels, continents, deserts, inlandWaters, islands, mountainChains, waterways, type Shape } from './land.ts'

export const WIDTH = 180, HEIGHT = 90
export type Terrain = 'ocean' | 'coast' | 'plains' | 'forest' | 'desert' | 'hills' |
  'mountains' | 'tundra' | 'ice' | 'grass' | 'jungle'

const cells = WIDTH * HEIGHT
const row = (tile:number) => Math.floor(tile / WIDTH)
const col = (tile:number) => tile % WIDTH
const wrap = (x:number) => (x % WIDTH + WIDTH) % WIDTH
const valid = (i:number) => Number.isInteger(i) && i>=0 && i<cells

/** North and south are bounded. Longitude wraps across the date line. */
export function coord(lon:number, lat:number) {
  const x = wrap(Math.floor((180 + lon)/2))
  const y = Math.min(HEIGHT-1, Math.max(0, Math.floor((90-lat)/2)))
  return y * WIDTH + x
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

export function distance(a:number, b:number) {
  const dx = Math.abs(col(a)-col(b))
  return Math.max(Math.min(dx, WIDTH-dx), Math.abs(row(a)-row(b)))
}

/** Intersect closed coastline polygons with the center of each two-degree row. */
function raster(polygons: Shape[]) {
  const mask = new Set<number>()
  for (const shape of polygons) {
    for (let y=0;y<HEIGHT;y++) {
      const lat = 89 - 2*y
      const hits:number[] = []
      let [ax,ay]=shape[shape.length-1]
      for (const [bx,by] of shape) {
        if ((ay>lat)!==(by>lat)) hits.push(ax + (bx-ax)*(lat-ay)/(by-ay))
        ax=bx
        ay=by
      }
      hits.sort((a,b)=>a-b)
      for (let j=0;j<hits.length;j+=2) {
        const first = Math.ceil((hits[j]+179)/2)
        for (let x=first;2*x-179<hits[j+1];x++) mask.add(y*WIDTH+x)
      }
    }
  }
  return mask
}

/** Sample closely enough that two successive points never skip a cell. */
function trace(lines:Shape[]) {
  const mask=new Set<number>()
  for (const line of lines) {
    let [x,y]=line[0]
    for (const [u,v] of line) {
      const steps=Math.max(1, Math.ceil(Math.hypot(u-x,v-y)))
      for (let j=1;j<=steps;j++) mask.add(coord(x+(u-x)*j/steps, y+(v-y)*j/steps))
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

function buildEarth() {
  const dry = raster(continents)
  for (const point of islands) dry.add(coord(...point))
  for (const point of channels) dry.delete(coord(...point))
  for (const i of raster(inlandWaters)) dry.delete(i)
  const arid=raster(deserts), peaks=trace(mountainChains), streams=trace(waterways)
  const terrain:Terrain[] = Array(cells).fill('ocean')
  const rivers:number[]=[]
  for (let i=0;i<cells;i++) {
    const lat=89-row(i)*2, lon=col(i)*2-179, abs=Math.abs(lat)
    if (!dry.has(i)) {
      if (lat>=83) terrain[i]='ice'
      else if (neighbors(i).some(n=>dry.has(n))) terrain[i]='coast'
      continue
    }
    const variation=noise(i)
    const greenland=lon>=-60 && lon<=-23 && lat>=67
    if (lat < -60 || lat>74 || greenland) terrain[i]='ice'
    else if (streams.has(i)) {
      rivers.push(i)
      terrain[i]=abs>64 ? 'tundra' : 'grass'
    }
    else if (peaks.has(i)) terrain[i]=variation<.71?'mountains':'hills'
    else if (abs > (lon>=5 && lon<=40 ? 67:63)) terrain[i]='tundra'
    else if (arid.has(i)) terrain[i]='desert'
    else if (variation<.1 || (variation<.56 && neighbors(i).some(n=>peaks.has(n)))) terrain[i]='hills'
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

export function nearestLand(i:number) {
  if (!valid(i)) throw new RangeError('Outside the Earth grid')
  if (land(i)) return i
  let nearest=-1, shortest=Infinity
  for (let j=0;j<cells;j++) {
    if (!land(j)) continue
    const d=distance(i,j)
    if (d<shortest) { nearest=j; shortest=d }
  }
  if (nearest===-1) throw new RangeError('No land on this map')
  return nearest
}
