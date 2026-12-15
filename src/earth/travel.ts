// SPDX-License-Identifier: AGPL-3.0-only
import { tr, count } from './i18n.ts'
// Travel information is drawn above the pieces. Only the text at the
// destination is a DOM element, so it remains accessible and sharp.
import { previewRoute, type Route } from './route.ts'
import type { Unit, View } from './types.ts'

type Point={x:number,y:number}
type Plan={view:View,unit:Unit,to:number,route:Route|null}
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))

export function travelTime(route:Route|null) {
  if(!route) return tr('No route','Sin ruta')
  return (route.estimated?'≈ ':'')+count(route.turns,'turn','turns','turno','turnos')
}

export class Travel {
  private badge=document.createElement('output')
  private last?:Plan

  constructor(canvas:HTMLCanvasElement) {
    this.badge.className='travel-time'
    this.badge.hidden=true
    canvas.after(this.badge)
  }
  clear() {
    this.badge.hidden=true
    this.last=undefined
  }
  destroy() {this.badge.remove()}
  private plan(view:View,unit:Unit,to:number) {
    const p=this.last
    if(p?.view===view && p.unit===unit && p.to===to) return p.route
    const route=previewRoute(view,unit,to)
    this.last={view,unit,to,route}
    return route
  }
  draw(c:CanvasRenderingContext2D,view:View,unit:Unit|undefined,target:number|null,touch:boolean,
    screen:(tile:number)=>Point,w:number,width:number,height:number) {
    if(!unit || target===null || target<0 || target===unit.tile) return this.clear()
    const route=this.plan(view,unit,target), end=screen(target)
    const label=travelTime(route)+(touch && route?tr(' · Tap again',' · Toca otra vez'):'')
    const offscreen=end.x<0||end.x>width||end.y<0||end.y>height
    const box=this.badge
    if(!offscreen) {
      if(box.textContent!==label) {
        box.setAttribute('aria-label',tr('Route preview','Vista previa de ruta'))
        box.textContent=label
      }
      box.hidden=false
      const x=clamp(end.x,84,width-84)
      const offset=clamp(.32*w,30,58)
      const y=end.y<offset+24?end.y+offset:end.y-offset
      const pos='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)'
      if(box.style.transform!==pos) box.style.transform=pos
      if(box.dataset.valid!==String(!!route)) box.dataset.valid=String(!!route)
    } else box.hidden=true

    c.save()
    c.lineJoin=c.lineCap='round'
    if(!route) {
      c.beginPath()
      c.moveTo(end.x-6,end.y-6);c.lineTo(end.x+6,end.y+6)
      c.moveTo(end.x+6,end.y-6);c.lineTo(end.x-6,end.y+6)
      c.strokeStyle='#341b1c';c.lineWidth=7;c.stroke()
      c.strokeStyle='#ff9986';c.lineWidth=3;c.stroke()
      c.restore()
      return
    }
    const points=route.path.map(screen), start=points[0], next=points[1]
    const facing=Math.atan2(next.y-start.y,next.x-start.x)
    const line=clamp(w*.029,2.4,4.7),tip=clamp(w*.13,8,18)
    const ink='#10262d',gold='#ffe4a0'
    // Keep an on-map gap for the origin figure. Break at the opposite
    // meridian so long routes never draw a chord through the whole viewport.
    c.beginPath()
    c.moveTo(start.x+Math.cos(facing)*w*.22,start.y+Math.sin(facing)*w*.22)
    for(let i=1;i<points.length;i++) {
      const p=points[i]
      if(Math.abs(p.x-points[i-1].x)>w*1.1) c.moveTo(p.x,p.y)
      else c.lineTo(p.x,p.y)
    }
    c.strokeStyle=ink;c.lineWidth=line+3.4;c.stroke()
    c.strokeStyle=gold;c.lineWidth=line;c.stroke()
    for(let i=1;i<points.length-1;i++) {
      const p=points[i]
      if(p.x<0||p.y<0||p.x>width||p.y>height) continue
      const stop=route.arrivals[i+1]!==route.arrivals[i] && w>=46
      c.beginPath()
      c.arc(p.x,p.y,stop?10:line,0,Math.PI*2)
      c.fillStyle=stop?ink:gold;c.fill()
      c.lineWidth=1.6;c.strokeStyle=stop?gold:ink;c.stroke()
      if(stop) {
        c.textAlign='center';c.textBaseline='middle'
        c.font='bold 12px system-ui';c.fillStyle=gold
        c.fillText(String(route.arrivals[i]),p.x,p.y,16)
      }
    }
    const prev=points[points.length-2]
    c.translate(end.x,end.y)
    c.rotate(Math.atan2(end.y-prev.y,end.x-prev.x))
    c.beginPath()
    c.moveTo(tip*.38,0);c.lineTo(-tip,tip*.66)
    c.lineTo(-tip*.72,0);c.lineTo(-tip,-tip*.66);c.closePath()
    c.lineWidth=2.3;c.strokeStyle=ink;c.stroke()
    c.fillStyle=gold;c.fill()
    c.restore()
  }
}
