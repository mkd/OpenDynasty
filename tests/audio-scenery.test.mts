// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { locationMix } from '../src/earth/ambience.ts'
import { fieldRecording, type Recording } from '../src/earth/fieldrecordings.ts'
import { coordinates, distance, neighbors, rivers, terrain } from '../src/earth/geography.ts'
import type { View } from '../src/earth/types.ts'

function site(tile:number,era=0,buildings?:string[]):View {
  const known=[tile,...neighbors(tile)]
  return {self:{era},visible:known,explored:known,
    cities:buildings ? [{tile,buildings,population:7}] : []} as unknown as View
}

test('the shore, forest, river and ice each have distinct sound, without revealing fog',()=>{
  const sea=terrain.indexOf('ocean'),forest=terrain.indexOf('forest'),ice=terrain.indexOf('ice')
  const ocean=locationMix(site(sea),sea)!
  assert.ok(ocean.surf>0 && ocean.gulls>0 && !ocean.birds && !ocean.leaves)
  const woods=locationMix(site(forest),forest)!
  assert.ok(woods.birds>0 && woods.leaves>0)
  const frozen=locationMix(site(ice),ice)!
  assert.ok(!frozen.birds && !frozen.leaves && !frozen.crickets)
  const warm=terrain.findIndex((kind,i)=>kind==='grass' && Math.abs(coordinates(i).lat)<40)
  assert.ok(locationMix(site(warm),warm)!.crickets>0)
  const stream=rivers[0]
  assert.ok(locationMix(site(stream),stream)!.river>0)
  assert.equal(locationMix(site(forest),sea),undefined)
  const unseen=site(forest,5,['market','factory'])
  unseen.visible=[]
  assert.deepEqual(locationMix(unseen,forest),locationMix(site(forest,5),forest))
})

test('market life gives way to industry and later traffic, limited to nearby cities',()=>{
  const tile=terrain.indexOf('grass'),near=neighbors(tile)[0]
  const ancient=locationMix(site(tile,1,[]),tile)!
  const market=locationMix(site(tile,2,['market']),tile)!
  assert.ok(ancient.cart>0 && market.market>ancient.market)
  assert.ok(ancient.hearth>0 && market.workshop>0)
  assert.equal(market.traffic+market.aircraft+market.works,0)
  const factory=locationMix(site(tile,3,['factory']),tile)!
  assert.ok(factory.works>0 && factory.cart===0 && factory.aircraft===0)
  assert.equal(factory.hearth+factory.workshop,0)
  const modern=site(tile,4,['market','factory'])
  const here=locationMix(modern,tile)!,next=locationMix(modern,near)!
  assert.ok(here.aircraft>next.aircraft && next.aircraft>0)
  assert.ok(here.traffic>factory.traffic)
  const far=tile+7
  assert.ok(distance(tile,far)>2)
  modern.explored.push(far)
  assert.equal(locationMix(modern,far)!.aircraft,0)
})

test('environment and battle recordings have finite levels, silent endpoints and repeatable variants',()=>{
  const names:Recording[]=['wind','surf','river','birds','gulls','cart','market','works',
    'leaves','crickets','hearth','workshop',
    'traffic','aircraft','alarm','clash','impact']
  for(const name of names) {
    const data=fieldRecording(name)
    let sum=0,peak=0
    for(const x of data) {
      sum+=x*x
      peak=Math.max(peak,Math.abs(x))
    }
    assert.ok(sum/data.length>.002 && sum/data.length<.05 && peak<.95,name)
    assert.ok(!data[0] && !data.at(-1),name)
  }
  assert.deepEqual(fieldRecording('birds',2),fieldRecording('birds',2))
  assert.notDeepEqual(fieldRecording('birds',2),fieldRecording('birds',3))
})

test('shore and town blend across the seam, a pinned shore survives panning and hides in fog', async ()=>{
  const {MapListener}=await import('../src/earth/ambience.ts')
  const {WIDTH,hexCenter}=await import('../src/earth/grid.ts')
  const shore=100*WIDTH
  const town=shore+WIDTH-1
  const view=site(shore)
  view.visible=view.explored=[shore,town]
  view.cities=[{tile:town,population:5,buildings:[]} as View['cities'][number]]
  const listener=new MapListener()
  listener.setLocation(view,shore)
  const {x,y}=hexCenter(shore)
  listener.setCamera(x,y,180)
  const a=listener.mix()!
  assert.ok(a.surf>0)
  listener.setCamera(0,y,180)
  const b=listener.mix()!
  assert.ok(b.market>a.market && b.surf>0)
  listener.pin(true)
  listener.setCamera(WIDTH-.5,y,180)
  listener.setLocation(view,town)
  const c=listener.mix()!
  assert.equal(listener.pinned,shore)
  assert.equal(c.market,0)
  assert.ok(c.surf>0)
  listener.pin(false)
  const d=listener.mix()!
  assert.ok(d.market>b.market)
  listener.setCamera(WIDTH-.5,y,28)
  assert.ok(listener.mix()!.market<d.market)
  listener.setLocation({...view,visible:[shore]},town)
  assert.equal(listener.canPin,false)
  assert.equal(listener.mix()?.market??0,0)
  listener.setLocation(view,shore)
  listener.pin(true)
  listener.setLocation({...view,visible:[town]},town)
  assert.equal(listener.mix(),undefined)
  listener.setLocation()
  assert.equal(listener.pinned,undefined)
  assert.equal(listener.mix(),undefined)
})

test('camera attenuation favours larger cities and mixing stays bounded while panning',async ()=>{
  const {MapListener}=await import('../src/earth/ambience.ts')
  const {hexCenter}=await import('../src/earth/grid.ts')
  const tile=terrain.indexOf('grass'),view=site(tile,2,['market'])
  const {x,y}=hexCenter(tile)
  const listener=new MapListener()
  listener.setLocation(view,tile)
  listener.setCamera(x,y,200)
  const market=listener.mix()!.market
  listener.setLocation({...view,cities:[{...view.cities[0],population:1}]},tile)
  assert.ok(market>listener.mix()!.market)
  for(let n=0;n<200;n++) {
    listener.setCamera(x+(n%10)*.18,y-.1,30+(n%200))
    const mix=listener.mix()
    if(mix) assert.ok(Object.values(mix).every(v=>v>=0 && v<=.25))
  }
})

test('rapid map changes glide from current gains and never force-stop an active source',async()=>{
  const {FieldPlayer}=await import('../src/earth/ambience.ts')
  const node={connect:(to:object)=>to},ramps:number[]=[]
  let now=0
  const ctx={
    get currentTime(){return now},
    createGain:()=>({...node,gain:{value:0,setTargetAtTime(gain:number,at:number,tau:number){
      assert.equal(at,now)
      assert.ok(gain===0 ? tau>0 && tau<=.065 : tau>=.2 && tau<1)
      ramps.push(gain)
    }}})
  }
  const player=new FieldPlayer(ctx as unknown as AudioContext,node as unknown as AudioNode)
  let starts=0
  player.play=()=>{starts++;return 60}
  const tile=terrain.indexOf('ocean')
  const mix=locationMix(site(tile),tile)!
  for(let i=0;i<60;i++) {
    now=i*.12
    player.schedule(i%2?undefined:mix)
  }
  assert.deepEqual(ramps,Array(30).fill([.16,0]).flat())
  assert.ok(starts>=1 && starts<6)
})
