// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onArt, stamp, unitSheet } from '../src/earth/atlas.ts'
import type { Brush } from '../src/earth/paint.ts'

test('the first encounter fetches only the required unit sheet and refreshes current maps once',t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'Image')
  t.after(()=>before?Object.defineProperty(globalThis,'Image',before):Reflect.deleteProperty(globalThis,'Image'))
  const pages:MockImage[]=[]
  class MockImage extends EventTarget {
    complete=false
    naturalWidth=1254
    naturalHeight=1254
    src=''
    constructor(){super();pages.push(this)}
  }
  Object.defineProperty(globalThis,'Image',{configurable:true,value:MockImage})
  const map=new AbortController(),next=new AbortController()
  const seen:string[]=[]
  onArt(sheet=>seen.push('old:'+sheet),map.signal)
  assert.equal(pages.length,6)
  assert.ok(pages.every(p=>!p.src.includes('frontier')))
  const c={drawImage(){}} as unknown as Brush
  const sight=()=>stamp(c,unitSheet('glider'),'glider',0,0,96,96)
  assert.equal(sight(),false)
  assert.equal(sight(),false)
  assert.equal(pages.length,7)
  const page=pages.at(-1)!
  assert.match(page.src,/frontier\.webp/)
  map.abort()
  onArt(sheet=>seen.push(sheet),next.signal)
  page.complete=true
  page.dispatchEvent(new Event('load'))
  assert.deepEqual(seen,['frontier'])
  assert.equal(sight(),true)
  next.abort()
  assert.equal(pages.length,7)
})
