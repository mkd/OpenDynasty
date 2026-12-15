// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fairSites, tradeLine, drawWaymarks, drawQuay } from '../src/earth/waymarks.ts'
import type { View } from '../src/earth/types.ts'
import type { Brush } from '../src/earth/paint.ts'

const frontier={crossing:15,harbor:16,inland:17}
test('only public pilot sites and current agreements receive chart marks',()=>{
  const base={cities:[]} as unknown as View
  const path=[16,15,14]
  assert.deepEqual(fairSites(base),[])
  const v={...base,frontier}
  assert.deepEqual(fairSites(v).map(s=>s.tile),[15,16,17])
  for(const status of ['open','detour','blocked','lost','expired']) {
    const route={path,status}
    assert.equal(tradeLine({...base,trade:{route}} as View),undefined)
    assert.equal(tradeLine({...v,trade:{route}} as View),['lost','expired'].includes(status)?undefined:route)
  }
  assert.equal(tradeLine({...v,trade:{offer:{path}}} as View)?.status,'offer')
})

test('the route stops at the back seam and the quay requires projected water',()=>{
  const segments:number[]=[],decks:number[]=[]
  const c=new Proxy({lineTo:(x:number)=>segments.push(x),fillRect:(x:number)=>decks.push(x)},
    {get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as Brush
  const v={cities:[],frontier,trade:{route:{status:'open',path:[1,2,3]}}} as unknown as View
  drawWaymarks(c,v,tile=>({x:tile===3?-900:tile*60,y:0}),60,45)
  assert.deepEqual(segments,[120])
  decks.length=0
  drawQuay(c,v,16,100,100,188,140,{hasWater:()=>false})
  assert.equal(decks.length,0)
  drawQuay(c,v,16,100,100,188,140,{hasWater:()=>true})
  assert.ok(decks.length>10)
})
