// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { kinds, roster, isUnit } from '../src/earth/roster.ts'

const guide=readFileSync(new URL('../docs/units.md',import.meta.url),'utf8')
const common=['classic','goldkeep','civ2civ3','multiplayer','sandbox']
const revision='b797cdf1a3aec8745d589be0863e443c0dda8f96'
const release='1539a3e4d42e0b59bb83f79124fce105b499c679'

function table(heading:string) {
  const block=guide.split('## '+heading+'\n')[1]?.split('\n## ')[0]
  assert.ok(block,heading)
  return block.split('\n').filter(line=>line.startsWith('| ')).slice(2)
    .map(line=>line.slice(2,-2).split(' | '))
}

test('the guide maps every Classic name separately and references all active roster entries',()=>{
  const classic=table('Classic')
  assert.equal(classic.length,52)
  assert.equal(new Set(classic.map(row=>row[2])).size,52)
  const rows=[...classic,...table('Other historical rulesets'),...table('Alien'),...table('Stub')]
  assert.equal(rows.length,100)
  assert.equal(new Set(rows.map(row=>row[0])).size,100)
  const used=new Set<string>()
  for(const [label,name,code] of rows) {
    const id=code.slice(1,-1)
    assert.ok(isUnit(id),label)
    assert.equal(roster[id].name,name,label)
    used.add(id)
  }
  for(const id of kinds) if(!used.has(id)) assert.ok(guide.includes(roster[id].name+' (`'+id+'`)'),id)
  assert.ok(guide.includes('**'+kinds.length+' entries**'))
})

test('the ten source memberships match the independently verified name lists',()=>{
  const sources=new Map<string,string[]>()
  function record(label:string,sets:string[]) {
    for(const key of sets) {
      const current=sources.get(key)??[]
      current.push(label)
      sources.set(key,current)
    }
  }
  for(const [label,,,also] of table('Classic'))
    record(label,also==='—'?common:[...common,...also.toLowerCase().split(', ')])
  for(const [label,,,sets] of table('Other historical rulesets')) record(label,sets.toLowerCase().split(', '))
  for(const section of ['Alien','Stub']) for(const [label] of table(section)) record(label,[section.toLowerCase()])

  const base='https://github.com/freeciv/freeciv/blob/'
  const classic=new Set(sources.get('classic'))
  const rows=table('Source snapshots')
  assert.equal(rows.length,10)
  assert.equal(new Set(rows.map(([link])=>link)).size,10)
  assert.equal(sources.size,10)
  for(const [link,total,shared,extra] of rows) {
    const key=link.slice(1,link.indexOf(']')).toLowerCase()
    const names=sources.get(key)
    assert.ok(names,key)
    assert.ok(link.endsWith('('+base+revision+'/data/'+key+'/units.ruleset)'))
    assert.equal(names.length,+total,key)
    assert.equal(names.filter(n=>classic.has(n)).length,+shared,key)
    assert.equal(names.length-Number(shared),+extra,key)
  }
  assert.ok(guide.includes(base+release+'/data/classic/units.ruleset'))
  // Computed directly from the pinned snapshots, independently of the guide.
  // Sort "directory/display name" pairs after stripping translation context.
  const labels=[...sources].flatMap(([key,names])=>names.map(name=>key+'/'+name)).sort()
  assert.equal(labels.length,411)
  assert.equal(createHash('sha256').update(labels.join('\n')).digest('hex'),
    '3e9810a7a199b635b7d591ca147ca7d0f13e7b650f988d109907701fd780639c')
})
