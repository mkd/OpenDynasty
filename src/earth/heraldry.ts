// SPDX-License-Identifier: AGPL-3.0-only
// Original unit heraldry, CC BY-SA 4.0. Geometry, numerals and health remain
// legible without hue. Numbers follow the stable campaign seating order.
import type { Brush } from './paint.ts'

export function crest(owner:number,me:number,relation:string) {
  if(owner===me) return 'shield'
  if(relation==='war') return 'pennant'
  if(relation==='allied') return 'round'
  return 'diamond'
}

export function drawCrest(c:Brush,x:number,y:number,size:number,color:string,
  owner:number,me:number,relation:string,hp:number,contrast:boolean) {
  const shape=crest(owner,me,relation)
  c.save()
  c.translate(x,y)
  c.scale(size/24,size/24)
  c.beginPath()
  if(shape==='shield') {
    c.moveTo(-10,-10); c.lineTo(10,-10); c.lineTo(10,1)
    c.quadraticCurveTo(10,8,0,12); c.quadraticCurveTo(-10,8,-10,1)
  } else if(shape==='round') c.arc(0,0,11,0,2*Math.PI)
  else if(shape==='pennant') {
    c.moveTo(-11,-11); c.lineTo(11,-11); c.lineTo(11,12)
    c.lineTo(0,7); c.lineTo(-11,12)
  } else {
    c.moveTo(0,-14); c.lineTo(14,0); c.lineTo(0,14); c.lineTo(-14,0)
  }
  c.closePath()
  c.lineJoin='round'
  c.fillStyle=c.strokeStyle=contrast?'#000':'#0a1c24'
  c.lineWidth=6
  c.stroke(); c.fill()
  c.strokeStyle=contrast?'#fff':color
  c.lineWidth=3.1
  c.stroke()
  c.strokeStyle='#fffcde'
  c.lineWidth=.85
  c.stroke()
  c.font='bold '+(owner>8?12:14)+'px system-ui'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#fff'
  c.fillText(String(owner+1),0,shape==='pennant'?-1:0,owner>8?15:11)
  if(hp<100) {
    // A cross plus an incomplete gauge differentiates wounds from orders.
    c.fillStyle='#090e12'
    c.fillRect(-18,14,36,10)
    c.fillStyle=contrast?'#fff':'#ffb08d'
    c.fillRect(-14,16,2,6); c.fillRect(-16,18,6,2)
    c.fillStyle='#605850'
    c.fillRect(-8,17,24,4)
    c.fillStyle='#fff'
    c.fillRect(-8,17,Math.max(1,Math.min(22,hp*.24)),4)
  }
  c.restore()
}
