// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { posture } from './modelpose.ts'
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
      m.rod(wheel(t,.368),wheel(t+tau/16,.368),.043,.043,wood,16,7,'timber')
      if(m.detailed) {
        m.rod(wheel(t,.399),wheel(t+tau/16,.399),.015,.015,dark,58)
        m.oval(add(wheel(t,.37),[s*.044,0,0]),.009,.013,.012,bronze,82,6)
      }
      if(i%2===0) m.rod(hub,wheel(t,.37),.023,.021,wood,13,7,'timber')
    }
    m.rod(hub,add(hub,[s*.113,0,0]),.107,.086,wood)
    m.oval(add(hub,[s*.117,0,0]),.042,.059,.068,bronze,98)
    m.rod([.373*s,.517,-.591],[.373*s,.91,1.58],.035,.032,wood,13,9,'timber')
    for(let k=0;k<3;k++) {
      const h=.448+k*.129
      m.rod([s*.377,h,-.587],[s*.377,h,.552],.086,.078,k===1 ? leather : wood,14,9,'timber')
      m.rod([-.377,h,.566*s],[.377,h,.566*s],.081,.081,wood,14,9,'timber')
    }
  }
  m.rod([-.531,.412,0],[.531,.412,0],.081,.081,leather)
  for(const s of sides) {
    for(const z of [-.49,0,.49]) {
      m.rod([s*.411,.39,z],[s*.426,.821,z],.031,.028,leather,13,8,'timber')
      m.oval([s*.411,.68,z],.011,.016,.018,bronze,85,6)
    }
    for(let i=0;i<3;i++) {
      const z=(i-1)*.349
      m.oval([s*.18,.849,z],.203,.176,.187,i%2 ? wood : 0x9f7545,14)
      m.rod([s*.175,.949,z],[s*.175,1.049,z],.04,.081,leather)
    }
    m.rod([s*.293,.393,-.515],[s*.293,.393,.515],.052,.053,dark)
  }
  m.oval([0,1.04,0],.289,.175,.332,0xc0a37b)
  // Stitched fabric stretched over three bent wooden hoops.
  const hoop=(u:number,v:number):Point => [
    (.44+.011*sin(v*29+u*11))*cos(u*Math.PI),
    .764+sin(u*Math.PI)*(.617+.026*cos(v*tau*2))+.021*sin(u*46+v*4),v*1.084-.541]
  m.surface(m.detailed ? 36 : 16,16,hoop,0xe3c699)
  for(const v of [0,.5,.975]) m.surface(m.detailed ? 36 : 16,1,(u,k)=>{
    const p=hoop(u,v+k*.025)
    return [p[0]*1.012,p[1]+.009,p[2]]
  },v===.5 ? c.heraldry : leather)
}

// A yoke and short leading rope keep the ox between the wagon shafts as
// the driver's weight shifts forward. The feet repeat in diagonal pairs.
export function ox(m:Mesh,c:Costume) {
  const t=c.phase, stride=c.moving ? .163 : 0
  const pelt=0xccae83, cream=0xe6cf9d, ankle=0x9e7856
  const h=.713+.015*cos(t*2), head=h+.028*sin(t)-.069*posture(t,c.gesture).rest
  for(const s of sides) for(const end of sides) {
    const a=t+(s*end<0 ? 3.14 : 0)
    const rest=s*.048
    const lift=c.moving ? .081*max(0,cos(a)) : 0
    const upper:Point=[s*.141,h,end*.318]
    const knee:Point=[s*.168,.341+lift*.5,end*.296+.05+stride*.46*sin(a)]
    const foot:Point=[s*.179,.05+lift,end*.336+rest+stride*sin(a)]
    m.oval(upper,.13,.23,.166,pelt,12,10,'fur')
    m.rod(upper,knee,.119,.052,pelt,7,9,'fur')
    m.oval(knee,.057,.063,.056,ankle)
    m.rod(knee,foot,.049,.036,cream)
    m.oval(foot,.055,.051,.07,dark)
  }
  m.oval([0,h,0],.283,.28,.581,pelt,15,16,'fur')
  m.oval([0,h+.062,.269],.274,.317,.232,cream,12,12,'fur')
  m.rod([0,h,.276],[0,head+.126,.593],.238,.146,pelt,11,12,'fur')
  m.oval([0,head+.129,.633],.169,.174,.198,cream,9,13,'fur')
  m.rod([0,head+.111,.684],[0,head-.099,.823],.151,.086,pelt,8,11,'fur')
  m.oval([0,head-.117,.827],.097,.083,.086,0x684031)
  m.rod([-.411,.957,.386],[.411,.957,.386],.044,.044,wood,13,9,'timber')
  for(const s of sides) {
    const base:Point=[s*.101,head+.202,.629]
    const bend=add(base,[s*.151,.079,.018])
    m.rod(base,bend,.049,.037,0x886446,18)
    m.rod(bend,add(bend,[s*.04,.151,.033]),.038,.004,dark,23)
    m.rod([s*.109,head+.134,.583],[s*.244,head+.078,.566],.056,.022,ankle)
    m.oval([s*.138,head+.116,.734],.023,.022,.021,0x211711,85,7)
    m.oval([s*.042,head-.119,.898],.013,.018,.012,dark)
    m.rod([s*.188,.963,.39],[s*.128,.54,.426],.021,.02,leather,15)
    m.rod([s*.161,head+.165,.612],[s*.088,head-.067,.844],.013,.014,leather,14)
    m.rod([s*.093,head-.063,.846],[0,head-.032,.893],.016,.016,leather,14)
  }
  m.rod([-.09,head-.073,.841],[-.37,.518,.644],.008,.008,leather)
  m.rod([-.37,.518,.644],[-.536,.866,.444],.008,.008,leather)
}

export function mount(m:Mesh,c:Costume,camel:boolean,standard:boolean,harnessed=false) {
  const {moving,phase:t}=c
  const {brace,rest,sweep,lookout}=posture(t,c.gesture)
  const pelt=camel ? c.kind==='nomad' ? 0xa97741 : 0xcb985e :
    c.kind==='crusader' ? 0xcbbba1 : c.kind==='cavalry' ? 0x453533 : c.kind==='dragoon' ? 0x9d6943 : 0x7d3924
  const marking=camel ? 0xe0b57d : 0x45231e
  const mane=camel ? 0x754421 : 0x2d1f20
  const offset=camel ? .146 : 0
  const gait=moving ? .318 : 0
  const spine=1.16+offset+(moving ? .063 : .018)*cos(t*2)-.041*brace
  for(const side of sides) for(const end of sides) {
    const rear=end<0
    const a=t+(side<0 ? Math.PI : 0)+(rear ? camel ? .398 : 2.682 : 0)
    const swing=gait*sin(a)+side*(rear ? -.142 : .102)
    const lift=moving ? max(0,cos(a))*.182 : 0
    const thigh:Point=[side*.187,spine-.012,end*.56]
    const knee:Point=[side*.216,.69+offset*.39+lift*.3,end*.554+(rear ? .069 : 0)+swing*.52]
    const hock:Point=[side*.226,.401+lift,end*.639+swing+(rear ? -.06 : .031)]
    const hoof:Point=[side*.226,.071+lift,end*.622+.049+1.24*swing]
    m.oval(thigh,.154,.336,.241,pelt,13,14,'fur')
    m.rod(thigh,knee,rear ? .166 : .139,.069,pelt,14,10,'fur')
    m.oval(knee,.091,.101,.091,pelt)
    m.rod(knee,hock,.081,.052,marking)
    m.oval(hock,.06,.073,.061,marking)
    m.rod(hock,hoof,.057,.043,marking)
    m.rod(hoof,mix(hoof,hock,.31),.067,.056,camel ? pelt : 0xd1a579)
    m.oval(hoof,camel ? .096 : .08,.075,.107,dark)
    m.rod(add(hoof,[0,-.054,.012]),add(hoof,[0,.037,0]),.087,.067,0x382723,16)
  }
  // Barrel, withers and hindquarters share a continuous surface.
  m.surface(m.detailed ? 36 : 16,22,(u,v)=>{
    const a=u*tau,z=v*2-1, r=Math.sqrt(max(.0001,1-z**6))
    const profile=.04*z*z+.047*cos(z*5.7)
    return [.353*sin(a)*r,spine+.032+profile+(.394+.025*cos(6*z))*cos(a)*r,.953*z]
  },pelt,18,true,'fur')
  const strands=m.detailed ? 17 : 7
  for(let i=0;i<strands;i++) {
    const f=i/strands
    const tail:Point=[.131*sin(t+f),spine-.143,-1.077-.019*cos(i)]
    m.rod([.036*sin(t+f),spine+.215,-.823],tail,.061,.041,mane)
    const tassel:Point=[.176*sin(t+f),spine-.743+f*.156,-1.157-f*.128-.193*gait]
    const mid=add(mix(tail,tassel,.489),[.031*cos(t+f*2),.069,-.023*cos(i)])
    m.rod(tail,mid,.044,.034,mane,18,6,'fur')
    m.rod(mid,tassel,.034,.004,camel ? mane : i%2===0 ? 0x26171b : 0x45281e,16,6,'fur')
  }
  if(camel) m.oval([0,spine+.362,-.472],.337,.349,.383,pelt)
  const neck:Point=[0,spine+(camel ? .116 : .39),camel ? .987 : .762]
  const nod=moving ? .079*sin(t) : .064*sin(t)-.198*rest-.066*brace
  const glance=.115*sweep
  const poll:Point=[glance,spine+.693+nod,camel ? 1.122 : .959]
  const nose=add(poll,[glance*.618,(camel ? -.117 : -.347)+.34*nod,.321])
  m.rod([0,spine,.449],neck,.311,camel ? .146 : .257,pelt)
  m.oval(neck,camel ? .144 : .247,camel ? .164 : .237,camel ? .162 : .262,pelt)
  m.rod(neck,poll,camel ? .142 : .226,.125,pelt,18)
  const locks=m.detailed ? 23 : 8
  if(!camel) for(let j=0;j<=locks;j++) {
    const f=j/locks
    const lock=mix([0,spine+.394,.357],add(poll,[0,.116,-.094]),f)
    m.oval(lock,.083,.068,.071,mane,22,9,'fur')
    for(const s of sides) {
      const fall=add(lock,[s*(.237-.092*f),.034*sin(t+f)-.134,-.026])
      m.rod(lock,fall,.047,.03,mane,18,7,'fur')
      m.rod(fall,add(fall,[s*.014,-.122-.037*cos(4*j),-.044-.033*sin(t+f)]),.034,.004,
        j%3 ? mane : 0x502e20,21,6,'fur')
    }
  }
  m.oval(poll,.157,.171,.196,pelt,17,14,'fur')
  m.oval(add(poll,[0,-.082,.041]),.161,.146,.119,pelt,14,12,'fur')
  m.rod(poll,nose,.148,.111,pelt,16)
  m.oval(nose,.12,.105,.138,camel ? marking : mane)
  m.rod(add(poll,[0,.087,.124]),add(nose,[0,.071,.047]),.04,.024,linen)
  for(const s of sides) {
    m.rod(add(poll,[s*.072,.104,0]),add(poll,[s*.117,.289,-.034]),.056,.01,pelt)
    m.rod(add(poll,[s*.072,.132,.034]),add(poll,[s*.111,.241,-.001]),.029,.009,leather)
    m.oval(add(poll,[s*.132,.018,.089]),.039,.044,.058,marking)
    m.oval(add(poll,[s*.156,.012,.097]),.023,.026,.031,dark,88,9)
    m.oval(add(poll,[s*.176,.021,.108]),.006,.007,.008,linen,89,6)
    m.rod(add(poll,[s*.159,.074,.014]),add(poll,[0,.106,.167]),.017,.021,leather,17)
    m.oval(add(poll,[s*.159,.074,.014]),.025,.022,.021,gold,83,7)
    m.oval(add(nose,[s*.094,.024,.081]),.021,.015,.022,dark,16,6)
    const bit=add(nose,[s*.122,.043,-.043])
    m.rod(add(poll,[s*.135,.074,-.028]),bit,.019,.016,leather)
    m.oval(bit,.028,.029,.028,gold,87,6)
    m.rod(bit,add(nose,[0,.103,.015]),.023,.019,leather)
    // A rider on watch gathers both reins into the free hand.
    const grip:Point=[(lookout ? -.155 : s*.155)-.051,spine+.624,.281+.026*s]
    const slack=add(mix(bit,grip,.55),[s*.067,-.079+.026*sin(t),0])
    m.rod(bit,slack,.012,.012,leather)
    m.rod(slack,grip,.012,.012,leather)
    const breast:Point=[s*.283,spine+.174,.561]
    m.rod([s*.216,spine+.351,.267],breast,.051,.048,leather,16)
    m.rod(breast,[0,spine-.016,.954],.044,.046,leather,16)
    m.oval(add(breast,[s*.029,0,.021]),.038,.056,.055,gold,78)
    const drape=(u:number,v:number):Point=>[
      s*(.318+.097*v+.017*sin(35*u+t)+.052*sin(v*3.14)),
      spine+.316-v*(.626+.062*sin(u*3.141))+.027*v*sin(u*21+t),
      .473-u*(camel ? .978 : 1.361)-.043*v*sin(t+u*4)
    ]
    m.surface(m.detailed ? 39 : 14,9,drape,camel ? 0x842817 :
      c.kind==='crusader' ? linen : c.kind==='horseman' ? 0x315563 : c.kind==='cavalry' ? 0x1e3966 : 0x94251e,8)
    for(const edge of [.839,.939]) m.surface(31,1,(u,v)=>add(drape(u,edge+.028*v),[s*.009,0,0]),gold,39)
    if(m.detailed) for(let k=0;k<15;k++) {
      const f=(k+.5)/15
      const hem=drape(f,1)
      m.rod(hem,add(hem,[s*.013,-.064,-.018*sin(t+k)]),.007,.014,k%2 ? gold : bronze,19,5)
      const upper=add(drape(f,.25),[s*.014,0,0])
      m.oval(upper,.012,.015,.013,gold,81,5)
      for(const dir of sides) {
        m.rod(add(drape(f,.826),[s*.014,0,0]),add(drape(f+dir*.033,.746),[s*.014,0,0]),.007,.006,0xe7b260,32,5)
      }
    }
    for(const f of [.169,.715]) {
      const point=add(drape(f,.521),[s*.025,0,0])
      m.oval(point,.015,.089,.073,gold,78)
      m.oval(add(point,[s*.014,0,0]),.014,.067,.053,0x731a1b,21)
      m.oval(add(point,[s*.024,0,0]),.014,.032,.027,c.heraldry,59)
    }
    if(camel) {
      m.oval([s*.343,spine+.122,-.546],.175,.32,.298,wood)
      m.rod([s*.341,spine+.412,-.788],[s*.341,spine+.412,-.349],.119,.112,linen)
      for(const z of [-.78,-.349]) m.oval([s*.341,spine+.412,z],.119,.119,.021,bronze)
    }
  }
  if(harnessed) return
  m.oval([0,spine+.333,0],.414,.122,.439,leather)
  m.group([0,spine-.326,-.019],-.17,.801,()=>person(m,c,true))
  if(standard && !camel) {
    const top:Point=[.194,spine+1.39,-.319]
    m.rod([.194,spine,-.202],top,.025,.023,wood)
    m.group(top,-1.435,1,()=>pennant(m,[0,0,0],.82,.33,t,c.heraldry))
  }
}

export function ship(m:Mesh,c:Costume,standard:boolean) {
  const {phase:t,heraldry,era}=c
  const rowing=c.kind==='trireme' || c.kind==='longboat'
  const {brace,lookout,rest}=posture(t,c.gesture)
  const deck=.528+.024*sin(t)
  const hull=(u:number,v:number):Point => {
    const z=2*u-1
    return [(.279+v*.266)*(1-z*z),.036+v*(deck+.271*z**4),z*(1.189+.3*v)]
  }
  for(const s of sides) {
    // Each clinker-built strake slightly overhangs its neighbour.
    const planks=[dark,leather,0x844624,0x63321c,0x9b5931,0x874325,0x742216,0x803025,0xb47c40]
    for(const [row,color] of planks.entries()) {
      m.surface(m.detailed ? 36 : 17,2,(u,v)=>{
        const p=hull(u,(row+v)/planks.length)
        return [s*p[0]*(1+.033*(1-v)),p[1],p[2]]
      },color,17,false,'timber')
    }
    m.surface(28,1,(u,v)=>{
      const p=hull(u,1)
      return [v*s*p[0],p[1],p[2]]
    },wood,11,false,'timber')
    if(m.detailed) {
      // Timber gunwales with stanchions and a narrow inlaid stripe.
      const rail=(u:number,h:number):Point=>{
        const p=hull(u,1)
        return [s*p[0],p[1]+h,p[2]]
      }
      for(let j=0;j<20;j++) {
        const a=j/20,b=(j+1)/20
        m.rod(rail(a,.089),rail(b,.089),.014,.014,wood,14,7,'timber')
        m.rod(rail(a,.003),rail(a,.09),.015,.013,leather,13)
        m.oval(add(rail(a,0),[s*.009,0,0]),.014,.017,.016,gold,76,6)
      }
      for(const row of [.648,.909]) m.surface(34,1,(u,v)=>{
        const p=hull(u,row+.018*v)
        return [s*p[0]*1.036,p[1],p[2]]
      },gold,58)
      for(let j=0;j<3;j++) {
        const p=[s*.182,deck+.102,-.54+j*.199] as Point
        m.oval(p,.092,.073,.105,j%2 ? 0x7d5531 : 0xb48b51,12)
      }
      const eye=hull(.898,.718)
      m.group([s*eye[0]*1.031,eye[1],eye[2]],-.457*s,1,()=>{
        m.oval([0,0,0],.021,.096,.164,0x1d2121,12)
        m.oval([s*.012,0,0],.018,.078,.147,0xe6b875,24)
        m.oval([s*.022,0,.006],.017,.058,.061,0x1f3848,26)
        m.oval([s*.039,.016,.028],.005,.014,.014,linen,96,7)
      })
    }
    if(rowing || era<3) for(let j=0;j<4;j++) {
      const p=hull(.238+j*.15,.723)
      const x=p[0]*s
      m.oval([x,p[1],p[2]],.043,.093,.092,bronze,66)
      m.oval([x+s*.017,p[1],p[2]],.039,.078,.078,j%2 ? heraldry : 0x92351e,27)
      m.oval([x+s*.043,p[1],p[2]],.032,.035,.038,gold,91)
    }
    if(rowing) for(let i=0;i<8;i++) {
      const strength=c.moving ? 1 : .16*(1-.74*brace)
      const a=i/7-.5, pull=.29*sin(t)*strength+(c.moving ? .163 : 0)
      const oar:Point=[s*(.981-.32*a*a),.063+.073*cos(t)*strength,1.69*a+pull]
      m.rod([s*.306,deck+.057,1.52*a],oar,.022,.018,wood,12,7,'timber')
      m.rod(oar,add(oar,[s*.164,-.054,.031]),.036,.051,wood,12,7,'timber')
    }
    const stem:Point=[0,deck+.491,1.479*s]
    m.rod([0,deck+.211,1.373*s],stem,.071,.052,wood,19,10,'timber')
    m.rod(stem,add(stem,[0,.134,-.103*s]),.052,.034,0x842519,24)
    m.oval(add(stem,[0,.134,-.103*s]),.044,.045,.051,gold,86)
    m.rod([0,deck+1.676,0],[0,deck+.329,1.42*s],.009,.01,leather)
    m.rod([s*.929,deck+1.608,s*.438],[s*.502,deck,.24*s],.009,.008,leather)
    m.rod([s*.302,deck+.051,-.604],[s*.302,deck+.051,.601],.031,.031,leather)
    for(let i=-1;i<=1;i++) {
      m.rod([s*.513,deck,.296*i],[0,deck+1.558,.03*i],.008,.009,leather)
      m.rod([-.37,deck+.037,.415*i],[.37,deck+.037,.415*i],.039,.039,0xb4783e,11,7,'timber')
    }
    if(m.detailed) for(let j=0;j<8;j++) {
      const x=s*(.482-.047*j),y=deck+.099+.139*j,z=.278-.024*j
      m.rod([x,y,-z],[x,y,z],.005,.005,0x815432,9,5)
    }
  }
  m.rod([0,deck,0],[0,deck+1.923,0],.056,.028,wood,12,11,'timber')
  m.rod([-.972,deck+1.608,-.471],[.972,deck+1.608,.471],.032,.027,wood,13,9,'timber')
  function sail(u:number,v:number):Point {
    const x=(u-.5)*1.82
    const reef=1-.39*brace-.21*Number(lookout)-.48*rest
    const billow=reef*sin(v*3.141)*(.401+.047*cos(11*u+t)+.021*sin(62*u))
    return [x*(1-.09*v),deck+1.604-v*reef*(1.098+.121*x*x)+v*.026*sin(t*2+6*u),
      .484*x+billow+.042+.014*sin(u*49)*v]
  }
  const spans=[0,.234,.365,1]
  const panels=m.detailed ? 54 : 21
  const accent=c.kind==='boat' ? 0x3f6474 : c.kind==='longboat' ? 0x914024 :
    c.kind==='trireme' ? 0x534273 : c.kind==='sail' ? heraldry : 0x9b3123
  if(c.kind==='longboat') {
    for(let i=0;i<8;i++) m.surface(5,13,(u,v)=>sail((i+u)/8,v),i%2 ? linen : accent)
  } else for(let j=0;j<3;j++) m.surface(panels,j===2 ? 11 : 4,(u,v)=>
    sail(u,spans[j]+v*(spans[j+1]-spans[j])),j===1 ? accent : 0xe7d0a6,9)
  if(['caravel','galleon','frigate'].includes(c.kind)) {
    for(const s of sides) {
      if(s>0 && c.kind==='caravel') continue
      const z=1.008*s, height=deck+1.141+.146*s
      m.rod([0,deck+.046,z],[0,height+.156,z],.034,.021,wood)
      m.rod([-.546,height,z-.144],[.546,height,z+.144],.019,.018,wood)
      const canvas=(u:number,v:number):Point=>[(u-.5)*(1-.11*v),height-.739*v,
        z+.279*(u-.5)+.158*sin(v*3.14)+.019*sin(21*u+t)]
      m.surface(18,9,canvas,c.kind==='frigate' ? 0xc6d3c7 : linen)
      m.surface(18,2,(u,v)=>add(canvas(u,.2+.123*v),[0,0,.006]),s<0 ? accent : heraldry)
    }
  }
  if(m.detailed) for(let j=0;j<=9;j++) {
    const f=j/9
    for(const s of sides) m.surface(1,17,(u,v)=>
      add(sail(f+.005*(u-.5),v),[0,0,.01*s]),0xae8552,13)
    const p=sail(f,0)
    m.rod(add(p,[0,.039,-.042]),add(p,[0,-.038,.017]),.009,.009,leather,17)
  }
  if(standard) m.group([0,deck+1.919,0],-1.6,1,()=>pennant(m,[0,0,0],.743,.214,t,heraldry))
}
