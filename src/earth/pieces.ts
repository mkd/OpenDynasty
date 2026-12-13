// SPDX-License-Identifier: AGPL-3.0-only
// Original editable miniature studies, CC BY-SA 4.0. All silhouettes use local 100-unit cells.
import { type Brush, polygon, ellipse, index } from './paint.ts'
import { terrain, WIDTH } from './geography.ts'
import type { Style } from './content.ts'
import type { City, Improvement, Kind, Unit } from './types.ts'

function rect(c:Brush,color:string,x:number,y:number,w:number,h:number) {
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}

export function improvement(c:Brush,x:number,y:number,w:number,tile:number,improvements:Record<number,Improvement>) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100)
  switch(improvements[tile]) {
    case 'farm':
      c.transform(.9,.19,-.25,.78,0,0)
      rect(c,'#675131',-38,-29,76,58)
      for(let i=0;i<12;i++) {
        const a=i*6-35
        rect(c,i<6?'#c59639':'#80a04f',a,-27,4,54)
        rect(c,i<6?'#f8ce68':'#c3d77a',a,-27,2,54)
      }
      rect(c,'#fff4c0',-33,11,6,7)
      polygon(c,'#90432b',-35,12,-30,6,-25,12)
      break
    case 'mine':
      polygon(c,'#51453a',-37,19,-22,-9,-18,-7,-5,-25,19,-12,30,18)
      polygon(c,'#bc9d73',-37,19,-22,-9,-18,-7,-5,-25,5,-12,-12,1,-17,13)
      rect(c,'#2d2521',-8,-4,19,21); rect(c,'#dda35b',-11,-8,3,26)
      rect(c,'#996236',10,-9,4,27); rect(c,'#e5b973',-14,-9,31,5)
      polygon(c,'#847259',-21,23,-6,9,2,14,16,10,26,23)
      break
    case 'road': {
      c.beginPath()
      let count=0
      const x=tile%WIDTH,y=Math.floor(tile/WIDTH)
      for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
        if(!(i||j) || improvements[index(x+i,y+j)]!=='road') continue
        if(i && j && (improvements[index(x+i,y)]==='road'||improvements[index(x,y+j)]==='road')) continue
        c.moveTo(0,0); c.lineTo(i*50,j*43)
        count++
      }
      if(!count) { c.moveTo(-26,12); c.lineTo(26,-12) }
      c.lineCap='round'
      c.lineWidth=9; c.strokeStyle='#644d36'; c.stroke()
      c.lineWidth=5; c.strokeStyle='#e2bc84'; c.stroke()
      break
    }
  }
  c.restore()
}

function home(c:Brush,x:number,y:number,s:number,style:Style,modern=false) {
  c.save(); c.translate(x,y); c.scale(s,s)
  const adobe=style==='adobe', stone=style==='stone', timber=style==='timber', tiled=style==='tile'
  const h=modern ? 31 : 15
  ellipse(c,6,1,18,4,'#271b1766')
  polygon(c,'#65432e',6,-h,16,-h-4,16,-3,6,1)
  rect(c,modern?'#9aafb1':adobe?'#efbb7a':timber?'#d29864':'#ffe1ab',-11,-h,18,h+1)
  rect(c,'#463528',-7,-7,4,8)
  rect(c,'#825934',2,-11,3,4)
  if (modern) {
    polygon(c,'#e7e4c7',-12,-h,0,-h-5,17,-h-5,7,-h)
    for (let j=-29;j<-4;j+=6) for(let i=-8;i<6;i+=5) rect(c,'#344e5a',i,j,3,4)
  } else if(adobe) {
    polygon(c,'#83472b',-11,-h,0,-h-5,16,-h-5,7,-h)
    rect(c,'#f9d99e',-12,-h-3,20,4)
    for(let i=-10;i<7;i+=5) rect(c,'#925637',i,-h,2,3)
  } else if (tiled) {
    polygon(c,'#263744',-17,-h-3,-8,-h-1,-1,-h-10,9,-h-10,17,-h-4,21,-h-6,9,-h+2,-12,-h+1)
    polygon(c,'#678587',-17,-h-3,-8,-h-1,-1,-h-10,1,-h,-10,-h)
    rect(c,'#a84328',-12,-14,2,15); rect(c,'#a84328',5,-14,2,15)
  } else {
    const top=timber?-31:-23
    polygon(c,timber?'#563d2c':'#983a24',-14,-h,-4,top,9,top,18,-18,8,-h)
    polygon(c,timber?'#e7b579':stone?'#f28341':'#d99c67',-14,-h,-4,top,5,-h)
    if(timber) {
      rect(c,'#6d3e2d',-12,-16,2,17); rect(c,'#6d3e2d',5,-16,2,17)
      rect(c,'#6d3e2d',-4,-25,2,11)
    }
  }
  c.restore()
}

export function cityArt(c:Brush,x:number,y:number,w:number,city:City,style:Style,color:string,era:number) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100)
  ellipse(c,3,14,43,14,'#2e281dd1')
  ellipse(c,0,9,42,16,'#bea26d')
  const count=Math.min(8,city.population+1+Math.floor(city.buildings.length/2))
  const houses=[[-24,4],[22,4],[-31,12],[32,14],[-16,18],[18,21],[-11,-6],[13,-4]]
  for (const [a,b] of houses.slice(0,count)) home(c,a,b,.6,style,era>=4 && a>12 && b<8)
  if (style==='step') {
    for(let i=0;i<4;i++) {
      const w=22-i*4, h=10-7*i
      rect(c,'#c9b188',-w,h-7,w*2,7)
      rect(c,'#f2d2a2',-w-1,h-8,w*2+2,3)
      rect(c,'#72614f',-4,h-7,8,7)
    }
    home(c,0,-17,.61,'adobe')
  } else if (style==='tile') {
    home(c,0,9,1.3,style)
    home(c,0,-16,.84,style)
  } else {
    home(c,0,8,1.15,style)
    home(c,10,-6,.87,style)
    if (style==='adobe') home(c,7,-17,.63,style)
    if (style==='stone') {
      rect(c,'#fde1bb',-7,-27,8,16)
      rect(c,'#562e20',-4,-24,3,6)
      polygon(c,'#b95529',-10,-27,-3,-35,4,-27)
    }
  }
  if(city.buildings.includes('walls')) {
    polygon(c,'#8f7d68',-43,6,-20,17,14,18,42,6,42,16,14,25,-20,24,-43,16)
    polygon(c,'#eed4ac',-43,6,-20,17,14,18,42,6,42,10,14,21,-20,20,-43,9)
    rect(c,'#4e392e',-4,19,8,6)
  }
  rect(c,'#322b22',-26,-40,2,32)
  polygon(c,'#48382e',-26,-42,-6,-37,-11,-31,-26,-29)
  polygon(c,color,-25,-41,-8,-37,-12,-32,-25,-30)
  c.restore()
}
export function cityLabel(c:Brush,x:number,y:number,w:number,city:City,color:string,mine:boolean) {
  c.save()
  const font=Math.max(10,Math.min(14,w*.18))
  c.font='600 '+font+'px system-ui'
  const width=Math.min(w*2.7,c.measureText(city.name).width+36)
  const h=font+8
  c.translate(x-width/2,y+w*.27)
  c.strokeStyle=color; c.lineWidth=mine?1.8:1; c.fillStyle='#12262df5'
  c.beginPath(); c.roundRect(0,0,width,h,5); c.fill(); c.stroke()
  c.textBaseline='middle'
  c.fillStyle=mine?'#fff5cd':'#e7eff0'
  c.fillText(city.name,6,h/2,width-33)
  ellipse(c,width-12,h/2,9,9,color)
  c.textAlign='center'; c.fillStyle='#152a30'
  c.fillText(String(city.population),width-12,h/2,14)
  c.restore()
}

const names:Record<Kind,string>={settler:'Settler',worker:'Worker',explorer:'Explorer',warrior:'Warrior'}

// Each role has a distinct silhouette as well as a readable name at regional zoom.
function figure(c:Brush,kind:Kind,color:string) {
  const worker=kind==='worker', guard=kind==='warrior', scout=kind==='explorer'
  const cloak=scout?'#286148':guard?'#90382b':worker?'#c28732':'#eddeb8'
  ellipse(c,5,21,24,5,'#35281b8c')
  polygon(c,'#49302a',-11,4,8,3,12,19,4,19,0,7,-7,19,-14,19)
  ellipse(c,10,19,6,2,'#241d1c')
  ellipse(c,-10,19,6,2,'#241d1c')
  polygon(c,'#372e27',-17,-8,-5,-14,7,-13,15,-5,9,6,16,12,-19,11,-14,1)
  polygon(c,cloak,-16,-7,-4,-13,6,-12,13,-5,6,1,13,9,-16,9,-11,-1)
  polygon(c,'#ffffff57',-16,-7,-4,-13,-2,-10,-12,4,-16,8,-10,-4)
  rect(c,'#472e22',-12,-1,22,4)
  rect(c,'#e4b761',-2,-1,4,3)
  ellipse(c,1,-18,10,11,'#3b2920')
  ellipse(c,4,-17,7,8,'#da9a68')
  polygon(c,'#f8c488',3,-21,10,-19,12,-15,6,-15,5,-10,1,-15)
  ellipse(c,7,-18,1.3,1.2,'#261e19')
  if (worker) {
    ellipse(c,1,-24,15,4,'#855a27')
    polygon(c,'#f5cb6b',-15,-24,-7,-28,-5,-32,7,-31,10,-27,17,-24)
    // A tall sheaf carried over the shoulder.
    c.save(); c.translate(13,-6); c.rotate(.35)
    polygon(c,'#7f4e23',-8,-10,8,-10,4,18,-5,18)
    for(let i=-2;i<=2;i++) {
      rect(c,'#ffdb68',i*2-1,-13+i,2,30)
      ellipse(c,i*3,-12+i,2.1,7,'#efb448')
    }
    rect(c,'#88552c',-6,1,12,3); c.restore()
  } else if (guard) {
    polygon(c,'#bd8038',-10,-13,-10,-23,-4,-30,5,-30,12,-24,14,-20,0,-20,-3,-11)
    polygon(c,'#ffe091',-10,-23,-4,-30,5,-30,1,-25,12,-22)
    polygon(c,'#a13727',-16,-22,-13,-31,-3,-36,3,-34,3,-30,-7,-30)
    ellipse(c,11,0,13,14,'#4a2d1f')
    ellipse(c,11,-1,12,13,'#f0c876')
    ellipse(c,11,-1,10,11,'#7d332c')
    polygon(c,color,11,-10,14,-3,20,-1,14,1,11,8,8,1,3,-1,8,-3)
  } else if(scout) {
    polygon(c,'#173d30',-15,-7,-12,-24,-6,-32,6,-30,13,-23,2,-23,-2,-14,0,-7)
    polygon(c,'#78a363',-15,-7,-12,-24,-6,-32,6,-30,-6,-26)
    rect(c,'#5d4224',14,-28,3,48)
    rect(c,'#d7ad60',14,-27,1,43)
    polygon(c,color,15,-29,28,-24,15,-22)
    ellipse(c,14,-6,4,4,'#d5975e')
  } else {
    polygon(c,color,-11,-22,-8,-29,1,-33,10,-29,13,-22,2,-24,-5,-12,-9,-15)
    ellipse(c,-18,4,13,10,'#7c5424')
    ellipse(c,-18,1,11,9,'#e9c191')
    ellipse(c,-18,1,8,7,'#b79262')
    ellipse(c,-18,1,5,4,'#eed9b0')
    rect(c,'#724421',-31,7,27,6)
    ellipse(c,-19,14,9,9,'#462d1f')
    ellipse(c,-19,14,6,6,'#ad7644')
    ellipse(c,-19,14,3,3,'#e8c790')
  }
}

export function unitArt(c:Brush,x:number,y:number,w:number,u:Unit,color:string,mine:boolean,chosen:boolean,count:number,inCity:boolean) {
  const small=w<44 || inCity
  const wet=terrain[u.tile]==='coast'||terrain[u.tile]==='ocean'
  c.save()
  c.translate(x+(inCity?w*.29:0),y-(inCity?w*.23:0))
  const r=small?Math.min(14,w*.32):w*.294
  ellipse(c,0,1.6,r+2.5,r+2.5,'#1921269c')
  ellipse(c,0,0,r+1.6,r+1.6,chosen?'#fff4b1':mine?'#102729':'#6d3326')
  ellipse(c,0,0,r,r,color)
  ellipse(c,0,0,r-2,r-2,mine?'#183538':'#4d3533')
  if(u.moves===0||u.asleep) c.globalAlpha=.72
  c.textAlign='center'; c.textBaseline='middle'
  if (small) {
    c.fillStyle='#fff4d6'; c.font='bold '+Math.max(8,Math.floor(r*.83))+'px Georgia, serif'
    c.fillText(names[u.kind].slice(0,2),0,1)
  } else {
    c.save(); c.scale(w/100,w/100)
    figure(c,u.kind,color)
    if(wet) {
      polygon(c,'#633c25',-25,10,24,10,16,21,-15,21)
      rect(c,'#e7ac5d',-23,11,45,3)
      ellipse(c,1,21,23,1.5,'#abe3dc')
    }
    c.restore()
    if (w>=64) {
      const label=names[u.kind]
      c.font='600 '+clampFont(w)+'px system-ui'
      const half=Math.min(w*.48,5+c.measureText(label).width/2)
      c.beginPath();c.roundRect(-half,r-3,half*2,17,4)
      c.fillStyle=chosen?'#ffe09b':'#0d2329f2'; c.fill()
      c.strokeStyle=chosen?'#412d16':color; c.lineWidth=1; c.stroke()
      c.fillStyle=chosen?'#162629':'#fff3db'
      c.fillText(label,0,r+5,half*2-6)
    }
  }
  c.globalAlpha=1
  if (count>1 || u.asleep || u.auto || !mine) {
    const label=count>1?String(count):!mine?'!':u.auto?'A':'z'
    ellipse(c,r*.8,-r*.71,8,8,color)
    c.fillStyle='#0a1c24'; c.font='bold 11px system-ui'
    c.fillText(label,r*.8,-r*.71)
  }
  if (u.hp<100) {
    rect(c,'#371d1a',-r*.75,-r-6,r*1.5,4)
    rect(c,'#a9d576',-r*.75,-r-6,r*1.5*u.hp/100,4)
  }
  c.restore()
}
function clampFont(w:number) { return Math.min(14,Math.max(10,Math.floor(w*.14))) }
