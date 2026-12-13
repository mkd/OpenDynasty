// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawStatus,status} from '../src/earth/status.ts'
import type {Unit} from '../src/earth/types.ts'

function unit(changes:Partial<Unit>={}):Unit {
  return {id:1,owner:0,kind:'warrior',tile:12000,moves:2,hp:100,
    auto:false,target:null,asleep:false,...changes}
}

const states:[Partial<Unit>,string][]=[
  [{stance:'fortifying'},'Fortifying'],[{stance:'fortified'},'Fortified'],
  [{stance:'recover'},'Recovering'],[{stance:'sentry'},'Sentry'],
  [{asleep:true},'Rest'],[{kind:'engineer',auto:true},'Auto improve'],
  [{kind:'boat',auto:true},'Auto explore'],[{target:0},'Go to'],
  [{task:'farm'},'Farm built'],[{task:'mine'},'Mine built'],[{task:'road'},'Road built'],
  [{task:'repair'},'Repaired'],[{task:'clash'},'Clash'],[{task:'wait'},'Waiting'],
  [{moves:0},'Done'],[{moves:1},'Ready']
]

test('standing orders take precedence over this turn’s work and remaining moves',()=>{
  const u=unit({kind:'exosuit',stance:'recover',asleep:true,auto:true,target:0,task:'road',moves:0})
  assert.equal(status(u).label,'Recovering')
  delete u.stance
  assert.equal(status(u).label,'Rest')
  u.asleep=false
  assert.equal(status(u).label,'Auto improve')
  u.kind='sensor'
  assert.equal(status(u).label,'Auto explore')
  u.auto=false
  assert.equal(status(u).label,'Go to')
  u.target=null
  assert.equal(status(u).label,'Road built')
  delete u.task
  assert.equal(status(u).label,'Done')
  u.moves=2
  assert.equal(status(u).label,'Ready')
})

test('the sidebar uses distinct, fixed artwork independent of network data',()=>{
  const glyphs=new Set<string>()
  for(const [fields,label] of states) {
    const badge=status(unit({moves:0,...fields}))
    assert.equal(badge.label,label)
    assert.match(badge.glyph,/^<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="2" d="[MLHVQCZ0-9. -]+"\/><\/svg>$/)
    glyphs.add(badge.glyph)
  }
  assert.equal(glyphs.size,states.length)
  const bad={stance:'__proto__',task:'"><script>'} as unknown as Partial<Unit>
  assert.deepEqual(status(unit(bad)),status(unit()))
})

test('map markers keep the requested centre and diameter and reuse the sidebar paths',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Path2D')
  class Path {
    d:string
    constructor(d:string){this.d=d}
  }
  Object.defineProperty(globalThis,'Path2D',{value:Path,configurable:true})
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'Path2D',previous)
    else Reflect.deleteProperty(globalThis,'Path2D')
  })
  const paths=new Set<Path>()
  for(const [fields] of states) for(const diameter of [14,18,22]) {
    const u=unit(fields)
    let depth=0,x=0,y=0,scale=1,span=0
    const c={
      save(){depth++},restore(){depth--},beginPath(){},fill(){},setLineDash(){},
      translate(dx:number,dy:number){x+=scale*dx;y+=scale*dy},
      scale(a:number,b:number){assert.equal(a,b);scale*=a},
      arc(dx:number,dy:number,r:number){
        assert.equal(x+dx*scale,73)
        assert.equal(y+dy*scale,42)
        span=Math.max(span,r*2*scale)
      },
      stroke(path?:Path){
        if(!path) return
        assert.equal(x+12*scale,73)
        assert.equal(y+12*scale,42)
        assert.ok(status(u).glyph.includes('d="'+path.d+'"'))
        paths.add(path)
      }
    }
    drawStatus(c as unknown as CanvasRenderingContext2D,73,42,diameter,u)
    assert.equal(depth,0)
    assert.equal(span,diameter)
  }
  assert.equal(paths.size,states.length)
})
