// SPDX-License-Identifier: AGPL-3.0-only
import { hexNeighbor } from './geography.ts'
import { stamp } from './atlas.ts'
import { contact } from './figures.ts'
import { resources,type ResourceId } from './resources.ts'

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

export function deposit(c:Brush,x:number,y:number,w:number,id:ResourceId,busy:boolean,tactical:boolean) {
  c.save()
  const size=busy?.31*w:id==='fruit'?.49*w:.425*w
  const cx=x+(busy?-.307*w:0),cy=y+w*(busy?.105:.175)
  if(id!=='fish') {
    contact(c,cx,cy-.076*size,size)
    c.imageSmoothingQuality='high'
    if(!stamp(c,'resources',id,cx,cy,size,size)) tactical=true
  }
  if(tactical && w>=68 && !busy) {
    c.font='600 '+Math.min(14,Math.max(10,w*.084))+'px system-ui'
    c.textAlign='center'
    c.lineWidth=3;c.lineJoin='round'
    c.strokeStyle='#101918e8';c.fillStyle='#ffebb6'
    const label=resources[id].name,baseline=y+w*.222
    c.strokeText(label,cx,baseline,w*.77)
    c.fillText(label,cx,baseline,w*.77)
  }
  c.restore()
}

export function tooltip(c:Brush,x:number,y:number,width:number,height:number,top:string,detail:string) {
  c.save()
  c.font='600 13px system-ui'
  const length=Math.min(width-10,Math.max(c.measureText(top).width,c.measureText(detail).width)+28)
  const left=Math.max(5,Math.min(width-length-5,x-length/2))
  const base=Math.max(6,Math.min(height-60,y<53?y+150:y))
  c.beginPath()
  c.roundRect(left,base,length,53,7)
  c.fillStyle='#101e23f5';c.strokeStyle='#d5bc81b8';c.lineWidth=1;c.fill();c.stroke()
  c.textAlign='center'
  c.fillStyle='#ffe2a1';c.fillText(top,left+length/2,base+21,length-16)
  c.font='12px system-ui';c.fillStyle='#f2efe1';c.fillText(detail,left+length/2,base+39,length-16)
  c.restore()
}
