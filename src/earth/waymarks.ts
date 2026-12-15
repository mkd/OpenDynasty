// SPDX-License-Identifier: AGPL-3.0-only
// Original survey, caravan and pier artwork. CC BY-SA 4.0.
// These annotations use only a seat's projected public sites and contracts.
import { tr } from './i18n.ts'
import type { View } from './types.ts'
import type { Brush, Landscape } from './paint.ts'

type Spot={x:number,y:number}
type Screen=(tile:number)=>Spot
export function fairSites(view:View) {
  const f=view.frontier
  return f?[
    {tile:f.crossing,name:'River Fair',color:'#ffda86'},
    {tile:f.harbor,name:'Harbor',color:'#9de7ef'},
    {tile:f.inland,name:'Inland',color:'#d2eeb8'}
  ]:[]
}

export function tradeLine(view:View) {
  if(!view.frontier) return
  const route=view.trade?.route
  if(route && ['open','blocked','detour'].includes(route.status)) return route
  if(view.trade?.offer) return {status:'offer',path:view.trade.offer.path}
}

export function drawWaymarks(c:Brush,view:View,screen:Screen,w:number,h:number) {
  if(!view.frontier) return
  c.save()
  const route=tradeLine(view)
  if(route) {
    const blocked=route.status==='blocked', pending=route.status==='offer'
    c.lineJoin=c.lineCap='round'
    c.beginPath()
    let last:Spot|undefined
    for(const tile of route.path) {
      const p=screen(tile)
      // A jump between opposite sides of the projected globe is off camera.
      if(!last||Math.abs(last.x-p.x)>w*1.1) c.moveTo(p.x,p.y)
      else c.lineTo(p.x,p.y)
      last=p
    }
    const size=Math.max(2,Math.min(4,w*.034))
    c.lineWidth=size+3
    c.strokeStyle=blocked?'#182d39a1':'#10292dd4'
    c.stroke()
    c.lineWidth=size
    c.setLineDash(blocked?[size*2,size*3]:pending?[1,size*2.7]:[size*4,size*1.8])
    c.strokeStyle=blocked?'#cdc3b7':pending?'#fff5ce':route.status==='detour'?'#9aeadd':'#ffd170'
    c.stroke(); c.setLineDash([])
  }
  for(const {tile,name,color} of fairSites(view)) {
    const {x,y}=screen(tile)
    const crossing=name==='River Fair'
    if(!crossing && view.cities.some(city=>city.tile===tile)) continue
    const base=y-h*.46
    c.fillStyle='#0a2730'
    c.strokeStyle=color
    c.lineWidth=1.4
    if(w<79) {
      c.beginPath(); c.arc(x,base,5,0,Math.PI*2); c.fill(); c.stroke()
      c.fillStyle=color
      c.fillRect(x-1.6,base-1.6,3.2,3.2)
      continue
    }
    c.font='bold '+Math.min(14,Math.max(11,w*.076))+'px system-ui'
    c.textAlign='center'; c.textBaseline='middle'
    const label=tr(name,crossing?'Feria del Río':name==='Harbor'?'Puerto':'Interior')
    const half=c.measureText(label).width*.5+9
    c.beginPath()
    c.roundRect(x-half,base-20,half*2,20,5)
    c.moveTo(x-3,base); c.lineTo(x,base+4); c.lineTo(x+3,base)
    c.fill(); c.stroke()
    c.fillStyle=color; c.fillText(label,x,base-10)
    if(crossing && route?.status==='blocked') {
      c.strokeStyle='#ffab84'; c.lineWidth=3
      c.beginPath(); c.moveTo(x-7,y-7); c.lineTo(x+7,y+7); c.moveTo(x+7,y-7); c.lineTo(x-7,y+7); c.stroke()
    }
  }
  c.restore()
}

// Find a navigable shoreline from the existing projected water mask. Draw
// the timber decks behind the settlement, anchored to the same city center.
export function drawQuay(c:Brush,view:View,tile:number,x:number,y:number,w:number,h:number,shore:Pick<Landscape,'hasWater'>,age=0) {
  if(w<76) return
  const waterfront=view.cities.find(city=>city.tile===tile)
  const market=!!waterfront?.buildings.includes('market')
  if(tile!==view.frontier?.harbor && !market) return
  for(let i=0;i<12;i++){
    const angle=Math.PI*i/6, dx=Math.cos(angle), dy=Math.sin(angle)
    if(![.61,.71,.79].every(r=>shore.hasWater(tile,dx*r,dy*r))) continue
    c.save(); c.translate(x,y); c.scale(w/100,h/100); c.rotate(angle)
    for(const lane of [-7,7]) {
      const end=(lane<0?71:78)-(market?0:4)
      c.fillStyle='#10242e8c'; c.fillRect(17,lane-2,end-14,10)
      if(age>=4) {
        c.fillStyle='#3d4952';c.fillRect(15,lane-6,end-14,12)
        c.fillStyle='#a5a49b';c.fillRect(15,lane-5,end-15,10)
        c.fillStyle='#e7c780';c.fillRect(16,lane-5,end-16,.85)
        for(let i=0;i<5;i++) {
          const x=end-11-i*6
          c.fillStyle='#202a3c';c.fillRect(x,lane-2,5.6,6)
          c.fillStyle=['#bc573e','#536d8f','#d79042'][i%3]
          c.fillRect(x,lane-3,4.8,5.7)
          c.fillStyle='#fff9';c.fillRect(x,lane-3,4.8,.56)
        }
        // Terminal crane with a counterweight, trolley and suspended hook.
        c.save();c.translate(end-6,lane);c.rotate(-angle);c.scale(1,1.3)
        c.strokeStyle='#703f1a';c.lineWidth=2.9
        c.beginPath();c.moveTo(-3,0);c.lineTo(0,-18);c.lineTo(4,0)
        c.moveTo(-11,-15);c.lineTo(14,-15);c.stroke()
        c.strokeStyle='#f6b142';c.lineWidth=1.5;c.stroke()
        c.beginPath();c.moveTo(-9,-16);c.lineTo(0,-22);c.lineTo(12,-16)
        c.lineTo(12,-8);c.lineWidth=.85;c.stroke()
        c.fillStyle='#a94f2f';c.fillRect(-12,-16,5,4)
        c.restore()
        continue
      }
      c.fillStyle='#432719'; c.fillRect(15,lane-5,end-15,10)
      for(let j=16;j<end;j+=3) {
        c.fillStyle=j%2?'#be8857':'#d6a86f'; c.fillRect(j,lane-4,2.52,8)
      }
      if(market) {
        c.fillStyle='#72462d'; c.fillRect(end-23,lane-2,9,7)
        c.fillStyle='#f8c46d'; c.fillRect(end-23,lane-4,9,5)
        c.fillStyle='#a54b2b'; c.fillRect(end-21,lane-4,1.8,5); c.fillRect(end-17,lane-4,1.8,5)
      }
      for(const post of [end-13,end-1]) for(const side of [-4,4]){
        c.fillStyle='#341b10'; c.fillRect(post-1,lane+side-1,2.4,2.6)
        c.fillStyle='#ffdea2'; c.fillRect(post-1,lane+side-1,1.4,1.5)
      }
    }
    c.restore()
    break
  }
}
