// SPDX-License-Identifier: AGPL-3.0-only
// Run node tests/living-trials.mjs from a checkout. No host or save data required.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { ageIndex } from '../src/earth/ages.ts'
import { displayDate } from '../src/earth/calendar.ts'
import { botCharter } from '../src/earth/charter.ts'
import { botCommerce } from '../src/earth/commerce.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { withWorld } from '../src/earth/geography.ts'
import { infrastructure } from '../src/earth/infrastructure.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { runBot } from '../src/earth/rival.ts'
import { difficulties } from '../src/earth/types.ts'

// Compare each historical round with 1.0 Final (8b9fd92). Keep localized
// strings and new display-only fields out of the compatibility signature.
const baseline=createHash('sha256')
function record(g) {
  const seats=g.players.map(p=>[p.civ,p.techs,p.gold,p.faith,p.projects,p.era,p.government,p.science,p.progress])
  baseline.update(JSON.stringify([g.turn,g.winner,seats,g.relations,g.units,g.cities,g.improvements])+'\n')
}

function trial(civ,seed,frontier,level,rules) {
  let g=createGame([civ],1,seed,level,frontier,rules)
  const ages=[1],end={type:'end'}
  let replays=0
  while(g.winner===null&&g.turn<360) {
    // The pilot is seat zero so its room stays human-controlled for
    // victory checks. Use normal automated orders on the correct terrain.
    withWorld(seed,()=>{
      runBot(g,0)
      botCommerce(g,0)
      botCharter(g,0)
    },2)
    const next=applyCommand(g,0,end)
    if(rules===true) record(next)
    const age=ageIndex(next.players[0])
    if(ages[age]===undefined||next.winner!==null) {
      // The order must produce identical state from a saved copy, even
      // when the discovery and an infrastructure bonus arrive together.
      const copy=migrateGame(JSON.parse(JSON.stringify(g)))
      assert.deepEqual(JSON.parse(JSON.stringify(applyCommand(copy,0,end))),JSON.parse(JSON.stringify(next)))
      replays++
      ages[age]??=next.turn
    }
    g=next
  }
  assert.notEqual(g.winner,null)
  const v=project(g,0)
  const cities=v.cities.filter(c=>c.owner===0)
  const networks=cities.map(c=>infrastructure(c,v.self,v.improvements,v.claims))
  const services=key=>networks.filter(n=>n[key]>0).length
  if(rules==='living') {
    const milestones=(v.self.history??[]).filter(event=>event.key==='age')
    assert.equal(milestones.length,ages.filter(Boolean).length-1)
  }
  return {civ,map:frontier?'Frontiers':seed?'New World':'Earth',seed,level,rules:g.rulesVersion,
    cities:cities.length,rail:services('production'),grid:services('gold'),air:services('science'),
    ages,replays,turn:g.turn,date:displayDate(g.turn),winner:g.players[g.winner].civ,mars:g.players[g.winner].projects.includes('colony')}
}
const trials=[['finland',undefined,false],['finland',17,false],['finland',17,true],['egypt',2129,true],
  ['rome',8123,true],['maya',6203,false]]
const outcomes=[]
for(const [civ,seed,frontier] of trials) for(const level of difficulties) {
  for(const rules of [true,'living']) {
    const row=trial(civ,seed,frontier,level,rules)
    if(rules==='living') outcomes.push(row)
    console.log(JSON.stringify(row))
  }
}
assert.equal(baseline.digest('hex'),'3cd62eb97a22a120f684b48a76870aa259c7eaa4c51e8627cf3d8796aeaa6aaf')
assert.ok(outcomes.every(row=>row.ages.filter(Boolean).length===8))
for(const key of ['rail','grid','air']) assert.ok(outcomes.some(row=>row[key]>0))
