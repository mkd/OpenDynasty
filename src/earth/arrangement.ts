// SPDX-License-Identifier: AGPL-3.0-only
// Campaign variations © OpenDynasty contributors, CC BY-SA 4.0.
import { metre, soloPan } from './passages.ts'
import { currentTrack, scoreBar, tidesLevel, type Note, type Soundtrack } from './music.ts'

export type Mood='quiet'|'full'|'tension'|'resolution'
type Piece=Exclude<Soundtrack,'auto'>
type Change={from:Mood,to:Mood,mix:number}
export const minimumHold=12

// Time is the audio clock, which pauses with the tab. Repeated reports
// extend a passage. They never restart the bar or queue a stack of stingers.
export class CampaignScore {
  private pressure=0
  private release=0
  private changed=-Infinity
  private previous:Mood='full'
  mood:Mood='full'

  signal(now:number,kind:'tension'|'resolution') {
    if(kind==='tension') {
      this.pressure=now+28
      this.release=this.pressure+17
    } else {
      this.pressure=0
      this.release=now+21
    }
  }

  measure(at:number,settled:boolean):Change {
    const next=at<this.pressure?'tension':at<this.release?'resolution':settled?'full':'quiet'
    if(this.changed===-Infinity) {
      this.mood=next
      this.previous=next
      this.changed=at
      return {from:next,to:next,mix:1}
    }
    const change=next!==this.mood && at-this.changed>=minimumHold
    if(change) {
      this.previous=this.mood
      this.mood=next
      this.changed=at
    }
    // The first bar shares its accompaniment with the outgoing arrangement.
    // Notes held across this boundary always retain their own release.
    return {from:this.previous,to:this.mood,mix:change?.5:1}
  }
}

export const leadPan=(id:Piece)=>id==='crowns'?-.09:id==='tides'?.1:id==='stars'?-.11:soloPan
const pulses=(id:Piece)=>id==='crowns'?12:id==='tides'?8:id==='stars'?6:metre(id)
const tensionPattern:Record<number,number[]>={
  6:[0,2,4,5],7:[0,2,4,6],8:[1,3,5,7],12:[1,4,7,10]
}
const pulseVoices=new Set(['drum','brush','timpani','spiccato','cymbal'])
function level(piece:Piece,n:Note,mood:Mood) {
  if(mood==='full'||n.pan===leadPan(piece)) return 1
  if(mood==='tension') return n.voice==='harp'||n.voice==='glass'?.62:.91
  if(mood==='resolution') return pulseVoices.has(n.voice)?.17:.88
  if(piece==='tides') return tidesLevel(n,false)
  if(pulseVoices.has(n.voice)) return n.voice==='spiccato'?.17:0
  if(n.voice==='strings') return n.key<48?.76:.44
  return n.key<48?.81:.61
}

export function campaignBar(index:number,era:number,track:Soundtrack,change:Change) {
  const piece=currentTrack(index,track)
  const bar=scoreBar(index,era,track)
  const {notes,length}=bar
  const {from,to,mix}=change
  for(const n of notes) n.level*=(1-mix)*level(piece,n,from)+mix*level(piece,n,to)
  const weight=(mood:Mood)=>(from===mood?1-mix:0)+(to===mood?mix:0)
  const tension=weight('tension'),release=weight('resolution')
  if((!tension&&!release)||index%96===95) return bar

  // Draw only from the chord actually sounding, including inversions in
  // Atlas. All scores put their low sustained strings in the first
  // pulse and reserve the centre soloist's pan for the melody.
  const beat=length/pulses(piece)
  const chord=notes.filter(n=>n.voice==='strings' && n.at<beat &&
    n.pan!==leadPan(piece)).map(n=>n.key).sort((a,b)=>a-b)
  const bass=chord[0],inner=chord[1]??bass+12,top=chord.at(-1)!
  if(tension) {
    // The 12/8 march uses paired upbeats. The nocturne groups its six
    // eighth notes in twos. Tides answers on the offbeat of each pair.
    const strokes=tensionPattern[pulses(piece)]
    strokes.forEach((p,i)=>{
      if(index%4===3 && i>=2) return
      notes.push({voice:'spiccato',key:i%2?inner:bass+12,at:(p+.04)*beat,
        length:beat*1.35,level:tension*(i%2?.13:.21),pan:i%2?.36:-.38})
    })
    notes.push({voice:'timpani',key:bass,at:length*.5,length:length*.5,level:.23*tension,pan:.08})
    if(index%2===0) notes.push({voice:'horn',key:inner,at:beat*.42,
      length:length*.68,level:.16*tension,pan:.22})
  }
  if(release) {
    const turn=index%2?[top,inner,bass+12]:[bass+12,inner,top]
    turn.forEach((key,i)=>notes.push({voice:piece==='stars'?'piano':'harp',key,
      at:length*(.1+.19*i),length:length*.62,level:.16*release,pan:-.47+i*.33}))
    if(index%2===0) notes.push({voice:'flute',key:top<60?top+12:top,
      at:length*.51,length:length*.47,level:.13*release,pan:.33})
  }
  notes.sort((a,b)=>a.at-b.at)
  return bar
}
