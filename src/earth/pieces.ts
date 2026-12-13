// SPDX-License-Identifier: AGPL-3.0-only
// Original editable miniature studies, CC BY-SA 4.0. All silhouettes use local 100-unit cells.
import { type Brush, polygon, ellipse, index } from './paint.ts'
import { settlement } from './settlement.ts'
import { WIDTH } from './geography.ts'
import { growth } from './rules.ts'
import type { Style } from './content.ts'
import type { City, Improvement, View } from './types.ts'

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
        c.moveTo(0,0); c.lineTo(i*50,j*37)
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

export function cityArt(c:Brush,x:number,y:number,w:number,city:City,style:Style,color:string,era:number) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100)
  // Long shadows and irregular lanes let the settlement follow the terrain.
  const shadow=c.createRadialGradient(6,9,1,6,9,45)
  shadow.addColorStop(0,'#2c2219df');shadow.addColorStop(.68,'#50331a80');shadow.addColorStop(1,'#29170c00')
  c.save(); c.scale(1.16,.5);c.fillStyle=shadow;c.fillRect(-40,-36,94,92);c.restore()
  for(let i=0;i<32;i++){
    const a=city.id+i*2.39, r=8+Math.sqrt(i)*6
    ellipse(c,Math.cos(a)*r,5+Math.sin(a)*r*.38,6,3,i%3?'#dca76e67':'#927645a5')
  }
  c.imageSmoothingEnabled=true
  c.drawImage(settlement(city,style,color,era),-50,-50,100,100)
  c.restore()
}

export function growthLabel(city:City,v:View) {
  if(city.owner!==v.me) return ''
  if(city.population>=(v.self.techs.includes('biology')?20:12)) return 'Full'
  const food=v.yields[city.id]?.food
  return food>0?'↑ '+Math.max(1,Math.ceil((growth(city)-city.food)/food))+'t':'–'
}

export function cityLabel(c:Brush,x:number,y:number,w:number,city:City,color:string,v:View) {
  c.save()
  const font=Math.max(10,Math.min(15,w*.13))
  c.font='600 '+font+'px system-ui'
  const eta=growthLabel(city,v), gap=eta?font*3.3:0
  const width=Math.min(w*2.7,c.measureText(city.name).width+35+gap),h=font+10
  const left=x-width/2,top=y+w*.23
  c.translate(left,top)
  c.strokeStyle=color; c.lineWidth=1; c.fillStyle='#10232af5'
  c.beginPath(); c.roundRect(0,0,width,h,4); c.fill(); c.stroke()
  c.textBaseline='middle'
  c.textAlign='center'
  c.fillStyle=color
  c.fillText(String(city.population),12,h/2,18)
  c.fillStyle='#fff4d4';c.textAlign='left'
  c.fillText(city.name,25,h/2,Math.max(10,width-gap-31))
  if(eta) {
    c.font='500 '+(font-1)+'px system-ui'
    c.fillStyle='#baf5bc';c.textAlign='right';c.fillText(eta,width-6,h/2,gap-4)
  }
  c.restore()
  return {x:left,y:top,width,height:h,tile:city.tile}
}
