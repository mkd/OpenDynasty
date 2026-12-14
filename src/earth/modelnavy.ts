// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { posture } from './modelpose.ts'
import { Mesh, add, tau, type Point } from './modelmesh.ts'
import { gold, pennant, type Costume } from './people.ts'
import { enamel, glass, iron, navy, panel, sides, silver } from './modelparts.ts'

const {sin,cos}=Math

function submersible(m:Mesh,c:Costume,level:number) {
  const high=level+.319
  if(c.kind==='bathyscaphe') {
    m.oval([0,level+.049,-.059],.518,.528,.914,gold,87,20)
    m.oval([0,level+.107,.583],.478,.476,.547,glass,116,22)
    m.oval([0,high+.223,-.103],.198,.138,.26,navy,84)
    for(const s of sides) {
      m.oval([s*.483,level,.029],.112,.149,.721,iron,76)
      m.oval([s*.478,level,.663],.089,.084,.085,enamel,111)
      m.rod([s*.409,level+.226,.432],[s*.686,level+.307,.711],.026,.018,silver)
      m.oval([s*.673,level+.315,.705],.058,.061,.071,c.heraldry,84)
    }
    return
  }
  m.oval([0,level,0],.363,.34,1.574,navy,74,25)
  m.oval([0,level+.088,0],.362,.295,1.46,iron,85,24)
  m.oval([0,high+.169,.182],.129,.316,.311,navy,71,16)
  panel(m,[0,high+.327,.128],.213,.081,.412,glass,116)
  for(const s of sides) {
    const z=s*.069+.193
    m.rod([0,high+.35,z],[0,high+.623+.083*s,z],.026,.018,silver,83)
    m.oval([0,high+.62+.083*s,z],.036,.039,.037,c.heraldry,77)
    for(const end of sides) m.surface(14,3,(u,v)=>[v*s*(end>0 ? .641 : .543),
      level+.121+.036*sin(tau*u),end*1.03+.132*(1-v*.57)*cos(tau*u)-.114*v],iron,62,true)
    for(let i=0;i<8;i++) {
      const z=-.701+i*.191
      m.oval([s*.289*Math.sqrt(1-z*z/2.1),level+.254,z],.024,.027,.039,i%2 ? gold : silver,78)
    }
  }
  m.rod([0,level,-1.31],[0,level+.458,-1.462],.109,.025,iron,67)
  if(c.kind==='ssbn') {
    panel(m,[0,high-.014,-.563],.413,.134,.884,iron)
    for(const s of sides) panel(m,[s*.164,high+.05,-.589],.046,.026,.754,c.heraldry)
  }
}

function deckPlanes(m:Mesh) {
  for(let i=0;i<4;i++) m.group([-.39,.043,-.834+i*.494],.43,.169,()=>{
    m.oval([0,0,0],.181,.189,.974,silver,69)
    m.oval([0,.158,.311],.127,.084,.257,glass,98)
    for(const s of sides) {
      m.surface(9,3,(u,v)=>[v*s*.888,.053*sin(u*tau),.175-.508*v+.401*cos(u*tau)*(1-.739*v)],silver,61,true)
      m.rod([s*.091,.07,-.586],[s*.159,.431,-.78],.101,.049,navy,63)
    }
  })
}

export function fleet(m:Mesh,c:Costume,form:string,lead:boolean) {
  const {brace,rest,lookout}=posture(c.phase,c.gesture)
  const id:string=c.kind,t=c.phase,bob=.024*sin(t)-.049*brace-.06*rest
  const carrier=form==='carrier',merchant=id==='transport',early=id==='ironclad'
  const large=carrier||merchant||id==='battleship',modern=id==='aegis'
  if(form==='sub') return submersible(m,c,.196+bob)
  const width=large ? .508 : early ? .471 : .389
  const deck=(large ? .63 : .507)+bob
  const science=id==='storm'||id==='researchship'
  const paint=science ? id==='storm' ? 0xc47631 : 0x28788c :
    early ? 0x5a4a41 : merchant ? 0xa14a31 : modern ? 0x5e8294 : 0x586673
  function hull(u:number,v:number):Point {
    const z=u*2-1
    return [width*(1-.227*(1-v))*(1-z**4),deck*v+.1*z**4*v,(1.323+.285*v)*z]
  }
  for(const s of sides) {
    for(const [a,b,color] of [[0,.21,0x793222],[.21,.286,iron],[.286,.883,paint],[.883,1,silver]]) {
      m.surface(27,4,(u,v)=>{
        const [x,y,z]=hull(u,a+(b-a)*v)
        return [s*x,y,z]
      },color,53)
    }
    m.surface(26,1,(u,v)=>{
      const [x,y,z]=hull(u,1)
      return [v*s*x,y,z]
    },iron,46)
    for(let i=0;i<19;i++) {
      const f=.104+.044*i
      const [x,y,z]=hull(f,.699)
      m.oval([s*x,y,z],.022,.033,.036,i%5 ? navy : gold,76,6)
      if(!m.detailed) continue
      const a=hull(f,1),b=hull(f+.044,1)
      m.rod([s*a[0],a[1],a[2]],[s*a[0],a[1]+.067,a[2]],.009,.008,silver,68,5)
      m.rod([s*a[0],a[1]+.067,a[2]],[s*b[0],b[1]+.067,b[2]],.008,.008,silver,69,5)
    }
  }
  if(science) {
    panel(m,[0,deck+.11,-.561],.612,.225,.766,enamel)
    m.rod([0,deck+.161,-.603],[0,deck+.613,-.603],.092,.047,silver,75)
    m.group([0,deck+.664,-.603],t,1,()=>{
      m.surface(24,7,(u,v)=>[v*.394*sin(tau*u),v*.316*cos(tau*u)+.203*v*v,
        -.22*v*cos(tau*u)+.182*v*v],enamel,76,true)
      m.rod([0,0,0],[0,.186,.343],.023,.013,iron)
      m.oval([0,.186,.343],.041,.039,.043,gold)
    })
    if(id==='storm') for(let i=0;i<8;i++) {
      const a=i*tau/8+2*t
      m.oval([.29*cos(a),deck+.271+.114*sin(2*a),.861+.248*sin(a)],.167,.167,.171,i%2 ? silver : iron)
    }
  } else if(id==='hovercraft') {
    m.oval([0,.23,0],.656,.291,1.44,iron,46,22)
    for(const s of sides) {
      m.surface(24,9,(u,v)=>[(.296+.066*cos(v*tau))*sin(u*tau)+s*.339,
        deck+.343+(.296+.066*cos(v*tau))*cos(u*tau),-.763+.136*sin(v*tau)],silver,74,true)
      for(let i=0;i<4;i++) {
        const a=t*3+i*tau/4
        m.rod([s*.339,deck+.343,-.768],[s*.339+.246*sin(a),deck+.343+.246*cos(a),-.769],.031,.043,navy)
      }
    }
  } else if(carrier) {
    panel(m,[0,deck+.099,-.064],1.223,.139,3.126,navy,43,1.053)
    for(const s of sides) panel(m,[.042+s*.207,deck+.171,-.064],.023,.008,2.788,enamel)
    for(let i=0;i<12;i++) panel(m,[.044,deck+.171,-1.301+i*.221],.024,.009,.139,gold,37)
    m.group([0,deck+.186,0],0,1,()=>deckPlanes(m))
  } else if(merchant) {
    for(let i=0;i<4;i++) for(const s of sides) {
      const z=-.412+i*.349
      panel(m,[s*.196,deck+.133,z],.372,.269,.322,[0x2d6871,0x985032,0x75875a,0xb88034][i],41,1)
      if(m.detailed) for(let j=0;j<7;j++) m.rod([s*.387,deck+.021,z-.131+j*.042],
        [s*.387,deck+.246,z-.131+j*.042],.007,.007,iron)
    }
  } else {
    for(const s of sides) for(let j=0;j<(large ? 2 : 1);j++) {
      const p:Point=[0,deck+.112,s*(.727+.391*j)]
      panel(m,p,.489,.233,.385,paint)
      m.oval(add(p,[0,.109,0]),.189,.093,.173,silver,66)
      m.oval(add(p,[0,.163,0]),.1,.044,.084,c.heraldry,51)
    }
    for(let j=0;j<(early ? 1 : id==='cruiser' ? 3 : 2);j++) {
      const z=-.47+.235*j,h=deck+(early ? 1.073 : .816)
      const point=(k:number):Point=>[0,k,z-.132*(k-deck)]
      m.rod(point(deck),point(h),.117,.102,iron,59,12)
      m.rod(point(h-.196),point(h-.077),.116,.114,c.heraldry,41,12)
      m.oval(point(h),.108,.019,.106,navy)
    }
  }
  m.group([carrier ? .379 : 0,deck+(carrier ? .187 : .016),merchant ? -.817 : .189],0,carrier ? .772 : 1,()=>{
    const tiers=early ? 1 : large||modern ? 3 : 2
    for(let j=0;j<tiers;j++) {
      const y=j*.203+.107,w=.552-.079*j
      panel(m,[0,y,0],w,.21,.568-.083*j,j%2 ? silver : paint,63)
      panel(m,[0,y+.045,0],w+.018,.078,.571-.083*j,glass,101)
      for(const s of sides) for(const x of [-.138,0,.138]) {
        m.rod([x,y,s*(.286-.042*j)],[x,y+.093,s*(.286-.042*j)],.012,.011,enamel)
      }
    }
    const p:Point=[0,.203*tiers+.648+(lookout ? .168 : 0),0]
    m.rod([0,.203*tiers,0],p,.052,.021,silver,66)
    m.rod([-.272,p[1]-.251,0],[.272,p[1]-.251,0],.017,.017,iron)
    if(modern || carrier) m.oval([0,p[1]-.31,0],.141,.163,.141,enamel,73,14)
    if(lead) m.group(p,-1.413,1,()=>pennant(m,[0,0,0],.55,.189,t,c.heraldry))
  })
}
