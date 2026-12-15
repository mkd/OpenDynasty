// SPDX-License-Identifier: AGPL-3.0-only
// Original transient journey and engagement art, CC BY-SA 4.0.
import { WIDTH, hexCenter, distance } from './grid.ts'
import type { Brush } from './paint.ts'
import type { News } from './types.ts'
import { tr } from './i18n.ts'
import { eventHighlights } from './events.ts'

const short=(x:number)=>(x+WIDTH*1.5)%WIDTH-WIDTH/2

// Never reconstruct a missing segment through fog. A single observed step is
// unambiguous. Multi-step movement requires an authoritative adjacent trail.
export function travelPath(from:number,to:number,trail?:number[]) {
  if(trail && trail.length>1 && trail[0]===from && trail.at(-1)===to &&
    trail.every((t,i)=>!i||distance(trail[i-1],t)===1)) return trail
  if(distance(from,to)===1) return [from,to]
}

export function travelPose(path:number[],progress:number) {
  const end=hexCenter(path[path.length-1])
  const pct=Math.min(1,Math.max(0,progress))
  const step=pct*pct*(3-2*pct)*(path.length-1)
  const i=Math.min(Math.floor(step),path.length-2)
  const a=hexCenter(path[i]), b=hexCenter(path[i+1])
  const dx=short(b.x-a.x),dy=b.y-a.y
  return {x:short(a.x-end.x)+dx*(step-i), y:a.y-end.y+dy*(step-i),
    dx,dy,tile:path[step-i<.5?i:i+1],pct}
}

export function drawTrail(c:Brush,x:number,y:number,size:number,pose:ReturnType<typeof travelPose>,water:boolean) {
  c.save()
  c.translate(x,y+size*(water?.131:.257))
  c.scale(size/100,size/100)
  c.rotate(Math.atan2(pose.dy*.74,pose.dx))
  c.globalAlpha=Math.min(1,pose.pct*7,(1-pose.pct)*6)
  if(water) {
    c.lineCap='round'
    for(const side of [1,-1]) for(let i=0;i<3;i++) {
      const t=(pose.pct*2+i/3)%1
      c.beginPath()
      c.moveTo(-t*15,side*(3+t*5))
      c.quadraticCurveTo(-17-t*17,side*10,-22-t*22,side*(11+t*4))
      c.lineWidth=1.6-t; c.strokeStyle=i===2?'#a7f8e98c':'#ffffe9d8'; c.stroke()
    }
  } else {
    for(let i=0;i<9;i++){
      const age=(pose.pct*2+i*.37)%1
      c.fillStyle=i%3?'#dca56170':'#fff0c47e'
      c.beginPath()
      c.arc(-6-30*age,Math.sin(i*37)*(2+age*7),1+2.3*age,0,Math.PI*2); c.fill()
    }
  }
  c.restore()
}

const results={loss:'Loss',capture:'City taken',defend:'Attacked',battle:'Clash'}
const labels={loss:'Baja',capture:'Ciudad conquistada',defend:'Ataque rival',battle:'Combate'}
export function impacts(events:News[],visible:ReadonlySet<number>,start:number) {
  const places=new Set<number>()
  return eventHighlights(events).flatMap(({tile,kind})=>{
    if(tile===undefined||!visible.has(tile)||places.has(tile)||!kind||!Object.hasOwn(results,kind)) return []
    places.add(tile)
    const result=kind as keyof typeof results
    return [{tile,start,label:tr(results[result],labels[result])}]
  })
}

export const impactDuration=1350
export function drawImpact(c:Brush,x:number,y:number,w:number,label:string,age:number) {
  const a=Math.max(0,age/impactDuration)
  c.save(); c.translate(x,y)
  c.globalAlpha=Math.min(1,(1-a)*5)
  if(a<.38) {
    const r=w*(.12+a*.74)
    c.beginPath(); c.ellipse(0,0,r,r*.75,0,0,Math.PI*2)
    c.strokeStyle='#ffbc78ce'; c.lineWidth=3-a*6; c.stroke()
  }
  c.translate(0,-Math.max(21,w*.24)-Math.min(a*26,8))
  c.font='bold 13px system-ui'; c.textAlign='center'; c.textBaseline='middle'
  const half=c.measureText(label).width*.5+9
  c.fillStyle='#2c1913'; c.strokeStyle='#ffcd89'; c.lineWidth=1.4
  c.beginPath(); c.roundRect(-half,-12,half*2,24,6); c.fill(); c.stroke()
  c.fillStyle='#ffedcd'; c.fillText(label,0,0)
  c.restore()
}
