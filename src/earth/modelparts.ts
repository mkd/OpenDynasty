// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { Mesh, add, tau, type Point } from './modelmesh.ts'
import { bronze, dark, gold, wood } from './people.ts'

export const sides=[-1,1]
export const glass=0x205065, navy=0x293d53, iron=0x4a5357, silver=0xb6c4bd, enamel=0xe0d5b9
const {sin,cos}=Math

// Chamfered corner panels. Keep the flats crisp, even in a small map sprite.
export function panel(m:Mesh,at:Point,w:number,h:number,d:number,color:number,gloss=59,taper=.91) {
  const edge=(u:number,v:number):Point=>{
    const a=u*tau+Math.PI/8, r=1+(taper-1)*v
    const x=Math.max(-1,Math.min(1,2.1*cos(a))),z=Math.max(-1,Math.min(1,2.1*sin(a)))
    return add(at,[w*r*x*.5,(v-.5)*h,d*r*z*.5])
  }
  m.surface(8,1,edge,color,gloss,true)
  for(const k of [0,1]) m.surface(8,1,(u,v)=>{
    const [x,y,z]=edge(u,k)
    return [at[0]+(x-at[0])*v,y,at[2]+(z-at[2])*v]
  },color,gloss,true)
}

export function wheel(m:Mesh,center:Point,r:number,phase:number,timber=false) {
  const p=(a:number,s:number,x=0):Point=>add(center,[x*r,r*s*sin(a-phase),r*s*cos(a-phase)])
  const count=m.detailed ? 24 : 14
  m.surface(count,8,(u,v)=>p(u*tau,.85+.15*cos(tau*v),.168*sin(tau*v)),timber ? wood : 0x272326,17,true)
  m.rod(p(0,0,-.183),p(0,0,.183),.243*r,.243*r,bronze,82)
  for(const s of sides) {
    if(!timber) m.oval(p(0,0,s*.035),.08*r,.776*r,.776*r,iron,69,12)
    m.oval(p(0,0,s*.182),.062*r,.212*r,.212*r,gold,87,9)
    for(let i=0;i<8;i++) {
      const t=i*tau/8
      m.rod(p(t,.194,s*.097),p(t,.866,s*.085),.055*r,.047*r,timber ? wood : silver,51,5)
      if(m.detailed) m.oval(p(t,.935,s*.139),.011,.013,.013,timber ? dark : iron,41,5)
    }
  }
}

// A repeating painted emblem follows the vehicle as it turns.
export function medallion(m:Mesh,at:Point,r:number,color:number) {
  for(const [size,tint] of [[1,gold],[.814,color],[.37,enamel]]) {
    m.oval(at,r*(.42-.23*size),r*size,r*size,tint,68,12)
  }
}
