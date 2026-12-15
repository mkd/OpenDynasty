// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { supportedRecipe } from '../src/earth/frontier.ts'
import { migrateGame } from '../src/earth/migration.ts'

for(const frontier of [false,true]) test((frontier?'Frontier':'Classic')+' rule generations stay pinned across replay',()=>{
  const make=(rules:boolean|'living')=>createGame(['finland'],1,17,'normal',frontier,rules)
  const versions=[make(false),make(true),make('living')]
  for(const [index,g] of versions.entries()) {
    assert.equal(g.rulesVersion,(frontier?'frontier':'classic')+'-v'+(index+1))
    assert.ok(supportedRecipe(g))
    const loaded=migrateGame(JSON.parse(JSON.stringify(g)))
    assert.deepEqual(loaded,g)
    assert.deepEqual(applyCommand(loaded,0,{type:'end'}),applyCommand(g,0,{type:'end'}))
    assert.equal(project(loaded,0).self.living,index===2?true:undefined)
    for(const other of versions) if(other!==g) {
      assert.throws(()=>migrateGame({...g,rulesVersion:other.rulesVersion}),/Unsupported campaign/)
    }
  }
  const corrupted=make('living')
  delete corrupted.players[1].living
  assert.throws(()=>project(corrupted,0),/Unsupported campaign/)
})
