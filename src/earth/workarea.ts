// SPDX-License-Identifier: AGPL-3.0-only
// Only the selected player's projected assignments belong on the board.
import { tr } from './i18n.ts'
import { hexNeighbor, radius } from './grid.ts'
import { cityResources } from './resources.ts'
import type { Brush } from './paint.ts'
import type { View } from './types.ts'

type AssignmentView=View & {claims?:Record<number,number>}
type Screen=(tile:number)=>{x:number,y:number}
const reachInk='#ffe3a2', claimInk='#61e2ef', cropInk='#adff9b'
export function workingArea(view:AssignmentView,selection:number) {
  const town=view.cities.find(c=>c.tile===selection&&c.owner===view.me)
  if(!town) return
  const reach=new Set(radius(town.tile,2))
  const claims=view.claims
  const district=new Set([...reach].filter(tile=>claims?.[tile]===town.id))
  const crops=cityResources(town,view.self).deposits.filter(d=>d.active).map(d=>({
    tile:d.tile,
    offset: d.id!=='fish' && (d.tile===town.tile||!!view.improvements[d.tile]||view.units.some(u=>u.tile===d.tile))
  }))
  return {reach,district,crops}
}

// Traverse just the perimeter, so internal hex seams never resemble a claim.
// Keep the two lines either side of a shared edge when a city owns its full reach.
function outline(c:Brush,tiles:Set<number>,screen:Screen,w:number,h:number,inset:number,color:string,dash:number[]) {
  const corners=[[0,-2/3],[.5,-1/3],[.5,1/3],[0,2/3],[-.5,1/3],[-.5,-1/3]] as const
  c.beginPath()
  for(const tile of tiles) {
    const {x,y}=screen(tile)
    for(let i=0;i<6;i++) {
      if(tiles.has(hexNeighbor(tile,i))) continue
      const a=corners[i], b=corners[(i+1)%6]
      c.moveTo(x+a[0]*(w-inset),y+a[1]*(h-inset))
      c.lineTo(x+b[0]*(w-inset),y+b[1]*(h-inset))
    }
  }
  c.setLineDash(dash)
  c.strokeStyle='#071e24e0'; c.lineWidth=4.2; c.stroke()
  c.strokeStyle=color; c.lineWidth=2; c.stroke()
}

export function paintWorkArea(c:Brush,area:NonNullable<ReturnType<typeof workingArea>>,screen:Screen,
  w:number,h:number,width:number,height:number) {
  c.save()
  c.lineCap=c.lineJoin='round'
  const inset=Math.min(5,w*.08)
  outline(c,area.reach,screen,w,h,-inset,reachInk,[7,6])
  outline(c,area.district,screen,w,h,inset,claimInk,[])
  for(const {tile,offset} of area.crops) {
    const p=screen(tile)
    const x=p.x-(offset?w*.307:0), y=p.y-w*(offset?.018:.012)
    const r=Math.max(6,w*(offset?.18:.263))
    c.beginPath(); c.ellipse(x,y,r,r*.79,0,0,Math.PI*2)
    c.lineWidth=4.5; c.strokeStyle='#061d24de'; c.stroke()
    c.lineWidth=2; c.strokeStyle=cropInk; c.stroke()
  }
  if(width>=850 && height>=445) {
    c.translate(width/2,height-34)
    c.fillStyle='#0a2129eb'
    c.beginPath(); c.roundRect(-184,-16,368,32,8); c.fill()
    c.font='600 12px system-ui'; c.textAlign='left'; c.textBaseline='middle'
    c.strokeStyle=reachInk; c.lineWidth=2; c.setLineDash([5,4])
    c.beginPath(); c.moveTo(-168,0); c.lineTo(-144,0); c.stroke()
    c.strokeStyle=claimInk; c.setLineDash([])
    c.beginPath(); c.moveTo(-42,0); c.lineTo(-20,0); c.stroke()
    c.strokeStyle=cropInk
    c.beginPath(); c.arc(69,0,6,0,2*Math.PI); c.stroke()
    c.fillStyle='#fff9e7'
    c.fillText(tr('Work radius','Alcance'),-134,0)
    c.fillText(tr('Assigned','Asignado'),-11,0)
    c.fillText(tr('In use','En uso'),84,0)
    c.fillStyle=cropInk; c.fillText(String(area.crops.length),146,0)
  }
  c.restore()
}
