// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { Mesh, add, mix, tau, type Point } from './modelmesh.ts'
import { bronze, dark, gold, leather, linen, pennant, person, wood, type Costume } from './people.ts'

const {sin,cos,max} = Math
const sides = [-1,1]

export function wagon(m:Mesh,c:Costume) {
  const turn=c.moving ? c.phase : 0
  for(const s of sides) {
    const wheel=(a:number,r:number):Point => [s*.499,.412+r*sin(a-turn),r*cos(a-turn)]
    const hub=wheel(0,0)
    for(let i=0;i<16;i++) {
      const t=i*tau/16
      m.rod(wheel(t,.368),wheel(t+tau/16,.368),.047,.047,leather)
      if(i%2===0) m.rod(hub,wheel(t,.37),.026,.028,wood)
    }
    m.rod(hub,add(hub,[s*.113,0,0]),.107,.086,wood)
    m.oval(add(hub,[s*.117,0,0]),.042,.059,.068,bronze,98)
    m.rod([.373*s,.517,-.591],[.373*s,.91,1.58],.048,.038,wood)
    for(let k=0;k<3;k++) {
      const h=.448+k*.129
      m.rod([s*.377,h,-.587],[s*.377,h,.552],.091,.084,k===1 ? leather : wood)
      m.rod([-.377,h,.566*s],[.377,h,.566*s],.081,.081,wood)
    }
  }
  m.rod([-.531,.412,0],[.531,.412,0],.081,.081,leather)
  m.oval([0,.798,0],.41,.331,.517,0xc0a37b)
  // Stitched fabric stretched over three bent wooden hoops.
  const hoop=(u:number,v:number):Point => [
    .437*cos(u*Math.PI), .763+sin(u*Math.PI)*(.653+.057*cos(v*tau*2)), v*1.084-.541]
  m.surface(16,12,hoop,linen)
  for(const v of [0,.5,.975]) m.surface(16,1,(u,k)=>{
    const p=hoop(u,v+k*.025)
    return [p[0]*1.012,p[1]+.009,p[2]]
  },v===.5 ? c.heraldry : leather)
}

export function mount(m:Mesh,c:Costume,camel:boolean,standard:boolean) {
  const {moving,phase:t,heraldry}=c
  const pelt=camel ? 0xc98d52 : 0x874329
  const marking=camel ? 0xf2bc73 : 0x582c20
  const mane=camel ? 0x754421 : 0x2d1f20
  const offset=camel ? .146 : 0
  const gait=moving ? .318 : .025
  const spine=1.16+offset+gait*.197*cos(t*2)
  for(const side of sides) for(const end of sides) {
    const rear=end<0
    const a=t+(side<0 ? Math.PI : 0)+(rear ? camel ? .398 : 2.682 : 0)
    const swing=gait*sin(a)
    const lift=moving ? max(0,cos(a))*.182 : 0
    const thigh:Point=[side*.187,spine-.012,end*.56]
    const knee:Point=[side*.216,.69+offset*.39+lift*.3,end*.554+(rear ? .069 : 0)+swing*.52]
    const hock:Point=[side*.226,.401+lift,end*.639+swing]
    const hoof:Point=[side*.226,.071+lift,end*.622+.049+1.24*swing]
    m.oval(thigh,.168,.346,.235,pelt)
    m.rod(thigh,knee,rear ? .171 : .139,.074,pelt)
    m.oval(knee,.091,.101,.091,pelt)
    m.rod(knee,hock,.081,.052,marking)
    m.rod(hock,hoof,.057,.043,marking)
    m.rod(hoof,mix(hoof,hock,.27),.067,.056,linen)
    m.oval(hoof,camel ? .099 : .08,.079,.114,dark)
  }
  // Barrel, withers and hindquarters share a continuous surface.
  m.surface(16,18,(u,v)=>{
    const a=u*tau,z=v*2-1, r=Math.sqrt(max(.0001,1-z**6))
    const profile=.04*z*z+.047*cos(z*5.7)
    return [.353*sin(a)*r,spine+.032+profile+(.394+.025*cos(6*z))*cos(a)*r,.953*z]
  },pelt,22,true)
  for(let i=0;i<7;i++) {
    const f=i/7
    const tail:Point=[.131*sin(t+f),spine-.143,-1.077-.019*cos(i)]
    m.rod([.036*sin(t+f),spine+.215,-.823],tail,.061,.041,mane)
    m.rod(tail,[.128*sin(t+f),spine-.699+f*.156,-1.147-f*.138-.153*gait],.048,.015,mane)
  }
  if(camel) m.oval([0,spine+.362,-.472],.337,.349,.383,pelt)
  const neck:Point=[0,spine+(camel ? .116 : .39),camel ? .987 : .762]
  const poll:Point=[0,spine+.688+gait*.175*sin(t),camel ? 1.122 : .959]
  const nose=add(poll,[0,camel ? -.098 : -.313,.339])
  m.rod([0,spine,.449],neck,.311,camel ? .146 : .257,pelt)
  m.oval(neck,camel ? .144 : .247,camel ? .164 : .237,camel ? .162 : .262,pelt)
  m.rod(neck,poll,camel ? .142 : .226,.125,pelt,18)
  if(!camel) for(let j=0;j<9;j++) {
    const f=j/8
    const lock=mix([0,spine+.394,.357],add(poll,[0,.116,-.094]),f)
    m.rod(lock,add(lock,[-.139,.058*sin(t+f)-.207,.035]),.079,.058,mane)
    m.oval(lock,.09,.078,.084,mane,27)
  }
  m.oval(poll,.157,.171,.196,pelt)
  m.rod(poll,nose,.148,.111,pelt,16)
  m.oval(nose,.12,.105,.138,camel ? marking : mane)
  m.rod(add(poll,[0,.087,.124]),add(nose,[0,.071,.047]),.04,.024,linen)
  for(const s of sides) {
    m.rod(add(poll,[s*.072,.104,0]),add(poll,[s*.117,.289,-.034]),.056,.01,pelt)
    m.oval(add(poll,[s*.139,.011,.086]),.027,.028,.03,dark,75,7)
    m.oval(add(nose,[s*.094,.024,.081]),.021,.015,.022,dark,16,6)
    const bit=add(nose,[s*.122,.043,-.043])
    m.rod(add(poll,[s*.135,.074,-.028]),bit,.019,.016,leather)
    m.oval(bit,.028,.029,.028,gold,87,6)
    m.rod(bit,add(nose,[0,.103,.015]),.023,.019,leather)
    m.rod(bit,[s*.155-.051,spine+.624,.281+.026*s],.013,.013,leather)
    const drape=(u:number,v:number):Point=>[
      s*(.318+.082*v+.015*sin(23*u+t)),
      spine+.254-v*(.478+.075*sin(u*3.141)),.359-u*.831
    ]
    m.surface(12,5,drape,heraldry,17)
    m.surface(12,1,(u,v)=>add(drape(u,.926+.057*v),[s*.009,0,0]),gold,68)
    m.oval([s*.413,spine+.025,-.219],.025,.113,.087,leather)
    m.oval([s*.434,spine+.025,-.219],.029,.079,.062,gold,72)
    if(camel) {
      m.oval([s*.343,spine+.122,-.546],.175,.32,.298,wood)
      m.rod([s*.341,spine+.412,-.788],[s*.341,spine+.412,-.349],.119,.112,linen)
      for(const z of [-.78,-.349]) m.oval([s*.341,spine+.412,z],.119,.119,.021,bronze)
    }
  }
  m.oval([0,spine+.333,0],.414,.122,.439,leather)
  m.group([0,spine-.326,-.019],-.17,.801,()=>person(m,c,true))
  if(standard) {
    const top:Point=[.194,spine+1.39,-.319]
    m.rod([.194,spine,-.202],top,.025,.023,wood)
    m.group(top,-1.435,1,()=>pennant(m,[0,0,0],.82,.33,t,heraldry))
  }
}

export function ship(m:Mesh,c:Costume,standard:boolean) {
  const {phase:t,heraldry,era}=c
  const deck=.481+.037*sin(t)
  const hull=(u:number,v:number):Point => {
    const z=2*u-1
    return [(.279+v*.266)*(1-z*z),.036+v*(deck+.271*z**4),z*(1.189+.3*v)]
  }
  for(const s of sides) {
    for(let row=0;row<5;row++) {
      m.surface(16,1,(u,v)=>{
        const p=hull(u,(row+v)/5)
        return [s*p[0],p[1],p[2]]
      },[dark,leather,0xac612d,0x964525,gold][row],20)
    }
    m.surface(16,1,(u,v)=>{
      const p=hull(u,1)
      return [v*s*p[0],p[1],p[2]]
    },wood)
    if(era<3) for(let j=0;j<5;j++) {
      const p=hull(.22+j*.136,.739)
      const x=p[0]*s
      m.oval([x,p[1],p[2]],.063,.136,.136,j%2 ? heraldry : 0x92351e,62)
      m.oval([x*1.08,p[1],p[2]],.048,.056,.059,gold,81)
    }
    m.rod([0,deck+.213,1.355*s],[0,deck+.537,1.532*s],.089,.046,wood)
    m.oval([0,deck+.537,1.532*s],.065,.066,.079,gold,86)
    m.rod([0,deck+1.579,0],[0,deck+.291,1.368*s],.012,.013,leather)
    m.rod([s*.929,deck+1.608,s*.438],[s*.502,deck,.24*s],.01,.011,leather)
    m.rod([s*.302,deck+.051,-.604],[s*.302,deck+.051,.601],.031,.031,leather)
    for(let i=-1;i<=1;i++) {
      m.rod([s*.421,deck,.415*i],[0,deck+.721,.09*i],.013,.015,wood)
      m.rod([-.37,deck+.037,.415*i],[.37,deck+.037,.415*i],.039,.039,0xb4783e)
    }
  }
  m.rod([0,deck,0],[0,deck+1.923,0],.065,.032,wood)
  m.rod([-.972,deck+1.608,-.471],[.972,deck+1.608,.471],.032,.032,wood)
  function sail(u:number,v:number):Point {
    const x=(u-.5)*1.82
    return [x*(1-.09*v),deck+1.604-v*(1.21-.11*x*x),
      .484*x+sin(v*3.141)*(.35+.048*cos(11*u+t))+.042]
  }
  for(let j=0;j<7;j++) m.surface(3,10,(u,v)=>sail((j+u)/7,v),
    j===0 || j===6 ? 0x972d19 : j===3 ? heraldry : linen,13)
  if(standard) m.group([0,deck+1.919,0],-1.6,1,()=>pennant(m,[0,0,0],.743,.267,t,heraldry))
}
