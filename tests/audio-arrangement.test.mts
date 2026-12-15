// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignScore, campaignBar, minimumHold, type Mood } from '../src/earth/arrangement.ts'
import { scoreBar, currentTrack } from '../src/earth/music.ts'
import { sampleKey,record } from '../src/earth/instruments.ts'
import { keyboardNote, orchestralNote } from '../src/earth/samples.ts'

test('all 18 scores keep the same melody grid across tension and release',()=>{
  const leads={tides:.1,crowns:-.09,stars:-.11}
  const keys=new Set<number>()
  for(const piece of ['crowns','tides','stars'] as const) {
    let count=0,recorded=0
    for(let era=0;era<6;era++) for(let i=0;i<96;i++) {
      const plain=scoreBar(i,era,piece)
      const melody=plain.notes.filter(n=>n.pan===leads[piece])
      for(const mood of ['quiet','full','tension','resolution'] as const) {
        const {length,notes}=campaignBar(i,era,piece,{from:'full',to:mood,mix:1})
        assert.equal(length,plain.length)
        assert.deepEqual(notes.filter(n=>n.pan===leads[piece]),melody)
        assert.ok(notes.every((n,j)=>n.at<length && n.at>=(notes[j-1]?.at??0) &&
          n.level>=0 && n.level<1 && n.key>0 && n.key<110 && n.length>0))
        if(mood==='full') assert.deepEqual(notes,plain.notes)
        if(i!==95 && (mood==='tension'||mood==='resolution')) assert.ok(notes.length>plain.notes.length)
      }
      for(const n of plain.notes) {
        const take=keyboardNote(n.voice,n.key)
        if(take) {
          keys.add(take.offset)
          assert.ok(take.offset>=0 && take.offset+take.length<=74 && take.speed>.55 && take.speed<1.28)
        }
        count++
        if(take||orchestralNote(n.voice,n.key)) recorded++
      }
    }
    assert.ok(recorded/count>.64,piece)
  }
  assert.ok(keys.size>=18)
})

test('camera and cue bursts cannot restart or shorten held passages',()=>{
  const conductor=new CampaignScore()
  assert.equal(conductor.measure(0,false).to,'quiet')
  conductor.signal(1,'tension')
  for(let i=1;i<minimumHold;i++) assert.equal(conductor.measure(i,i%2===0).to,'quiet')
  assert.deepEqual(conductor.measure(12,true),{from:'quiet',to:'tension',mix:.5})
  assert.equal(conductor.measure(15,true).mix,1)
  conductor.signal(16,'resolution')
  assert.equal(conductor.measure(18,false).to,'tension')
  assert.equal(conductor.measure(24,true).to,'resolution')
  assert.equal(conductor.measure(36,false).to,'resolution')
  assert.equal(conductor.measure(39,false).to,'quiet')
})

test('45 minutes of simulated play track readied notes, changes, repeated phrases and peak voices',t=>{
  const director=new CampaignScore()
  const pieces=new Map<string,number>(),ends:number[]=[]
  const seen=new Set<string>()
  const moods=new Set<Mood>()
  let time=0,bar=0,noteCount=0,sampled=0,peak=0,changes=0,lastChange=0,repeated=0
  let last:Mood|undefined
  const cache=new Map<string,Float32Array>()
  const footprints:number[]=[]
  let nextFight=32,nextCity=104
  while(time<2700) {
    const era=Math.floor(time/450)
    if(time>=nextFight) {
      director.signal(time,'tension')
      nextFight+=143
    }
    if(time>=nextCity) {
      director.signal(time,'resolution')
      nextCity+=189
    }
    const change=director.measure(time,time%93>50)
    if(last && last!==change.to) {
      assert.ok(time-lastChange>=minimumHold)
      assert.equal(change.mix,.5)
      lastChange=time
      changes++
    }
    last=change.to
    moods.add(last)
    const piece=currentTrack(bar,'auto')
    if(bar%96===0) pieces.set(piece,(pieces.get(piece)??0)+1)
    const {length,notes}=campaignBar(bar,era,'auto',change)
    const fingerprint=notes.filter(n=>n.level>0).map(n=>n.voice+n.key+'/'+n.at.toFixed(3)+'/'+n.level.toFixed(3)).join('|')
    if(seen.has(fingerprint)) repeated++
    seen.add(fingerprint)
    for(const n of notes) {
      if(!n.level || time+n.at>=2700) continue
      noteCount++
      if(keyboardNote(n.voice,n.key)||orchestralNote(n.voice,n.key)) sampled++
      else {
        const pitch=sampleKey(n.voice,n.key)
        const id=n.voice+pitch
        if(!cache.has(id)) cache.set(id,record(n.voice,pitch).data)
      }
      for(let j=ends.length-1;j>=0;j--) if(ends[j]<=time+n.at) ends.splice(j,1)
      ends.push(time+n.at+n.length)
      peak=Math.max(peak,ends.length)
    }
    if(time+length>=(footprints.length+1)*900) {
      // Decoded float32 stereo at 48 kHz plus actual cached synthesis.
      const bytes=(160+74)*48000*2*4+[...cache.values()].reduce((sum,data)=>sum+data.byteLength,0)
      footprints.push(Number((bytes/1048576).toFixed(2)))
    }
    bar++
    time+=length
  }
  assert.ok(peak<32 && changes>20 && pieces.size===3 && moods.size===4)
  assert.ok(sampled/noteCount>.65)
  assert.ok(footprints.length===3 && footprints.at(-1)!<110)
  t.diagnostic(JSON.stringify({footprints,bar,noteCount,sampled,peak,changes,repeated,starts:Object.fromEntries(pieces)}))
})
