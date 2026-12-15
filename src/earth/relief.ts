// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural relief and seascape, CC BY-SA 4.0.
import { HEIGHT, WIDTH, terrain, type Terrain } from './geography.ts'

export const CHUNK=5, GRAIN=80, SIZE=GRAIN*CHUNK, TEXTURE_TILES=10
const period=GRAIN*TEXTURE_TILES
const colors:Record<Terrain, [number,number,number]> = {
  ocean:[15,55,80], coast:[24,84,108], plains:[191,157,86],
  forest:[94,103,54], desert:[217,170,107], hills:[154,134,86],
  mountains:[124,121,90], tundra:[160,152,125], ice:[217,234,232],
  grass:[147,148,74], jungle:[65,100,54],
}
export function mapColor(kind:Terrain) { return 'rgb('+colors[kind].join(',')+')' }
export function index(x:number,y:number) {
  return Math.min(HEIGHT-1,Math.max(0,y))*WIDTH + (x%WIDTH+WIDTH)%WIDTH
}
export function random(seed:number) {
  return () => {
    seed = Math.imul(1664525,seed)+1013904223 >>> 0
    return seed / 4294967296
  }
}
function unit(x:number) { return Math.min(1,Math.max(0,x)) }

// Smooth periodic noise, plus sharp folds for the sunward faces of rock.
// The world circumference is an integer multiple of the texture period.
function texture() {
  const rand=random(471073)
  const cloud=new Float32Array(period*period), ridge=new Float32Array(cloud.length)
  const wind=new Float32Array(cloud.length), details=new Float32Array(cloud.length)
  for(const [step,amplitude] of [[80,1],[40,.55],[20,.35],[10,.22],[5,.14],[2,.08],[1,.045]]) {
    const n=period/step
    const lattice=Float32Array.from({length:n*n},()=>rand()-.5)
    for(let y=0;y<period;y++) {
      const row=Math.floor(y/step)*n, next=(row+n)%(n*n), v=(y%step)/step
      const dy=v*v*(3-2*v)
      for(let x=0;x<period;x++) {
        const a=Math.floor(x/step), b=(a+1)%n, u=(x%step)/step, dx=u*u*(3-2*u)
        const f=(lattice[row+a]*(1-dx)+lattice[row+b]*dx)*(1-dy)+
                (lattice[next+a]*(1-dx)+lattice[next+b]*dx)*dy
        const i=y*period+x
        cloud[i]+=amplitude*f
        if(step>=20) wind[i]+=amplitude*f
        if(step<=5) details[i]+=amplitude*f
        if(step<80) ridge[i]+=amplitude*(.17-Math.abs(f))
      }
    }
  }
  return {cloud,ridge,wind,details,period}
}
let fields:ReturnType<typeof texture> | undefined
export function surfaceNoise() { return fields ??= texture() }

function material(kind:Terrain) {
  return {
    rgb:colors[kind], land:+(kind!=='coast' && kind!=='ocean'),
    mountain:+(kind==='mountains'), hill:+(kind==='hills'), sand:+(kind==='desert'),
  }
}

// Include an apron beyond the visible rectangle. A ridge in a southern
// neighbour can project into this chunk, and slopes need a sample on each side.
const apron=GRAIN/2, stride=SIZE+2*apron, rows=SIZE+GRAIN+apron*2

export class Relief {
  private elevation=new Float32Array(stride*rows)
  private albedo=new Uint8ClampedArray(stride*rows*4)

  // Neighbouring chunks share a strip of ground for trees crossing their edges.
  altitude(x:number,y:number) {
    if(x < -apron || x>=SIZE+apron || y < -apron || y>=SIZE+apron) return 0
    return this.elevation[(Math.floor(y)+apron)*stride+Math.floor(x)+apron]
  }

  private build(left:number,top:number,step:1|4) {
    const {cloud,ridge,wind,details}=surfaceNoise()
    const size=CHUNK+7
    const cells=Array.from({length:size*size},(_,i)=>
      material(terrain[index(left+i%size-3,top+Math.floor(i/size)-3)]))
    const color=this.albedo
    for(let y=0;y<rows;y+=step) {
      const v=((top*GRAIN+y-apron)%period+period)%period
      for(let x=0;x<stride;x+=step) {
        const u=((left*GRAIN+x-apron)%period+period)%period
        const p=y*stride+x, i=v*period+u, j=u*period+(v+173)%period
        const a=cloud[i], b=cloud[j], fold=ridge[i], crag=ridge[j]
        const fleck=ridge[((v*4+163)%period)*period+((u*3+65)%period)]
        // Interpolate across triangles of adjacent hex centres. The bottom
        // corner is half a tile east of the upper left. Outside this middle
        // triangle the far weight moves to the next southern neighbour.
        const wy=(y-apron+.5)/GRAIN+2.5+b*.26+fold*.21
        const row=Math.floor(wy), dy=wy-row, odd=(top+row-3)&1
        const wx=(x-apron+.5)/GRAIN+2.5-odd*.5+a*.26+crag*.21
        const col=Math.floor(wx), dx=wx-col
        const k=row*size+col, lower=k+size+odd
        const nw=cells[k], ne=cells[k+1], sw=cells[lower], se=cells[lower+(dx<.5?-1:1)]
        const l=Math.min(1-dy,Math.max(0,1-dx-dy*.5)), r=1-dy-l
        const n=Math.max(0,Math.abs(dx-.5)-.5*(1-dy)), m=dy-n
        const coast=l*nw.land+r*ne.land+m*sw.land+n*se.land
        const dry=coast>.475
        const sum=dry?coast:1-coast
        const w1=l*(dry?nw.land:1-nw.land)/sum, w2=r*(dry?ne.land:1-ne.land)/sum
        const w3=m*(dry?sw.land:1-sw.land)/sum, w4=n*(dry?se.land:1-se.land)/sum
        let red=w1*nw.rgb[0]+w2*ne.rgb[0]+w3*sw.rgb[0]+w4*se.rgb[0]
        let green=w1*nw.rgb[1]+w2*ne.rgb[1]+w3*sw.rgb[1]+w4*se.rgb[1]
        let blue=w1*nw.rgb[2]+w2*ne.rgb[2]+w3*sw.rgb[2]+w4*se.rgb[2]
        let height=0
        if(dry) {
          const mountain=l*nw.mountain+r*ne.mountain+m*sw.mountain+n*se.mountain
          const hill=l*nw.hill+r*ne.hill+m*sw.hill+n*se.hill
          const sand=l*nw.sand+r*ne.sand+m*sw.sand+n*se.sand
          const grit=details[i]+details[j]*.55
          const beach=unit((coast-.475)*8+.19*a)
          const cliff=unit((.14-b+grit)*2)*unit((.76-coast)*4)
          const swell=.037+.032*a+.026*b+.036*crag
          const rock=mountain*(.14+.32*mountain+fold*.57+crag*.29+b*.14)
          const knoll=hill*(.105+.14*b+.19*crag+.09*fold)
          const dune=sand>.1 ? sand*.08*Math.abs(Math.sin(v*Math.PI/25+wind[i]*3+wind[j]*3)) : 0
          height=GRAIN*unit(swell+knoll+rock+dune+cliff*(.05+grit*.28))*(.12+beach*.88)
          // Warm dry tufts against olive undergrowth, with clustered flecks
          // of sunlit blades. Weathered stone keeps its own fine grain.
          const meadow=unit((a-b)*1.4+fleck*1.7+grit*3)*(1-sand)*unit((190-blue)*.012)
          const grain=1+.14*a+.11*b+.39*fleck+.23*fold+.66*grit
          red=(220+(red+meadow*27-220)*beach)*grain
          green=(191+(green+meadow*11-191)*beach)*grain
          blue=(147+(blue+meadow*4-147)*beach)*grain
          const stone=unit((height/GRAIN-.094)*8+crag*1.8+fleck+grit+cliff*.9)
          const snow=unit((height/GRAIN-.33+fold*.4+fleck*.32+grit)*10)
          red+=(144+grit*175-red)*stone+(241-144)*snow
          green+=(125+grit*161-green)*stone+(239-125)*snow
          blue+=(110+grit*135-blue)*stone+(229-110)*snow
        } else {
          // A shallow shelf, breaking surf, and short, cross-cutting wavelets.
          const ripple=ridge[((v*7)%period)*period+u]
          const shelf=unit((coast+.1*a)*3)
          const reef=unit((coast+.28*b+fleck*.35-.3)*7)*shelf
          const foam=coast+ripple*.32+details[i]*.32+fleck*.18
          const surf=unit((foam-.424)*27)+.35*unit(1-Math.abs(foam-.37)*59)
          const glint=unit((ripple+.5*fleck-.14)*6)
          const light=1+.19*a+.14*b+.46*ripple+fleck*.15
          // A dark trough frames the pale shallows. Small rippled pools
          // take on a warmer mineral color close to the high-water mark.
          const trough=unit(1-Math.abs(coast-.18+fleck*.16)*10)
          red=red*light+shelf*6+reef*50+surf*137+glint*47-trough*11
          green=green*light+shelf*63+reef*31+surf*74+glint*36-trough*27
          blue=blue*light+shelf*37+reef*9+surf*61+glint*24-trough*19
        }
        this.elevation[p]=height
        color[4*p]=red; color[4*p+1]=green; color[4*p+2]=blue
        color[4*p+3]=dry?255:Math.round(coast*400)
      }
    }
  }

  // Project the terrain from north to south, resolving occlusion in painter's
  // order. Light from the upper left gives outcrops a warm face and blue shade.
  paint(data:Uint8ClampedArray,left:number,top:number,step:1|4=1) {
    // At continental scale project every fourth sample. Heights stay in world
    // units. Gradients and both shadow taps must stay on the sampled lattice.
    this.build(left,top,step)
    const side=SIZE/step
    const z=this.elevation, rgb=this.albedo
    const previous=new Int32Array(SIZE).fill(-1)
    const depth=new Uint8Array(side*side)
    const diagonal=stride+1, near=step===1?5:4
    for(let y=0;y<SIZE+GRAIN;y+=step) {
      for(let x=0;x<SIZE;x+=step) {
        const p=(y+apron)*stride+x+apron, h=z[p]
        const sy=y/step-Math.round(h/step), end=previous[x]
        previous[x]=sy
        if((sy>=side && end>=side-1) || sy<0) continue
        let red=rgb[p*4], green=rgb[p*4+1], blue=rgb[p*4+2]
        if(h>0) {
          const dx=(z[p+step]-z[p-step])*.5/step, dy=(z[p+stride*step]-z[p-stride*step])*.5/step
          const shadow=unit(Math.max(z[p-diagonal*near]-h-2.5,z[p-diagonal*16]-h-8)*.24)
          const sun=(.75*dx+.39*dy+.6)/Math.sqrt(1+dx*dx+dy*dy)
          const light=Math.max(-.75,(sun-.57)*.9-shadow*.45)
          red*=1+light; green*=1+light*.87; blue*=1+light*.68
          blue+=Math.max(0,-light)*23
        }
        for(let row=Math.max(0,Math.min(end+1,sy));row<=Math.min(side-1,sy);row++) {
          const t=row*side+x/step, k=t*4
          data[k]=red; data[k+1]=green; data[k+2]=blue; data[k+3]=255
          depth[t]=rgb[p*4+3]
        }
      }
    }
    return depth
  }
}
