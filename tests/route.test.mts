// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord, hexNeighbor, land, neighbors, terrain, WIDTH, withWorld } from '../src/earth/geography.ts'
import { stepToward } from '../src/earth/orders.ts'
import { previewRoute } from '../src/earth/route.ts'
import { movement } from '../src/earth/rules.ts'
import { addUnit } from '../src/earth/state.ts'
import type { Game, Kind, Unit } from '../src/earth/types.ts'

const field=coord(16,20)
const start=()=>createGame(['egypt','japan'],0)
const round=(g:Game)=>applyCommand(applyCommand(g,0,{type:'end'}),1,{type:'end'})
const travel=(g:Game,u:Unit,tile:number)=>applyCommand(g,0,{type:'goto',unit:u.id,tile})
const preview=(g:Game,u:Unit,tile:number)=>previewRoute(project(g,0),u,tile)

function setup(kind:Kind) {
  const g=start(), u=g.units.find(x=>x.owner===0 && x.kind===kind)!
  u.tile=field
  return {g,u}
}

test('Go to charges only the remaining movement this turn, even when exhausted',()=>{
  const {g,u}=setup('worker')
  for(const moves of [2,1.5,1,.5,0]) {
    u.moves=moves
    const to=field+3
    const plan=preview(g,u,to)!
    const first=Math.floor(moves)
    assert.deepEqual(plan.path,[field,field+1,field+2,to])
    assert.deepEqual(plan.arrivals,[0,1,2,3].map(d=>d===0?0:1+Math.ceil((d-first)/2)))
    assert.equal(plan.turns,first?2:3)
    const issued=travel(g,u,to)
    const here=(state:Game)=>state.units.find(x=>x.id===u.id)!
    assert.equal(here(issued).tile,field+first)
    assert.equal(here(issued).target,to)
    // Orders continue at turn end. The first End turn replenishes movement.
    let reloaded=round(JSON.parse(JSON.stringify(issued)))
    for(let n=2;n<=plan.turns;n++) {
      reloaded=round(reloaded)
      assert.equal(here(reloaded).tile,plan.path[plan.arrivals.lastIndexOf(n)])
    }
    assert.equal(here(reloaded).target,null)
  }
})

test('a longer road route beats the direct path and the order follows the preview',()=>{
  const {g,u}=setup('explorer')
  const a=hexNeighbor(field,0), to=field+4
  const path=[field,a,a+1,a+2,a+3,to]
  assert.equal(preview(g,u,to)?.turns,2)
  for(const t of path) g.improvements[t]='road'
  assert.deepEqual(preview(g,u,to),{path,arrivals:[0,1,1,1,1,1],turns:1,estimated:false})
  assert.equal(stepToward(g,u,to),a)
  const arrived=travel(g,u,to).units.find(x=>x.id===u.id)!
  assert.equal(arrived.tile,to)
  assert.equal(arrived.moves,.5)
  assert.equal(arrived.target,null)
})

test('a stranded half-point cannot be banked across turns',()=>{
  const {g,u}=setup('settler')
  addUnit(g,0,'explorer',field+2)
  for(const t of [field,field+1,field+3,field+4]) g.improvements[t]='road'
  const route=preview(g,u,field+4)!
  assert.deepEqual(route.arrivals,[0,1,2,3,4])
  let state=round(travel(g,u,field+4))
  for(let turn=1;turn<=4;turn++) {
    assert.equal(state.units.find(x=>x.id===u.id)!.tile,route.path[turn])
    state=round(state)
  }
})

test('friendly stacks are reachable, foreign units block Go to even at war',()=>{
  const {g,u}=setup('warrior')
  const to=field+2
  addUnit(g,0,'worker',to)
  assert.deepEqual(preview(g,u,to)?.path,[field,field+1,to])
  const rival=addUnit(g,1,'warrior',field+1)
  g.relations[0][1]=g.relations[1][0]='war'
  assert.equal(preview(g,u,rival.tile),null)
  assert.throws(()=>travel(g,u,rival.tile),/No route/)
  const route=preview(g,u,to)!
  assert.ok(!route.path.includes(rival.tile))
  assert.equal(route.turns,2)
  assert.equal(stepToward(g,u,to),route.path[1])
  for(const bad of [u.tile,-1,field+.1,NaN,terrain.length]) assert.equal(preview(g,u,bad),null)
  assert.equal(preview(g,rival,to),null)
})

test('fog estimates omit unseen occupants and roads, then detour safely on discovery',()=>{
  const {g,u}=setup('warrior')
  g.players[0].techs.push('engineering','transport')
  u.moves=movement(u.kind,g.players[0])
  const to=field+4, hidden=field+3
  const before=preview(g,u,to)!
  assert.equal(before.estimated,true)
  const rival=addUnit(g,1,'worker',hidden)
  g.relations[0][1]=g.relations[1][0]='war'
  g.improvements[hidden]=g.improvements[to]='road'
  assert.deepEqual(preview(g,u,to),before)
  assert.equal(stepToward(g,u,to),before.path[1])
  const moved=travel(g,u,to)
  const now=moved.units.find(x=>x.id===u.id)!
  assert.equal(now.target,to)
  assert.notEqual(now.tile,hidden)
  assert.equal(moved.units.find(x=>x.id===rival.id)?.hp,100)
  assert.equal(moved.players[0].battles??0,0)
  assert.equal(preview(moved,now,to)?.estimated,false)
})

test('the preview wraps at the date line and requires Navigation for open water',()=>{
  const {g,u}=setup('explorer')
  const edge=terrain.length/2, to=edge+3
  u.tile=edge+WIDTH-2
  assert.equal(preview(g,u,to),null)
  g.players[0].techs.push('sailing','navigation')
  const plan=preview(g,u,to)!
  assert.deepEqual(plan.path,[u.tile,u.tile+1,edge,edge+1,edge+2,to])
  assert.deepEqual(plan.arrivals,[0,1,1,1,2,2])
  assert.equal(travel(g,u,to).units.find(x=>x.id===u.id)!.tile,edge+1)
})

test('a vessel may return to its own port without routing over inland terrain',()=>{
  const g=applyCommand(createGame(['japan','egypt'],0),0,{type:'found',unit:1})
  const home=g.cities[0].tile
  const water=neighbors(home).find(i=>terrain[i]==='coast')!
  const inland=neighbors(home).find(land)!
  g.players[0].techs=['sailing']
  const vessel=addUnit(g,0,'boat',water)
  assert.deepEqual(preview(g,vessel,home)?.path,[water,home])
  assert.equal(preview(g,vessel,inland),null)
  assert.equal(travel(g,vessel,home).units.find(x=>x.id===vessel.id)?.tile,home)
})

test('New World routes use the room seed without changing Earth',()=>{
  const g=createGame(['egypt','japan'],0,231957)
  const u=g.units[0], earth=terrain
  const target=withWorld(g.mapSeed,()=>neighbors(u.tile).find(land)!)
  assert.deepEqual(preview(g,u,target)?.path,[u.tile,target])
  assert.equal(travel(g,u,target).units.find(x=>x.id===u.id)!.tile,target)
  assert.equal(terrain,earth)
})
