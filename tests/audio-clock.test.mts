// SPDX-License-Identifier: AGPL-3.0-only
// Exercise the real Web Audio scheduler with a virtual output device. Its
// clock advances 120 ms per tick, independent of how fast the test host is.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape } from '../src/earth/audio.ts'

test('75 minutes of playback never cross a recorded note slot or re-fetch a bank',async t=>{
  let time=0,tick=()=>{},count=0,latest=0,longestGap=0
  const files:string[]=[],pieces=new Map<string,Set<number>>()
  const original=globalThis.fetch
  const node={connect:(to:object)=>to}
  class Parameter {
    value=1
    cancelScheduledValues(){}
    setValueAtTime(){}
    linearRampToValueAtTime(){}
    setTargetAtTime(){}
  }
  const score=new Soundscape()
  class Device {
    state='running'
    sampleRate=48000
    get currentTime(){ return time }
    createGain(){return {...node,gain:new Parameter()}}
    createDynamicsCompressor(){return {...node,threshold:{},knee:{},ratio:{},attack:{},release:{}}}
    createConvolver(){return {...node}}
    createStereoPanner(){return {...node,pan:new Parameter()}}
    createBiquadFilter(){return {...node,Q:{},frequency:new Parameter()}}
    createBuffer(_:number,size:number,rate:number) {
      return {duration:size/rate,getChannelData:()=>new Float32Array(size)}
    }
    async decodeAudioData(data:ArrayBuffer){return {duration:new Uint8Array(data)[0],numberOfChannels:2}}
    createBufferSource() {
      let at=0,offset=0
      return {...node,detune:new Parameter(),playbackRate:new Parameter(),buffer:{duration:0},
        start(when:number,from:number) {
          at=when
          offset=from
          assert.ok(at>=time && at<=time+.66)
          longestGap=Math.max(longestGap,at-latest)
          latest=Math.max(latest,at)
        },
        stop(end:number) {
          assert.ok(end>at)
          const seconds=this.buffer.duration
          if(seconds!==160&&seconds!==74) return
          const slot=seconds===160?5:offset<40||offset>=54?4:offset<44?2:1
          const start=seconds===160||offset<54?0:54
          assert.equal((offset-start)%slot,0)
          assert.ok(offset+slot<=seconds)
          assert.ok((end-at)*this.playbackRate.value<slot)
          const title=score.nowPlaying()
          if(!pieces.has(title)) pieces.set(title,new Set())
          pieces.get(title)!.add(seconds)
          count++
        }
      }
    }
    async close(){}
  }
  const win={setInterval(f:()=>void){tick=f},clearInterval(){},clearTimeout(){},setTimeout(f:()=>void){f()}}
  Object.assign(globalThis,{AudioContext:Device,window:win,document:Object.assign(new EventTarget(),{hidden:false})})
  globalThis.fetch=async input=>{
    const file=String(input)
    files.push(file)
    return new Response(new Uint8Array([file.includes('keys')?74:160]))
  }
  t.after(()=>{
    score.dispose()
    globalThis.fetch=original
    for(const key of ['AudioContext','window','document']) Reflect.deleteProperty(globalThis,key)
  })
  score.setEnabled(true)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(score.readySamples(),['Orchestra','Piano & percussion'])
  score.setEffectsVolume(0)
  for(let i=1;i<37500;i++) {
    time=.12*i
    score.setEra(Math.floor(time/750))
    if(i%1200===500) score.play('battle')
    if(i%1800===400) score.play('era')
    tick()
  }
  assert.deepEqual(files,['./audio/tides.mp3','./audio/keys.mp3'])
  assert.equal(pieces.size,14)
  for(const [title,banks] of pieces) assert.equal(banks.size,2,title)
  assert.ok(count>15000 && longestGap<4.4)
  t.diagnostic('Played '+count+' bounded recorded notes. Longest gap between attacks '+longestGap.toFixed(2)+' s.')
})
