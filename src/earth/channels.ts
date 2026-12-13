// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural river beds and floodplains, CC BY-SA 4.0.
import { coord, rivers, terrain } from './geography.ts'
import { waterways } from './land.ts'
import { CHUNK, GRAIN, SIZE, index, random, surfaceNoise } from './relief.ts'

export const river=new Set(rivers)
const sources=new Set(waterways.map(line=>coord(...line[0])))
type Point={x:number,y:number}
function clamp(x:number) { return Math.min(1,Math.max(0,x)) }

// Scatter distance samples along a quadratic spline. Adjacent splines meet
// halfway between their nodes with a common tangent, including across chunks.
function curve(field:Float32Array,start:Point,control:Point,end:Point,bend:number) {
  const dx=end.x-start.x, dy=end.y-start.y
  const length=Math.max(1,Math.hypot(dx,dy)), steps=Math.ceil(length*.7)
  for(let i=0;i<=steps;i++) {
    const t=i/steps, s=1-t, meander=Math.sin(2*t*Math.PI)*s*s*t*t*16*bend
    const x=s*s*start.x+2*t*s*control.x+t*t*end.x+dy/length*meander
    const y=s*s*start.y+2*t*s*control.y+t*t*end.y-dx/length*meander
    const x0=Math.max(0,Math.floor(x-10)), x1=Math.min(SIZE-1,Math.ceil(x+10))
    const y0=Math.max(0,Math.floor(y-10)), y1=Math.min(SIZE-1,Math.ceil(y+10))
    for(let v=y0;v<=y1;v++) for(let u=x0;u<=x1;u++) {
      const p=v*SIZE+u
      field[p]=Math.min(field[p],(u-x)*(u-x)+(v-y)*(v-y))
    }
  }
}

function bed(left:number,top:number) {
  let field:Float32Array|undefined
  function node(x:number,y:number) {
    const rand=random(index(left+x,top+y)*2917)
    return {x:(x+.31+rand()*.38)*GRAIN,y:(y+.31+rand()*.38)*GRAIN}
  }
  for(let y=-1;y<=CHUNK;y++) for(let x=-1;x<=CHUNK;x++) {
    const id=index(left+x,top+y)
    if(!river.has(id)) continue
    field ??= new Float32Array(SIZE*SIZE).fill(100)
    const center=node(x,y), rand=random(id*317), ends:Point[]=[]
    let mouth:Point|undefined
    for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
      const to=index(left+x+dx,top+y+dy)
      if(!river.has(to)) {
        if(terrain[to]==='coast' && !mouth) mouth={x:center.x+dx*GRAIN*.86,y:center.y+dy*GRAIN*.86}
        continue
      }
      if(dx && dy && (river.has(index(left+x+dx,top+y)) || river.has(index(left+x,top+y+dy)))) continue
      const next=node(x+dx,y+dy)
      ends.push({x:(center.x+next.x)*.5,y:(center.y+next.y)*.5})
    }
    if(mouth && ends.length<2 && !sources.has(id)) ends.push(mouth)
    if(ends.length===2) curve(field,ends[0],center,ends[1],(rand()-.5)*16)
    else {
      if(!ends.length) ends.push({x:center.x+4,y:center.y-4})
      for(const end of ends) curve(field,center,center,end,(rand()-.5)*7)
    }
  }
  return field
}

// The projected river shares the sea's shallow-water palette and animated
// surface. Only river chunks allocate a distance field or need this colour pass.
export function channels(data:Uint8ClampedArray,depth:Uint8Array,left:number,top:number) {
  const field=bed(left,top)
  if(!field) return
  const {cloud,ridge,period}=surfaceNoise()
  for(let p=0;p<field.length;p++) {
    if(field[p]>=100 || depth[p]!==255) continue
    const x=(left*GRAIN+p%SIZE)%period, y=(top*GRAIN+Math.floor(p/SIZE))%period
    const i=y*period+x, a=cloud[i], b=cloud[x*period+(y+173)%period]
    const gravel=ridge[((y*4+163)%period)*period+((x*3+65)%period)]
    const width=Math.min(7,Math.max(1.7,3.8+a*3+b*2.7+ridge[i]*3.9+gravel*2.8))
    const distance=Math.sqrt(field[p]), edge=distance-width
    const water=clamp(.65-edge), shelf=clamp(1+.39*edge+gravel)
    const flood=clamp(1.2-edge*.2)*(.72+a*.37)*clamp((10-distance)*.5)
    const silt=clamp(.84-edge*.44+gravel*4+b*2)
    const ripple=ridge[((y*7)%period)*period+x]*42+gravel*38
    const k=4*p
    const red=data[k]+(77+122*silt+gravel*62-data[k])*flood
    const green=data[k+1]+(95+75*silt+gravel*57-data[k+1])*flood
    const blue=data[k+2]+(46+65*silt+gravel*51-data[k+2])*flood
    data[k]=red+(29+42*shelf+ripple-red)*water
    data[k+1]=green+(95+55*shelf+ripple-green)*water
    data[k+2]=blue+(115+40*shelf+ripple-blue)*water
    if(water>.55) depth[p]=134
  }
}
