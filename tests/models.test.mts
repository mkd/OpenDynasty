// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { kinds, roster, type Kind } from '../src/earth/roster.ts'
import { renderPose, type Formation } from '../src/earth/models.ts'
import type { Terrain } from '../src/earth/geography.ts'

function pose(kind:Kind,yaw=0,phase=.81,terrain:Terrain='grass',variant:Formation='vanguard',detailed=false) {
  const size=detailed ? 228 : 102
  const data=new Uint8ClampedArray(size*size*4)
  const image={data,width:size,height:size} as ImageData
  renderPose(image,{kind,phase,era:3,style:'stone',heraldry:0xcc3154,moving:true},variant,terrain,yaw,detailed)
  let opaque=0
  for(let i=3;i<data.length;i+=4) if(data[i]>210) opaque++
  assert.ok(opaque>size*size*.022,kind+' needs a visible silhouette')
  for(let j=0;j<size;j++) for(const p of [j,j*size,j*size+size-1,size*(size-1)+j]) {
    assert.ok(data[4*p+3]<210,kind+' clipped at angle '+yaw)
  }
  return createHash('sha256').update(data).digest('hex')
}

test('every sculpted roster piece has its own appearance and rotates in three dimensions',()=>{
  const models=new Map<string,Kind>()
  for(const kind of kinds) {
    const front=pose(kind)
    assert.ok(!models.has(front),kind+' duplicates '+models.get(front))
    models.set(front,kind)
    assert.notEqual(pose(kind,2.1),front,kind)
  }
})

test('land units embark, aircraft stay airborne and the original warrior remains on foot',()=>{
  assert.notEqual(pose('warrior'),pose('knight'))
  assert.notEqual(pose('explorer'),pose('explorer',0,.81,'desert'))
  for(const kind of ['worker','warrior','knight','fighter','helicopter','sensor'] as const) {
    assert.equal(pose(kind)===pose(kind,0,.81,'coast'),roster[kind].domain==='air',kind)
  }
})

test('moving formations and detailed inspection render for each model family',()=>{
  const forms=new Set<string>()
  for(const kind of kinds) {
    const form=roster[kind].form
    if(forms.has(form)) continue
    forms.add(form)
    assert.notEqual(pose(kind,0,.16),pose(kind,0,1.763),kind)
    pose(kind,.69,.113,'grass','column')
    pose(kind,-.78,.899,'grass','company',true)
  }
})
