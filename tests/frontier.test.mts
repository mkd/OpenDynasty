// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { withWorld, riverTiles, neighbors, terrain } from '../src/earth/geography.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { resourceAt } from '../src/earth/resources.ts'
import { siteError } from '../src/earth/rules.ts'
import { previewRoute } from '../src/earth/route.ts'

const frontier=(seed=17)=>createGame(['finland'],1,seed,'normal',true)
const end={type:'end'} as const

test('old saves keep their original rules and unsupported pins fail before taking orders',()=>{
  for(const [seed,bots] of [[undefined,1],[17,1],[17,15]] as const) {
    const current=createGame(['finland'],bots,seed)
    current.players[0].techs.push('farming')
    current.players[0].science=7
    current.units[2].auto=true
    const old=JSON.parse(JSON.stringify(current))
    delete old.rulesVersion
    delete old.mapVersion
    assert.ok(!current.frontier)
    assert.deepEqual(project(migrateGame(old),0),project(current,0))
    assert.deepEqual(project(applyCommand(old,0,end),0),project(applyCommand(current,0,end),0))
    assert.throws(()=>applyCommand({...current,rulesVersion:'future'} as never,0,end),/Unsupported campaign/)
    assert.throws(()=>migrateGame({...current,mapVersion:'future'} as never),/Unsupported campaign/)
  }
  const game=frontier()
  assert.equal(game.rulesVersion,'frontier-v1')
  assert.throws(()=>project({...game,frontier:undefined},0),/Unsupported campaign/)
  game.frontier!.crossing++
  assert.throws(()=>migrateGame(game),/Unsupported campaign/)
})

test('the public sites are reproducible, while the other seat stays out of sight',()=>{
  assert.throws(()=>createGame(['finland'],1,undefined,'easy',true),/Living Frontiers/)
  assert.throws(()=>createGame(['finland','egypt'],0,17,'normal',true),/Living Frontiers/)
  assert.throws(()=>createGame(['finland'],2,17,'hard',true),/Living Frontiers/)
  const game=frontier(), v=project(game,0)
  assert.deepEqual(v.frontier,{crossing:125962,harbor:125236,inland:125238})
  assert.deepEqual(v,project(migrateGame(JSON.parse(JSON.stringify(game))),0))
  assert.ok(v.units.every(u=>u.owner===0))
  assert.equal(v.self.contacts.length,0)
  const {crossing,harbor,inland}=v.frontier!
  assert.equal(v.units[0].tile,harbor)
  withWorld(17,()=>{
    assert.ok(riverTiles.has(crossing))
    for(const tile of [harbor,inland]) assert.equal(siteError(tile,[]),'')
    assert.ok(neighbors(harbor).some(t=>terrain[t]==='coast'&&resourceAt(t)==='fish'))
    assert.ok(neighbors(inland).some(t=>resourceAt(t)==='stone'))
    assert.ok(previewRoute(v,v.units[0],inland)!.turns<=2)
  })
  let walk=applyCommand(game,0,{type:'goto',unit:1,tile:inland})
  for(let i=0;i<2;i++) walk=applyCommand(walk,0,end)
  assert.equal(walk.cities.filter(c=>c.owner===0).length,0)
  assert.equal(applyCommand(walk,0,{type:'found',unit:1}).cities.find(c=>c.owner===0)?.tile,inland)
  assert.equal(applyCommand(game,0,{type:'found',unit:1}).cities[0].tile,harbor)
})

test('Seek is restricted to frontier scouts, can be cancelled and stops on first contact',()=>{
  const game=frontier()
  const seek={type:'seek',unit:3} as const
  assert.throws(()=>applyCommand(createGame(['finland'],1,17),0,seek),/frontier explorer/)
  assert.throws(()=>applyCommand(game,0,{...seek,unit:2}),/frontier explorer/)
  const route=applyCommand(game,0,seek)
  assert.equal(route.units[2].seeking,true)
  assert.equal(route.units[2].target,game.frontier!.crossing)
  const cancelled=applyCommand(route,0,{type:'wake',unit:3})
  assert.equal(cancelled.units[2].seeking,undefined)
  assert.equal(cancelled.units[2].target,null)
  assert.equal(cancelled.units[2].auto,false)
  let play=JSON.parse(JSON.stringify(route))
  while(play.turn<20&&!play.players[0].contacts.length) play=applyCommand(play,0,end)
  assert.deepEqual(play.players[0].contacts,[1])
  const scout=play.units.find((u:{id:number})=>u.id===3)
  assert.equal(scout.seeking,undefined)
  assert.equal(scout.target,null)
  assert.equal(scout.auto,false)
  assert.throws(()=>applyCommand(play,0,seek),/already met/)
})

test('100 paired openings reach contact under ordinary sight and movement rules',t=>{
  let one=0,both=0
  for(let seed=1;seed<=100;seed++) {
    const start=applyCommand(frontier(seed),0,{type:'found',unit:1})
    function meet(seek:boolean) {
      let game=seek?applyCommand(start,0,{type:'seek',unit:3}):start
      while(game.turn<20&&!game.players[0].contacts.length) game=applyCommand(game,0,end)
      return Number(game.players[0].contacts.length>0)
    }
    one+=meet(false)
    both+=meet(true)
  }
  t.diagnostic('Contact by turn 20 in 100 maps. Bot only '+one+', both seeking '+both)
  assert.ok(one>=75&&both>=75,'Bot only '+one+', both seeking '+both)
})
