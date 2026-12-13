// SPDX-License-Identifier: AGPL-3.0-only
// Original environmental sound design, CC BY-SA 4.0.
import { distance, neighbors, rivers, terrain } from './geography.ts'
import { fieldRate, fieldRecording, type Atmosphere, type Recording } from './fieldrecordings.ts'
import { variation } from './instruments.ts'
import type { View } from './types.ts'

const riverTiles=new Set(rivers)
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
  const birds=sea||ground==='ice' ? 0 : bare ? .013 : wooded ? .073 : .043
  return {
    wind:(bare ? .139 : wooded ? .113 : .092)*(1-.55*city),
    surf:.167*coast,
    river:.128*stream,
    birds:birds*(1-.79*city),
    gulls:.046*coast,
    market:(.128*city+.056*market)*(modern ? .51 : era===0 ? .75 : 1),
    cart:industry ? 0 : city*(era===0 ? .048 : .107),
    works:industry ? (.069*city+.064*works)*(modern ? .43 : 1) : 0,
    traffic:city*(modern ? .157 : industry ? .054 : 0),
    aircraft:modern ? city*(era===5 ? .139 : .112) : 0
  }
}

type Layer={gain:GainNode,level:number,next:number}
const sporadic:Partial<Record<Atmosphere,[number,number]>>={
  birds:[5,13],gulls:[12,29],cart:[10,23],traffic:[3,7],aircraft:[29,57]
}
// Stagger arrivals so a city never introduces birds, crowds and vehicles
// all on the same downbeat. The longer textures overlap after that.
const arrival:Record<Atmosphere,number>={
  wind:0,surf:.36,river:.54,market:.28,works:.73,
  birds:1.75,gulls:4.7,cart:3.2,traffic:1.7,aircraft:8.8
}

export class FieldPlayer {
  private ctx:AudioContext
  private samples=new Map<string,AudioBuffer>()
  private layers=new Map<Atmosphere,Layer>()
  private rand=variation(43217)
  readonly volume:GainNode

  constructor(ctx:AudioContext,output:AudioNode) {
    this.ctx=ctx
    this.volume=ctx.createGain()
    // Outdoors is dry. The long concert-hall tail belongs to the score.
    this.volume.connect(output)
  }

  play(bus:GainNode,name:Recording,at:number,level:number,speed:number,pan:number,endPan=pan) {
    const ctx=this.ctx
    const take=name==='birds'||name==='gulls' ? Math.floor(this.rand()*4) : 0
    const key=name+take
    let sample=this.samples.get(key)
    if(!sample) {
      const data=fieldRecording(name,take)
      sample=ctx.createBuffer(1,data.length,fieldRate)
      sample.getChannelData(0).set(data)
      this.samples.set(key,sample)
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),balance=ctx.createStereoPanner()
    source.buffer=sample
    source.playbackRate.value=speed
    gain.gain.value=level
    source.connect(gain).connect(balance).connect(bus)
    at=max(ctx.currentTime+.004,at)
    const length=sample.duration/speed
    balance.pan.value=pan
    if(pan!==endPan) {
      balance.pan.setValueAtTime(pan,at)
      balance.pan.linearRampToValueAtTime(endPan,at+length)
    }
    source.start(at)
    source.stop(at+length+.01)
    return length
  }

  // Reuse the music clock. Long overlapping recordings move independently
  // across the stereo field. Calls and passing vehicles get intervals of quiet.
  schedule(mix:Mix|undefined) {
    const now=this.ctx.currentTime
    if(mix) for(const key of Object.keys(mix) as Atmosphere[]) {
      if(!mix[key] || this.layers.has(key)) continue
      const gain=this.ctx.createGain()
      gain.gain.value=0
      gain.connect(this.volume)
      this.layers.set(key,{gain,level:0,next:0})
    }
    for(const [key,layer] of this.layers) {
      const level=mix?.[key]??0
      if(level!==layer.level) {
        if(!layer.level && layer.next<=now) layer.next=now+arrival[key]*(.86+.44*this.rand())
        layer.gain.gain.setTargetAtTime(level,now,.45)
        layer.level=level
      }
      if(!level || layer.next>now+.26) continue
      const interval=sporadic[key]
      const passes=key==='traffic'||key==='aircraft'
      const pan=passes ? (this.rand()>.5 ? .87 : -.87) : (this.rand()-.5)*1.32
      const at=max(now+.063,layer.next)
      const speed=.866+.237*this.rand()
      const length=this.play(layer.gain,key,at,.77+.28*this.rand(),speed,pan,passes ? -pan : pan*.63)
      layer.next=at+(interval ? interval[0]+this.rand()*(interval[1]-interval[0]) : length*(.55+.118*this.rand()))
    }
  }
}
