// SPDX-License-Identifier: AGPL-3.0-only
// Original environmental sound design, CC BY-SA 4.0.
import { coordinates, distance, hexAt, hexCenter, neighbors, radius, riverTiles, terrain, WIDTH } from './geography.ts'
import { fieldRate, fieldRecording, type Atmosphere, type Recording } from './fieldrecordings.ts'
import { marineWater } from './habitats.ts'
import { landmarks } from './foley.ts'
import { motionLengths } from './movementfx.ts'
import { variation } from './instruments.ts'
import { effectSlot, Samples, Takes } from './samples.ts'
import type { View } from './types.ts'

const {min,max}=Math
export type Mix=Record<Atmosphere,number>
type Bearings=Partial<Mix>

// A snapshot, not a reference to a match. Only the player's map projection
// participates. Neither hidden terrain nor unseen cities can announce themselves.
export function locationMix(view:View,tile:number,isolated=false):Mix|undefined {
  const ground=terrain[tile]
  if(!ground || !view.explored.includes(tile)) return
  const nearby=isolated?[]:neighbors(tile).filter(n=>view.explored.includes(n))
  const sea=ground==='ocean'||ground==='coast'
  const coast=marineWater(tile) ? 1 : 0
  const stream=sea ? (coast?0:.45) : riverTiles.has(tile) ? 1 : nearby.some(n=>riverTiles.has(n)) ? .42 : 0
  const wooded=ground==='forest'||ground==='jungle'
  const bare=ground==='mountains'||ground==='desert'||ground==='ice'||ground==='tundra'
  let city=0,market=0,works=0,temple=0,lab=0,press=0,relay=0,port=0
  for(const town of view.cities) {
    const d=distance(tile,town.tile)
    if(d>(isolated?0:2) || !view.visible.includes(town.tile)) continue
    const weight=[1,.56,.21][d]*min(1,.52+.068*town.population)
    city=max(city,weight)
    if(town.buildings.includes('market')) market=max(market,weight)
    if(town.buildings.includes('factory')) works=max(works,weight)
    if(town.buildings.includes('shrine')) temple=max(temple,weight)
    if(town.buildings.includes('institute')) lab=max(lab,weight)
    if(town.buildings.includes('library') && view.self.techs?.includes('printing')) press=max(press,weight)
    if(town.owner===view.me && ['orbit','reactor','habitat','colony'].includes(town.building))
      relay=max(relay,weight)
    if(neighbors(town.tile).some(n=>view.visible.includes(n) && marineWater(n)))
      port=max(port,weight)
  }
  const era=view.self.era
  const industry=era>=3
  const modern=era>=4
  const birds=sea||bare ? 0 : wooded ? .096 : .066
  const warm=Math.abs(coordinates(tile).lat)<53
  const trees=wooded ? 1 : nearby.some(n=>terrain[n]==='forest'||terrain[n]==='jungle') ? .51 : 0
  const improvement=view.visible.includes(tile) && view.improvements?.[tile]
  const wild=1-.78*city
  return {
    iceCrack:ground==='ice'?.079:0,
    sand:ground==='desert'?.088*wild:0,
    woodpecker:ground==='forest'?.074*wild:0,
    treeFrog:ground==='jungle'?.059*wild:0,
    wolf:ground==='tundra'?.045*wild:0,
    rockfall:ground==='mountains'?.063:0,
    cowbells:ground==='hills'?.046*wild:0,
    grasshopper:(ground==='grass'||ground==='plains') ? .029*wild : 0,
    whale:coast && ground==='ocean'?.053:0,
    pebbles:ground==='coast'?.089:0,
    drops:.056*stream,
    hens:improvement==='farm'?.059:0,
    picks:improvement==='mine'?.082:0,
    bridge:improvement==='road'&&stream ? .085 : 0,
    temple:temple*.069,
    rail:industry?works*.107:0,
    lab:lab*.054,
    relay:relay*.064,
    port:port*.073,
    press:modern?0:press*.079,
    wind:(bare ? .179 : wooded ? .138 : .12)*(1-.55*city),
    surf:.24*coast,
    river:.102*stream*(1-.46*city),
    birds:birds*(1-(industry?.77:.51)*city),
    gulls:.076*coast,
    leaves:sea||bare ? 0 : .107*trees*(1-.61*city),
    crickets:sea||bare||!warm ? 0 : (wooded?.038:.026)*(1-.79*city),
    hearth:industry ? 0 : city*(era===0 ? .119 : .073),
    workshop:industry ? 0 : city*(era===0 ? .091 : .12),
    market:(.151*city+.061*market)*(modern ? .57 : era===0 ? .75 : 1),
    cart:industry ? 0 : city*(era===0 ? .084 : .135),
    works:industry ? (.087*city+.076*works)*(modern ? .43 : 1) : 0,
    traffic:city*(modern ? .193 : industry ? .071 : 0),
    aircraft:modern ? city*(era===5 ? .178 : .14) : 0
  }
}

// Follow the camera continuously across the date line. Sample only the
// nearest visible member of each habitat, then crossfade the closest pair.
// A row of identical coast tiles should never drown out its neighbouring town.
type Point={x:number,y:number,size:number}
const nearDetails=new Set<Atmosphere>([
  ...Object.keys(landmarks) as (keyof typeof landmarks)[],
  'birds','gulls','crickets','market','hearth','workshop','cart','traffic','aircraft'
])
function habitat(tile:number,towns:Set<number>) {
  const ground=terrain[tile]
  if(towns.has(tile)) return 'town'
  if(ground==='ocean'||ground==='coast') return 'shore'
  if(ground==='forest'||ground==='jungle') return 'woodland'
  if(riverTiles.has(tile)) return 'river'
  return ground==='grass'||ground==='plains'||ground==='hills'?'country':'bare'
}

export class MapListener {
  private view?:View
  private visible=new Set<number>()
  private towns=new Set<number>()
  private selected?:number
  private pointer?:number
  private camera?:Point
  private anchor?:number
  private changed=false
  private result?:Mix
  private pans:Bearings={}
  get bearings() { return this.pans }

  get active() { return !!this.view }
  get pinned() { return this.anchor }
  get canPin() { return this.selected!==undefined && this.visible.has(this.selected) }

  setLocation(view?:View,tile?:number) {
    if(!view) this.camera=this.anchor=this.pointer=undefined
    if(view!==this.view) {
      this.view=view
      this.visible=new Set(view?.visible)
      this.towns=new Set(view?.cities.map(c=>c.tile).filter(t=>this.visible.has(t)))
      this.changed=true
    }
    if(this.selected!==tile) this.changed=true
    this.selected=tile
  }
  pin(on:boolean) {
    if(on && !this.canPin) return
    this.anchor=on?this.selected:undefined
    this.changed=true
  }
  // A pointer over fog still takes precedence over a visible coastline.
  // Read only the latest hex at the next audio tick, even during a fast sweep.
  setPointer(tile?:number) {
    if(this.pointer===tile) return
    this.pointer=tile
    this.changed=true
  }
  setCamera(x:number,y:number,size:number) {
    if(!Number.isFinite(x+y+size)||size<=0) return
    this.camera={x,y,size}
    // During a fling the sound scheduler reads the latest pose once per
    // audio tick. Intermediate pointer locations allocate no audio nodes.
    this.changed=true
  }
  // A reported result is always legible. Pan it only if the seat can
  // actually see the source. Never triangulate a hidden event from sound.
  perspective(tile:number|undefined) {
    if(tile===undefined || !this.visible.has(tile) ||
      this.anchor!==undefined && !this.visible.has(this.anchor)) return {pan:0,gain:1}
    const center=this.anchor!==undefined?hexCenter(this.anchor):this.camera
    if(!center) return {pan:0,gain:1}
    const p=hexCenter(tile)
    const raw=p.x-center.x
    const dx=raw-WIDTH*Math.round(raw/WIDTH)
    const range=max(2,min(12,510/(this.camera?.size??180)))
    const distance=Math.hypot(dx,.87*(p.y-center.y))/range
    return {pan:max(-.71,min(.71,.61*dx/range)),gain:.56+.44/(1+distance*distance)}
  }

  mix() {
    if(this.changed) {
      this.pans={}
      this.result=this.blend()
      this.changed=false
    }
    return this.result
  }
  private blend():Mix|undefined {
    const view=this.view
    if(!view) return
    const focus=this.anchor??this.pointer??(!this.camera?this.selected:undefined)
    const point=focus===undefined?this.camera:hexCenter(focus)
    if(!point) return
    const zoom=min(1,max(0,((this.camera?.size??180)-30)/150))
    const reach=2.3-.85*zoom
    const center=hexAt(point.x,point.y)
    if(!this.visible.has(center)) return
    const marine=marineWater(center)
    const choices=new Map<string,{tile:number,weight:number}>()
    // Camera motion blends nearby habitats. A pointed or pinned hex is
    // exact. Keep ocean recordings on the seaward side of a shoreline.
    for(const tile of focus===undefined?radius(center,2):[center]) {
      if(!this.visible.has(tile)||marineWater(tile)!==marine) continue
      const p=hexCenter(tile)
      const dx=Math.abs(p.x-point.x)%WIDTH
      const d=Math.hypot(min(dx,WIDTH-dx),.87*(p.y-point.y))
      if(d>=reach) continue
      const id=habitat(tile,this.towns)
      const weight=(1-d/reach)**2
      if(weight>(choices.get(id)?.weight??0)) choices.set(id,{tile,weight})
    }
    const pair=[...choices.values()].sort((a,b)=>b.weight-a.weight).slice(0,2)
    if(!pair.length) return
    const sum=pair.reduce((acc,c)=>acc+c.weight,0)
    const strength=min(1,sum/.34)*(.34+.66*zoom)
    let out:Mix|undefined
    for(const {tile,weight} of pair) {
      const source=locationMix(view,tile,true)
      if(!source) continue
      const gain=strength*weight/sum
      const dx=hexCenter(tile).x-point.x
      const pan=focus===undefined?.76*(dx-WIDTH*Math.round(dx/WIDTH))/reach:0
      for(const key of Object.keys(source) as Atmosphere[]) {
        const detail=zoom<.30 && sporadic[key] ? 0 : nearDetails.has(key)?.25+.75*zoom:1
        source[key]*=gain*detail
        if(source[key]) this.pans[key]=(this.pans[key]??0)+source[key]*pan
        if(out) out[key]+=source[key]
      }
      out??=source
    }
    // Levels sum both habitats. Pan each layer by its own energy centre.
    if(out) for(const key of Object.keys(this.pans) as Atmosphere[]) {
      this.pans[key]=this.pans[key]!/out[key]
    }
    return out
  }
}

type Layer={gain:GainNode,level:number,next:number,panner?:StereoPannerNode,bearing:number}
const sporadic:Partial<Record<Atmosphere,[number,number]>>={
  birds:[16,33],gulls:[21,42],crickets:[18,36],workshop:[9,25],
  cart:[10,23],traffic:[3,7],aircraft:[26,51],
  iceCrack:[21,46],sand:[7,15],woodpecker:[9,25],treeFrog:[7,23],wolf:[25,61],
  rockfall:[23,51],cowbells:[12,32],drops:[5,16],grasshopper:[11,21],whale:[34,83],
  pebbles:[7,21],hens:[11,31],picks:[6,19],bridge:[8,17],temple:[27,61],
  rail:[16,37],lab:[12,33],relay:[11,19],port:[28,63],press:[12,30]
}
// One continuous sound carries the landscape. Prefer a local settlement or
// waterway to generic wind. The remaining sounds compete for a single pause.
const backgrounds:Atmosphere[]=['surf','river','leaves','hearth','market','works','wind']
export function background(mix:Mix) {
  let best:Atmosphere|undefined
  let level=0
  for(const key of backgrounds) {
    const score=mix[key]*(key==='wind'?.4:key==='market'||key==='works'||key==='hearth'?1.5:1)
    if(score>level) { best=key;level=score }
  }
  return best
}
const details=Object.keys(sporadic) as Atmosphere[]
const wildlife=new Set<Atmosphere>(['birds','gulls','crickets','grasshopper','woodpecker','wolf','treeFrog','whale'])

export class FieldPlayer {
  private ctx:AudioContext
  private samples=new Map<string,AudioBuffer>()
  private layers=new Map<Atmosphere,Layer>()
  private background?:Atmosphere
  private detail?:{key:Atmosphere,end:number}
  private nextDetail=0
  private settledAt=0
  private quietUntil=0
  private rand=variation(43217)
  private takes=new Takes(this.rand)
  readonly banks:Samples
  readonly volume:GainNode

  constructor(ctx:AudioContext,output:AudioNode) {
    this.ctx=ctx
    this.banks=new Samples(ctx)
    this.volume=ctx.createGain()
    // Outdoors is dry. The long concert-hall tail belongs to the score.
    this.volume.connect(output)
  }

  play(bus:GainNode,name:Recording|'found'|'trade',at:number,level:number,speed:number,pan:number,endPan=pan,stone=false,preview=false) {
    const ctx=this.ctx
    const varied=name in motionLengths || effectSlot(name,0)!==undefined || name==='alarm'
    const variants=varied||name==='birds'||name==='gulls' ? 4 :
      name==='crickets'||name==='workshop' ? 3 : 1
    const take=this.takes.next(name,variants)
    const slot=effectSlot(name,take,stone)
    const bed=name==='leaves'?'forest':name==='surf'?'shore':undefined
    const bank=bed??(slot!==undefined?'foley':undefined)
    if(bank) void this.banks.request(bank)
    const decoded=bank&&this.banks.get(bank)
    let sample=decoded
    if(!sample) {
      // The founding fanfare and trade melody stand on their own offline.
      if(name==='found'||name==='trade') return 0
      const key=name+take
      sample=this.samples.get(key)
      if(!sample) {
        const data=fieldRecording(name,take)
        sample=ctx.createBuffer(1,data.length,fieldRate)
        sample.getChannelData(0).set(data)
        this.samples.set(key,sample)
      }
    } else if(bed) {
      // Preserve the original stereo field and pitch of both landscapes.
      speed=1
      pan=endPan=0
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),balance=ctx.createStereoPanner()
    source.buffer=sample
    source.playbackRate.value=speed
    gain.gain.value=level
    source.connect(gain).connect(balance).connect(bus)
    at=max(ctx.currentTime+.004,at)
    const clip=decoded && slot!==undefined
    const length=(clip?1:sample.duration)/speed
    balance.pan.value=pan
    if(pan!==endPan) {
      balance.pan.setValueAtTime(pan,at)
      balance.pan.linearRampToValueAtTime(endPan,at+length)
    }
    if(clip) source.start(at,slot,1)
    else if(preview && decoded) source.start(at,6,2.8)
    else source.start(at)
    source.stop(at+(preview?min(2.8,length):length)+.01)
    return length
  }

  // A city opening, turn report or a march should be easy to hear. Let
  // incidental calls fall away while the action is in the foreground.
  makeRoom(seconds:number) {
    this.quietUntil=max(this.quietUntil,this.ctx.currentTime+seconds)
    this.nextDetail=max(this.nextDetail,this.quietUntil+2)
  }

  private layer(key:Atmosphere,stereo:boolean) {
    let layer=this.layers.get(key)
    if(!layer) {
      const gain=this.ctx.createGain()
      gain.gain.value=0
      const panner=stereo?this.ctx.createStereoPanner():undefined
      if(panner) gain.connect(panner).connect(this.volume)
      else gain.connect(this.volume)
      layer={gain,level:0,next:0,panner,bearing:0}
      this.layers.set(key,layer)
    }
    return layer
  }

  private chooseDetail(mix:Mix,now:number) {
    // Randomize among eligible local sounds. Ignore barely audible neighbours,
    // city wildlife and previous calls that are still cooling down.
    const options=details.filter(key=>mix[key]>=.012 &&
      !(mix.market>.024 && wildlife.has(key)) && (this.layers.get(key)?.next??0)<=now)
    return options[Math.floor(this.rand()*options.length)]
  }

  // The scheduler runs at 120 ms intervals on the music clock. Layers keep
  // independent gains so moving away silences even a long stereo recording.
  schedule(mix:Mix|undefined,bearings?:Bearings,music=0) {
    const now=this.ctx.currentTime
    const candidate=mix && background(mix)
    const quiet=now<this.quietUntil
    if(this.background!==candidate) {
      // Fade the old scene immediately but do not start a new one for
      // every hex crossed by a pointer, fling or minimap drag.
      this.settledAt=now+(this.background ? .21 : 0)
      this.background=candidate
      this.detail=undefined
      this.nextDetail=max(this.nextDetail,now+3.5+this.rand()*2)
    }
    const base=now>=this.settledAt?candidate:undefined
    if(this.detail && (quiet||!mix?.[this.detail.key]||now>=this.detail.end)) this.detail=undefined
    if(base) {
      const layer=this.layer(base,!!bearings)
      if(layer.next<=now+.16) {
        const recording=base==='leaves'?'forest':base==='surf'?'shore':undefined
        const recorded=recording && this.banks.get(recording)
        const at=max(now+.04,layer.next)
        const length=this.play(layer.gain,base,at,.88,.94+.11*this.rand(),0)
        layer.next=at+(recorded?length-2:length*.79)
      }
    }
    if(mix && base && !quiet && !this.detail && now>=this.nextDetail) {
      const key=this.chooseDetail(mix,now)
      this.nextDetail=now+1
      if(key) {
        const layer=this.layer(key,!!bearings)
        const passes=key==='traffic'||key==='aircraft'||key==='rail'||key==='bridge'
        const pan=passes ? (this.rand()>.5 ? .68 : -.68) : (this.rand()-.5)*.8
        const at=now+.06
        const length=this.play(layer.gain,key,at,.74+.16*this.rand(),.93+.15*this.rand(),pan,passes?-pan:pan*.63)
        const [low,high]=sporadic[key]!
        this.detail={key,end:at+length}
        layer.next=at+low+this.rand()*(high-low)
        this.nextDetail=this.detail.end+5+music*4+this.rand()*6
      }
    }
    const headroom=(1-.36*music)*(quiet?.32:1)
    for(const [key,layer] of this.layers) {
      const active=key===base||key===this.detail?.key
      const level=mix&&active ? min(mix[key],key===base?.16:.105)*headroom : 0
      const bearing=bearings?.[key]??0
      if(layer.panner && bearing!==layer.bearing) {
        layer.panner.pan.setTargetAtTime(bearing,now,.18)
        layer.bearing=bearing
      }
      if(level===layer.level) continue
      // After 0.3 s an obsolete layer is below 1% of its old amplitude.
      layer.gain.gain.setTargetAtTime(level,now,level<layer.level?.06:key===base?.22:.055)
      layer.level=level
    }
  }
}
