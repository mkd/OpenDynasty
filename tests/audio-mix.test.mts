// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { background, FieldPlayer, locationMix, MapListener } from '../src/earth/ambience.ts'
import { coord, hexCenter, origin, terrain } from '../src/earth/geography.ts'
import type { View } from '../src/earth/types.ts'

function view(tile:number,city=false):View {
  return {self:{era:city?4:0},visible:[tile],explored:[tile],
    cities:city?[{tile,population:10,buildings:['market','shrine','factory','institute']}]:[]} as unknown as View
}
function mixer(){
  let now=0
  const node={connect:(to:object)=>to}
  const levels=new Map<object,number>()
  const ctx={
    get currentTime(){return now},
    createGain:()=>{
      const gain={...node,gain:{value:0,setTargetAtTime(value:number) {levels.set(gain,value)}}}
      return gain
    }
  }
  const player=new FieldPlayer(ctx as unknown as AudioContext,node as unknown as AudioNode)
  const events:{name:string,time:number,bus:object}[]=[]
  player.play=(bus,name,time)=>{
    events.push({name,time,bus})
    return 3
  }
  return {events,player,tick(time:number,mix:ReturnType<typeof locationMix>,music=.75) {
    now=time
    player.schedule(mix,undefined,music)
    return [...levels.values()].filter(x=>x>0)
  }}
}

test('one continuous layer and at most one occasional sound even in the busiest habitats',()=>{
  for(const [tile,city] of [[origin('egypt'),false],[coord(20,0),false],[coord(30,34),false],
    [terrain.indexOf('grass'),true]] as const) {
    const mix=locationMix(view(tile,city),tile,true)!
    const {events,tick}=mixer()
    const base=background(mix)
    assert.ok(base)
    let peak=0
    for(let i=0;i<1500;i++) peak=Math.max(peak,tick(.12*i,mix).length)
    assert.equal(peak,2)
    const calls=events.filter(e=>e.name!==base)
    assert.ok(calls.length>0 && calls.length<=17)
    assert.ok(calls[0].time>3.5)
    for(let i=1;i<calls.length;i++) assert.ok(calls[i].time-calls[i-1].time>=11)
    if(city) assert.ok(!calls.some(e=>['birds','crickets','grasshopper'].includes(e.name)))
  }
})

test('crossing the coast silences the last layer, skips passing hexes and gives orders priority',()=>{
  const sea=coord(30,34),nile=origin('egypt'),desert=coord(28,26)
  const local=(tile:number)=>locationMix(view(tile),tile,true)!
  const {events,player,tick}=mixer()
  const original=tick(0,local(sea),0)[0]
  assert.equal(events[0].name,'surf')
  assert.deepEqual(tick(.12,local(nile)),[])
  assert.deepEqual(tick(.24,local(desert)),[])
  assert.equal(tick(.48,local(desert)).length,1)
  assert.deepEqual(events.map(x=>x.name),['surf','wind'])
  assert.deepEqual(tick(.60,local(sea)),[])
  const scored=tick(.96,local(sea))[0]
  assert.ok(scored<original)
  player.makeRoom(2)
  assert.ok(tick(1,local(sea))[0]<scored/2)
  assert.equal(tick(3,local(sea))[0],scored)
  assert.deepEqual(tick(3.12,undefined),[])
  const count=events.length
  tick(18,undefined)
  assert.equal(events.length,count)
})

test('wide strategic views suppress individual animal and city calls',()=>{
  for(const tile of [coord(20,0),origin('egypt'),coord(30,34)]) {
    const listener=new MapListener()
    listener.setLocation(view(tile),tile)
    const {x,y}=hexCenter(tile)
    listener.setCamera(x,y,45)
    const {events,tick}=mixer()
    for(let i=0;i<900;i++) assert.equal(tick(.12*i,listener.mix()).length,1)
    assert.equal(new Set(events.map(e=>e.name)).size,1)
  }
})
