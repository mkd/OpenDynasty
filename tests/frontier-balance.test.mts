// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { frontierSites } from '../src/earth/frontier.ts'
import { land, neighbors, radius, terrain, withWorld } from '../src/earth/geography.ts'
import { resourceAt } from '../src/earth/resources.ts'
import { siteError } from '../src/earth/rules.ts'

test('second-ruleset frontier starts compare working land while keeping both opening choices',t=>{
  let before=0,after=0,contact=0,ports=0
  const seeds=[37,739,3329,7001,113,1297,4133,9001]
  for(const seed of seeds) withWorld(seed,()=>{
    const size=(tile:number)=>radius(tile,3).filter(land).length
    const legal=(t:number)=>siteError(t,[])===''
    const port=(t:number)=>legal(t)&&neighbors(t).some(x=>terrain[x]==='coast'&&resourceAt(x)==='fish')
    const original=frontierSites(),matched=frontierSites(true)
    before+=Math.abs(size(original.frontier.harbor)-size(original.rival))
    after+=Math.abs(size(matched.frontier.harbor)-size(matched.rival))
    if(port(matched.rival)) ports++
    const {harbor,inland}=matched.frontier
    assert.ok(port(harbor))
    assert.ok(legal(inland)&&neighbors(inland).some(x=>resourceAt(x)==='stone'))
    const game=createGame(['finland'],1,seed,'normal',true,true)
    assert.deepEqual(game.frontier,matched.frontier)
    assert.equal(game.units[4].tile,matched.rival)
    assert.deepEqual(createGame(['finland'],1,seed,'normal',true).frontier,original.frontier)
    assert.equal(project(game,0).units.filter(u=>u.owner!==0).length,0)
    const start=applyCommand(game,0,{type:'found',unit:1})
    for(const seek of [true,false]) {
      let g=seek?applyCommand(start,0,{type:'seek',unit:3}):start
      while(g.turn<20&&!g.players[0].contacts.length) g=applyCommand(g,0,{type:'end'})
      if(g.players[0].contacts.length) contact++
    }
  },2)
  t.diagnostic(JSON.stringify({before,after,contact,ports}))
  assert.equal(ports,seeds.length)
  assert.ok(after<before/2)
  assert.equal(contact,seeds.length*2)
})
