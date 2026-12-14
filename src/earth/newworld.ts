// SPDX-License-Identifier: AGPL-3.0-only
// Seed format 1, plus a second placement pass for 9–16 seats. The same seed
// and seat count must replay identically on both host and browser. See docs/newworld.md.
import { WIDTH, HEIGHT, distance, neighbors, radius, validMapSeed, type Terrain } from './grid.ts'

const cells=WIDTH*HEIGHT
export const CLASSIC_SEATS=8
type Random=()=>number
type World={terrain:Terrain[],rivers:number[],flow:[number,number][],starts:number[]}

// A full-cycle 32-bit counter followed by a reversible avalanche. Draws are
// independent of game order, room population and the global random stream.
function sequence(seed:number):Random {
  return ()=>{
    seed=(seed+0x9e3779b9)>>>0
    let x=Math.imul(seed^(seed>>>16),0x7feb352d)
    x=Math.imul(x^(x>>>15),0x846ca68b)
    return ((x^(x>>>16))>>>0)/4294967296
  }
}

// Blend smooth fields with progressively shorter wavelengths. Give each
// lattice row its own longitude offset so valleys don't run on a square grid.
// Every row closes at the date line, including the half-step on odd hex rows.
function noise(random:Random,bands:[number,number][]) {
  const values=new Float32Array(cells)
  for(const [step,amplitude] of bands) {
    const cols=WIDTH/step
    const shift=random()*step
    let upper=new Float32Array(WIDTH),lower=new Float32Array(WIDTH)
    function sample(row:Float32Array) {
      const lattice=Float32Array.from({length:cols},()=>(2*random()-1)*amplitude)
      const offset=random()*step
      for(let x=0;x<WIDTH;x++) {
        const u=(x+offset)/step, i=Math.floor(u), t=u-i, f=t*t*(3-2*t)
        row[x]=lattice[i%cols]*(1-f)+lattice[(i+1)%cols]*f
      }
    }
    sample(lower)
    let line=-1
    for(let y=0;y<HEIGHT;y++) {
      const pos=(y+shift)/step, i=Math.floor(pos)
      if(i!==line) {
        const temp=upper
        upper=lower
        lower=temp
        sample(lower)
        line=i
      }
      const t=pos-i, f=t*t*(3-2*t), base=y*WIDTH
      for(let x=0;x<WIDTH;x++) {
        const a=upper[x]*(1-f)+lower[x]*f
        if(y&1) {
          const next=(x+1)%WIDTH
          values[base+x]+=.5*(a+upper[next]*(1-f)+lower[next]*f)
        } else values[base+x]+=a
      }
    }
  }
  return values
}

function latitude(tile:number) {
  return Math.abs(Math.floor(tile/WIDTH)+.5-HEIGHT/2)*180/HEIGHT
}

// Select a sea level by rank. High, flat seeds and low, jagged seeds both
// leave room for empires and enough navigable ocean to separate them.
function continents(random:Random) {
  // Displace both axes before sampling to break long grid-aligned shores.
  const rock=noise(random,[[120,145],[60,96],[30,67],[15,43],[8,29],[4,19],[2,11]])
  const bendX=noise(random,[[45,16],[15,6],[4,2]])
  const bendY=noise(random,[[45,16],[15,6],[4,2]])
  const height=new Int16Array(cells), histogram=new Int32Array(1025)
  for(let i=0;i<cells;i++) {
    const x=(i%WIDTH+WIDTH+bendX[i])%WIDTH
    const y=Math.min(HEIGHT-2,Math.max(0,Math.floor(i/WIDTH)+bendY[i]))
    const left=Math.floor(x), right=(left+1)%WIDTH, row=Math.floor(y)*WIDTH
    const u=x-left,v=y-Math.floor(y)
    const a=rock[row+left]*(1-u)+rock[row+right]*u
    const b=rock[row+WIDTH+left]*(1-u)+rock[row+WIDTH+right]*u
    const lat=latitude(i)
    const polar=Math.max(0,lat-59+bendY[i]*.28,1.5*(lat-67))
    height[i]=Math.max(-512,Math.floor(a*(1-v)+b*v-polar*polar*2))
    histogram[height[i]+512]++
  }
  let level=512, target=cells*(.33+.04*random())
  while(target>0) {target-=histogram[level+512];level--}

  // Measure whole connected regions, including those crossing the seam.
  // Remove tiny isolated rocks and ponds. Negative regions denote water.
  const region=new Int32Array(cells), area=[0], queue=new Int32Array(cells)
  const minor:Int32Array[]=[]
  let sea=0, water=0
  for(let i=0;i<cells;i++) {
    if(region[i]) continue
    const dry=height[i]>level, id=area.length*(dry?1:-1)
    let count=1
    queue[0]=i
    region[i]=id
    for(let head=0;head<count;head++) {
      for(const to of neighbors(queue[head])) if(!region[to] && (height[to]>level)===dry) {
        region[to]=id
        queue[count++]=to
      }
    }
    area.push(count)
    if(!dry) {
      water+=count
      if(area[sea]<count) sea=-id
    }
    if(count<(dry?4:9)) minor.push(queue.slice(0,count))
  }
  for(const patch of minor.sort((a,b)=>a.length-b.length)) {
    let largest=0
    for(const tile of patch) for(const to of neighbors(tile)) {
      if(region[to]!==region[tile] && area[Math.abs(region[to])]>area[Math.abs(largest)]) largest=region[to]
    }
    for(const tile of patch) region[tile]=largest
  }
  return {region,area,height,level,sea,water}
}
type Land=ReturnType<typeof continents>

// Grow drainage basins inland from every shore. It costs more to cross
// ridges. Each cell has the same cost from any direction, so the first
// downstream neighbor to reach it is optimal. Small integer costs allow a
// bucket queue, and the strictly increasing cost rules out river cycles.
function drainage(random:Random,{region,height,level}:Land,terrain:Terrain[]) {
  const outlet=new Int32Array(cells).fill(-1), length=new Int32Array(cells)
  const pending:number[][]=[[]], order:number[]=[]
  for(let i=0;i<cells;i++) if(region[i]>0) {
    for(const to of neighbors(i)) if(region[to]<0) {
      terrain[to]='coast'
      if(outlet[i]!==-1) continue
      outlet[i]=to
      length[i]=1
      pending[0].push(i)
    }
  }
  for(let cost=0;cost<pending.length;cost++) {
    if(!pending[cost]) continue
    for(const tile of pending[cost]) {
      order.push(tile)
      for(const to of neighbors(tile)) if(region[to]>0 && outlet[to]===-1) {
        outlet[to]=tile
        length[to]=length[tile]+1
        const rise=Math.floor(Math.max(0,height[to]-level)/12)
        const delay=1+rise*rise+Math.floor(random()*11)
        const layer=pending[cost+delay]??=[]
        layer.push(to)
      }
    }
  }
  // Accumulate runoff from high ground to sea. Only draw channels draining
  // a substantial catchment, from a spring at least five steps inland.
  const basin=new Int32Array(cells), river=new Uint8Array(cells)
  const rivers:number[]=[], flow:[number,number][]=[]
  for(let j=order.length-1;j>=0;j--) {
    const i=order[j], to=outlet[i]
    basin[i]++
    basin[to]+=basin[i]
    if(!river[i] && (length[i]<5 || basin[i]<62)) continue
    river[i]=river[to]=1
    rivers.push(i)
    flow.push([i,to])
  }
  return {rivers,flow,length}
}

function climate(random:Random,{region,height,level}:Land,terrain:Terrain[]) {
  const rain=noise(random,[[45,70],[18,44],[6,22],[2,19]])
  const ridge=noise(random,[[36,90],[12,44],[4,20]])
  for(let i=0;i<cells;i++) {
    const lat=latitude(i), wet=rain[i]
    if(region[i]<0) {
      const x=i%WIDTH, band=i<cells/2 ? 14 : HEIGHT-15
      if(lat>83+rain[band*WIDTH+x]*.026 && terrain[i]!=='coast') terrain[i]='ice'
      continue
    }
    const altitude=height[i]-level
    const fold=Math.abs(ridge[i])+random()*12
    if(altitude>45 && fold<14) terrain[i]='mountains'
    else if((altitude>28 && fold<27) || random()<.04) terrain[i]='hills'
    else if(lat>61+wet*.055) terrain[i]='tundra'
    else if(lat<14+wet*.08 && wet> -30) terrain[i]='jungle'
    else if(wet< -15-Math.abs(25-lat)*3 && lat<44) terrain[i]='desert'
    else if(wet>26-Math.max(0,lat-36)*1.8) terrain[i]='forest'
    else terrain[i]=wet+random()*52>14?'grass':'plains'
  }
}

type Candidate={ tile:number, coastal:boolean, score:number, gap:number }

function positions(random:Random,{region,area,sea}:Land,terrain:Terrain[],rivers:number[],length:Int32Array,expanded:boolean) {
  const sites:Candidate[]=[]
  const usable=(t:number)=>region[t]>0 && terrain[t]!=='mountains'
  for(const tile of rivers) {
    if(area[region[tile]]<600 || latitude(tile)>60) continue
    const ring=neighbors(tile)
    if(ring.filter(usable).length<4) continue
    if(!ring.some(t=>terrain[t]==='grass'||terrain[t]==='plains')) continue
    if(radius(tile,2).filter(usable).length<11) continue
    // Leave room for pasture, livestock and ore in the surrounding region.
    // Impose the same ocean access requirement on ports and inland sites.
    const frontier=radius(tile,4).filter(t=>distance(tile,t)>1)
    if(!frontier.some(t=>region[t]===-sea)) continue
    if(frontier.filter(t=>terrain[t]==='plains'||terrain[t]==='grass').length<2) continue
    if(!frontier.some(t=>terrain[t]==='forest'||terrain[t]==='hills'||terrain[t]==='mountains')) continue
    const nearby=radius(tile,5)
    let fertile=0, productive=0
    for(const t of nearby) if(region[t]===region[tile]) {
      if(terrain[t]==='grass'||terrain[t]==='plains'||terrain[t]==='jungle') fertile++
      if(terrain[t]==='hills'||terrain[t]==='forest') productive++
    }
    if(fertile+productive<43) continue
    // Reward mixed hinterlands and easy access to the sea without clustering
    // all empires on one particularly fertile river.
    const score=Math.min(fertile,30)+Math.min(productive,14)+random()*9-Math.min(13,length[tile])
    sites.push({tile,coastal:length[tile]===1,score,gap:WIDTH})
  }

  // Prefer sites far from previous homelands and alternate coast/inland.
  // Choose seats in pairs so even a two-player game has early diplomacy.
  const starts:number[]=[], steps=new Uint8Array(cells)
  const coastalFirst=random()<.5
  function select(tile:number) {
    starts.push(tile)
    for(const site of sites) site.gap=Math.min(site.gap,distance(site.tile,tile))
  }
  function neighbor(anchor:Candidate) {
    // Test actual overland routes. Two good sites on opposite sides of a
    // strait may appear close yet have no useful early contact.
    steps.fill(0)
    steps[anchor.tile]=1
    const open=[anchor.tile]
    for(const from of open) if(steps[from]<=22) {
      for(const to of neighbors(from)) if(region[to]>0 && !steps[to]) {
        steps[to]=steps[from]+1
        open.push(to)
      }
    }
    let chosen=-1, best=-Infinity
    for(const {tile,coastal,gap,score} of sites) {
      if(gap<12 || !steps[tile] || distance(tile,anchor.tile)<12) continue
      const value=score+(coastal===anchor.coastal?16:0)-Math.abs(steps[tile]-17)*3
      if(value>best) {chosen=tile;best=value}
    }
    return chosen
  }
  function fill(pairs:number,limit:number) {
    while(starts.length<25) {
      const target=(starts.length%4<2)===coastalFirst
      const rating=(s:Candidate)=>s.score+Math.min(s.gap,120)*.4+(s.coastal===target?16:0)
      const ranked=sites.filter(s=>s.gap>=12).sort((a,b)=>rating(b)-rating(a))
      if(!ranked.length) break
      if(starts.length>=pairs*2) {
        select(ranked[0].tile)
        continue
      }
      let mate=-1
      for(const anchor of ranked.slice(0,limit)) {
        mate=neighbor(anchor)
        if(mate!==-1) {
          select(anchor.tile)
          select(mate)
          break
        }
      }
      if(mate===-1) break
    }
  }

  // Always validate the original placement first. Starting with more pairs
  // can otherwise reject a previously valid coast and silently change the
  // entire seed. The second pass uses no additional random draws.
  fill(4,40)
  if(!expanded || starts.length!==25) return starts
  const classic=starts.splice(0)
  for(const site of sites) site.gap=WIDTH
  for(const tile of classic.slice(0,CLASSIC_SEATS)) select(tile)
  fill(8,sites.length)
  // Prefer valid districts to re-rolling the terrain if a rare map lacks
  // four additional pairs with short overland routes.
  return starts.length===25?starts:classic
}

export function generateWorld(seed:number,seats=0):World {
  if(!validMapSeed(seed)) throw new RangeError('Invalid New World seed')
  const random=sequence(seed)
  for(let attempt=0;attempt<3;attempt++) {
    const land=continents(random)
    if(attempt<2 && land.area[land.sea]<land.water*.92) continue
    const terrain:Terrain[]=Array(cells).fill('ocean')
    const {rivers,flow,length}=drainage(random,land,terrain)
    climate(random,land,terrain)
    for(const tile of rivers) terrain[tile]='grass'
    const starts=positions(random,land,terrain,rivers,length,seats>CLASSIC_SEATS)
    if(starts.length===25) return {terrain,rivers,flow,starts}
  }
  throw new Error('Insufficient starting sites on this map')
}
