// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural river beds and floodplains, CC BY-SA 4.0.
import { HEIGHT, WIDTH, coord, riverTiles as river, terrain, trace, neighbors, world } from './geography.ts'
import { waterways } from './land.ts'
import { CHUNK, GRAIN, SIZE, index, random, surfaceNoise } from './relief.ts'

export { river }
const networks=new WeakMap<typeof world,{sources:Set<number>,reaches:Map<number,Set<number>>}>()
function riverNetwork() {
  const known=networks.get(world)
  if(known) return known
  const sources=new Set(world.flow?world.rivers:waterways.map(line=>coord(...line[0])))
  const reaches=new Map<number, Set<number>>()
  function link(from:number,to:number) {
    if(!river.has(from)) return
    let next=reaches.get(from)
    if(!next) reaches.set(from,next=new Set())
    next.add(to)
  }
  function connect(from:number,to:number) {
    link(from,to)
    link(to,from)
    if(world.flow) sources.delete(to)
  }
  if(world.flow) for(const [from,to] of world.flow) connect(from,to)
  else trace(waterways,connect)
  const network={sources,reaches}
  networks.set(world,network)
  return network
}
type Point={x:number,y:number}
function clamp(x:number) { return Math.min(1,Math.max(0,x)) }

// Scatter distance samples along a quadratic spline. Adjacent splines meet
// halfway between their nodes with a common tangent, including across chunks.
function curve(field:Float32Array,start:Point,control:Point,end:Point,bend:number,spring=false) {
  const dx=end.x-start.x, dy=end.y-start.y
  const length=Math.max(1,Math.hypot(dx,dy)), steps=Math.ceil(length*.7)
  for(let i=0;i<=steps;i++) {
    const t=i/steps, s=1-t, meander=Math.sin(2*t*Math.PI)*s*s*t*t*16*bend
    const x=s*s*start.x+2*t*s*control.x+t*t*end.x+dy/length*meander
    const y=s*s*start.y+2*t*s*control.y+t*t*end.y-dx/length*meander
    // Let a headwater start as a narrow runnel and widen downstream.
    const taper=spring ? 1/(.045+.955*t*t) : 1
    const x0=Math.max(0,Math.floor(x-10)), x1=Math.min(SIZE-1,Math.ceil(x+10))
    const y0=Math.max(0,Math.floor(y-10)), y1=Math.min(SIZE-1,Math.ceil(y+10))
    for(let v=y0;v<=y1;v++) for(let u=x0;u<=x1;u++) {
      const p=v*SIZE+u
      field[p]=Math.min(field[p],((u-x)*(u-x)+(v-y)*(v-y))*taper)
    }
  }
}

function bed(left:number,top:number) {
  const {sources,reaches}=riverNetwork()
  let field:Float32Array|undefined
  function node(x:number,y:number) {
    const rand=random(index(left+x,top+y)*2917)
    return {x:(x+.5*((top+y)&1)+.35+rand()*.3)*GRAIN,y:(y+.35+rand()*.3)*GRAIN}
  }
  for(let y=-1;y<=CHUNK;y++) for(let x=-2;x<=CHUNK;x++) {
    if(top+y<0||top+y>=HEIGHT) continue
    const id=index(left+x,top+y)
    if(!river.has(id)) continue
    field ??= new Float32Array(SIZE*SIZE).fill(100)
    const center=node(x,y), rand=random(id*317), ends:Point[]=[]
    function point(to:number) {
      const dx=(to%WIDTH-id%WIDTH+1.5*WIDTH)%WIDTH-WIDTH/2
      return node(x+dx,Math.floor(to/WIDTH)-top)
    }
    let mouth:number|undefined
    for(const to of reaches.get(id) ?? []) {
      if(!river.has(to)) { mouth=to; continue }
      const next=point(to)
      ends.push({x:(center.x+next.x)*.5,y:(center.y+next.y)*.5})
    }
    if(ends.length<2 && !sources.has(id)) {
      mouth ??= neighbors(id).find(tile=>terrain[tile]==='coast')
      if(mouth!==undefined) ends.push(point(mouth))
    }
    if(ends.length===2) curve(field,ends[0],center,ends[1],(rand()-.5)*16)
    else {
      if(!ends.length) ends.push({x:center.x+4,y:center.y-4})
      for(const end of ends) curve(field,center,center,end,(rand()-.5)*9,ends.length===1 && sources.has(id))
    }
  }
  return field
}

// The projected river shares the sea's shallow-water palette and animated
// surface. Only river chunks allocate a distance field or need this colour pass.
export function channels(data:Uint8ClampedArray,depth:Uint8Array,left:number,top:number,step:1|4=1) {
  const field=bed(left,top)
  if(!field) return
  const {cloud,ridge,period}=surfaceNoise()
  const side=SIZE/step
  for(let p=0;p<depth.length;p++) {
    const sample=step===1?p:(Math.floor(p/side)*SIZE+p%side)*step
    if(field[sample]>=100 || depth[p]!==255) continue
    const x=((left*GRAIN+sample%SIZE)%period+period)%period
    const y=((top*GRAIN+Math.floor(sample/SIZE))%period+period)%period
    const i=y*period+x, a=cloud[i], b=cloud[x*period+(y+173)%period]
    const gravel=ridge[((y*4+163)%period)*period+((x*3+65)%period)]
    const width=Math.min(7,Math.max(1.8,4.2+a*3+b*2.7+ridge[i]*3.9+gravel*3.2))
    const distance=Math.sqrt(field[sample]), edge=distance-width
    const water=clamp(.65-edge), shelf=clamp(1+.39*edge+gravel)
    const flood=clamp(1.2-edge*.2)*(.72+a*.37)*clamp((10-distance)*.5)
    const silt=clamp(.84-edge*.44+gravel*4+b*2)
    const ripple=ridge[((y*7)%period)*period+x]*78+gravel*65
    const bank=clamp(1-Math.abs(edge)*.67)*clamp(.15+gravel*5+b*.46)
    const k=4*p
    const red=data[k]+(77+122*silt+gravel*62-data[k])*flood
    const green=data[k+1]+(95+75*silt+gravel*57-data[k+1])*flood
    const blue=data[k+2]+(46+65*silt+gravel*51-data[k+2])*flood
    data[k]=red+(31+55*shelf+ripple-red)*water+bank*89
    data[k+1]=green+(76+56*shelf+ripple-green)*water+bank*69
    data[k+2]=blue+(90+46*shelf+ripple-blue)*water+bank*46
    if(water>.55) depth[p]=134
  }
}
