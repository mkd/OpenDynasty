// SPDX-License-Identifier: AGPL-3.0-only
// Original, editable terrain artwork (CC BY-SA 4.0). Chunks are presentation only.
// Every brush stroke derives from a world coordinate, including across the date line.
import { HEIGHT, WIDTH, rivers, terrain, type Terrain } from './geography.ts'

export const CHUNK = 5
const grain = 48
const size = CHUNK * grain
const repeat = 10 * grain
export type Brush = CanvasRenderingContext2D
const palette:Record<Terrain, [number,number,number]> = {
  ocean:[24,77,105], coast:[39,131,144], plains:[190,168,92],
  forest:[101,129,66], desert:[218,178,112], hills:[161,147,92],
  mountains:[135,132,110], tundra:[160,163,137], ice:[217,234,225],
  grass:[145,168,83], jungle:[74,126,69],
}
export function mapColor(kind:Terrain) { return 'rgb('+palette[kind].join(',')+')' }
export function index(x:number,y:number) {
  return Math.min(HEIGHT-1,Math.max(0,y))*WIDTH + (x%WIDTH+WIDTH)%WIDTH
}
function random(seed:number) {
  return () => {
    seed = Math.imul(1664525,seed)+1013904223 >>> 0
    return seed / 4294967296
  }
}

// Tileable multi-frequency noise to soften biome transitions and give the sea depth.
function noise() {
  const rand = random(471073)
  const field = new Float32Array(repeat*repeat)
  for (const [step,strength] of [[48,1],[24,.53],[12,.34],[6,.21],[3,.17],[1,.12]]) {
    const n = repeat/step
    const lattice = Float32Array.from({length:n*n},()=>rand()-.5)
    for (let y=0;y<repeat;y++) {
      const row = Math.floor(y/step)*n, next = (row+n)%(n*n), dy = (y%step)/step
      for (let x=0;x<repeat;x++) {
        const a = Math.floor(x/step), b = (a+1)%n, dx = (x%step)/step
        field[y*repeat+x] += strength * (
          (lattice[row+a]*(1-dx)+lattice[row+b]*dx)*(1-dy)+
          (lattice[next+a]*(1-dx)+lattice[next+b]*dx)*dy
        )
      }
    }
  }
  return field
}
let field:Float32Array | undefined

function ground(ctx:Brush, left:number, top:number) {
  const cloud = field ??= noise()
  const soil=ctx.createImageData(size,size), data=soil.data
  const dice=random(index(left,top)+4485)
  // Small extended sample strip avoids per-pixel map lookups and repeated modulo.
  const pad=CHUNK+2
  const colors = Array.from({length:pad*pad},(_,i)=>{
    const kind = terrain[index(left+i%pad-1,top+Math.floor(i/pad)-1)]
    return { rgb:palette[kind], shore: +(kind!=='coast' && kind!=='ocean') }
  })
  let p=0
  for(let y=0;y<size;y++) {
    const v=(top*grain+y)%repeat
    for(let x=0;x<size;x++) {
      const u=(left*grain+x)%repeat
      const a=cloud[v*repeat+u], b=cloud[u*repeat+(v+173)%repeat]
      const c=cloud[((v*3+130)%repeat)*repeat+((u*2+65)%repeat)]
      const wx=(x+.5)/grain+.5+a*.38+c*.08, wy=(y+.5)/grain+.5+b*.38-c*.09
      const i=Math.floor(wx), j=Math.floor(wy), dx=wx-i, dy=wy-j
      const base = j*pad+i, sw=colors[base+pad], se=colors[base+pad+1]
      const nw=colors[base], ne=colors[base+1]
      const l=(1-dx)*(1-dy), r=dx*(1-dy), m=(1-dx)*dy, n=dx*dy
      const dry = l*nw.shore + r*ne.shore + m*sw.shore + n*se.shore
      const earth=dry>.48, blend=1/(earth ? dry : 1-dry)
      const w1=l*(earth ? nw.shore : 1-nw.shore)*blend
      const w2=r*(earth ? ne.shore : 1-ne.shore)*blend
      const w3=m*(earth ? sw.shore : 1-sw.shore)*blend
      const w4=n*(earth ? se.shore : 1-se.shore)*blend
      let red=w1*nw.rgb[0]+w2*ne.rgb[0]+w3*sw.rgb[0]+w4*se.rgb[0]
      let green=w1*nw.rgb[1]+w2*ne.rgb[1]+w3*sw.rgb[1]+w4*se.rgb[1]
      let blue=w1*nw.rgb[2]+w2*ne.rgb[2]+w3*sw.rgb[2]+w4*se.rgb[2]
      const tint = dice()-.5
      let light = 1+.17*a+.12*b+.11*c+tint*(earth ? .17 : .045)
      if(!earth) {
        const shallows = Math.min(1,dry*2.7)
        red+=shallows*20; green+=shallows*45; blue+=shallows*26
        if(dry>.425+tint*.07) { red+=80; green+=46; blue+=34 }
        if(dry>.46+tint*.04) { red+=75; green+=37; blue+=30 }
      } else if (dry<.62) {
        const sand=Math.min(1,(.62-dry)*9)
        red+=(222-red)*sand; green+=(192-green)*sand; blue+=(134-blue)*sand
        if (dry<.5) light*=1.17
      }
      data[p++]=red*light; data[p++]=green*light; data[p++]=blue*light; data[p++]=255
    }
  }
  ctx.putImageData(soil,0,0)
}

export function ellipse(c:Brush, x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  c.fill()
}
export function polygon(c:Brush, color:string,...points:number[]) {
  c.fillStyle=color
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fill()
}

// Local coordinates are 100 units wide. Upper-left illumination across all terrain.
function tree(c:Brush, x:number,y:number,s:number,variant:number,evergreen:boolean) {
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  ellipse(c,4,0,10,3,'#21271452')
  c.fillStyle='#594431'
  c.fillRect(-1,-10,2,11)
  if (evergreen) {
    polygon(c,'#183f32',0,-24,7,-4,-7,-4)
    polygon(c,'#356143',0,-24,-1,-5,-7,-4)
    polygon(c,'#77924e',0,-24,-3,-12,-6,-10)
    polygon(c,'#acc16d',0,-24,-3,-16,-2,-16)
  } else {
    const autumn = variant > .87
    const base=autumn?'#745325':'#23482b', lit=autumn?'#c58a39':'#618337'
    ellipse(c,0,-10,8,7,base)
    ellipse(c,3,-14,5,6,base)
    ellipse(c,-3,-13,6,5,lit)
    ellipse(c,1,-17,5,5,lit)
    ellipse(c,-2,-19,4,3,autumn?'#f9c566':'#98ae4f')
    ellipse(c,-6,-15,3,2,autumn?'#f6c55d':'#94ad56')
    ellipse(c,1,-10,4,3,autumn?'#99642b':'#426933')
  }
  c.restore()
}
function peak(c:Brush,x:number,y:number,s:number,snow:boolean) {
  c.save(); c.translate(x,y); c.scale(s,s)
  ellipse(c,8,0,33,8,'#3b372d65')
  polygon(c,'#554e43',-34,2,-23,-10,-20,-22,-9,-30,0,-45,15,-26,20,-21,25,-9,39,4,16,2,6,6,-5,2,-19,5)
  polygon(c,'#b99972',-34,2,-23,-10,-20,-22,-9,-30,0,-45,4,-21,-8,-10,-19,5)
  polygon(c,'#897861',-18,3,-8,-13,0,-21,7,-14,19,-3,9,-3,6,6,-4,2)
  polygon(c,'#756859',0,-45,15,-26,17,-20,11,-22,14,-13,3,-22)
  polygon(c,'#ecd19a',-26,-9,-20,-22,-10,-26,-6,-35,-5,-21,-14,-19,-17,-12)
  polygon(c,'#c7ab84',-15,0,-6,-9,-1,-19,6,-9,-2,-10,-4,-6)
  polygon(c,'#403e3b',10,-24,18,-16,26,-6,16,-11)
  if (snow) {
    polygon(c,'#d3d5ca',0,-45,17,-24,8,-27,4,-23,-2,-29,-10,-23,-8,-30)
    polygon(c,'#fff9e6',0,-45,3,-30,-2,-33,-7,-26,-13,-25,-6,-34)
  }
  c.restore()
}
function details(c:Brush,x:number,y:number,type:Terrain) {
  const seed = index(x,y)
  const rand=random((seed+130)*6937)
  const snowy = type==='tundra' || type==='ice'
  if (type==='coast' || type==='ocean') {
    for(let i=0;i<24;i++) {
      c.fillStyle=i%2?'#effeff21':'#08253322'
      c.fillRect(rand()*93,rand()*98,2+rand()*9,.45+rand()*.45)
    }
    return
  }
  if (type==='mountains') {
    peak(c,30,44,.68,true)
    peak(c,70,53,.77,false)
    peak(c,48,74,1.14,true)
    peak(c,76,85,.64,false)
    tree(c,20,78,.71,.3,true)
    tree(c,29,79,.63,.1,true)
    return
  }
  if (type==='desert' || type==='ice') {
    for(let i=0;i<7;i++) {
      const a=rand()*65+3, b=rand()*64+17, p=rand()*9+8
      polygon(c,snowy?'#778fb039':'#a1642b60',a-p*.45,b+p*.4,a+p*.35,b,a+p*1.6,b+p*.47,a+p,b+p*.54)
      polygon(c,snowy?'#fffeecc0':'#ffe6a696',a-p*.45,b+p*.4,a+p*.35,b,a+p*1.1,b+p*.29,a+p*.32,b+p*.12)
    }
    return
  }
  // Thin marks follow wind direction through the grass.
  for(let i=0;i<70;i++) {
    const a=10+rand()*79, b=17+rand()*66
    c.fillStyle=i%2?'#fbe7a24f':'#515d273f'
    c.fillRect(a,b,1.2+rand()*3,.8)
  }
  if(type==='hills') {
    for(let i=0;i<4;i++) {
      const a=i%2?66:34, b=25+i*14
      c.fillStyle='#77684099'
      c.beginPath(); c.moveTo(a-26,b); c.quadraticCurveTo(a,b-42,a+29,b+4)
      c.lineTo(a,b-5); c.fill()
      c.fillStyle='#ffdc8a9c'
      c.beginPath(); c.moveTo(a-26,b); c.quadraticCurveTo(a-7,b-35,a+11,b-16)
      c.quadraticCurveTo(a,b-20,a-26,b); c.fill()
    }
  }
  const thick = type==='forest' || type==='jungle'
  const count = thick ? (type==='jungle'?24:19) : (rand()<.4 ? 1:4)
  const ax=18+rand()*42, ay=35+rand()*36
  const forest=Array.from({length:count},()=>({
    x:thick?12+rand()*76:ax+rand()*23, y:thick?22+rand()*66:ay+rand()*14,
  }))
  for (const t of forest.sort((a,b)=>a.y-b.y)) {
    tree(c,t.x,t.y,(.68+rand()*.5)*(thick?1:.75),rand(),snowy||type!=='jungle'&&rand()<.52)
  }
}

function stream(c:Brush, id:number, adjacent:Set<number>) {
  const x = id%WIDTH, y=Math.floor(id/WIDTH)
  const path = new Path2D()
  let outlet:[number,number]|null=null
  for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
    const to=index(x+dx,y+dy)
    const diagonal=dx!==0 && dy!==0
    if (!adjacent.has(to)) {
      if (!diagonal && terrain[to]==='coast') outlet=[dx,dy]
      continue
    }
    if(diagonal && (adjacent.has(index(x,y+dy)) || adjacent.has(index(x+dx,y)))) continue
    path.moveTo(50,50)
    const bend=(id%5-2)*6
    path.quadraticCurveTo(50+dx*25+dy*bend,50+dy*25-dx*bend,50+dx*50,50+dy*50)
  }
  if (outlet) { path.moveTo(50,50); path.lineTo(50+outlet[0]*69,50+outlet[1]*69) }
  c.lineCap='round'
  for(const [color,width] of [['#717341',10],['#dace98',8],['#24778a',6],['#6bc4c8',2]] as const) {
    c.strokeStyle=color; c.lineWidth=width; c.stroke(path)
  }
  ellipse(c,50,50,4,3,'#56aaba')
}

// Separate fixed-resolution topography cache from the camera and dynamic layers.
export class Landscape {
  private cache=new Map<number,HTMLCanvasElement>()
  private river=new Set(rivers)
  private base=document.createElement('canvas')

  constructor() { this.base.width=this.base.height=size }
  chunk(left:number,top:number) {
    const key=index(left,top)
    const hit=this.cache.get(key)
    if (hit) {
      this.cache.delete(key)
      this.cache.set(key,hit)
      return hit
    }
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=CHUNK*96
    const c=canvas.getContext('2d',{alpha:false})!
    ground(this.base.getContext('2d',{alpha:false})!,left,top)
    c.drawImage(this.base,0,0,canvas.width,canvas.height)
    const scale=canvas.width/(CHUNK*100)
    for(let dy=-1;dy<=CHUNK;dy++) {
      for(let dx=-1;dx<=CHUNK;dx++) {
        const id=index(left+dx,top+dy)
        const inside=dx>=0 && dx<CHUNK && dy>=0 && dy<CHUNK
        if (!inside && !this.river.has(id)) continue
        c.setTransform(scale,0,0,scale,dx*96,dy*96)
        if(inside) details(c,left+dx,top+dy,terrain[id])
        if(this.river.has(id)) stream(c,id,this.river)
      }
    }
    this.cache.set(key,canvas)
    if (this.cache.size>56) this.cache.delete(this.cache.keys().next().value!)
    return canvas
  }
}
