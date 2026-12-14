// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { civs } from '../src/earth/content.ts'
import { coord, coordinates, hexCenter, neighbors, origin, radius, terrain } from '../src/earth/geography.ts'
import { animalAt, marineWater, type Animal } from '../src/earth/habitats.ts'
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
      assert.ok(Math.abs(lat)<=(id==='dolphins'?56:70))
      assert.ok(marineWater(i))
      assert.ok(!(lon>=-92 && lon<=-80 && lat>=42 && lat<=49),'Great Lakes')
      assert.ok(!(lon>=46 && lon<=54 && lat>=37 && lat<=47),'Caspian Sea')
      assert.ok(!(lon>=31 && lon<=34 && lat>=-3 && lat<=0),'Lake Victoria')
      sea.add(id+' '+ground)
    }
    if(id==='polar') {
      assert.ok(lat>=65 && (ground==='ice'||ground==='tundra'))
      assert.ok(neighbors(i).some(marineWater))
    }
    if(id==='fox') assert.ok(lat>23 && (lon< -55 || lon> -11))
    if(id==='boar') assert.ok(lon>=-10 && lon<=143 && lat>=2 && lat<60)
    if(id==='bear') assert.ok(lat>=42 && (lon<=-99 || lon>=5))
    if(id==='ibex') assert.ok(ground==='mountains'||ground==='hills')
    if(id==='kangaroo') assert.ok(lon>=115 && lon<=149 && lat<=-15 && lat>=-36)
    if(id==='bison') assert.ok(lon<=-77 && lat>=30)
    if(id==='llama') assert.ok(lon<=-65 && lat<0)
    if(id==='yak') assert.ok(lon>=74 && lon<=106 && lat>=28)
    if(id==='tiger') assert.ok(lon>=72 && lon<=139 && (ground==='jungle'||ground==='forest'))
    if(id==='elephant') assert.ok(lon>=-18 && lon<114 && lat<28)
    if(id==='zebra') assert.ok(lon>13 && lon<42 && lat<=14 && (lon>15||lat< -15))
  }
  assert.deepEqual(sea,new Set(['whale coast','whale ocean','dolphins coast','dolphins ocean']))
})

test('all Earth openings have a few distinct sightings in the initial viewport, away from starting units',t=>{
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

test('coastal discoveries favor humpbacks on open sea routes and dolphins in sheltered basins',()=>{
  for(const civ of ['japan','swahili','maya','norse'])
    assert.ok(radius(origin(civ),5).some(i=>animalAt(i)==='whale'),civ)
  for(const civ of ['greece','rome','persia','egypt','khmer']) {
    const near=radius(origin(civ),6)
    assert.ok(near.some(i=>animalAt(i)==='dolphins'),civ)
    assert.ok(!near.some(i=>animalAt(i,'abundant')==='whale'),civ)
  }
})

test('inland waters stay separate from the sea even when a strait is smaller than one hex',()=>{
  // Known water cells in every enclosed lake of the atlas.
  for(const [lon,lat] of [[-125,66.5],[-111,62.5],[-90,48],[-87,45],[-82,44],
    [50,44],[59,45],[106,53],[32,-2]]) {
    const i=coord(lon,lat)
    assert.ok(['coast','ocean'].includes(terrain[i]),[lon,lat].join())
    assert.equal(marineWater(i),false)
    assert.equal(animalAt(i,'abundant'),undefined)
  }
  for(const [lon,lat] of [[33,44],[30,43],[12,41],[-140,-2]]) assert.ok(marineWater(coord(lon,lat)))
  const black=radius(coord(33,44),4)
  assert.ok(black.some(i=>animalAt(i,'abundant')==='dolphins'))
  assert.ok(black.every(i=>animalAt(i,'abundant')!=='whale'))
})

test('independent regional samples distinguish native fauna on similar terrain',()=>{
  function fauna(lon:number,lat:number,range=8) {
    return new Set(radius(coord(lon,lat),range).map(i=>animalAt(i,'abundant')).filter(Boolean))
  }
  const finland=fauna(25,63)
  assert.ok(finland.has('fox') && finland.has('bear'))
  assert.ok(!finland.has('polar') && !finland.has('tiger') && !finland.has('ibex'))
  assert.ok(fauna(-125,70,10).has('polar'))
  assert.ok(fauna(10,46).has('ibex'))
  assert.ok(fauna(-95,43).has('bison'))
  assert.ok(fauna(-72,-13).has('llama'))
  assert.ok(fauna(131,-20).has('kangaroo'))
  assert.ok(fauna(85,32).has('yak'))
  assert.ok(fauna(78,23).has('tiger'))
  assert.ok(fauna(131,45).has('tiger'))
  assert.ok(!fauna(140,42).has('tiger'))
  assert.ok(!fauna(79,7,5).has('tiger'))
  const eastAfrica=fauna(34,-3)
  assert.ok(eastAfrica.has('elephant') && eastAfrica.has('zebra'))
  assert.ok(!eastAfrica.has('tiger') && !eastAfrica.has('polar') && !eastAfrica.has('boar'))
  const madagascar=fauna(47,-18)
  assert.ok(!madagascar.has('elephant') && !madagascar.has('zebra'))
})
