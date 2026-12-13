// SPDX-License-Identifier: AGPL-3.0-only
// Static, high detail illustration for the strategy camera. Marches, a free
// orbit and the entire Sculpted mode use the articulated renderer instead.
import { roster } from './roster.ts'
import { stamp, unitSheet } from './atlas.ts'
import type { Terrain } from './geography.ts'
import type { Formation } from './models.ts'
import type { Kind } from './types.ts'

type Brush=CanvasRenderingContext2D
export function contact(c:Brush,x:number,y:number,width:number,aspect=.28) {
  c.save()
  c.translate(x,y)
  c.transform(1,0,-.52,aspect,0,0)
  const r=width/2
  const shade=c.createRadialGradient(0,0,0,0,0,r)
  shade.addColorStop(0,'#1b140ee6')
  shade.addColorStop(.48,'#281d1788')
  shade.addColorStop(1,'#27190800')
  c.fillStyle=shade
  c.fillRect(-r,-r,width,width)
  c.restore()
}

export function illustration(c:Brush,x:number,y:number,size:number,kind:Kind,era:number,
  terrain:Terrain,variant:Formation,facing:1|-1=1) {
  const entry=roster[kind]
  const embarked=entry.domain==='land' && (terrain==='coast'||terrain==='ocean')
  const name=embarked?(era>=2?'ship':'boat'):terrain==='desert'&&kind==='explorer'?'camel':
    terrain==='desert'&&kind==='settler'?'caravan':kind
  const page=name===kind?unitSheet(kind):'units'
  const broad=name!==kind||!['warrior','worker','explorer','infantry','civil'].includes(entry.form)
  const count=variant==='column'?3:variant==='company'?2:1
  const scale=count===1?1:count===2?(broad?.72:.85):(broad?.56:.71)
  c.save()
  c.translate(x,y)
  c.scale(name==='settler'?-facing:facing,1)
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  const foot=size*.288
  let drawn=false
  for(let i=0;i<count;i++) {
    const lead=i===count-1
    const px=(count===3?(lead?0:i?1:-1):i-(count-1)/2)*(broad?.58:.434)*size*scale
    const py=foot-(lead?0:.092*size)
    const s=size*scale*(lead?1:.92)
    contact(c,px,py-s*(broad?.058:.032),s*(broad?.82:.4))
    const rise=entry.domain==='air'?s*.14:entry.domain==='sea'?s*.085:0
    drawn=stamp(c,page,name,px,py-rise,s*.81,s*.653)
  }
  c.restore()
  return drawn
}
