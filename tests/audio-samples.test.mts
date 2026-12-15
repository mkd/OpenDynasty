// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Samples, Takes, orchestralNote, effectSlot } from '../src/earth/samples.ts'
import { scoreBar, tidesLevel } from '../src/earth/music.ts'
import { Soundscape } from '../src/earth/audio.ts'
import { terrain } from '../src/earth/geography.ts'
import { movementSound } from '../src/earth/movementfx.ts'
import { variation } from '../src/earth/instruments.ts'

test('the frontier leads with Tides while a pinned score takes precedence',()=>{
  const sound=new Soundscape()
  sound.setFrontier(true)
  assert.equal(sound.nowPlaying(),'Tides of Time')
  sound.setSoundtrack('stars')
  sound.setFrontier(false)
  sound.setFrontier(true)
  assert.equal(sound.nowPlaying(),'Atlas of Stars')
  sound.setSoundtrack('auto')
  assert.equal(sound.nowPlaying(),'Tides of Time')
  sound.setFrontier(false)
  assert.equal(sound.nowPlaying(),'Crown of the Sun')
})

test('quiet and full Tides share all melodic attacks and a bounded sampled pitch range',()=>{
  const slots=new Set<number>()
  for(let era=0;era<6;era++) for(let i=0;i<96;i++){
    const {notes}=scoreBar(i,era,'tides')
    for(const n of notes) {
      const clip=orchestralNote(n.voice,n.key)
      if(clip) {
        slots.add(clip.offset)
        assert.ok(clip.offset>=0 && clip.offset<=155 && clip.offset%5===0)
        assert.ok(clip.speed>=.79 && clip.speed<1.27)
      }
      assert.equal(tidesLevel(n,true),1)
      if(n.pan===.1 || n.voice==='harp') assert.equal(tidesLevel(n,false),1)
      if(n.voice==='drum') assert.equal(tidesLevel(n,false),0)
    }
  }
  assert.ok(slots.size>=24)
  assert.equal(orchestralNote('flute',69)?.speed,1)
  assert.equal(orchestralNote('harp',45)?.offset,30)
  assert.equal(orchestralNote('strings',36)?.offset,70)
  assert.equal(orchestralNote('horn',77)?.offset,155)
})

test('four takes per repeated action include separate hard and soft paths',()=>{
  const takes=new Takes(variation(329))
  const slots=new Set<number>()
  const surface=(ground:'grass'|'hills')=>{
    const to=terrain.indexOf(ground)
    return movementSound({kind:'explorer',tile:to-1},to)
  }
  assert.equal(surface('grass').stone,false)
  assert.equal(surface('hills').stone,true)
  for(const name of ['steps','march','hooves','clash','impact','found','trade']){
    const sequence=Array.from({length:40},()=>takes.next(name,4))
    for(let i=0;i<sequence.length;i++){
      if(i) assert.notEqual(sequence[i],sequence[i-1])
      if(i%4===0) assert.equal(new Set(sequence.slice(i,i+4)).size,4)
      slots.add(effectSlot(name,sequence[i])!)
      slots.add(effectSlot(name,sequence[i],true)!)
    }
  }
  assert.deepEqual([...slots].sort((a,b)=>a-b),Array.from({length:36},(_,i)=>i))
})

test('optional samples load once and failed, malformed or disposed banks stay silent',async t=>{
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  const paths:string[]=[]
  globalThis.fetch=async input=>{
    const path=String(input)
    paths.push(path)
    if(path.includes('forest')) throw Error('offline')
    if(path.includes('foley')) return new Response(null,{status:404})
    return new Response(new Uint8Array([path.includes('tides')?160:1]))
  }
  const bank=new Samples({decodeAudioData:async(data:ArrayBuffer)=>({
    duration:new Uint8Array(data)[0],numberOfChannels:2
  })} as unknown as AudioContext)
  for(const name of ['forest','shore','tides','foley'] as const) {
    await Promise.all([bank.request(name),bank.request(name)])
    assert.equal(!!bank.get(name),name==='tides')
  }
  assert.deepEqual(paths,['./audio/forest.mp3','./audio/shore.mp3','./audio/tides.mp3','./audio/foley.mp3'])
  assert.deepEqual(bank.ready(),['Orchestra'])
  bank.dispose()
  assert.deepEqual(bank.ready(),[])
  assert.equal(bank.get('tides'),undefined)
})

test('decoded stereo actions read only their own slot and keep movement direction',async t=>{
  const {FieldPlayer}=await import('../src/earth/ambience.ts')
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  globalThis.fetch=async()=>new Response(new Uint8Array(1))
  const starts:number[][]=[]
  const pans:number[]=[]
  const node={connect:(to:object)=>to}
  const ctx={
    currentTime:10,
    decodeAudioData:async()=>({duration:36,numberOfChannels:2}),
    createGain:()=>({...node,gain:{}}),
    createStereoPanner:()=>({...node,pan:{
      setValueAtTime:(p:number)=>pans.push(p),
      linearRampToValueAtTime:(p:number)=>pans.push(p)
    }}),
    createBufferSource:()=>({...node,playbackRate:{},start:(...args:number[])=>starts.push(args),stop(){}})
  }
  const player=new FieldPlayer(ctx as unknown as AudioContext,node as unknown as AudioNode)
  await player.banks.request('foley')
  for(let i=0;i<10;i++) player.play(player.volume,'march',11+i,.4,1,-.3,.3,true)
  for(const [i,[at,offset,duration]] of starts.entries()){
    assert.equal(at,11+i)
    assert.ok(offset>=12 && offset<16)
    if(i) assert.notEqual(offset,starts[i-1][1])
    assert.equal(duration,1)
  }
  assert.equal(starts.length,10)
  assert.deepEqual(pans,Array(10).fill([-.3,.3]).flat())
})
