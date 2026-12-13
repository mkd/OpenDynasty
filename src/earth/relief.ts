// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural relief and seascape, CC BY-SA 4.0.
import { HEIGHT, WIDTH, terrain, type Terrain } from './geography.ts'

export const CHUNK=5, GRAIN=80, SIZE=GRAIN*CHUNK, TEXTURE_TILES=10
const period=GRAIN*TEXTURE_TILES
const colors:Record<Terrain, [number,number,number]> = {
  ocean:[18,64,93], coast:[29,102,124], plains:[201,167,90],
  forest:[105,120,59], desert:[222,178,112], hills:[156,140,80],
  mountains:[128,129,91], tundra:[160,159,131], ice:[217,234,232],
  grass:[158,165,78], jungle:[76,113,61],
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
  const wind=new Float32Array(cloud.length)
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
        if(step<80) ridge[i]+=amplitude*(.17-Math.abs(f))
      }
    }
  }
  return {cloud,ridge,wind,period}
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
const apron=35, stride=SIZE+2*apron, rows=SIZE+GRAIN+apron*2

export class Relief {
  private elevation=new Float32Array(stride*rows)
  private albedo=new Uint8ClampedArray(stride*rows*4)

  // Neighbouring chunks share a strip of ground for trees crossing their edges.
  altitude(x:number,y:number) {
    if(x < -apron || x>=SIZE+apron || y < -apron || y>=SIZE+apron) return 0
    return this.elevation[(Math.floor(y)+apron)*stride+Math.floor(x)+apron]
  }

  private build(left:number,top:number) {
    const {cloud,ridge,wind}=surfaceNoise()
    const size=CHUNK+5
    const cells=Array.from({length:size*size},(_,i)=>
      material(terrain[index(left+i%size-2,top+Math.floor(i/size)-2)]))
    const color=this.albedo
    for(let y=0;y<rows;y++) {
      const v=(top*GRAIN+y-apron+period)%period
      for(let x=0;x<stride;x++) {
        const u=(left*GRAIN+x-apron+period)%period
        const p=y*stride+x, i=v*period+u, j=u*period+(v+173)%period
        const a=cloud[i], b=cloud[j], fold=ridge[i], crag=ridge[j]
        const fleck=ridge[((v*4+163)%period)*period+((u*3+65)%period)]
        // Only the visual boundary is warped. A tile's centre retains its biome.
        const wx=(x-apron+.5)/GRAIN+1.5+a*.38+crag*.25
        const wy=(y-apron+.5)/GRAIN+1.5+b*.38+fold*.25
        const col=Math.floor(wx), row=Math.floor(wy), dx=wx-col, dy=wy-row
        const k=row*size+col, nw=cells[k], ne=cells[k+1], sw=cells[k+size], se=cells[k+size+1]
        const l=(1-dx)*(1-dy), r=dx*(1-dy), m=(1-dx)*dy, n=dx*dy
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
          const beach=unit((coast-.475)*7+.14*a)
          const swell=.035+.018*a+.025*b+.022*crag
          const rock=mountain*(.13+.39*mountain+fold*.42+crag*.18+b*.13)
          const knoll=hill*(.12+.17*b+.11*crag)
          const dune=sand>.1 ? sand*.07*Math.abs(Math.sin(v*Math.PI/25+wind[i]*3+wind[j]*3)) : 0
          height=GRAIN*unit(swell+knoll+rock+dune)*(.12+beach*.88)
          const grain=(1+.18*a+.1*b+.35*fleck+.22*fold)
          red=223+(red*grain-223)*beach
          green=190+(green*grain-190)*beach
          blue=137+(blue*grain-137)*beach
          const stone=unit((height/GRAIN-.085)*7+crag*1.7+fleck)
          const snow=unit((height/GRAIN-.37+fold*.33+fleck*.29)*11)
          red+=(151-red)*stone+(241-151)*snow
          green+=(130-green)*stone+(239-130)*snow
          blue+=(112-blue)*stone+(229-112)*snow
        } else {
          // A shallow shelf, breaking surf, and short, cross-cutting wavelets.
          const ripple=ridge[((v*7)%period)*period+u]
          const shelf=unit((coast+.04*a)*2.6)
          const reef=unit((coast+.19*b+fleck*.2-.23)*7)*shelf
          const surf=unit((coast-.425+ripple*.28+fleck*.22)*28)
          const glint=unit((ripple+.5*fleck-.13)*5)
          const light=1+.16*a+.14*b+.46*ripple+fleck*.15
          red=red*light+shelf*14+reef*38+surf*128+glint*37
          green=green*light+shelf*43+reef*34+surf*72+glint*26
          blue=blue*light+shelf*24+reef*21+surf*60+glint*19
        }
        this.elevation[p]=height
        color[4*p]=red; color[4*p+1]=green; color[4*p+2]=blue
        color[4*p+3]=dry?255:Math.round(coast*400)
      }
    }
  }

  // Project the terrain from north to south, resolving occlusion in painter's
  // order. Light from the upper left gives outcrops a warm face and blue shade.
  paint(data:Uint8ClampedArray,left:number,top:number) {
    this.build(left,top)
    const z=this.elevation, rgb=this.albedo
    const previous=new Int32Array(SIZE).fill(-1)
    const depth=new Uint8Array(SIZE*SIZE)
    const diagonal=stride+1
    for(let y=0;y<SIZE+GRAIN;y++) {
      for(let x=0;x<SIZE;x++) {
        const p=(y+apron)*stride+x+apron, h=z[p]
        const sy=y-Math.round(h), end=previous[x]
        previous[x]=sy
        if((sy>=SIZE && end>=SIZE-1) || sy<0) continue
        let red=rgb[p*4], green=rgb[p*4+1], blue=rgb[p*4+2]
        if(h>0) {
          const dx=(z[p+1]-z[p-1])*.5, dy=(z[p+stride]-z[p-stride])*.5
          const shadow=unit(Math.max(z[p-diagonal*5]-h-2.5,z[p-diagonal*16]-h-8)*.24)
          const sun=(.75*dx+.39*dy+.6)/Math.sqrt(1+dx*dx+dy*dy)
          const light=Math.max(-.71,(sun-.57)*.84-shadow*.37)
          red*=1+light; green*=1+light*.87; blue*=1+light*.72
          blue+=Math.max(0,-light)*19
        }
        for(let row=Math.max(0,Math.min(end+1,sy));row<=Math.min(SIZE-1,sy);row++) {
          const t=row*SIZE+x, k=t*4
          data[k]=red; data[k+1]=green; data[k+2]=blue; data[k+3]=255
          depth[t]=rgb[p*4+3]
        }
      }
    }
    return depth
  }
}
