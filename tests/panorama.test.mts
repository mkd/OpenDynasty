// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {landscape, civicSummary, galleryPage, landscapes} from '../src/earth/panorama.ts'
import {applyCommand, createGame, project} from '../src/earth/engine.ts'
import {techs} from '../src/earth/content.ts'

test('neighboring seas override slopes, while mountains or hilly regions select highland art',()=>{
  assert.equal(landscape('hills',['coast','mountains']),'coast')
  assert.equal(landscape('plains',['mountains','grass']),'ridge')
  assert.equal(landscape('forest',['hills','hills']),'ridge')
  assert.equal(landscape('grass',['hills','forest']),'age')
  for(const site of landscapes)for(let i=0;i<8;i++){
    const html=galleryPage(site,i)
    assert.ok(html.includes('panoramas/'+site+'-'+i+'.webp'))
    assert.equal(html.split('<img').length,2)
  }
})
test('the panorama follows live orders and age, escapes the city name and leaves the view untouched',()=>{
  const game=applyCommand(createGame(['finland','rome'],0),0,{type:'found',unit:1})
  const v=project(game,0),city=v.cities[0]
  city.name='<City & Harbor>'
  assert.match(civicSummary(v,city),/-0\.webp/)
  city.building='colony'
  city.production=297
  v.self.techs=Object.keys(techs)
  v.self.projects=['orbit','reactor','habitat']
  const before=structuredClone(v)
  const html=civicSummary(v,city)
  assert.match(html,/-7\.webp/)
  assert.match(html,/297 \/ 350/)
  assert.match(html,/Mars colony/)
  assert.match(html,/&lt;City &amp; Harbor&gt;/)
  assert.deepEqual(v,before)
})
