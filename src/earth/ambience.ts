// SPDX-License-Identifier: AGPL-3.0-only
// Original environmental sound design, CC BY-SA 4.0.
import { coordinates, distance, neighbors, riverTiles, terrain } from './geography.ts'
import { fieldRate, fieldRecording, type Atmosphere, type Recording } from './fieldrecordings.ts'
import { motionLengths } from './movementfx.ts'
import { variation } from './instruments.ts'
import { effectSlot, Samples, Takes } from './samples.ts'
import type { View } from './types.ts'

const {min,max}=Math
export type Mix=Record<Atmosphere,number>

// A snapshot, not a reference to a match. Only the player's map projection
// participates. Neither hidden terrain nor unseen cities can announce themselves.
export function locationMix(view:View,tile:number):Mix|undefined {
  const ground=terrain[tile]
  if(!ground || !view.explored.includes(tile)) return
  const nearby=neighbors(tile).filter(n=>view.explored.includes(n))
  const sea=ground==='ocean'||ground==='coast'
  const coast=sea ? 1 : nearby.some(n=>terrain[n]==='coast'||terrain[n]==='ocean') ? .51 : 0
  const stream=sea ? 0 : riverTiles.has(tile) ? 1 : nearby.some(n=>riverTiles.has(n)) ? .42 : 0
  const wooded=ground==='forest'||ground==='jungle'
  const bare=ground==='mountains'||ground==='desert'||ground==='ice'||ground==='tundra'
  let city=0,market=0,works=0
  for(const town of view.cities) {
    const d=distance(tile,town.tile)
    if(d>2 || !view.visible.includes(town.tile)) continue
    const weight=[1,.56,.21][d]*min(1,.52+.068*town.population)
    city=max(city,weight)
    if(town.buildings.includes('market')) market=max(market,weight)
    if(town.buildings.includes('factory')) works=max(works,weight)
  }
  const era=view.self.era
  const industry=era>=3
  const modern=era>=4
  const birds=sea||ground==='ice' ? 0 : bare ? .029 : wooded ? .124 : .093
  const warm=Math.abs(coordinates(tile).lat)<53
  const trees=wooded ? 1 : nearby.some(n=>terrain[n]==='forest'||terrain[n]==='jungle') ? .51 : 0
  return {
    wind:(bare ? .179 : wooded ? .138 : .12)*(1-.55*city),
    surf:.24*coast,
    river:.191*stream,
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

type Layer={gain:GainNode,level:number,next:number}
const sporadic:Partial<Record<Atmosphere,[number,number]>>={
  birds:[4.1,10],gulls:[9,24],leaves:[4,8],crickets:[6,14],workshop:[9,25],
  cart:[10,23],traffic:[3,7],aircraft:[26,51]
}
// Stagger arrivals so a city never introduces birds, crowds and vehicles
// all on the same downbeat. The longer textures overlap after that.
const arrival:Record<Atmosphere,number>={
  wind:0,surf:.25,river:.32,market:.28,works:.73,
  birds:.53,gulls:1.64,leaves:.76,crickets:2.79,hearth:0,workshop:1.86,
  cart:3.85,traffic:.86,aircraft:6.62
}

export class FieldPlayer {
  private ctx:AudioContext
  private samples=new Map<string,AudioBuffer>()
  private layers=new Map<Atmosphere,Layer>()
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

  // Reuse the music clock. Long overlapping recordings move independently
  // across the stereo field. Calls and passing vehicles get intervals of quiet.
  schedule(mix:Mix|undefined) {
    const now=this.ctx.currentTime
    if(mix) for(const key of Object.keys(mix) as Atmosphere[]) {
      if(!mix[key] || this.layers.has(key)) continue
      if(key==='leaves'||key==='surf') void this.banks.request(key==='leaves'?'forest':'shore')
      const gain=this.ctx.createGain()
      gain.gain.value=0
      gain.connect(this.volume)
      this.layers.set(key,{gain,level:0,next:0})
    }
    for(const [key,layer] of this.layers) {
      const level=mix?.[key]??0
      if(level!==layer.level) {
        if(!layer.level && layer.next<=now) layer.next=now+arrival[key]*(.86+.44*this.rand())
        layer.gain.gain.setTargetAtTime(level,now,.26)
        layer.level=level
      }
      if(!level || layer.next>now+.26) continue
      const bed=key==='leaves'?'forest':key==='surf'?'shore':undefined
      const recorded=bed && this.banks.get(bed)
      const interval=sporadic[key]
      const passes=key==='traffic'||key==='aircraft'
      const pan=passes ? (this.rand()>.5 ? .87 : -.87) : (this.rand()-.5)*1.32
      const at=max(now+.063,layer.next)
      const speed=.866+.237*this.rand()
      const length=this.play(layer.gain,key,at,.77+.28*this.rand(),speed,pan,passes ? -pan : pan*.63)
      layer.next=at+(recorded ? length-2 : interval ? interval[0]+this.rand()*(interval[1]-interval[0]) : length*(.64+.115*this.rand()))
    }
  }
}
