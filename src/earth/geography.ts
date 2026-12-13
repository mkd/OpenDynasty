// SPDX-License-Identifier: AGPL-3.0-only
import { civs } from './content.ts'
import { channels, continents, deserts, inlandWaters, islands, mountainChains, waterways, type Shape } from './land.ts'

export const WIDTH = 720, HEIGHT = 360
export const MAP_VERSION=`${WIDTH}x${HEIGHT}-hex-2`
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

// Keep legacy Earth atlas samples and save IDs stable. Hex geometry shifts
// odd rows east by half a column in projected space only. The camera scales
// column width and row spacing independently.
export function hexCenter(tile:number) {
  const y=row(tile)
  return {x:col(tile)+.5+.5*(y&1), y:y+.5}
}

/** Pick a pointy-top hex, including the two triangular caps in adjacent rows. */
export function hexAt(x:number,y:number) {
  const r=Math.max(0,Math.min(HEIGHT-1,Math.floor(y)))
  const dx=x-.5*(r&1)
  const c=Math.floor(dx)
  const dy=y-r-.5
  // Sloped edge joins a vertex at (0, 2/3) to a corner at (1/2, 1/3).
  if(3*Math.abs(dy)+2*Math.abs(dx-c-.5)>2) {
    const next=r+Math.sign(dy)
    if(next>=0 && next<HEIGHT) return next*WIDTH+wrap(Math.floor(x-.5*(next&1)))
  }
  return r*WIDTH+wrap(c)
}

// Clockwise edges starting at the top vertex. Index 0 is NE and 1 is E.
const steps=[[-1,0],[0,1],[1,0],[1,-1],[0,-1],[-1,-1]] as const
export function hexNeighbor(tile:number,direction:number) {
  if(!valid(tile) || !steps[direction]) return -1
  const [dy,dx]=steps[direction]
  const y=row(tile), next=y+dy
  if(next<0||next>=HEIGHT) return -1
  return next*WIDTH+wrap(col(tile)+dx+(dy ? y&1 : 0))
}

/** Stable reading order keeps initial units and bot tie breaks deterministic. */
export function neighbors(i:number) {
  if(!valid(i)) return []
  const output:number[]=[]
  const x=col(i), y=row(i), left=x-1+(y&1)
  if(y>0) output.push((y-1)*WIDTH+wrap(left),(y-1)*WIDTH+wrap(left+1))
  output.push(y*WIDTH+wrap(x-1),y*WIDTH+wrap(x+1))
  if(y+1<HEIGHT) output.push((y+1)*WIDTH+wrap(left),(y+1)*WIDTH+wrap(left+1))
  return output
}

// Doubled columns make the half-tile offset integral. The shortest wrapped
// horizontal displacement lies in [-WIDTH, WIDTH] in these units.
function deltaX2(a:number,b:number) {
  const dx=2*(col(b)-col(a))+(row(b)&1)-(row(a)&1)
  return dx>WIDTH ? dx-2*WIDTH : dx< -WIDTH ? dx+2*WIDTH : dx
}

/** One edge along a shortest unobstructed route, preferring a direct course. */
export function directStep(from:number,to:number) {
  if(from===to) return from
  const dx=deltaX2(from,to), dy=row(to)-row(from)
  // Compare the projection onto an east/west edge with a 60-degree step.
  if(Math.abs(dx)>3*Math.abs(dy)) return row(from)*WIDTH+wrap(col(from)+Math.sign(dx))
  const y=row(from), right=y&1
  const shift=dx>0 ? right : dx<0 ? right-1 : 0
  return (y+Math.sign(dy))*WIDTH+wrap(col(from)+shift)
}

export function distance(a:number,b:number) {
  const dy=Math.abs(row(a)-row(b))
  // Each diagonal step covers one row and one half-column. Any horizontal
  // distance left over costs one additional step per full column.
  return Math.max(dy,(dy+Math.abs(deltaX2(a,b)))/2)
}

/** All tiles within range, including the center. Visit each wrapped tile once. */
export function radius(tile:number,range:number) {
  if(!valid(tile) || !Number.isInteger(range) || range<0) return []
  const x=col(tile), y=row(tile), tiles:number[]=[]
  for(let r=Math.max(0,y-range);r<=Math.min(HEIGHT-1,y+range);r++) {
    const span=2*range-Math.abs(r-y)
    const first=x+((y&1)-(r&1)-span)/2
    const length=Math.min(span+1,WIDTH)
    for(let d=0;d<length;d++) tiles.push(r*WIDTH+wrap(first+d))
  }
  return tiles
}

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

export const { terrain, rivers } = buildEarth()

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

export function origin(civ:string) {
  const location=civs[civ], center=coord(location.lon,location.lat)
  return nearestTile(center,i=>land(i)&&terrain[i]!=='mountains')
}
