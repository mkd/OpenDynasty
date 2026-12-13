// SPDX-License-Identifier: AGPL-3.0-only
// Camera coordinates are expressed in world tiles. Wrap horizontally at the date line.
import { WIDTH, HEIGHT, terrain } from './geography.ts'
import { CHUNK, Landscape, mapColor, index, ellipse } from './paint.ts'
import { cityArt, cityLabel, improvement } from './pieces.ts'
import { prefs } from './preferences.ts'
import { drawFormation } from './models.ts'
import { civs } from './content.ts'
import type { View, Unit } from './types.ts'

type Point = { x:number, y:number }
type Motion = { dx:number, dy:number, start:number }
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
const wrap = (x:number)=>(x%WIDTH+WIDTH)%WIDTH
const short = (x:number)=>wrap(x+WIDTH/2)-WIDTH/2
const squash=.74
const duration=550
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
  private fog=document.createElement('canvas')
  private labels:ReturnType<typeof cityLabel>[]=[]
  private facing=new Map<number,1|-1>()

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
    const pixels=base.createImageData(WIDTH,HEIGHT)
    const palette=new Map<string,Uint8ClampedArray>()
    for(const type of new Set(terrain)){
      base.fillStyle=mapColor(type)
      base.fillRect(0,0,1,1)
      palette.set(type,base.getImageData(0,0,1,1).data)
    }
    terrain.forEach((type,i)=>pixels.data.set(palette.get(type)!,i*4))
    base.putImageData(pixels,0,0)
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
        if(dx) this.facing.set(u.id,dx>0?-1:1)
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
    return clamp(zoom,min,Math.max(min,245))
  }
  private resize() {
    if (!this.canvas.clientWidth || !this.canvas.clientHeight) return
    this.width=this.canvas.clientWidth
    this.height=this.canvas.clientHeight
    this.dpr=Math.min(window.devicePixelRatio || 1,2)
    this.tileSize=this.constrain(this.tileSize || clamp(Math.min(this.width/(this.width<this.height?5.7:7.7),this.height/5.5),66,164))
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
  refresh() {this.invalidate()}
  private tileAt(p:Point) {
    const label=this.labels.find(l=>p.x>=l.x&&p.x<=l.x+l.width&&p.y>=l.y&&p.y<=l.y+l.height)
    if(label) return label.tile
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
    if(!this.dirty && document.querySelector('dialog[open]') && !this.motions.size) return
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
    const cities=new Set(view.cities.map(city=>city.tile))
    c.drawImage(this.background,0,0)
    c.setTransform(this.dpr,0,0,this.dpr,0,0)
    const left=this.pos.x-this.width/(2*w),top=this.pos.y-this.height/(2*h)
    if(!this.reduced.matches)
      this.terrain.animate(c,t,left,top,w,h,this.width,this.height,this.visible,cities)
    // Natural ocean swells continue beneath the fog. Fade them together with
    // the seabed, then paint controls and visible units over the composite.
    c.imageSmoothingEnabled=true
    c.drawImage(this.fog,(Math.floor(left)-1-left)*w,(Math.floor(top)-1-top)*h,this.fog.width*w,this.fog.height*h)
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
      ellipse(c,x,y,4.6,3.8,'#16272799')
      ellipse(c,x,y,3,2.4,'#fff6c1ed')
    }
    if(this.selected>=0) {
      const {x,y}=this.screen(this.selected)
      c.beginPath()
      for(const i of [-1,1]) for(const j of [-1,1]){
        c.moveTo(x+w*.33*i,y+h*.46*j)
        c.lineTo(x+w*.46*i,y+h*.46*j)
        c.lineTo(x+w*.46*i,y+h*.28*j)
      }
      c.strokeStyle='#2e1d10aa'; c.lineWidth=4.5; c.stroke()
      c.strokeStyle='#ffe2a1'; c.lineWidth=2.2; c.stroke()
    }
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
      const owner=view.players[u.owner],nation=civs[owner.civ]
      const inTown=cities.has(id)
      const size=w*(inTown?.68:1)
      if(inTown) p.x+=w*.29
      drawFormation(c,p.x,p.y,size,u.kind,nation.color,owner.era,terrain[id],
        this.reduced.matches?0:t,!!m,this.facing.get(u.id)??1,0,nation.style,prefs.formation)
      if(!inTown && w>70 || stack.length>1) {
        const name=w>70?u.kind[0].toUpperCase()+u.kind.slice(1):''
        c.save()
        c.font=(this.unit===u.id?'bold ':'')+clamp(w*.108,11,15)+'px Georgia, serif'
        c.textAlign='center';c.shadowColor='#080c11';c.shadowBlur=4
        const caption=name+(stack.length>1?' ×'+stack.length:'')
        c.lineWidth=3.5;c.lineJoin='round';c.strokeStyle='#1818119c'
        c.strokeText(caption,p.x,p.y-h*.47);c.fillStyle=u.owner!==view.me?nation.color:this.unit===u.id?'#ffe5a0':'#fff9e6'
        c.fillText(caption,p.x,p.y-h*.47);c.restore()
      }
    }
    this.labels=[]
    for (const city of view.cities) {
      const p=this.screen(city.tile)
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      this.labels.push(cityLabel(c,p.x,p.y,w,city,civs[view.players[city.owner].civ].color,view))
    }
  }
  private ground(view:View) {
    const w=this.tileSize,h=w*squash
    const left=this.pos.x-this.width/(2*w),top=this.pos.y-this.height/(2*h)
    const right=left+this.width/w, bottom=top+this.height/h
    const c=this.background.getContext('2d',{alpha:false})!
    c.setTransform(this.dpr,0,0,this.dpr,0,0)

    for(let row=CHUNK*Math.floor(top/CHUNK); row<bottom;row+=CHUNK) {
      for(let col=CHUNK*Math.floor(left/CHUNK);col<right;col+=CHUNK) {
        const chunk=this.terrain.chunk(wrap(col),row)
        c.drawImage(chunk,(col-left)*w,(row-top)*h,w*CHUNK+.5,h*CHUNK+.5)
      }
    }
    // One texel per tile makes a continuous falloff at the edge of sight.
    const fx=Math.floor(left)-1,fy=Math.floor(top)-1
    this.fog.width=Math.ceil(right)-fx+1;this.fog.height=Math.ceil(bottom)-fy+1
    const fog=this.fog.getContext('2d')!
    for(let j=0;j<this.fog.height;j++) for(let i=0;i<this.fog.width;i++) {
      const key=index(i+fx,j+fy)
      if(this.visible.has(key)) continue
      fog.fillStyle=this.seen.has(key)?'#17253470':'#102534c4'
      fog.fillRect(i,j,1,1)
    }
    const shade=c.createRadialGradient(this.width*.49,this.height*.48,0,this.width*.5,this.height*.5,Math.hypot(this.width,this.height)*.53)
    shade.addColorStop(.35,'#ffd89106');shade.addColorStop(1,'#071e2e64')
    c.fillStyle=shade;c.fillRect(0,0,this.width,this.height)
    c.lineWidth=1; c.lineCap='butt'
    for(let row=Math.max(0,Math.floor(top));row<Math.min(HEIGHT,bottom);row++) {
      for(let col=Math.floor(left);col<right;col++) {
        const key=index(col,row),x=(col-left)*w,y=(row-top)*h
        const known=this.seen.has(key), lit=this.visible.has(key)
        const owner=this.ownership.get(key)
        if(owner!==undefined) {
          const color=civs[view.players[owner].civ].color
          c.fillStyle=color+'10'; c.fillRect(x,y,w,h)
          c.beginPath()
          if(this.ownership.get(index(col-1,row))!==owner) { c.moveTo(x,y); c.lineTo(x,y+h) }
          if(this.ownership.get(index(col+1,row))!==owner) { c.moveTo(x+w,y); c.lineTo(x+w,y+h) }
          if(this.ownership.get(index(col,row-1))!==owner) { c.moveTo(x,y); c.lineTo(x+w,y) }
          if(this.ownership.get(index(col,row+1))!==owner) { c.moveTo(x,y+h); c.lineTo(x+w,y+h) }
          c.strokeStyle='#2c27157f'; c.lineWidth=4; c.stroke()
          c.strokeStyle=color; c.lineWidth=2; c.stroke()
        }
        if(prefs.grid && (lit || known)) {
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
