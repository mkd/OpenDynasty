// SPDX-License-Identifier: AGPL-3.0-only
// Exact source recordings, processing and slot order are in docs/audio-sources.py.
import { audioPath } from './media.ts'
import type { Voice } from './instruments.ts'

const durations = { tides:160, forest:64, shore:64, foley:36 }
type Bank = keyof typeof durations

// A missing optional bank never blocks the turn, the audio clock or the
// synthesized arrangement. Failed loads stay failed until the next session.
export class Samples {
  private ctx:AudioContext
  private loading=new Set<Bank>()
  private decoded=new Map<Bank,AudioBuffer>()
  private lifetime=new AbortController()
  constructor(ctx:AudioContext) { this.ctx=ctx }

  get(name:Bank) { return this.decoded.get(name) }
  ready() {
    const labels={tides:'Orchestra',forest:'Forest',shore:'Shore',foley:'Actions'}
    return (Object.keys(labels) as Bank[]).filter(key=>this.decoded.has(key)).map(key=>labels[key])
  }
  async request(name:Bank) {
    if (this.lifetime.signal.aborted || this.loading.has(name) ||
        typeof this.ctx.decodeAudioData !== 'function') return
    this.loading.add(name)
    const path=audioPath(name)
    if (!path) return
    try {
      const response=await fetch(path,{signal:this.lifetime.signal})
      if(!response.ok) return
      const data=await response.arrayBuffer()
      if(this.lifetime.signal.aborted) return
      const buffer=await this.ctx.decodeAudioData(data)
      if(!this.lifetime.signal.aborted && buffer.numberOfChannels===2 &&
          Math.abs(buffer.duration-durations[name])<.1) this.decoded.set(name,buffer)
    } catch { /* Offline, unsupported codec, or a closed context. */ }
  }
  dispose() {
    this.lifetime.abort()
    this.decoded.clear()
  }
}

// VSCO names use two different octave conventions. These are sounding MIDI
// pitches. Each entry begins on a five-second boundary with a silent tail.
const instruments:Partial<Record<Voice,[number,number[]]>>={
  flute: [0,[60,64,69,72,76,81]],
  harp: [6,[45,48,52,55,59,62,65,69]],
  strings: [14,[36,40,43,47,50,55,59,62,65,69,72,76,79]],
  horn: [27,[50,57,60,74,77]]
}

export function orchestralNote(voice:Voice,key:number) {
  const part=instruments[voice]
  if(!part) return
  const [offset,keys]=part
  const root=keys.reduce((a,b)=>Math.abs(b-key)<Math.abs(a-key)?b:a)
  if(Math.abs(root-key)>4) return
  return {offset:5*(offset+keys.indexOf(root)),speed:2**((key-root)/12)}
}

const effects=['steps','stone','march','ranks','hooves','clash','impact','found','trade']
export function effectSlot(name:string,take:number,stone=false) {
  const group=stone&&name==='steps'?'stone':stone&&name==='march'?'ranks':name
  const index=effects.indexOf(group)
  return index<0?undefined:index*4+take
}

// Sample without replacement. Also protect the seam between two bags.
export class Takes {
  private bags=new Map<string,number[]>()
  private last=new Map<string,number>()
  private rand:()=>number
  constructor(rand:()=>number) {this.rand=rand}
  next(name:string,count:number) {
    if(count<=1) return 0
    let bag=this.bags.get(name)
    if(!bag?.length) {
      bag=Array.from({length:count},(_,i)=>i)
      this.bags.set(name,bag)
    }
    let i=Math.floor(this.rand()*bag.length)
    if(bag[i]===this.last.get(name)) i=(i+1)%bag.length
    const [take]=bag.splice(i,1)
    this.last.set(name,take)
    return take
  }
}
