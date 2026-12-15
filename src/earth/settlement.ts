// SPDX-License-Identifier: AGPL-3.0-only
// Original architectural miniatures, CC BY-SA 4.0. One tile spans 100 units.
import type { Style } from './content.ts'
import type { City } from './types.ts'
import { Mesh, tau } from './modelmesh.ts'
import { pennant } from './people.ts'
import { cityTier } from './atlas.ts'

const {sin,cos,PI}=Math
const marble=0xeccba1, trim=0xf5dbac, sandstone=0xcb925e, brick=0xab4927
const stone=0xb48c62, wood=0x66371f, shadow=0x35252a, gold=0xe2a447
const wall:Record<Style,number>={stone:marble,adobe:0xdfa56b,timber:0xbc8551,tile:0xe9c999,step:0xc2aa83}

// Width and height use hundredths of the hex width. A new settlement leaves
// room to grow in both directions. Later growth fills lots and builds upward.
const span=[44,63,74,80,85,89,92,94,96]
const landmark=[43,50,56,62,65,67,69,70,71]
export function cityShape(city:Pick<City,'population'|'buildings'>,era:number) {
  const stage=Math.max(0,Math.min(span.length-1,city.population-1))
  const tier=cityTier(city)
  const development=Math.min(4,city.buildings.length)*.55+era*.48
  const base=Math.min(21,13+stage*1.4)
  return {
    tier, base,
    core:Math.min(base+51,landmark[stage]+development),
    footprint:span[stage], districts:stage,
    lots:Math.min(19,3+stage*2+Math.floor(city.buildings.length/3)),
    floors:city.population>=10 ? 3 : city.population>=5 ? 2 : 1,
  }
}

type Plot={x:number,y:number,width:number,side:0|1,rear:boolean}
type Shoreline={hasWater:(tile:number,fx:number,fy:number)=>boolean}
export function districtPlots(tile:number,shape:ReturnType<typeof cityShape>,shore?:Shoreline) {
  const plots:Plot[]=[]
  const size=shape.tier===0 ? 19.5 : shape.tier===1 ? 19 : 18.5
  // Fill the low left quarter first, opposite the usual garrison. Check the
  // foundation at both ends and the centre before extending along either bank.
  const lots=[
    [-1,14,1],[1,11,1],[-.99,-1,.91],[.95,-3,.97],
    [-.59,21,.85],[.64,20,.89],[-.77,-12,.82],[.69,-13,.8],
  ]
  for(const [offset,y,factor] of lots) {
    if(plots.length===shape.districts) break
    const width=size*factor, x=(shape.footprint-width)*offset*.5
    if(shore && [-.29,0,.29].some(dx=>shore.hasWater(tile,(x+dx*width)/100,(y-width*.1)/74))) continue
    const side=(offset>0)!==(y<0)?0:1
    plots.push({x,y,width,side,rear:y<0})
  }
  return plots
}

// Model each facade separately to keep the stone corners sharp in sunlight.
function block(m:Mesh,x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
  m.surface(1,1,(u,v)=>[x+(u-.5)*w,y+h,z+(v-.5)*d],color)
  for(const s of [-1,1]) {
    m.surface(1,1,(u,v)=>[x+(u-.5)*w,y+v*h,z+s*d/2],color)
    m.surface(1,1,(u,v)=>[x+s*w/2,y+v*h,z+(u-.5)*d],color)
  }
}

function door(m:Mesh,x:number,y:number,z:number,w:number,h:number,color=shadow) {
  m.surface(6,1,(u,v)=>[x+(u-.5)*w,y+v*(h-.25*w*(1-sin(u*PI))),z],color)
}

function hipRoof(m:Mesh,y:number,w:number,d:number,h:number,style:Style) {
  const tile=style==='tile', timber=style==='timber', gable=timber || style==='stone'
  const color=tile ? 0x265360 : timber ? 0x72422b : style==='step' ? 0xba7738 : brick
  const ridge=gable ? .93 : tile ? .38 : .53
  for(const s of [-1,1]) {
    m.surface(tile ? 8 : 1,tile ? 4 : 1,(u,v)=>[
      (u-.5)*w*(1-v+v*ridge),
      y+h*(tile ? v*v+.229*(1-v)*(u*2-1)**4 : v),
      s*d*.5*(1-v)
    ],color,12)
    m.surface(tile ? 6 : 1,tile ? 4 : 1,(u,v)=>[
      s*w*.5*(1-v+v*ridge),y+h*(tile ? v*v+.229*(1-v)*(u*2-1)**4 : v),(u-.5)*d*(1-v)
    ],gable ? wall[style] : color,14)
    if(tile) {
      m.surface(8,1,(u,v)=>[(u-.5)*w,y+h*.229*(u*2-1)**4-v*.92,s*d*.5],0x172b32)
    } else {
      block(m,0,y-.74,s*(d-.57)/2,w,.78,.62,timber ? wood : 0x8c391e)
      for(let j=1;j<=4;j++) {
        const f=j/5-.5
        m.surface(1,1,(u,v)=>[(f+u*.026)*w*(1-v+v*ridge),y+.061+v*h,s*d*.5*(1-v)],
          timber ? 0x996039 : 0xd2753c)
      }
      if(timber) {
        m.rod([s*w*.498,y,.04],[s*w*ridge*.503,y+h+.21,.04],.41,.4,wood)
        m.rod([s*w*.49,y,-d*.491],[s*w*ridge*.511,y+h+.15,0],.56,.36,0xc2834b)
      }
    }
  }
  m.rod([-w*ridge*.5,y+h,0],[w*ridge*.5,y+h,0],.47,.47,tile ? gold : color,31,5)
}

function house(m:Mesh,style:Style,n:number,floors:number) {
  const h=7+(n%4)*1.3+(floors-1)*4.3, adobe=style==='adobe', tiled=style==='tile'
  block(m,0,0,0,12.4,1.3,10.4,stone)
  block(m,0,1.3,0,12,h-1.3,10,wall[style])
  door(m,-1.7,1,5.04,2.4,4.7)
  door(m,3.2,h-4,5.04,1.66,2.63)
  for(let floor=1;floor<floors;floor++) {
    const ledge=h-floor*4.3
    block(m,0,ledge,0,12.5,.51,10.5,adobe?trim:wood)
    for(let i=0;i<2;i++) door(m,-4+i*3.6,ledge+.72,5.06,1.54,2.44)
  }
  for(const s of [-1,1]) {
    block(m,-6.02,h-4.1,s*2,.19,2.9,1.43,shadow)
    if(tiled || style==='timber') block(m,s*5.49,1,5.03,.86,h,.74,tiled ? brick : wood)
  }
  if(n%3===0) {
    const awning=style==='tile' ? brick : style==='stone' ? 0x33746e : 0xa64723
    for(let i=0;i<5;i++) {
      m.surface(1,1,(u,v)=>[(i+u-2.5)*1.76,6.51-2*v,5+v*4.77],i%2 ? trim : awning)
    }
    for(const s of [-1,1]) m.rod([s*4.3,0,9.73],[s*4.3,4.62,9.73],.19,.18,wood,5,4)
    block(m,0,0,8.5,8,1.56,1.45,0xa35f34)
  }
  if(adobe) {
    block(m,0,h,0,12.5,1.2,10.6,trim)
    block(m,0,h+1.21,0,10.6,.15,8.5,stone)
    for(let i=0;i<4;i++) block(m,i*3-4.5,h-.81,5.41,.7,.7,.88,wood)
    if(n%3===0) m.oval([0,h,0],4.24,4.91,4.23,0xffdb9d)
  } else {
    hipRoof(m,h,14.4,12,style==='timber' ? 10 : 5,style)
  }
}

function tower(m:Mesh,h:number,style:Style) {
  block(m,0,0,0,7.44,h,7.44,wall[style])
  block(m,0,h-8.8,0,8.19,.97,8.19,trim)
  door(m,0,h-6.49,3.744,2.74,4.82)
  block(m,-3.75,h-6.42,0,.15,4.62,2.69,shadow)
  block(m,0,h-.87,0,8.57,.96,8.57,trim)
  if(style==='adobe') {
    for(const s of [-1,1]) for(const q of [-1,1]) block(m,s*3.35,h,q*3.35,1.62,2.5,1.62,sandstone)
    m.oval([0,h,0],3.24,3.76,3.24,gold,61)
  } else {
    m.rod([0,h,0],[0,h+(style==='timber' ? 11 : 6),0],6.34,.32,style==='timber' ? wood : brick,12,4)
  }
}

function monument(m:Mesh,style:Style,level:number) {
  block(m,0,0,0,30,1.7,24,stone)
  block(m,0,1.7,0,28,1.5,22,trim)
  if(style==='step') {
    for(let i=0;i<5;i++) {
      const w=30-i*4.77
      block(m,0,3+i*4,0,w,3.26,w,0xb0926c)
      block(m,0,6.26+i*4,0,w+.55,.8,w+.55,trim)
    }
    for(let i=0;i<17;i++) block(m,0,1,.4+i*1.28,5.17,22-1.29*i,1.48,i%2 ? 0xb9a180 : 0x8c7157)
    for(const s of [-1,1]) m.rod([s*3.4,23.5,1.34],[s*3.4,.51,22.26],.93,.98,marble)
    block(m,0,23,0,10,6.65,8,marble)
    block(m,0,29.61,0,11.31,1.83,9.3,brick)
    door(m,0,23,4.02,4,5.86)
  } else if(style==='tile') {
    for(let i=0;i<3+(level>=2 ? 1 : 0);i++) {
      const w=23-i*4,h=3+i*8.15
      block(m,0,h,0,w,5.9,w*.77,marble)
      for(let j=-2;j<=2;j++) {
        block(m,w*j*.225,h,w*.39,.89,6,.86,brick)
        if(j<2) door(m,w*(j+.5)*.225,h,w*.389,w*.149,4.8,wood)
      }
      hipRoof(m,h+6.01,w+7,w*.77+6,5.51,'tile')
    }
    const top=level>=2 ? 38 : 30
    m.rod([0,top,0],[0,top+5.23,0],1.29,.17,gold,108)
  } else if(style==='adobe') {
    block(m,0,3,0,23,13,16,wall.adobe)
    block(m,0,15,0,24,2.3,17,trim)
    m.rod([0,17,0],[0,20,0],8.87,8.87,sandstone,9,16)
    m.oval([0,19.5,0],8.87,8.72,8.87,0xe6b45e,63,18)
    m.rod([0,28,0],[0,31.2,0],.77,.16,gold,90)
    for(let i=-1;i<=1;i++) door(m,i*5.6,3,8.05,3.97,i ? 7 : 10)
    for(const s of [-1,1]) m.group([s*10.54,3,6.78],0,.95,()=>tower(m,s===1 ? 18 : 23,style))
  } else if(style==='timber') {
    block(m,0,3,0,22,10,16,wall.timber)
    hipRoof(m,13,26,19,12,style)
    for(let i=-2;i<=2;i++) block(m,4.97*i,3,8.2,1.18,10,1.04,wood)
    for(let i=-2;i<2;i++) door(m,4.97*(i+.5),3,8.04,3.07,8.55)
    m.group([-6,0,-6],0,1,()=>tower(m,26,style))
    m.group([6,0,7],0,.79,()=>tower(m,23,style))
  } else {
    // Colonnaded basilica, recessed doors and a raised lantern.
    block(m,0,3,0,22,13,13,marble)
    for(let i=-1;i<=1;i++) door(m,i*6.86,3,6.52,4.55,9.21)
    for(let i=0;i<6;i++) {
      const x=i*4.4-11
      m.rod([x,3,9],[x,15,9],1.22,.81,trim,15,7)
      block(m,x,14,9,2.68,1.3,2.68,marble)
    }
    block(m,0,15.3,0,26,1.9,21,trim)
    hipRoof(m,17.2,28,22,6.9,style)
    m.group([-7,0,-5],0,1,()=>tower(m,27,style))
    if(level>1) m.group([8,0,-6],0,.82,()=>tower(m,29,style))
  }
}

function skyline(m:Mesh,era:number,n:number) {
  if(era===3) {
    block(m,0,0,0,11,15,13,brick)
    for(const s of [-1,1]) {
      m.rod([s*2.82,14,0],[s*2.82,30+s*3,0],1.93,1.05,0x84442f)
      m.rod([s*2.82,29+s*3,0],[s*2.82,30+s*3,0],1.39,1.39,shadow)
    }
    return
  }
  const h=(era>=5 ? 39 : 32)-(n%4)*2.65
  block(m,0,0,0,10,h,10,0x50687b)
  for(let i=0;i<h;i+=3.36) block(m,0,i,0,10.31,.91,10.31,0xb9c6c3)
  for(let j=-1;j<=1;j++) block(m,j*4.42,0,5.19,.59,h,.47,0x94acb2)
  block(m,0,h,0,8,2,8,marble)
  m.rod([0,h+2,0],[0,h+6,0],.6,.17,gold)
  if(era===5) {
    m.oval([0,h+1.6,0],4.22,3.8,4.22,0x68b4b1,81)
    m.rod([0,h-2,0],[0,h-1,0],7.28,7.42,0xd1e9df,31,12)
  }
}

function ramparts(m:Mesh) {
  const radius=42,segments=12
  for(let i=0;i<segments;i++) {
    const a=tau*i/segments
    m.group([radius*sin(a),0,radius*cos(a)],a,1,()=>{
      block(m,0,0,0,23,6,3.64,stone)
      for(let j=-1;j<2;j++) {
        block(m,j*6.86,0,1.73,.91,6,.83,sandstone)
        block(m,j*6.86-2.8,3.29,1.86,.93,2.38,.22,wood)
      }
      block(m,0,6,0,23,1.12,3.97,marble)
      for(let k=-2;k<=2;k++) block(m,k*4.4,7,0,2.12,1.42,2.74,trim)
      if(i%2===0) {
        block(m,0,0,0,7.61,10.27,5.49,marble)
        block(m,0,10,0,8.62,1.8,6.44,stone)
        for(const s of [-1,1]) block(m,s*3.1,11.8,2.59,2.29,1.64,1.42,trim)
        door(m,0,0,2.79,4.81,7.9)
      }
    })
  }
}

function square(m:Mesh,level:number,style:Style) {
  // An irregular paved plaza and rows of trees leave the outer edge open
  // to the surrounding terrain.
  const stones=[0xb69267,0xd6ac78,0xc69b69,0xb08353]
  for(let i=-3;i<=3;i++) for(let j=-3;j<=3;j++) {
    if(i*i+j*j>8+level*1.65) continue
    block(m,i*9+sin(j*3),-.311,j*9,8.91,.56,8.93,stones[(i*7+j*j)&3])
  }
  for(const [x,z,r] of [[-33,6,1],[9,19,.68],[29,4,.83],[-31,11,.58]]) {
    m.group([x,0,z],0,r,()=>{
      m.rod([0,0,0],[0,6,0],.8,.56,wood,3,5)
      if(style==='timber') {
        for(let i=0;i<3;i++) m.rod([0,2+i*3,0],[0,12+i*2,0],4-i,.13,0x2d5535,8,7)
      } else {
        m.oval([0,8,0],2.65,7,2.65,0x344c24,12,8)
        m.oval([-.54,10,.5],2.11,5.49,2.17,0x577134,9,7)
        m.oval([1.62,6,.21],1.84,4.41,2.14,0x26432a,4,7)
      }
    })
  }
}

const towns=new Map<string,HTMLCanvasElement>()
export function settlement(city:City,style:Style,color:string,era:number,resolution:224|448=224) {
  const {lots:count,tier,floors}=cityShape(city,era)
  const level=count>=17 ? 3 : count>=11 ? 2 : count>=7 ? 1 : 0
  const walls=tier===2
  const seed=city.id%3
  const key=[style,color,count,floors,seed,walls,era<3?0:era,resolution].join('/')
  const cached=towns.get(key)
  if(cached) return cached
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=resolution
  const ctx=canvas.getContext('2d')!
  const image=ctx.createImageData(resolution,resolution)
  const m=new Mesh(image,.00959,.525)
  square(m,level,style)
  // Two irregular streets, with a central avenue leading to the landmark.
  const lots=[[-23,1],[22,-5],[-11,22],[16,18],[-13,-18],[8,-21],
    [-31,-12],[31,8],[-25,19],[27,-19],[1,28],[-1,-32],
    [24,22],[-34,8],[14,31],[-16,31],[-19,-30],[35,-4],[17,-32]]
  for(let i=0;i<count;i++) {
    const [x,z]=lots[i]
    const variation=sin(i*17+seed*3)
    const s=(i<6 ? .97 : .788)+.121*variation
    m.group([x+variation*1.67,0,z],.41+variation*.35,s,()=>{
      if(era>=3 && (i===1 || i===4 || (i===6 && era>=4))) skyline(m,era,i)
      else house(m,style,i+seed,i%3===0?floors:1)
    })
  }
  m.group([0,0,-1.59],.441,.883+level*.045,()=>monument(m,style,level))
  if(walls) ramparts(m)
  const pole=level>=2 ? 44 : 39
  m.group([-21,0,3],.153,1,()=>{
    m.rod([0,0,0],[0,pole,0],.82,.47,wood)
    m.group([0,pole,0],0,18,()=>pennant(m,[0,0,0],.97,.468,seed,parseInt(color.slice(1),16)))
  })
  m.finish(false,0)
  ctx.putImageData(image,0,0)
  if(towns.size>=24) towns.delete(towns.keys().next().value!)
  towns.set(key,canvas)
  return canvas
}
