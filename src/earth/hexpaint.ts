// SPDX-License-Identifier: AGPL-3.0-only
import { hexNeighbor } from './geography.ts'
import { stamp } from './atlas.ts'
import { depositSize } from './map-scale.ts'
import { contact } from './figures.ts'
import { type ResourceId } from './resources.ts'

type Brush=CanvasRenderingContext2D
// Units of column width and vertical row spacing. Edge i faces hexNeighbor(i).
const corners=[[0,-2/3],[.5,-1/3],[.5,1/3],[0,2/3],[-.5,1/3],[-.5,-1/3]] as const
export function hex(c:Brush,x:number,y:number,w:number,h:number) {
  c.beginPath()
  c.moveTo(x,y-h*2/3)
  for(let i=1;i<6;i++) c.lineTo(x+w*corners[i][0],y+h*corners[i][1])
  c.closePath()
}

export function border(c:Brush,x:number,y:number,w:number,h:number,tile:number,
  ownership:Map<number,number>,owner:number,color:string) {
  hex(c,x,y,w,h)
  c.fillStyle=color+'0d';c.fill()
  c.beginPath()
  for(let side=0;side<6;side++) {
    if(ownership.get(hexNeighbor(tile,side))===owner) continue
    const a=corners[side],b=corners[(side+1)%6]
    c.moveTo(x+a[0]*w,y+a[1]*h)
    c.lineTo(x+b[0]*w,y+b[1]*h)
  }
  c.lineCap='round'
  c.strokeStyle='#211c1195';c.lineWidth=4;c.stroke()
  c.strokeStyle=color;c.lineWidth=2;c.stroke()
}

// Keep resource art free of text at every zoom, including Tactical and
// the loading state. The side panel is the only resource readout.
export function deposit(c:Brush,x:number,y:number,w:number,id:ResourceId,busy:boolean,road=false) {
  if(id==='fish') return
  // Leave a clear path between the town and the first rail station.
  const size=depositSize(w,id,busy,road)
  const cx=x+(busy?-.307*w:0),cy=y+(busy?w*(road?-.053:.105):size*.39)
  c.save()
  contact(c,cx,cy-.076*size,size)
  c.imageSmoothingQuality='high'
  stamp(c,'resources',id,cx,cy,size,size)
  c.restore()
}
