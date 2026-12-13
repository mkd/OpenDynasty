// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { Mesh, add, tau, type Point } from './modelmesh.ts'
import { gold, type Costume } from './people.ts'
import { enamel, glass, iron, navy, sides, silver } from './modelparts.ts'

const {sin,cos}=Math

function propeller(m:Mesh,p:Point,t:number,r:number) {
  m.oval(p,.086,.086,.096,gold,87)
  for(let k=0;k<3;k++) {
    const a=3*t+tau*k/3
    const blade=(u:number,v:number):Point=>{
      const w=.063*(u-.5)*(1+.5*sin(3*v))
      return add(p,[cos(a)*v*r+w*sin(a),sin(a)*v*r-w*cos(a),.04*u])
    }
    m.surface(2,5,blade,navy,58)
    m.surface(2,1,(u,v)=>add(blade(u,.85+.15*v),[0,0,.005]),gold,71)
  }
}

function rotorcraft(m:Mesh,c:Costume) {
  const {phase:t,heraldry}=c,paint=0x456456
  m.oval([0,0,.246],.382,.429,.716,paint,62,20)
  m.oval([0,.063,.583],.358,.344,.428,glass,116,19)
  for(const s of sides) {
    for(const z of [.382,.651]) m.rod([0,.385,z],[s*.342,.021,z+.118],.019,.022,paint,65)
    m.rod([0,.07,.07],[s*.405,.031,.74],.031,.02,paint,61)
    m.rod([s*.339,-.232,-.103],[s*.407,-.477,-.048],.027,.023,iron,37)
    m.rod([s*.258,-.197,.485],[s*.407,-.477,.599],.028,.024,iron,37)
    m.rod([s*.407,-.477,-.3],[s*.407,-.477,.743],.025,.025,iron,37)
    m.rod([s*.407,-.477,.743],[s*.407,-.417,.866],.025,.022,iron,37)
    m.oval([s*.212,.301,.014],.14,.139,.362,iron,59)
    m.oval([s*.381,-.045,.202],.018,.116,.129,heraldry,41)
  }
  m.rod([0,.018,-.182],[0,.147,-1.321],.203,.049,paint,63,12)
  m.rod([0,.147,-1.302],[0,.478,-1.438],.092,.052,heraldry,63)
  m.group([.087,.242,-1.302],Math.PI/2,1,()=>propeller(m,[0,0,0],t,.227))
  m.rod([0,.392,.11],[0,.627,.11],.071,.041,iron,73)
  m.oval([0,.61,.11],.12,.06,.12,silver,93)
  for(let i=0;i<4;i++) m.group([0,.617,.11],i*tau/4+t*3,1,()=>{
    m.surface(2,12,(u,v)=>[(u-.5)*.094-.117*v*v,-.069*v*v+.018*u,v*1.393],navy,55)
    m.rod([-.121,-.061,1.31],[-.121,-.063,1.395],.029,.026,gold,61)
  })
}

export function aircraft(m:Mesh,c:Costume,form:string) {
  const id:string=c.kind,t=c.phase
  m.group([0,.933+.063*sin(t),0],.024*sin(t),1,()=>{
    if(form==='rotor') return rotorcraft(m,c)
    const jet=form==='jet',stealth=id.includes('stealth'),bomber=id.includes('bomber')
    const wide=bomber || id==='awacs'
    const paint=id==='biplane' ? 0x983f28 : stealth ? 0x343d50 : jet ? 0x94a9bb : wide ? 0x7e8d77 : 0xb9c9b9
    const width=wide ? .236 : .184
    const swept=stealth ? .987 : jet ? .793 : .184
    m.surface(m.detailed ? 36 : 17,25,(u,v)=>{
      const r=width*Math.sqrt(1-(2*v-1)**2)*(.62+.52*v)
      return [r*cos(u*tau),r*sin(u*tau)+.08*(1-v)**3,(v-.5)*2.671]
    },paint,76,true)
    m.oval([0,.166,.459],width*.81,.162,.384,glass,118,18)
    for(const z of [.275,.581]) m.surface(16,1,(u,v)=>{
      const a=u*Math.PI,r=Math.sqrt(1-((z-.459)/.384)**2)
      return [width*.84*cos(a)*r,.166+.169*sin(a)*r,z+v*.025]
    },iron,79)
    for(const s of sides) {
      // Closed, tapered wings. The seams and unit colours stay on the
      // curved surface when the inspection camera orbits to the underside.
      const wing=(u:number,v:number):Point=>{
        const chord=(stealth ? 1.91 : jet ? 1.43 : .694)*(1-.775*v)
        const a=u*tau
        return [s*(.07+v*(wide ? 1.415 : 1.247)),v*.111+.081*(1-.82*v)*sin(a),
          (stealth ? .938 : jet ? .772 : .539)-swept*v-chord*(.5+.5*cos(a))]
      }
      m.surface(24,12,wing,paint,74,true)
      if(id==='biplane') {
        m.surface(24,12,(u,v)=>add(wing(u,v),[0,.396,.081]),enamel,49,true)
        for(const v of [.169,.769]) for(const u of [.127,.401]) {
          const p=wing(u,v)
          m.rod(p,add(p,[0,.396,.081]),.014,.016,iron)
        }
      }
      for(const band of [.837,.962]) m.surface(24,2,(u,v)=>{
        const p=wing(u,band+.031*v)
        return add(p,[0,.006*sin(tau*u),-.003*cos(tau*u)])
      },band>.9 ? gold : c.heraldry,67,true)
      if(m.detailed) for(const f of [.12,.4,.6,.77]) m.surface(20,1,(u,v)=>
        add(wing(u,f+.004*v),[0,.0016*sin(tau*u),-.002*cos(tau*u)]),iron,52,true)
      if(!stealth) {
        m.surface(12,5,(u,v)=>[s*v*.561,.099+.078*v+.029*sin(u*tau),
          -.958-.148*v+(.183-.09*v)*cos(u*tau)],paint,52,true)
      }
      if(!stealth || !bomber) {
        const fin=(u:number,v:number):Point=>[s*(jet ? .111+.194*v : .019),
          .078+v*(jet ? .499 : .398),-.895-.26*v+.235*(u-.5)*(2-v)]
        m.surface(6,5,fin,paint,62)
        m.surface(6,1,(u,v)=>add(fin(u,.698+.222*v),[s*.009,0,0]),c.heraldry,44)
      }
      if(jet || wide) for(const dx of wide&&!jet ? [.419,.805] : [.221]) {
        const z=jet ? -.601 : .189
        m.oval([s*dx,-.083,z],.137,.128,jet ? .627 : .419,paint,66,15)
        if(jet) m.oval([s*dx,-.083,-1.145],.108,.108,.07,iron,87)
        else propeller(m,[s*dx,-.083,.632],t,.245)
      }
      m.oval(wing(.25,1),.027,.023,.024,s>0 ? 0x38c298 : 0xff5239,98)
    }
    if(!jet && !wide) propeller(m,[0,0,1.299],t,.414)
    if(id==='awacs') {
      m.rod([0,.088,-.317],[0,.461,-.317],.068,.11,iron,63)
      m.oval([0,.462,-.317],.582,.094,.582,navy,72,27)
      m.group([0,.544,-.317],t,1,()=>m.oval([0,0,0],.069,.023,.417,enamel,65))
    }
  })
}

// Strategic pieces are astronomical emblems. Orbiting enamel rings give the
// two types a different outline from the air fleet at any camera angle.
export function celestial(m:Mesh,c:Costume,form:string) {
  const t=c.phase,high=1.162+.069*sin(t),id:string=c.kind
  if(form==='saucer') {
    if(id==='sensor') {
      m.oval([0,high,0],.817,.813,.817,silver,107,25)
      m.group([0,high,0],.68*sin(t),1,()=>{
        m.oval([0,0,.699],.469,.47,.242,navy,72,17)
        m.oval([0,0,.822],.329,.318,.188,glass,119,15)
        m.oval([0,0,.987],.163,.158,.057,0x52cbe9,101,12)
      })
      for(const s of sides) m.oval([s*.771,high,0],.119,.361,.362,c.heraldry,69,11)
      return
    }
    if(id==='halo') {
      m.surface(56,12,(u,v)=>{
        const r=1.106+.162*cos(tau*v)
        return [r*cos(tau*u),high+.142*sin(tau*v),r*sin(tau*u)]
      },gold,108,true)
      for(let j=0;j<3;j++) m.group([0,high,0],t+j*tau/3,1,()=>{
        m.rod([0,0,.395],[0,0,1.083],.132,.074,navy,81)
      })
    } else m.oval([0,high,0],1.263,.271,1.263,silver,117,32)
    m.oval([0,high+.169,0],.672,.505,.672,glass,118,24)
    m.oval([0,high-.146,0],.752,.277,.752,navy,87,18)
    for(let i=0;i<18;i++) {
      const a=i*tau/18+t
      m.oval([1.166*cos(a),high+.077,1.166*sin(a)],.068,.063,.063,i%3 ? 0x78edcd : gold,84)
    }
  } else {
    const solar=id==='atomic' || id==='nuclear'
    const r=solar ? .579 : .432
    m.oval([0,high,0],r,r,r,solar ? 0xf79232 : id==='icbm' ? 0xb182e3 : 0x44c6d6,119,26)
    for(let k=0;k<(solar ? 3 : id==='icbm' ? 4 : 2);k++) m.group([0,high,0],k*2.091+t,1,()=>{
      const point=(a:number):Point=>[1.106*cos(a),.896*sin(a),.536*sin(a)]
      m.surface(44,7,(u,v)=>add(point(tau*u),[.044*cos(tau*u)*cos(tau*v),
        .044*sin(tau*u)*cos(tau*v),.043*sin(tau*v)]),k%2 ? silver : gold,112,true)
      m.oval(point(t*2+k),.104,.104,.104,c.heraldry,106)
    })
  }
}
