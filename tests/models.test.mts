// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { kinds, roster, type Kind } from '../src/earth/roster.ts'
import { renderPose, poseResolution, type Formation } from '../src/earth/models.ts'
import { armJoint, gestureFor, motionFrame, posture, type Gesture } from '../src/earth/modelpose.ts'
import { sub, type Point } from '../src/earth/modelmesh.ts'
import type { Terrain } from '../src/earth/geography.ts'

function pose(kind:Kind,yaw=0,phase=.81,terrain:Terrain='grass',variant:Formation='vanguard',detailed=false,gesture?:Gesture) {
  const size=detailed ? 228 : 102
  const data=new Uint8ClampedArray(size*size*4)
  const image={data,width:size,height:size} as ImageData
  renderPose(image,{kind,phase,era:3,style:'stone',heraldry:0xcc3154,moving:gesture===undefined,gesture},variant,terrain,yaw,detailed)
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

test('sculpted animation preserves reduced-motion poses',()=>{
  const watch={kind:'explorer',id:2,stance:'sentry',auto:false,asleep:false} as const
  assert.equal(motionFrame(0,false,false,watch).frame,0)
  assert.equal(motionFrame(0,false,true,watch).gesture,'sentry')
  assert.equal(posture(0,'sentry').shade,1)
  assert.ok(posture(0,'fortified').brace>.9)
  assert.equal(motionFrame(150,true,false,watch).gesture,'idle')
  assert.notEqual(motionFrame(850,false,false,watch).frame,motionFrame(850,false,false,{...watch,id:3}).frame)
  const ready={...watch,stance:undefined}
  assert.equal(gestureFor(ready),'idle')
  assert.equal(gestureFor({...ready,auto:true}),'survey')
  assert.equal(gestureFor({...ready,asleep:true}),'sleep')
  assert.equal(gestureFor({...ready,kind:'worker',task:'farm'}),'work')
})

test('the watch cycle turns both ways and keeps upper arm and forearm lengths',()=>{
  assert.ok(posture(Math.PI*.5,'sentry').sweep>.8)
  assert.ok(posture(Math.PI*1.5,'sentry').sweep<-.8)
  assert.equal(posture(Math.PI,'sentry').shade,0)
  for(const side of [-1,1]) {
    const shoulder:Point=[side*.246,.026,0]
    for(const hand of [[side*.104,.366,.271],[side*.363,-.542,.131],[side*.116,.032,.416]] as Point[]) {
      const elbow=armJoint(shoulder,hand,side)
      for(const end of [shoulder,hand]) assert.ok(Math.abs(Math.hypot(...sub(end,elbow))-.325)<1e-8)
    }
  }
})

test('orders produce distinct silhouettes in both inspector and strategy camera',()=>{
  for(const detail of [false,true]) {
    const states:Gesture[]=['idle','sentry','fortifying','fortified','recover','sleep']
    const images=states.map(g=>pose('warrior',0,1.42,'grass','vanguard',detail,g))
    assert.equal(new Set(images).size,states.length)
    for(const kind of ['explorer','worker','settler','knight','hound','tank','caravel','fighter'] as const) {
      const at=(g:Gesture,phase:number)=>pose(kind,.3,phase,'grass','vanguard',detail,g)
      const action=kind==='worker'?'work':'sentry'
      assert.notEqual(at(action,0),at(action,1.37),kind)
      assert.notEqual(at(action,1.37),at('idle',1.37),kind)
    }
  }
})

test('high-density miniatures gain pixels without using inspector detail',()=>{
  assert.deepEqual([40,90,150,198,245,400].map(size=>poseResolution(size,1)),[96,160,160,256,256,640])
  assert.deepEqual([40,90,150,198,245,400].map(size=>poseResolution(size,2)),[128,256,384,512,512,640])
  assert.equal(poseResolution(190,3),poseResolution(190,2))
})
