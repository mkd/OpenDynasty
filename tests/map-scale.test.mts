// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unitLayout, depositSize, marineScale } from '../src/earth/map-scale.ts'
import { animalSize } from '../src/earth/wildlife.ts'
import { kinds } from '../src/earth/roster.ts'
import { cityShape } from '../src/earth/settlement.ts'
import { campScale } from '../src/earth/skyline.ts'

test('the first village dominates people, small animals and deposits at close zoom',()=>{
  const shape=cityShape({population:1,buildings:[]},0)
  for(const w of [133,198,245]) {
    const figure=unitLayout(w,'worker','grass','vanguard',false,0)
    const height=figure.size*.653
    // The rear house and front tent span about 40 units in the village drawing.
    const town=w*.4*campScale(shape.footprint/100)
    assert.ok(height<town*.66 && height>26)
    if(w===245) assert.ok(height<town*.45)
    assert.ok(animalSize(w,'boar')*.71<height)
    assert.ok(animalSize(w,'fox')<animalSize(w,'boar'))
    assert.ok(animalSize(w,'elephant')>height)
    for(const id of ['fruit','cattle','gold'] as const) {
      const open=depositSize(w,id,false,false)
      assert.ok(open<town)
      assert.ok(depositSize(w,id,true,false)<open)
      assert.ok(depositSize(w,id,true,true)<depositSize(w,id,true,false))
    }
    const rider=unitLayout(w,'knight','grass','vanguard',false,0)
    const ship=unitLayout(w,'worker','coast','vanguard',false,0)
    assert.ok(ship.size>rider.size&&rider.size>figure.size)
  }
})

test('camera distance and travel preserve unit legibility in all formations',()=>{
  for(const kind of kinds) for(const tactical of [true,false])
    for(const formation of ['vanguard','company','column'] as const) {
      let prior=0
      for(const width of [26,39,40,75,76,144,145,198,245]){
        const field=unitLayout(width,kind,'grass',formation,tactical,0)
        const town=unitLayout(width,kind,'grass',formation,tactical,1)
        const moving=unitLayout(width,kind,'grass',formation,tactical,.5)
        assert.ok(field.size>=prior && field.size<=.8*width && field.size>=20)
        assert.ok(moving.size>=town.size && moving.size<=field.size)
        assert.equal(moving.shift,town.shift/2)
        assert.ok(field.crest>=12 && town.status>=12)
        assert.ok(town.shift+town.statusX+town.status/2<=width*.5)
        assert.ok(town.crestX<0 && town.statusX>0)
        prior=field.size
      }
    }
})

test('sea creatures preserve species order and fit within their surveyed swimming areas',()=>{
  let last=0
  for(const w of [26,39,75,76,145,198,245]) {
    const fish=marineScale(w,'fish')*.279*w
    const dolphin=marineScale(w,'dolphins')*.369*w
    const whale=marineScale(w,'whale')*.73*w
    assert.ok(last<fish && fish<dolphin && dolphin<whale && whale<=w*.73)
    last=fish
  }
  assert.ok(last<24)
})
