// SPDX-License-Identifier: AGPL-3.0-only
// Camera coordinates are expressed in world tiles. Wrap horizontally at the date line.
import { lightCycle, Weather } from './atmosphere.ts'
import { connections, drawRoads, traffic, exchangeLinks, drawExchanges, terminus } from './corridors.ts'
import { ageIndex, publicAge } from './ages.ts'
import { drawStatus } from './status.ts'
import { HoverCard, type HoverAction } from './hover.ts'
import { Travel } from './travel.ts'
import { onArt } from './atlas.ts'
import { marineScale, maximumZoom, unitLayout } from './map-scale.ts'
import { illustration } from './figures.ts'
import { border, deposit, hex } from './hexpaint.ts'
import { animalAt, type Animal } from './habitats.ts'
import { drawCetaceans, swimmingArea } from './cetaceans.ts'
import { paintAnimal, wildlifeNote, type Swimmer } from './wildlife.ts'
import { resourceAt } from './resources.ts'
import { hexResource } from './resourceui.ts'
import { drawMapShoal } from './shoals.ts'
import { WIDTH, HEIGHT, terrain, hexAt, hexCenter as center, neighbors } from './geography.ts'
import { Landscape, screenScale, mapDetail, mapColor, index, ellipse, minimumZoom, squash } from './paint.ts'
import { cityArt, cityLabel, cityStandard, improvement, type CityFlag } from './pieces.ts'
import { prefs } from './preferences.ts'
import { drawFormation } from './models.ts'
import { workingArea, paintWorkArea } from './workarea.ts'
import { drawWaymarks, drawQuay, fairSites } from './waymarks.ts'
import { drawCrest } from './heraldry.ts'
import { civs } from './content.ts'
import { travelPath, travelPose, impacts, drawTrail, drawImpact, impactDuration } from './mapfx.ts'
import { roster } from './roster.ts'
import type { View, Unit, News } from './types.ts'

type Point = { x:number, y:number }
type Motion = { path:number[], start:number }
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
const wrap = (x:number)=>(x%WIDTH+WIDTH)%WIDTH
const short = (x:number)=>wrap(x+WIDTH/2)-WIDTH/2
const duration=550
const fogScale=5
function distance(a:Point,b:Point) { return Math.hypot(a.x-b.x,a.y-b.y) }
function midpoint(a:Point,b:Point) { return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5} }

export class EarthMap {
  onCamera?:(x:number,y:number,size:number)=>void
  onListeningTile?:(tile?:number)=>void
  private keyTile:number|null=null
  private canvas:HTMLCanvasElement
  private mini:HTMLCanvasElement
  private onTile:(tile:number,cityLabel:boolean)=>void
  private ctx:CanvasRenderingContext2D
  private background=document.createElement('canvas')
  private globe=document.createElement('canvas')
  private terrain=new Landscape()
  private wind?:HTMLCanvasElement
  private lastWind=-Infinity
  private weather=new Weather()
  private dusk?:number
  private observer:ResizeObserver
  private stop=new AbortController()
  private frame=0
  private last=0
  private dirty=true
  private contrast=matchMedia('(prefers-contrast: more)')
  private reduced=matchMedia('(prefers-reduced-motion: reduce)')
  private pos={x:WIDTH/2,y:HEIGHT/2}
  private tileSize=0
  private graphics=prefs.graphics
  private dpr=1
  private width=1
  private height=1
  private pointers=new Map<number,Point>()
  private press:Point|null=null
  private card:HoverCard
  private travel:Travel
  private choosing=false
  private touchTarget=-1
  private hovered=-1
  private selected=-1
  private unit:number|null=null
  private legal=new Set<number>()
  private view?:View
  private seen=new Set<number>()
  private visible=new Set<number>()
  private standards:CityFlag[]=[]
  private towns=new Set<number>()
  private troops=new Set<number>()
  private area?:ReturnType<typeof workingArea>
  private network?:ReturnType<typeof connections>
  private links:ReturnType<typeof exchangeLinks>=[]
  private rides:ReturnType<typeof drawRoads>=[]
  private ownership=new Map<number,number>()
  private clashes:ReturnType<typeof impacts>=[]
  private get quiet() {return this.reduced.matches||prefs.reduceMotion}
  private motions=new Map<number,Motion>()
  private fog=document.createElement('canvas')
  private survey:HTMLElement
  private foreground=new Set<number>()
  private sightings=new Map<number,Animal>()
  private swimmers:{tile:number,species:Swimmer,area:NonNullable<ReturnType<typeof swimmingArea>>}[]=[]
  private shoals:number[]=[]
  private labels:ReturnType<typeof cityLabel>[]=[]
  private facing=new Map<number,1|-1>()

  constructor(canvas:HTMLCanvasElement,mini:HTMLCanvasElement,onTile:(tile:number,cityLabel:boolean)=>void,survey:HTMLElement,quick:(action:HoverAction)=>void) {
    this.card=new HoverCard(canvas,quick)
    this.travel=new Travel(canvas)
    this.survey=survey
    this.canvas=canvas
    this.mini=mini
    this.ctx=canvas.getContext('2d',{alpha:false})!
    this.onTile=onTile
    onArt(sheet=>{
      if(sheet==='nature'||sheet==='trees') this.terrain.clear()
      this.invalidate()
    },this.stop.signal)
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

  update(view:View,selectedTile:number,selectedUnitId:number|null,legal:number[],choosing=false) {
    const old=this.view
    if (!old && selectedTile>=0) this.pos=center(selectedTile)
    if(this.quiet || old?.me!==view.me || old.turn>view.turn) {
      this.motions.clear()
      this.clashes=[]
    } else {
      const tiles=new Map(old.units.map(u=>[u.id,u.tile]))
      for (const u of view.units) {
        const previous=tiles.get(u.id)
        if (previous===undefined || previous===u.tile) continue
        const path=travelPath(previous,u.tile,u.owner===view.me?u.trail:undefined)
        if(!path) {this.motions.delete(u.id);continue}
        const {dx}=travelPose(path,1)
        if(dx) this.facing.set(u.id,dx<0?-1:1)
        this.motions.set(u.id,{path,start:performance.now()})
      }
    }
    if(this.choosing!==choosing || this.unit!==selectedUnitId || this.selected!==selectedTile) {
      this.card.hide()
      this.travel.clear()
      this.hover(-1)
      this.touchTarget=-1
    }
    this.choosing=choosing
    this.canvas.style.cursor=choosing?'crosshair':'pointer'
    this.card.update(view,selectedUnitId)
    this.view=view
    this.area=choosing?undefined:workingArea(view,selectedTile)
    this.selected=selectedTile
    this.unit=selectedUnitId
    this.legal=new Set(legal)
    if (view!==old) {
      this.network=connections(view)
      this.links=exchangeLinks(view)
      this.seen=new Set(view.explored)
      this.visible=new Set(view.visible)
      this.towns=new Set(view.cities.map(city=>city.tile))
      this.troops=new Set(view.units.map(u=>u.tile))
      this.ownership.clear()
      for (const city of view.cities) {
        for(const i of neighbors(city.tile)) {
          if (this.seen.has(i) && !this.ownership.has(i)) this.ownership.set(i,city.owner)
        }
        this.ownership.set(city.tile,city.owner)
      }
      this.invalidate()
    } else this.request()
  }
  effects(events:News[]) {
    if(this.quiet) return
    const hits=impacts(events,this.visible,performance.now()).filter(({tile})=>{
      const {x,y}=this.screen(tile)
      return x>=0 && y>=0 && x<this.width && y<this.height
    }).slice(0,3)
    if(hits.length) {
      this.clashes=hits
      this.request()
    }
  }
  // Touch selection uses the same visibility and shoreline checks as the map.
  selectedWildlife(v:View,tile:number) {
    if(!v.visible.includes(tile) || v.improvements[tile] ||
      v.cities.some(c=>c.tile===tile) || v.units.some(u=>u.tile===tile)) return ''
    const id=animalAt(tile,prefs.wildlife)
    if((id==='whale'||id==='dolphins') && !swimmingArea(tile,this.terrain,id)) return ''
    return id?wildlifeNote(id):''
  }
  private hover(tile:number,force=false) {
    if(this.hovered===tile && !force) return
    this.hovered=tile
    const id=this.sightings.get(tile)
    const details=this.choosing || tile<0 || !this.view || !this.seen.has(tile)?'':
      id?wildlifeNote(id):hexResource(this.view,tile,this.seen)
    this.survey.hidden=!details
    this.survey.innerHTML=details
  }
  centerTile() { return hexAt(this.pos.x,this.pos.y) }
  panBy(dx:number,dy:number) {
    if(!Number.isFinite(dx)||!Number.isFinite(dy)) return
    this.resetPointer()
    this.pos.x+=dx; this.pos.y+=dy
    this.invalidate()
  }
  keyboardCursor(tile:number|null) {
    const previous=this.keyTile
    this.keyTile=tile!==null&&Number.isInteger(tile)&&tile>=0&&tile<WIDTH*HEIGHT?tile:null
    if(previous!==this.keyTile) this.onListeningTile?.(this.keyTile??undefined)
    this.request()
  }
  focus(tile:number) {
    if (!Number.isInteger(tile) || tile<0 || tile>=WIDTH*HEIGHT) return
    this.resetPointer()
    this.pos=center(tile)
    this.invalidate()
  }
  zoom(factor:number) { this.changeZoom(factor,{x:this.width/2,y:this.height/2}) }
  private resetPointer() {
    this.onListeningTile?.()
    this.hover(-1)
    this.touchTarget=-1
    this.card.hide()
    this.travel.clear()
  }
  destroy() {
    this.resetPointer()
    this.card.destroy()
    this.travel.destroy()
    this.stop.abort()
    this.observer.disconnect()
    cancelAnimationFrame(this.frame)
    this.frame=0
  }
  private constrain(zoom:number) {
    // Limit the number of detailed chunks in view. The minimap always shows Earth.
    const min=minimumZoom(this.width,this.height)
    return clamp(zoom,min,Math.max(min,maximumZoom))
  }
  private resize() {
    if (!this.canvas.clientWidth || !this.canvas.clientHeight) return
    this.resetPointer()
    this.width=this.canvas.clientWidth
    this.height=this.canvas.clientHeight
    if(this.graphics!==prefs.graphics) {
      this.graphics=prefs.graphics
      this.terrain.clear()
    }
    this.wind=undefined
    this.dpr=screenScale(this.width,this.height,window.devicePixelRatio||1,this.graphics)
    this.tileSize=this.constrain(this.tileSize || clamp(Math.min(this.width/(this.width<this.height?4.55:6.7),this.height/4.55),72,198))
    this.background.width=this.canvas.width=Math.round(this.width*this.dpr)
    this.background.height=this.canvas.height=Math.round(this.height*this.dpr)
    this.mini.width=Math.round(this.mini.clientWidth*this.dpr)
    this.mini.height=Math.round(this.mini.clientHeight*this.dpr)
    this.invalidate()
  }
  private changeZoom(factor:number,p:Point) {
    const prev=this.tileSize
    if (!prev || !Number.isFinite(factor)) return
    this.resetPointer()
    this.tileSize=this.constrain(prev*factor)
    this.pos.x+=(p.x-this.width/2)*(1/prev-1/this.tileSize)
    this.pos.y+=(p.y-this.height/2)*(1/prev-1/this.tileSize)/squash
    this.invalidate()
  }
  refresh() {
    if(this.graphics!==prefs.graphics)this.resize()
    else this.invalidate()
  }
  private cityAt(p:Point) {
    return this.labels.find(l=>p.x>=l.x&&p.x<=l.x+l.width&&p.y>=l.y&&p.y<=l.y+l.height)
  }
  private tileAt(p:Point) {
    const label=this.cityAt(p)
    if(label) return label.tile
    const x=this.pos.x+(p.x-this.width/2)/this.tileSize
    const y=this.pos.y+(p.y-this.height/2)/(this.tileSize*squash)
    return hexAt(x,y)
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
      this.resetPointer()
      const rect=mini.getBoundingClientRect()
      this.pos={x:(e.clientX-rect.left)/rect.width*WIDTH,y:(e.clientY-rect.top)/rect.height*HEIGHT}
      this.invalidate()
    }
    mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);jump(e)},{signal})
    mini.addEventListener('pointermove',e=>{if(mini.hasPointerCapture(e.pointerId)) jump(e)},{signal})
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      const here=local(e)
      const tile=this.tileAt(here)
      this.changeZoom(Math.exp(clamp(-e.deltaY*(e.deltaMode? .035:.002),-.45,.45)),here)
      this.onListeningTile?.(tile)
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
        if (e.pointerType==='mouse'||e.pointerType==='pen') {
          const tile=this.tileAt(at)
          this.onListeningTile?.(tile)
          this.touchTarget=-1
          if(!this.choosing && this.view) this.card.point(this.view,tile,this.screen(tile),this.tileSize,this.unit)
          this.hover(tile)
          this.request()
        }
        return
      }
      if (this.press && distance(at,this.press)<5) return
      this.press=null
      this.resetPointer()
      canvas.style.cursor='grabbing'
      const other=[...this.pointers].find(([id])=>id!==e.pointerId)?.[1]
      const a=other?midpoint(other,prev):prev, b=other?midpoint(other,at):at
      if (other) this.changeZoom(distance(at,other)/Math.max(1,distance(prev,other)),a)
      this.pos.x-=(b.x-a.x)/this.tileSize
      this.pos.y-=(b.y-a.y)/(this.tileSize*squash)
      this.pointers.set(e.pointerId,at)
      this.invalidate()
    },{signal})
    canvas.addEventListener('pointerleave',event=>{
      if(event.pointerType!=='touch') this.onListeningTile?.()
      this.card.leave()
      if(this.touchTarget===-1) this.hover(-1)
      this.request()
    },{signal})
    const lift=(e:PointerEvent)=>{
      const tap=e.type==='pointerup' && this.press && this.pointers.has(e.pointerId) && distance(local(e),this.press)<5
      this.pointers.delete(e.pointerId)
      this.press=null
      if(!this.pointers.size) canvas.style.cursor=this.choosing?'crosshair':'pointer'
      if(!tap) return
      const tile=this.tileAt(local(e))
      this.onListeningTile?.(tile)
      if(this.choosing && e.pointerType!=='mouse' && tile!==this.selected && tile!==this.touchTarget) {
        this.touchTarget=tile
        this.hover(tile)
        this.request()
        return
      }
      this.onTile(tile,!!this.cityAt(local(e)))
    }
    for (const ev of ['pointerup','pointercancel','lostpointercapture'] as const) {
      canvas.addEventListener(ev,lift,{signal})
    }
    window.addEventListener('blur',()=>this.onListeningTile?.(),{signal})
    document.addEventListener('visibilitychange',()=>this.request(),{signal})
    this.contrast.addEventListener('change',()=>this.invalidate(),{signal})
    this.reduced.addEventListener('change',()=>this.invalidate(),{signal})
  }

  private invalidate() {
    const top=this.height/(2*squash*(this.tileSize || 1))
    this.pos.x=wrap(this.pos.x)
    this.pos.y=clamp(this.pos.y,top,HEIGHT-top)
    this.dirty=true
    this.lastWind=-Infinity
    this.request()
  }
  private request() {
    if (!this.frame && !this.stop.signal.aborted) this.frame=requestAnimationFrame(t=>this.draw(t))
  }
  // Only transient water and leaf highlights use this layer. Keep terrain,
  // city art, units, text, controls and low-contrast borders at full scale.
  // Never reuse wind after a camera, sight or graphics change.
  private drawWind(c:CanvasRenderingContext2D,t:number,left:number,top:number,w:number,h:number) {
    const paint=(brush:CanvasRenderingContext2D)=>this.terrain.animate(brush,t,left,top,w,h,
      this.width,this.height,this.visible,this.towns,this.foreground)
    if(this.graphics==='ultra'||this.dpr<=1)return paint(c)
    if(!this.wind) {
      this.wind=document.createElement('canvas')
      this.wind.width=this.width
      this.wind.height=this.height
    }
    if(t-this.lastWind>=96) {
      const wind=this.wind.getContext('2d')!
      wind.clearRect(0,0,this.width,this.height)
      paint(wind)
      this.lastWind=t
    }
    c.drawImage(this.wind,0,0)
  }
  private draw(t:number) {
    this.frame=0
    const view=this.view
    if(!view || !this.tileSize || document.hidden) return
    const strategic=mapDetail(this.tileSize)==='strategic'
    if(this.quiet) { this.motions.clear(); this.clashes=[] }
    else if(!strategic||this.motions.size||this.clashes.length) this.request()
    this.clashes=this.clashes.filter(hit=>t-hit.start<impactDuration&&this.visible.has(hit.tile))
    if(!this.dirty && document.querySelector('dialog[open]') && !this.motions.size) return
    if(!this.dirty && !this.quiet && !strategic && t-this.last<(this.motions.size?15:this.graphics==='low'?110:65)) return
    this.last=t
    for (const [id,motion] of this.motions) if (t-motion.start>=duration) this.motions.delete(id)
    if(this.dirty) {
      this.ground(view)
      this.drawMini(view)
      this.onCamera?.(this.pos.x,this.pos.y,this.tileSize)
      this.dirty=false
    }
    const c=this.ctx, w=this.tileSize, h=w*squash
    c.resetTransform()
    c.drawImage(this.background,0,0)
    c.setTransform(this.dpr,0,0,this.dpr,0,0)
    const left=this.pos.x-this.width/(2*w),top=this.pos.y-this.height/(2*h)
    const cities=this.towns
    if(!this.quiet&&!strategic&&this.graphics!=='low')this.drawWind(c,t,left,top,w,h)
    if(!this.quiet&&!strategic) traffic(c,this.rides,t)
    if(this.links.length) drawExchanges(c,this.links,tile=>this.screen(tile),w,h,this.quiet||strategic?0:t)
    for(const {tile,species,area} of this.swimmers) {
      const {x,y}=this.screen(tile)
      drawCetaceans(c,x,y,w,h,tile,this.quiet?0:t,species,this.terrain,area)
    }
    for(const id of this.shoals) {
      const {x,y}=this.screen(id)
      drawMapShoal(c,x,y,w,h,id,this.quiet?0:t,this.terrain)
    }
    // Natural ocean swells continue beneath the fog. Fade them together with
    // the seabed, then paint controls and visible units over the composite.
    c.imageSmoothingEnabled=true
    c.drawImage(this.fog,(Math.floor(left)-1-left)*w,(Math.floor(top)-1-top)*h,this.fog.width*w/fogScale,this.fog.height*h/fogScale)
    this.dusk=prefs.dayNight?(this.dusk??t):undefined
    const light=this.dusk===undefined?{night:0,sunset:0}:lightCycle(this.quiet?30000:t-this.dusk+14000)
    this.weather.paint(c,t,left,top,w,h,this.width,this.height,light,
      this.quiet,!strategic&&prefs.graphics!=='low'&&prefs.display!=='tactical'&&!this.contrast.matches&&!prefs.contrast)
    // Keep ownership numbers and contrast above the tint and lit facades.
    for(const flag of this.standards)cityStandard(c,flag)
    if(this.area) paintWorkArea(c,this.area,tile=>this.screen(tile),w,h,this.width,this.height)
    if(this.hovered>=0) {
      const {x,y}=this.screen(this.hovered)
      hex(c,x,y,w,h)
      c.fillStyle='#fffbda20';c.fill()
      c.strokeStyle='#fffae5bf';c.lineWidth=1.4;c.stroke()
    }
    const selected=view.units.find(u=>u.id===this.unit)
    const occupied=this.troops
    for(const id of this.legal) {
      const {x,y}=this.screen(id)
      hex(c,x,y,w*.968,h*.968)
      c.fillStyle='#fffbc00f'; c.fill()
      c.strokeStyle='#ffefbca6'; c.lineWidth=1.2; c.stroke()
      if(occupied.has(id)||cities.has(id)) continue
      const py=y+h*.393
      ellipse(c,x,py,4.6,3.8,'#16272799')
      ellipse(c,x,py,3,2.4,'#fff6c1ed')
    }
    if(this.selected>=0) {
      const {x,y}=this.screen(this.selected)
      c.save()
      hex(c,x,y,w*.95,h*.95)
      c.lineJoin='round'
      c.strokeStyle='#2e1d10aa'; c.lineWidth=4.5; c.stroke()
      c.shadowColor='#ffbf4a'; c.shadowBlur=10
      c.strokeStyle='#ffe2a1'; c.lineWidth=2.3; c.stroke()
      c.restore()
    }
    drawWaymarks(c,view,tile=>this.screen(tile),w,h)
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
      const pose=m&&travelPose(m.path,(t-m.start)/duration)
      if(pose) { p.x+=pose.x*w; p.y+=pose.y*h }
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      const owner=view.players[u.owner],nation=civs[owner.civ]
      const inTown=cities.has(id)
      const facing=pose?pose.dx<0?-1:1:this.facing.get(u.id)??1
      const surface=terrain[pose?.tile??id]
      // Ease into and out of the side of a town rather than jumping from
      // the centre of the departure hex to a garrison-sized moving figure.
      const garrison=pose&&m ? (cities.has(m.path[0])?1-pose.pct:0)+(inTown?pose.pct:0) : Number(inTown)
      const layout=unitLayout(w,u.kind,surface,prefs.formation,prefs.display==='tactical',garrison)
      const {size}=layout
      p.x+=layout.shift
      if(pose && roster[u.kind].domain!=='air')
        drawTrail(c,p.x,p.y,size,pose,surface==='coast'||surface==='ocean')
      if(prefs.display==='sculpted' ||
        !illustration(c,p.x,p.y,size,u.kind,owner.era,surface,prefs.formation,facing)) {
        drawFormation(c,p.x,p.y,size,u.kind,nation.color,owner.era,surface,
          this.quiet||strategic&&!m?0:t,!!m,facing,0,nation.style,prefs.formation,u,this.dpr)
      }
      drawCrest(c,p.x+layout.crestX,p.y+layout.crestY,layout.crest,
        nation.color,u.owner,view.me,view.relations[u.owner],u.hp,prefs.contrast||this.contrast.matches||prefs.display==='tactical')
      if(u.owner===view.me) drawStatus(c,p.x+layout.statusX,p.y+layout.statusY,layout.status,u)
      if(stack.length>1) {
        const {x,y}=this.screen(id)
        stackBadge(c,x+w*(inTown&&w>=76?.235:-.215),y-w*(inTown?.29:.228),w,stack.length)
      }
    }
    this.labels=[]
    for (const city of view.cities) {
      const p=this.screen(city.tile)
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      this.labels.push(cityLabel(c,p.x,p.y,w,city,civs[view.players[city.owner].civ].color,view))
    }
    for(const hit of this.clashes){
      const {x,y}=this.screen(hit.tile)
      drawImpact(c,x,y,w,hit.label,t-hit.start)
    }
    if(this.keyTile!==null) {
      const p=this.screen(this.keyTile)
      c.save()
      hex(c,p.x,p.y,w*.89,h*.89)
      c.lineJoin='round'
      c.strokeStyle='#061522'; c.lineWidth=5; c.stroke()
      c.setLineDash([6,3])
      c.strokeStyle='#fff'; c.lineWidth=2.5; c.stroke()
      c.restore()
    }
    this.travel.draw(c,view,selected,this.choosing?this.keyTile??this.hovered:selected?.target??null,
      this.touchTarget>=0,tile=>this.screen(tile),w,this.width,this.height)
  }
  private ground(view:View) {
    const w=this.tileSize,h=w*squash
    const left=this.pos.x-this.width/(2*w),top=this.pos.y-this.height/(2*h)
    const right=left+this.width/w, bottom=top+this.height/h
    const c=this.background.getContext('2d',{alpha:false})!
    c.setTransform(this.dpr,0,0,this.dpr,0,0)

    const strategic=mapDetail(w)==='strategic'
    this.terrain.draw(c,left,top,w,h,this.width,this.height,this.dpr,this.graphics)
    // Supersample the hex silhouette before scaling for soft fog edges.
    const fx=Math.floor(left)-1,fy=Math.floor(top)-1
    this.fog.width=(Math.ceil(right)-fx+1)*fogScale;this.fog.height=(Math.ceil(bottom)-fy+1)*fogScale
    const fog=this.fog.getContext('2d')!
    for(let j=0;j<this.fog.height;j++) for(let i=0;i<this.fog.width;i++) {
      const key=hexAt(fx+(i+.5)/fogScale,fy+(j+.5)/fogScale)
      if(this.visible.has(key)) continue
      fog.fillStyle=this.seen.has(key)?'#17253470':'#102534c4'
      fog.fillRect(i,j,1,1)
    }
    const shade=c.createRadialGradient(this.width*.49,this.height*.48,0,this.width*.5,this.height*.5,Math.hypot(this.width,this.height)*.53)
    shade.addColorStop(.35,'#ffd89106');shade.addColorStop(1,'#071e2e64')
    c.fillStyle=shade;c.fillRect(0,0,this.width,this.height)
    this.shoals=[]
    this.standards=[]
    this.swimmers=[]
    this.sightings.clear()
    this.foreground.clear()
    const occupied=new Set([...view.units,...view.cities].map(item=>item.tile))
    const network=this.network!, age=ageIndex(view.self)
    this.weather.locate(view,tile=>this.screen(tile),this.width,this.height,w,h,this.terrain,this.visible,prefs.dayNight)
    this.rides=drawRoads(c,network,tile=>this.screen(tile),this.terrain,w,h,this.width,this.height)
    const tactical=prefs.display==='tactical'
    for(let row=Math.max(0,fy);row<Math.min(HEIGHT,bottom+1);row++) {
      for(let col=fx;col<right+1;col++) {
        const key=index(col,row),x=(col+.5+.5*(row&1)-left)*w,y=(row+.5-top)*h
        if(!this.seen.has(key)) continue
        if(prefs.grid || tactical) {
          hex(c,x,y,w,h)
          c.strokeStyle=tactical?'#fff5bf72':this.visible.has(key)?'#fff5ca46':'#fffbea22'
          c.lineWidth=tactical?1:.87;c.stroke()
        }
        const owner=this.ownership.get(key)
        if(owner!==undefined) border(c,x,y,w,h,key,this.ownership,owner,civs[view.players[owner].civ].color)
        if(view.improvements[key]&&(view.improvements[key]!=='road'||network.standalone.has(key)))
          improvement(c,x,y,w,key,view.improvements,view.claims?.[key]||owner===view.me?age:
            owner===undefined?0:publicAge(view.players[owner].era))
        const busy=occupied.has(key)||!!view.improvements[key]
        const id=resourceAt(key)
        if(id) {
          if(id==='fish') {
            if(!strategic && this.visible.has(key)) this.shoals.push(key)
            else drawMapShoal(c,x,y,w,h,key,0,this.terrain)
          } else this.foreground.add(key)
          deposit(c,x,y,w,id,busy,view.improvements[key]==='road')
          continue
        }
        // Only draw encounters in sight. Cities, infrastructure, units and
        // harvestable resources always have priority over roaming wildlife.
        if(strategic || busy || !this.visible.has(key)) continue
        const animal=animalAt(key,prefs.wildlife)
        if(!animal) continue
        if(animal==='whale'||animal==='dolphins') {
          const area=swimmingArea(key,this.terrain,animal)
          if(!area) continue
          area.scale*=marineScale(w,animal)
          this.swimmers.push({tile:key,species:animal,area})
        } else {
          this.foreground.add(key)
          paintAnimal(c,x,y,w,key,animal,this.terrain)
        }
        this.sightings.set(key,animal)
      }
    }
    if(this.hovered>=0) this.hover(this.hovered,true)
    for(const city of view.cities) {
      const p=this.screen(city.tile)
      if (p.x < -w || p.x>this.width+w || p.y< -h || p.y>this.height+h) continue
      const owner=view.players[city.owner]
      const development=city.owner===view.me?age:publicAge(owner.era)
      drawQuay(c,view,city.tile,p.x,p.y,w,h,this.terrain,development)
      cityArt(c,p.x,p.y,w,city,civs[view.players[city.founder].civ].style,civs[owner.civ].color,owner.era,this.terrain,this.dpr,development,this.standards)
      const services=network.services.get(city.id)
      if(services) terminus(c,p.x,p.y,w,services,network.exports.get(city.id)??0,this.terrain,city.tile)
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
    for(const {tile,color} of fairSites(view)){
      const {x,y}=center(tile)
      c.strokeStyle='#071d2c'; c.lineWidth=1.2*this.dpr
      c.fillStyle=color
      c.beginPath(); c.arc(x*sx,y*sy,2.35*this.dpr,0,Math.PI*2); c.fill(); c.stroke()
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

// At strategic zoom keep the head count legible. At normal zoom the
// overlapping gold diamonds distinguish stacked units from an order badge.
function stackBadge(c:CanvasRenderingContext2D,x:number,y:number,w:number,count:number) {
  c.save()
  const wide=w>=76, h=clamp(w*.19,16,26)
  const digits=String(count)
  const width=h*((wide?1.55:1)+.33*(digits.length-1))
  c.translate(x,y)
  c.beginPath()
  c.roundRect(-width/2,-h/2,width,h,h*.35)
  c.fillStyle='#0a1e2b'
  c.fill()
  c.strokeStyle='#35240e'
  c.lineWidth=3.5
  c.stroke()
  c.strokeStyle='#ffda91'
  c.lineWidth=1.5
  c.stroke()
  if(wide) {
    c.save()
    c.translate(-width/2+h*.41,0)
    c.scale(h/24,h/24)
    c.fillStyle='#ffda91'
    c.beginPath()
    c.moveTo(-6,-3);c.lineTo(0,-6);c.lineTo(6,-3);c.lineTo(0,0)
    c.fill()
    c.lineJoin=c.lineCap='round'
    c.beginPath()
    for(const dy of [0,3]) {c.moveTo(-6,dy);c.lineTo(0,dy+3);c.lineTo(6,dy)}
    c.stroke()
    c.restore()
  }
  c.font='bold '+Math.max(11,Math.floor(h*.57))+'px system-ui'
  c.fillStyle='#fff5d5'
  c.textBaseline='middle'
  c.textAlign='center'
  c.fillText(digits,wide?h*.29:0,0,width-h*(wide?.85:.22))
  c.restore()
}
