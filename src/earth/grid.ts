// SPDX-License-Identifier: AGPL-3.0-only
export const WIDTH = 720, HEIGHT = 360
export const MAP_VERSION=`${WIDTH}x${HEIGHT}-hex-4`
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

/** Reserved absent seed means the historical Earth map. */
export function validMapSeed(value:unknown):value is number {
  return typeof value==='number' && Number.isInteger(value) && value>=1 && value<=0x7fffffff
}

export function tilePosition(i:number) {
  const {lon,lat}=coordinates(i)
  return Math.abs(lat)+'°'+(lat>=0?'N':'S')+' '+Math.abs(lon)+'°'+(lon>=0?'E':'W')
}
