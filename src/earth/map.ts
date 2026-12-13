// SPDX-License-Identifier: AGPL-3.0-only
// Camera coordinates are expressed in world tiles. Wrap horizontally at the date line.
import { WIDTH, HEIGHT, terrain } from './geography.ts'
import { CHUNK, Landscape, mapColor, index, ellipse } from './paint.ts'
import { cityArt, cityLabel, improvement, unitArt } from './pieces.ts'
import { civs } from './content.ts'
import type { View, Unit } from './types.ts'

type Point = { x:number, y:number }
type Motion = { dx:number, dy:number, start:number }
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
const wrap = (x:number)=>(x%WIDTH+WIDTH)%WIDTH
const short = (x:number)=>wrap(x+WIDTH/2)-WIDTH/2
const squash=.86
const duration=330
function center(i:number) { return {x:i%WIDTH+.5, y:Math.floor(i/WIDTH)+.5} }
function distance(a:Point,b:Point) { return Math.hypot(a.x-b.x,a.y-b.y) }
function midpoint(a:Point,b:Point) { return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5} }

export class EarthMap {
  private canvas:HTMLCanvasElement
  private mini:HTMLCanvasElement
  private onTile:(tile:number)=>void
  private ctx:CanvasRenderingContext2D
  private background=document.createElement('canvas')
  private globe=document.createElement('canvas')
  private terrain=new Landscape()
  private observer:ResizeObserver
  private stop=new AbortController()
  private frame=0
  private last=0
  private dirty=true
  private reduced=matchMedia('(prefers-reduced-motion: reduce)')
  private pos={x:WIDTH/2,y:HEIGHT/2}
  private tileSize=0
  private dpr=1
  private width=1
  private height=1
  private pointers=new Map<number,Point>()
  private press:Point|null=null
  private hovered=-1
  private selected=-1
  private unit:number|null=null
  private legal=new Set<number>()
  private view?:View
  private seen=new Set<number>()
  private visible=new Set<number>()
  private ownership=new Map<number,number>()
  private motions=new Map<number,Motion>()
  private waves:Point[]=[]

  constructor(canvas:HTMLCanvasElement,mini:HTMLCanvasElement,onTile:(tile:number)=>void) {
    this.canvas=canvas
    this.mini=mini
    this.ctx=canvas.getContext('2d',{alpha:false})!
    this.onTile=onTile
    this.observeInput()
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(canvas)
    this.observer.observe(mini)
    this.globe.width=WIDTH
    this.globe.height=HEIGHT
    const base=this.globe.getContext('2d')!
    terrain.forEach((type,i)=>{
      base.fillStyle=mapColor(type)
      base.fillRect(i%WIDTH,Math.floor(i/WIDTH),1,1)
    })
    this.resize()
  }

  update(view:View,selectedTile:number,selectedUnitId:number|null,legal:number[]) {
    const old=this.view
    if (!old && selectedTile>=0) this.pos=center(selectedTile)
    if (old && old.me===view.me && !this.reduced.matches && old.turn<=view.turn) {
      const tiles=new Map(old.units.map(u=>[u.id,u.tile]))
      for (const u of view.units) {
        const previous=tiles.get(u.id)
        if (previous===undefined || previous===u.tile) continue
        const a=center(previous), b=center(u.tile)
        const dx=short(a.x-b.x),dy=a.y-b.y
        if (Math.max(Math.abs(dx),Math.abs(dy))<=6) this.motions.set(u.id,{dx,dy,start:performance.now()})
      }
    }
    this.view=view
    this.selected=selectedTile
    this.unit=selectedUnitId
    this.legal=new Set(legal)
    if (view!==old) {
      this.seen=new Set(view.explored)
      this.visible=new Set(view.visible)
      this.ownership.clear()
      for (const city of view.cities) {
        const x=city.tile%WIDTH,y=Math.floor(city.tile/WIDTH)
        for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) {
          const i=index(x+dx,y+dy)
          if (this.seen.has(i) && !this.ownership.has(i)) this.ownership.set(i,city.owner)
        }
        this.ownership.set(city.tile,city.owner)
      }
      this.invalidate()
    } else this.request()
  }
  focus(tile:number) {
    if (!Number.isInteger(tile) || tile<0 || tile>=WIDTH*HEIGHT) return
    this.pos=center(tile)
    this.invalidate()
  }
  zoom(factor:number) { this.changeZoom(factor,{x:this.width/2,y:this.height/2}) }
  destroy() {
    this.stop.abort()
    this.observer.disconnect()
    cancelAnimationFrame(this.frame)
    this.frame=0
  }
  private constrain(zoom:number) {
    // Limit the number of detailed chunks in view. The minimap always shows Earth.
    const min=Math.max(26,this.width/(WIDTH-1),this.height/(HEIGHT*squash),
      Math.sqrt(this.width*this.height/600))
    return clamp(zoom,min,Math.max(min,170))
  }
  private resize() {
    if (!this.canvas.clientWidth || !this.canvas.clientHeight) return
    this.width=this.canvas.clientWidth
    this.height=this.canvas.clientHeight
    this.dpr=Math.min(window.devicePixelRatio || 1,2)
    this.tileSize=this.constrain(this.tileSize || clamp(Math.min(this.width/11,this.height/7.8),52,110))
    this.background.width=this.canvas.width=Math.round(this.width*this.dpr)
    this.background.height=this.canvas.height=Math.round(this.height*this.dpr)
    this.mini.width=Math.round(this.mini.clientWidth*this.dpr)
    this.mini.height=Math.round(this.mini.clientHeight*this.dpr)
    this.invalidate()
  }
  private changeZoom(factor:number,p:Point) {
    const prev=this.tileSize
    if (!prev || !Number.isFinite(factor)) return
    this.tileSize=this.constrain(prev*factor)
    this.pos.x+=(p.x-this.width/2)*(1/prev-1/this.tileSize)
    this.pos.y+=(p.y-this.height/2)*(1/prev-1/this.tileSize)/squash
    this.invalidate()
  }
  private tileAt(p:Point) {
    const x=Math.floor(this.pos.x+(p.x-this.width/2)/this.tileSize)
    const y=Math.floor(this.pos.y+(p.y-this.height/2)/(this.tileSize*squash))
    return index(x,y)
  }
  private screen(i:number) {
    const point=center(i)
    return {
      x:this.width/2+short(point.x-this.pos.x)*this.tileSize,
      y:this.height/2+(point.y-this.pos.y)*this.tileSize*squash,
    }
  }
  private observeInput() {
    const canvas=this.canvas, mini=this.mini, signal=this.stop.signal
    canvas.style.touchAction=mini.style.touchAction='none'
    canvas.style.cursor=mini.style.cursor='pointer'
    const local=(e:MouseEvent)=>{
      const rect=canvas.getBoundingClientRect()
      return {x:e.clientX-rect.left,y:e.clientY-rect.top}
    }
    const jump=(e:PointerEvent)=>{
      const rect=mini.getBoundingClientRect()
      this.pos={x:(e.clientX-rect.left)/rect.width*WIDTH,y:(e.clientY-rect.top)/rect.height*HEIGHT}
      this.invalidate()
    }
    mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);jump(e)},{signal})
    mini.addEventListener('pointermove',e=>{if(mini.hasPointerCapture(e.pointerId)) jump(e)},{signal})
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.changeZoom(Math.exp(clamp(-e.deltaY*(e.deltaMode? .035:.002),-.45,.45)),local(e))
    },{passive:false,signal})
    canvas.addEventListener('pointerdown',e=>{
      if (e.button!==0) return
      canvas.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId,local(e))
      this.press=this.pointers.size===1 ? local(e):null
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      const at=local(e)
      const prev=this.pointers.get(e.pointerId)
      if(!prev) {
        if (e.pointerType==='mouse') {
          this.hovered=this.tileAt(at)
          this.request()
        }
        return
      }
      if (this.press && distance(at,this.press)<5) return
      this.press=null
      this.hovered=-1
      canvas.style.cursor='grabbing'
      const other=[...this.pointers].find(([id])=>id!==e.pointerId)?.[1]
      const a=other?midpoint(other,prev):prev, b=other?midpoint(other,at):at
      if (other) this.changeZoom(distance(at,other)/Math.max(1,distance(prev,other)),a)
      this.pos.x-=(b.x-a.x)/this.tileSize
      this.pos.y-=(b.y-a.y)/(this.tileSize*squash)
      this.pointers.set(e.pointerId,at)
      this.invalidate()
    },{signal})
    canvas.addEventListener('pointerleave',()=>{this.hovered=-1;this.request()},{signal})
    const lift=(e:PointerEvent)=>{
      const tap=e.type==='pointerup' && this.press && this.pointers.has(e.pointerId) && distance(local(e),this.press)<5
      this.pointers.delete(e.pointerId)
      this.press=null
      if(!this.pointers.size) canvas.style.cursor='pointer'
      if(tap) this.onTile(this.tileAt(local(e)))
    }
    for (const ev of ['pointerup','pointercancel','lostpointercapture'] as const) {
      canvas.addEventListener(ev,lift,{signal})
    }
    document.addEventListener('visibilitychange',()=>this.request(),{signal})
    this.reduced.addEventListener('change',()=>this.invalidate(),{signal})
  }

  private invalidate() {
    const top=this.height/(2*squash*(this.tileSize || 1))
    this.pos.x=wrap(this.pos.x)
    this.pos.y=clamp(this.pos.y,top,HEIGHT-top)
    this.dirty=true
    this.request()
  }
  private request() {
    if (!this.frame && !this.stop.signal.aborted) this.frame=requestAnimationFrame(t=>this.draw(t))
  }
  private draw(t:number) {
    this.frame=0
    const view=this.view
    if(!view || !this.tileSize || document.hidden) return
    if(!this.reduced.matches) this.request()
    if(!this.dirty && !this.reduced.matches && t-this.last<(this.motions.size?15:65)) return
    this.last=t
    for (const [id,motion] of this.motions) if (t-motion.start>=duration) this.motions.delete(id)
    if(this.dirty) {
      this.ground(view)
      this.drawMini(view)
      this.dirty=false
    }
    const c=this.ctx, w=this.tileSize, h=w*squash
    c.resetTransform()
    c.drawImage(this.background,0,0)
    c.setTransform(this.dpr,0,0,this.dpr,0,0)
    if(!this.reduced.matches) {
      c.lineCap='round'
      c.lineWidth=1.3
      for(const {x,y} of this.waves) {
        const intensity=Math.sin(t*.0016+x*11+y)
        if (intensity<.45) continue
        const a=x+Math.sin(t*.0011+y)*w*.05
        c.strokeStyle='rgba(232,255,255,'+(.34*(intensity-.45))+')'
        c.beginPath(); c.moveTo(a,y); c.lineTo(a+w*.084,y); c.stroke()
      }
    }
    if(this.hovered>=0) {
      const {x,y}=this.screen(this.hovered)
      c.fillStyle='#fffbda26'; c.fillRect(x-w/2,y-h/2,w,h)
      c.strokeStyle='#fffae5a0'; c.lineWidth=1.4; c.strokeRect(x-w/2,y-h/2,w,h)
    }
    const selected=view.units.find(u=>u.id===this.unit)
    if (selected && selected.target!==null) {
      // The line indicates an order destination, not a path through unexplored land.
      const here=this.screen(selected.tile), dest=this.screen(selected.target)
      dest.x=here.x+short(selected.target%WIDTH-selected.tile%WIDTH)*w
      c.save()
      c.setLineDash([2,8]); c.strokeStyle='#fff3c9'; c.lineWidth=2.5
      c.beginPath(); c.moveTo(here.x,here.y); c.lineTo(dest.x,dest.y); c.stroke()
      c.setLineDash([])
      c.beginPath(); c.arc(dest.x,dest.y,8,0,2*Math.PI); c.stroke()
      c.restore()
    }
    for(const id of this.legal) {
      const {x,y}=this.screen(id)
      c.fillStyle='#9ff2d728'; c.fillRect(x-w/2,y-h/2,w,h)
      ellipse(c,x,y,5,5,'#18302ec2')
      ellipse(c,x,y,3.2,3.2,'#c7ffe6')
    }
    if(this.selected>=0) {
      const {x,y}=this.screen(this.selected)
      c.beginPath(); c.roundRect(x-w/2+2,y-h/2+2,w-4,h-4,5)
      c.strokeStyle='#362813b0'; c.lineWidth=5; c.stroke()
      c.fillStyle='#fff09926'; c.fill()
      c.strokeStyle='#ffdf86'; c.lineWidth=2.7; c.stroke()
    }
    const cities=new Set(view.cities.map(city=>city.tile))
    const tiles=new Map<number,Unit[]>()
    for (const u of view.units) {
      const group=tiles.get(u.tile) ?? []
      if (u.id===this.unit || this.motions.has(u.id)) group.unshift(u)
      else group.push(u)
      tiles.set(u.tile,group)
    }
    for (const [id,stack] of tiles) {
      const u=stack[0], p=this.screen(id)
      const m=this.motions.get(u.id)
      if(m) {
        const pct=clamp((t-m.start)/duration,0,1)
        const remaining=1-pct*pct*(3-2*pct)
        p.x+=m.dx*w*remaining
        p.y+=m.dy*h*remaining-Math.sin(pct*Math.PI)*8
      }
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      const color=civs[view.players[u.owner].civ].color
      unitArt(c,p.x,p.y,w,u,color,u.owner===view.me,this.unit===u.id,stack.length,cities.has(id))
    }
    for (const city of view.cities) {
      const p=this.screen(city.tile)
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      cityLabel(c,p.x,p.y,w,city,civs[view.players[city.owner].civ].color,view.me===city.owner)
    }
  }
  private ground(view:View) {
    const w=this.tileSize,h=w*squash
    const left=this.pos.x-this.width/(2*w),top=this.pos.y-this.height/(2*h)
    const right=left+this.width/w, bottom=top+this.height/h
    const c=this.background.getContext('2d',{alpha:false})!
    c.setTransform(this.dpr,0,0,this.dpr,0,0)
    this.waves=[]
    for(let row=CHUNK*Math.floor(top/CHUNK); row<bottom;row+=CHUNK) {
      for(let col=CHUNK*Math.floor(left/CHUNK);col<right;col+=CHUNK) {
        const chunk=this.terrain.chunk(wrap(col),row)
        c.drawImage(chunk,(col-left)*w,(row-top)*h,w*CHUNK+.5,h*CHUNK+.5)
      }
    }
    c.lineWidth=1; c.lineCap='butt'
    for(let row=Math.max(0,Math.floor(top));row<Math.min(HEIGHT,bottom);row++) {
      for(let col=Math.floor(left);col<right;col++) {
        const key=index(col,row),x=(col-left)*w,y=(row-top)*h
        const known=this.seen.has(key), lit=this.visible.has(key)
        if (!lit) {
          c.fillStyle=known?'#0c253a66':'#102938af'
          c.fillRect(x,y,w+.4,h+.4)
        }
        if(lit && (terrain[key]==='ocean'||terrain[key]==='coast')) {
          for (let i=0;i<5;i++) this.waves.push({
            x:x+w*(.1+((key*641+i*532)%769)/1000),
            y:y+h*(.12+((key*523+i*163)%739)/1000),
          })
        }
        const owner=this.ownership.get(key)
        if(owner!==undefined) {
          const color=civs[view.players[owner].civ].color
          c.fillStyle=color+'23'; c.fillRect(x,y,w,h)
          c.beginPath()
          if(this.ownership.get(index(col-1,row))!==owner) { c.moveTo(x,y); c.lineTo(x,y+h) }
          if(this.ownership.get(index(col+1,row))!==owner) { c.moveTo(x+w,y); c.lineTo(x+w,y+h) }
          if(this.ownership.get(index(col,row-1))!==owner) { c.moveTo(x,y); c.lineTo(x+w,y) }
          if(this.ownership.get(index(col,row+1))!==owner) { c.moveTo(x,y+h); c.lineTo(x+w,y+h) }
          c.strokeStyle='#2c27157f'; c.lineWidth=4; c.stroke()
          c.strokeStyle=color; c.lineWidth=2; c.stroke()
        }
        if(lit || known) {
          c.strokeStyle=lit?'#fff5b952':'#fffbea22'
          c.lineWidth=.85; c.strokeRect(x,y,w,h)
        }
        if(view.improvements[key] && known) improvement(c,x+w/2,y+h/2,w,key,view.improvements)
      }
    }
    for(const city of view.cities) {
      const p=this.screen(city.tile)
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      const owner=view.players[city.owner]
      cityArt(c,p.x,p.y,w,city,civs[view.players[city.founder].civ].style,civs[owner.civ].color,owner.era)
    }
  }
  private drawMini(view:View) {
    const c=this.mini.getContext('2d')!,w=this.mini.width,h=this.mini.height
    if(!w || !h) return
    c.resetTransform()
    c.drawImage(this.globe,0,0,w,h)
    c.fillStyle='#071d2c50'; c.fillRect(0,0,w,h)
    const sx=w/WIDTH,sy=h/HEIGHT
    for(const unit of view.units) {
      const {x,y}=center(unit.tile)
      c.fillStyle=civs[view.players[unit.owner].civ].color
      c.fillRect(x*sx-1,y*sy-1,2*this.dpr,2*this.dpr)
    }
    for(const city of view.cities) {
      const {x,y}=center(city.tile)
      ellipse(c,x*sx,y*sy,2.1*this.dpr,2.1*this.dpr,civs[view.players[city.owner].civ].color)
    }
    const vw=this.width*sx/this.tileSize, vh=this.height*sy/(this.tileSize*squash)
    for (const offset of [-w,0,w]) {
      c.beginPath()
      c.rect(offset+this.pos.x*sx-vw/2,this.pos.y*sy-vh/2,vw,vh)
      c.strokeStyle='#132838cc'; c.lineWidth=2.6*this.dpr; c.stroke()
      c.strokeStyle='#ffe9ab'; c.lineWidth=1.2*this.dpr; c.stroke()
    }
  }
}
