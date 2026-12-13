// SPDX-License-Identifier: AGPL-3.0-only
// Original editable miniature studies, CC BY-SA 4.0. All silhouettes use local 100-unit cells.
import { type Brush, polygon, ellipse } from './paint.ts'
import { random } from './relief.ts'
import { settlement } from './settlement.ts'
import { cityTier, stamp } from './atlas.ts'
import { prefs } from './preferences.ts'
import { hexNeighbor } from './geography.ts'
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
    case 'farm': {
      // Strips of stubble and ripening cereal follow the same contour.
      const rand=random(tile)
      c.rotate((rand()-.5)*.51)
      c.transform(.9,.15,-.22,.72,0,0)
      c.save()
      c.beginPath()
      c.moveTo(-36,-20);c.quadraticCurveTo(-19,-32,37,-25)
      c.lineTo(32,23);c.quadraticCurveTo(-16,31,-39,18);c.closePath()
      c.fillStyle='#59452d';c.fill();c.clip()
      c.lineCap='round'
      for(let i=0;i<18;i++) {
        const a=i*4.4-37
        c.beginPath()
        c.moveTo(a,-30);c.bezierCurveTo(a-4,-6,a+2,2,a-2,30)
        c.lineWidth=3.65;c.strokeStyle=i<10?'#ac7f37':'#768137';c.stroke()
        c.lineWidth=1.8;c.strokeStyle=i<10?'#dab752':'#a0af53';c.stroke()
        for(let j=0;j<20;j++) {
          const y=rand()*50-25
          ellipse(c,a-1.6+rand()*2,y,.4+rand()*.6,.7,
            rand()<.28?'#5741299c':i<10?'#fff1a7aa':'#d7e991b0')
        }
      }
      c.restore()
      stamp(c,'nature','cypress',-33,20,15,27)
      stamp(c,'nature','oak',18,-17,18,19)
      break
    }
    case 'mine': {
      if(!stamp(c,'nature','rocks',0,22,65,58))
        polygon(c,'#51453a',-37,19,-22,-9,-18,-7,-5,-25,19,-12,30,18)
      const pit=c.createLinearGradient(-7,0,4,19)
      pit.addColorStop(0,'#100d0b'); pit.addColorStop(.6,'#221b11'); pit.addColorStop(1,'#856344')
      c.fillStyle=pit;c.beginPath();c.roundRect(-8,0,16,17,[6,6,0,0]);c.fill()
      for(const post of [-10,8]) {
        rect(c,'#4e2f1e',post,-2,3,20)
        rect(c,'#d7a866',post,-2,1.15,20)
      }
      rect(c,'#7a4b2b',-13,-3,27,3);rect(c,'#f1cb85',-13,-3,27,1)
      const rand=random(tile)
      for(let i=0;i<45;i++) {
        const x=(rand()-.5)*50,y=20+rand()*6-Math.abs(x)*.25
        ellipse(c,x,y,1+rand()*2,1.3,rand()>.42?'#674e3d':'#b59d7c')
        ellipse(c,x-.65,y-.8,1,.6,'#d8c6a9')
      }
      break
    }
    case 'road': {
      c.beginPath()
      let count=0
      const ends=[[25,-37],[50,0],[25,37],[-25,37],[-50,0],[-25,-37]]
      for(let side=0;side<6;side++) {
        if(improvements[hexNeighbor(tile,side)]!=='road') continue
        const [dx,dy]=ends[side]
        c.moveTo(0,0)
        c.quadraticCurveTo(dx*.52+dy*.11,dy*.48-dx*.09,dx,dy)
        count++
      }
      if(!count) { c.moveTo(-26,12); c.lineTo(26,-12) }
      c.lineCap='round'
      c.lineWidth=7; c.strokeStyle='#36230c9c'; c.stroke()
      c.lineWidth=5; c.strokeStyle='#b1905f'; c.stroke()
      c.lineWidth=2; c.strokeStyle='#f8e4abbb'; c.stroke()
      c.setLineDash([.2,2.4]); c.lineWidth=3.5; c.strokeStyle='#8c72567f'; c.stroke()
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
  const tier=cityTier(city)
  const height=Math.min(82,63+tier*5+city.population*1.5)
  if(prefs.display!=='sculpted' && stamp(c,'cities',style,0,23,96,height,tier)) {
    c.restore()
    return
  }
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
