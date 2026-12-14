// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import {generateWorld} from '../src/earth/newworld.ts'
import {world,withWorld} from '../src/earth/geography.ts'
import {resourceAt} from '../src/earth/resources.ts'
import {WIDTH,HEIGHT,distance,neighbors,radius,type Terrain} from '../src/earth/grid.ts'

const seeds=[1,2,123,271828,2147483647]
const water=(t:Terrain)=>t==='ocean'||t==='coast'
const land=(t:Terrain)=>t!=='ice'&&!water(t)
const buildable=(t:Terrain)=>land(t)&&t!=='mountains'
const digest=({terrain,rivers,flow,starts}:ReturnType<typeof generateWorld>)=>
  createHash('sha256').update(JSON.stringify([terrain,rivers,flow,starts])).digest('hex')

test('seeded geography replays after other games and stays compatible with released worlds',()=>{
  const expected='07eee77d40e31bfd9b6377ce50402c80a7463cbdbd7361336696948b6ce180db'
  assert.equal(digest(generateWorld(123)),expected)
  assert.notEqual(digest(generateWorld(124)),expected)
  assert.equal(digest(generateWorld(123)),expected)
  for(const bad of [0,-1,.1,NaN,Infinity,2147483648]) assert.throws(()=>generateWorld(bad),RangeError)
})

// Count actual connected areas, including the seam, independently of generator metadata.
function components(terrain:Terrain[],matches:(t:Terrain)=>boolean) {
  const size=new Int32Array(terrain.length), queue=new Int32Array(terrain.length)
  let largest=0
  for(let i=0;i<terrain.length;i++) {
    if(size[i]||!matches(terrain[i])) continue
    size[i]=-1
    queue[0]=i
    let n=1
    for(let j=0;j<n;j++) {
      for(const to of neighbors(queue[j])) if(!size[to]&&matches(terrain[to])) {
        size[to]=-1
        queue[n++]=to
      }
    }
    largest=Math.max(largest,n)
    for(let j=0;j<n;j++) size[queue[j]]=n
  }
  return {size,largest}
}

function earlyAccess(terrain:Terrain[],origin:number) {
  const open=[origin], steps=new Map([[origin,0]])
  for(const from of open) {
    const n=steps.get(from)!
    if(n===22) continue
    for(const to of neighbors(from)) if(land(terrain[to])&&!steps.has(to)) {
      steps.set(to,n+1)
      open.push(to)
    }
  }
  return steps
}

for(const seed of seeds) test('New World '+seed+' provides connected seas, draining rivers and viable starts',()=>{
  const {terrain,rivers,flow,starts}=generateWorld(seed)
  assert.equal(terrain.length,WIDTH*HEIGHT)
  const fraction=terrain.filter(land).length/terrain.length
  assert.ok(fraction>.32&&fraction<.38)
  const ocean=components(terrain,water), mainlands=components(terrain,land)
  assert.ok(ocean.largest>.9*terrain.filter(water).length)
  assert.ok(mainlands.largest>12000)
  assert.ok(mainlands.size.some(n=>n>=4&&n<500))
  for(let i=0;i<terrain.length;i++) {
    if(terrain[i]==='coast') assert.ok(neighbors(i).some(t=>land(terrain[t])))
  }

  // Every branch follows adjacent land hexes to a mouth on a coast.
  assert.ok(rivers.length>1000)
  assert.deepEqual(flow.map(([tile])=>tile),rivers)
  const drains=new Set<number>()
  for(const [from,to] of flow.reverse()) {
    assert.equal(terrain[from],'grass')
    assert.equal(distance(from,to),1)
    assert.ok(terrain[to]==='coast'||drains.has(to))
    drains.add(from)
  }
  assert.equal(drains.size,rivers.length)

  assert.equal(starts.length,25)
  const coastal=starts.slice(0,8).filter(i=>neighbors(i).some(t=>water(terrain[t])))
  assert.ok(coastal.length>0&&coastal.length<8)
  for(const [seat,i] of starts.entries()) {
    assert.ok(drains.has(i))
    assert.ok(mainlands.size[i]>=600)
    assert.ok(starts.slice(0,seat).every(t=>distance(i,t)>=12))
    assert.ok(neighbors(i).filter(t=>buildable(terrain[t])).length>=4)
    assert.ok(radius(i,4).some(t=>ocean.size[t]===ocean.largest))
    const steps=earlyAccess(terrain,i)
    const sites=[...steps].filter(([tile,d])=>d>=3&&d<=5&&buildable(terrain[tile]))
    assert.ok(sites.length>=15)
    if(seat<8&&seat%2===1) assert.ok(steps.has(starts[seat-1]))
  }
})

test('every generated homeland has an equal opening district and resources for expansion',()=>{
  for(const seed of [17,3901]) withWorld(seed,()=>{
    for(const start of world.starts) {
      const district=radius(start,1).map(resourceAt).filter(Boolean).sort()
      assert.deepEqual(district,['fruit','stone'])
      const frontier=radius(start,4).map(resourceAt)
      for(const id of ['fish','cattle','horses','iron'] as const) {
        assert.ok(frontier.includes(id),seed+' lacks '+id+' near '+start)
      }
    }
  })
})
