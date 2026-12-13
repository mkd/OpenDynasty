// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { civs } from '../src/earth/content.ts'
import { coordinates, hexCenter, neighbors, origin, radius, terrain } from '../src/earth/geography.ts'
import { animalAt, type Animal } from '../src/earth/habitats.ts'
import { resourceAt } from '../src/earth/resources.ts'
import { createGame, visible } from '../src/earth/state.ts'

test('the three densities keep the same sightings and leave space around animals and resources',t=>{
  for(const tile of [-1,.4,NaN,terrain.length]) assert.equal(animalAt(tile),undefined)
  const totals={quiet:0,natural:0,abundant:0}
  const counts=new Map<Animal,number>()
  for(let i=0;i<terrain.length;i++) {
    const quiet=animalAt(i,'quiet'),natural=animalAt(i),abundant=animalAt(i,'abundant')
    if(quiet) {
      totals.quiet++
      assert.equal(quiet,natural)
    }
    if(natural) {
      totals.natural++
      assert.equal(natural,abundant)
      counts.set(natural,(counts.get(natural)??0)+1)
    }
    if(abundant) {
      totals.abundant++
      assert.equal(resourceAt(i),undefined)
      assert.ok(neighbors(i).every(j=>!animalAt(j,'abundant')))
    }
  }
  assert.ok(totals.quiet<totals.natural && totals.natural<totals.abundant)
  assert.ok(totals.abundant<terrain.length*.05)
  assert.equal(counts.size,14)
  for(const count of counts.values()) assert.ok(count>=10)
  t.diagnostic('Global sightings by density '+JSON.stringify(totals))
  t.diagnostic('Natural sightings by animal '+JSON.stringify(Object.fromEntries(counts)))
})

test('marine mammals use open seas and coasts, with land animals in their native regions',()=>{
  const sea=new Set<string>()
  for(let i=0;i<terrain.length;i++) {
    const id=animalAt(i,'abundant')
    if(!id) continue
    const {lat,lon}=coordinates(i),ground=terrain[i]
    assert.equal(id==='whale'||id==='dolphins',ground==='coast'||ground==='ocean')
    if(id==='dolphins'||id==='whale') {
      assert.ok(Math.abs(lat)<=(id==='dolphins'?56:76))
      assert.ok(!(lon>=-92 && lon<=-80 && lat>=42 && lat<=49),'Great Lakes')
      assert.ok(!(lon>=46 && lon<=54 && lat>=37 && lat<=47),'Caspian Sea')
      assert.ok(!(lon>=31 && lon<=34 && lat>=-3 && lat<=0),'Lake Victoria')
      sea.add(id+' '+ground)
    }
    if(id==='polar') assert.ok(lat>=65 && (ground==='ice'||ground==='tundra'))
    if(id==='ibex') assert.ok(ground==='mountains'||ground==='hills')
    if(id==='kangaroo') assert.ok(lon>=113 && lon<=154 && lat<=-10)
    if(id==='bison') assert.ok(lon<=-77 && lat>=30)
    if(id==='llama') assert.ok(lon<=-65 && lat<0)
    if(id==='yak') assert.ok(lon>=74 && lon<=106 && lat>=28)
    if(id==='tiger') assert.ok(lon>=72 && lon<=139 && (ground==='jungle'||ground==='forest'))
    if(id==='elephant') assert.ok(lon>=-18 && lon<114 && lat<28)
    if(id==='zebra') assert.ok(lon>15 && lon<42 && lat<=16)
  }
  assert.deepEqual(sea,new Set(['whale coast','whale ocean','dolphins coast','dolphins ocean']))
})

test('all 16 openings have a few distinct sightings in the initial viewport, away from starting units',t=>{
  const totals={quiet:0,natural:0,abundant:0}
  for(const civ in civs) {
    const game=createGame([civ],1)
    const home=hexCenter(origin(civ))
    // Approximately 33 hex centers fit in the initial desktop view.
    const tiles=[...visible(game,0)].filter(i=>{
      const center=hexCenter(i)
      return Math.abs(center.x-home.x)<=3 && Math.abs(center.y-home.y)<=2
    })
    for(const unit of game.units) assert.equal(animalAt(unit.tile,'abundant'),undefined,civ)
    const local=tiles.map(i=>animalAt(i)).filter(Boolean)
    const quiet=tiles.filter(i=>animalAt(i,'quiet')).length
    assert.equal(quiet,1,civ)
    assert.ok(local.length>=1 && local.length<=3,civ)
    assert.equal(local.length,new Set(local).size,civ)
    if(civ==='japan') assert.ok(local.includes('dolphins') && local.includes('fox') && local.includes('boar'))
    totals.quiet+=quiet
    totals.natural+=local.length
    totals.abundant+=tiles.filter(i=>animalAt(i,'abundant')).length
  }
  assert.ok(totals.natural>=30 && totals.abundant>totals.natural)
  t.diagnostic('Opening sightings by density '+JSON.stringify(totals))
})

test('whales are within early exploration range of all coastal starts',()=>{
  for(const civ in civs) {
    const home=origin(civ)
    if(radius(home,3).some(i=>terrain[i]==='coast'))
      assert.ok(radius(home,5).some(i=>animalAt(i)==='whale'),civ)
  }
})
