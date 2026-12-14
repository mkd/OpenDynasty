// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import type { Style } from './content.ts'
import type { Kind } from './types.ts'
import { armJoint, posture, type Gesture } from './modelpose.ts'
import { Mesh, add, mix, tau, type Point } from './modelmesh.ts'

export type Costume = {
  kind: Kind, style: Style, era: number, heraldry: number
  phase: number, moving: boolean, identity?:Kind, gesture?:Gesture
}

export const gold=0xe6ae52, bronze=0xad6e36, steel=0x9ca9aa, linen=0xffebc4
export const wood=0x87512a, dark=0x33211e, leather=0x633522
const skin=0xb87854, hair=0x302021, shadow=0x241d21
const {sin,cos} = Math
const hands = [-1,1]
const dyes = {stone:0xab3021, tile:0xa33427, timber:0x235362, adobe:0x164558, step:0x177866}

// Different occupations share a base walking rig. Keep the original identity
// for headwear, fabric, badges and the accessory held by each hand.
const colours:Partial<Record<Kind,number>>={
  militia:0x854525,phalanx:0x194765,legion:0xb12921,pikeman:0x374b7a,
  horseman:0x345055,dragoon:0x21533c,cavalry:0x1d3d65,crusader:0xe6ddc2,
  fanatic:0xe57828,mercenary:0x652639,knight:0x961f29,elephant:0x7d2827,
  archer:0x466832,hunter:0x8c5328,tracker:0x46342a,musketeer:0x2d4580,
  partisan:0x514c2d,rifleman:0x9d3028,alpine:0xd9d8c8,marine:0x354c41,
  paratrooper:0x72664b,spy:0x222334,leader:0x572c68,chieftain:0x9e4421,
  emissary:0x2b795e,diplomat:0x22334b,migrant:0x94582f,caravan:0xa33822,
  engineer:0x315e6e,mechanic:0x36538a,exosuit:0xd4962e,android:0x365671,
  seed:0x359474,nomad:0x853724,skyguard:0x1e528f
}
function sealed(c:Costume) {
  return c.identity==='exosuit'||c.identity==='android'||c.identity==='skyguard'
}
function dressed(c:Costume):Costume {
  const identity=c.kind
  switch(identity) {
    case 'warrior': case 'phalanx': case 'legion': case 'militia': case 'mercenary':
    case 'horseman': case 'chariot': case 'chieftain':
      return {...c,identity,kind:'warrior',era:identity==='warrior' ? 0 : 1}
    case 'knight': case 'crusader': case 'pikeman': case 'android': case 'exosuit': case 'skyguard':
      return {...c,identity,kind:'warrior',era:2}
    case 'engineer': case 'mechanic': return {...c,identity,kind:'worker'}
    case 'hunter': case 'archer': case 'tracker': case 'spy': case 'partisan':
    case 'rifleman': case 'alpine': case 'marine': case 'paratrooper': case 'musketeer':
    case 'nomad': case 'dragoon': case 'cavalry':
      return {...c,identity,kind:'explorer'}
    case 'caravan': case 'migrant': return {...c,identity,kind:'settler'}
    default:return {...c,identity}
  }
}

export function pennant(m:Mesh,at:Point,width:number,h:number,t:number,color:number) {
  function flag(u:number,v:number):Point {
    const wave=sin(u*7-t*2)+.314*sin(u*16-t*4)
    return add(at,[-u*width*(1-.172*(1-Math.abs(2*v-1))*u*u),-v*h+u*(wave*.064-.05+v*h*.28),u*.12*wave])
  }
  m.surface(18,6,flag,color)
  for(const border of [.052,.89]) for(const s of hands) m.surface(18,1,(u,v)=>
    add(flag(u,v*.039+border),[0,0,s*.012]),gold,39)
  if(m.detailed) for(const s of hands) {
    const center=add(flag(.271,.502),[0,0,s*.019])
    m.oval(center,.054,.056,.017,gold,76,9)
    for(let j=0;j<8;j++) m.rod(center,add(center,[.096*sin(j*tau/8),.091*cos(j*tau/8),0]),.019,.005,gold,68,6)
  }
  m.oval(add(at,[0,.06,0]),.043,.065,.043,gold,95,6)
}

function face(m:Mesh,c:Costume,metal:number,coat:number,mounted:boolean) {
  const {kind,style,phase,era}=c
  const hat=kind==='worker', guard=kind==='warrior', scout=kind==='explorer'
  const bearded=(!guard || era<2)
  m.oval([0,.034,-.025],.132,.174,.149,hair,18,14,'fur')
  // Jaw, cheek, eye socket, brow and temples lie on a single continuous profile.
  const profile=[
    [-.165,.04,.101,.027],[-.139,.083,.086,.073],[-.088,.107,.041,.119],
    [-.055,.119,.021,.139],[-.024,.128,.018,.137],[.003,.121,.016,.133],
    [.031,.123,.021,.136],[.094,.12,.02,.128],[.153,.086,.015,.096],[.17,.003,.01,.004]
  ]
  m.surface(m.detailed ? 36 : 14,profile.length-1,(u,v)=>{
    const [y,rx,z,rz]=profile[Math.round(v*(profile.length-1))]
    const a=u*tau
    return [rx*sin(a),y,z+rz*cos(a)]
  },skin,12,true,'skin')
  m.rod([0,.019,.146],[0,-.045,.187],.015,.02,skin,11,8,'skin')
  m.oval([0,-.044,.181],.024,.016,.022,skin,9)
  if(bearded) {
    m.oval([0,-.115,.092],.097,.074,.071,hair,12,12,'fur')
    for(let i=-4;i<=4;i++) {
      const z=.157-.003*i*i
      m.rod([i*.024,-.078+.002*i*i,z-.017],[i*.017,-.2+.004*i*i,z-.021],.019,.005,i%2 ? hair : 0x432819,13,5,'fur')
    }
  }
  m.oval([0,-.093,.165],.032,.009,.009,0x985547)
  m.oval([0,-.085,.168],.036,.005,.006,0x301b17)
  for(const s of hands) {
    m.oval([s*.121,-.015,.012],.022,.037,.023,skin,9,7)
    m.oval([s*.051,.002,.138],.032,.012,.008,shadow,0,8)
    m.rod([s*.019,.017,.155],[s*.085,.027,.12],.012,.009,hair)
    if(bearded) {
      m.rod([s*.108,.015,.068],[s*.088,-.109,.117],.021,.031,hair,12,7,'fur')
      m.rod([s*.005,-.069,.165],[s*.056,-.093,.149],.014,.016,hair)
    }
    if(m.detailed) {
      m.oval([s*.021,-.05,.171],.014,.009,.012,0xab6443)
      m.oval([s*.016,-.054,.182],.006,.004,.004,0x472621)
      m.oval([s*.05,.001,.143],.023,.007,.006,0xb49675)
      m.oval([s*.05,.002,.149],.01,.01,.005,0x261815,66)
      m.oval([s*.049-.003,.005,.154],.0025,.0025,.002,0xb69574,35,6)
      m.rod([s*.079,.026,.13],[s*.104,.012,.1],.008,.003,hair)
      if(bearded) for(let j=0;j<8;j++) m.rod([s*(.012+.009*j),-.091+.0006*j*j,.161-.0008*j*j],
        [s*(.009+.008*j),-.178+.0015*j*j,.14-.001*j*j],.009,.003,j%2 ? hair : 0x41291d,8,6)
    }
  }
  const id=c.identity
  if(sealed(c)) {
    m.oval([0,.019,.016],.207,.229,.215,metal,108,18)
    m.oval([0,.023,.136],.189,.137,.116,0x1a273b,67,17)
    m.oval([0,.027,.154],.163,.111,.108,0x19576a,123,15)
    m.oval([0,.051,.234],.122,.016,.029,id==='skyguard' ? 0x7fdbef : c.heraldry,102,12)
    for(const s of hands) m.oval([s*.176,.029,.026],.043,.089,.092,coat,72,11)
  } else if(id==='leader' || id==='emissary' || id==='fanatic') {
    m.oval([0,.121,0],.166,.164,.183,coat)
    m.lathe([[.069,.18,.179],[.134,.179,.188],[.169,.169,.179]],gold,93)
    for(let i=0;i<8;i++) {
      const a=i*tau/8
      m.rod([.158*sin(a),.149,.161*cos(a)],[.18*sin(a),.291+.062*cos(a),.181*cos(a)],.047,.005,gold,87)
    }
    m.oval([0,.131,.189],.029,.041,.016,c.heraldry,87)
  } else if(id==='mechanic'||id==='engineer'||id==='partisan'||id==='rifleman'||id==='alpine'||
    id==='marine'||id==='paratrooper'||id==='dragoon'||id==='cavalry'||id==='diplomat'||id==='musketeer') {
    const brim=id==='musketeer'||id==='cavalry'
    const tint=id==='engineer' ? gold : id==='diplomat' ? dark : coat
    const h=id==='dragoon'||id==='rifleman'||id==='diplomat' ? .337 : .185
    m.oval([0,.076,brim ? 0 : .041],brim ? .391 : .198,.033,brim ? .339 : .231,tint,23,19)
    m.lathe([[.055,.163,.167],[h,.173,.169],[h+.041,.132,.127],[h+.056,0,0]],tint,25)
    m.lathe([[.104,.175,.174],[.133,.176,.173]],leather)
    m.oval([0,.134,.172],.029,.035,.017,gold,89)
    if(brim || id==='dragoon') for(let i=0;i<6;i++) {
      const plume:Point=[-.149,.112,-.007]
      m.rod(plume,add(plume,[-.134-.032*sin(phase),.163+.043*i,-.263+.038*i]),.046,.009,linen,15,7,'fur')
    }
  } else if(guard) {
    m.oval([0,.077,0],.156,.146,.168,metal,122,16)
    m.lathe([[.039,.176,.193],[.052,.172,.181],[.083,.165,.177],[.095,.164,.174]],metal,98)
    m.lathe([[.044,.177,.194],[.058,.175,.189]],gold,102)
    m.rod([0,.063,.17],[0,-.057,.196],.023,.012,metal,99)
    for(const s of hands) {
      m.rod([s*.133,.047,.061],[s*.095,-.127,.106],.044,.032,metal,87)
      m.oval([s*.13,.047,.104],.019,.021,.025,gold,106,6)
      if(m.detailed) {
        m.rod([s*.117,.026,.124],[s*.087,-.121,.139],.009,.006,gold,103)
        for(let i=0;i<8;i++) m.oval([.168*sin(s*i*.4),.077,.177*cos(i*.4)],.008,.009,.008,gold,98,6)
      }
    }
    if(era>=2) {
      m.oval([0,-.04,.086],.141,.106,.111,metal,120)
      m.oval([0,.005,.13],.144,.021,.077,shadow)
      for(let j=-3;j<=3;j++) m.rod([j*.031,.016,.208-.003*j*j],[j*.03,-.101,.186-.003*j*j],.006,.006,steel)
    } else if(style==='tile' || style==='timber') {
      m.rod([0,.103,0],[0,.292,0],.183,.033,metal,74)
      m.oval([0,.29,0],.035,.051,.035,gold,91)
    } else {
      const crest=(u:number,v:number):Point=>{
        const a=u*2.52-.82,r=.195+.159*v
        return [.018*v*sin(phase),.027+r*cos(a),-.023-r*sin(a)]
      }
      for(const s of hands) m.surface(m.detailed ? 50 : 14,4,(u,v)=>
        add(crest(u,v),[s*(.026+.017*v+.005*sin(149*u)),0,0]),coat,19,false,'fur')
      if(m.detailed) for(let j=0;j<=36;j++) {
        const p=crest(j/36,0),q=crest(j/36,1+.06*sin(j*4))
        m.rod(p,q,.032,.037,j%3===0 ? 0x76171a : coat,19,5,'fur')
      }
      m.rod([0,.178,-.159],[0,.207,.101],.032,.028,gold,86)
    }
  } else if(hat) {
    const straw=era>=3 ? gold : 0xcb913e
    const weave=(u:number,v:number):Point=>{
      const a=u*tau,r=.354-v*.203
      return [r*sin(a),.062+v*.083+.081*cos(a)+.008*sin(6*a),r*cos(a)]
    }
    m.surface(m.detailed ? 54 : 24,7,weave,straw,16,true,'straw')
    for(const seam of [0,.16,.29]) m.surface(32,1,(u,v)=>add(weave(u,seam+v*.037),[0,.004,0]),0x995622,4,true)
    m.lathe([[.062,.168,.168],[.206,.174,.174],[.267,.134,.134],
      [style==='tile' ? .371 : .291,.001,.001]],straw,18)
    m.lathe([[.153,.182,.182],[.196,.178,.178]],leather)
  } else if(scout && style!=='adobe' && !mounted) {
    const hood=(u:number,v:number):Point=>{
      const a=1.07+u*(tau-2.14),r=.184-.01*v+.023*cos(v*5)+.011*sin(21*u+9*v)
      return [r*sin(a),-.264+v*.425,.222*cos(a)-.085*(1-v)+v*.075]
    }
    m.surface(26,12,hood,coat)
    m.oval([0,.099,-.039],.178,.154,.21,coat)
    for(const s of hands) {
      m.rod([s*.148,.115,.126],[0,.133,.206],.042,.029,coat)
      m.rod([s*.148,.115,.126],[s*.164,-.21,.062],.029,.035,0x293324)
    }
  } else {
    const wrap=mounted ? 0x193665 : linen
    m.oval([0,.097,0],.18,.134,.183,wrap)
    for(let i=0;i<5;i++) m.surface(30,4,(u,v)=>{
      const a=u*tau,r=.187-.006*i+.009*sin(v*3.14)
      return [r*sin(a),.051+.024*i+.041*v+.029*sin(a+i*.76),r*cos(a)]
    },i===0 ? coat : wrap,10,true)
    m.rod([-.134,.093,-.061],[-.18,-.376,-.068],.068,.108,wrap)
  }
}

function shield(m:Mesh,coat:number,metal:number,symbol:number) {
  m.oval([0,0,0],.384,.398,.087,metal,99,16)
  m.oval([0,0,.03],.358,.371,.078,0x71442b,78,16)
  m.oval([0,0,.061],.306,.321,.064,bronze,98,16)
  m.oval([0,0,.075],.284,.297,.056,0x614027,69,14)
  m.oval([0,0,.096],.137,.145,.05,coat,24,12)
  m.oval([0,0,.123],.092,.096,.061,gold,126,12)
  for(let i=0;i<16;i++) {
    const t=i*tau/16
    m.oval([sin(t)*.325,cos(t)*.339,.068],.015,.015,.013,gold,102,5)
    if(m.textured) {
      // Alternating long and short embossed rays around the central boss.
      const tip=.267-.063*(i%2)
      const raised=(u:number,v:number):Point=>{
        const a=t+(u-.5)*.37*(1-v),r=.114+(tip-.114)*v
        return [r*sin(a),r*cos(a)*1.034,.137-r*r*.539+.015*sin(u*3.14)]
      }
      m.surface(4,4,raised,i%2 ? symbol : gold,96)
      const corner:Point=[.329*sin(t+.196),.342*cos(t+.196),.065]
      for(const s of hands) m.rod(corner,[.301*sin(t+.196+s*.09),.315*cos(t+.196+s*.09),.077],.005,.004,bronze,75,5)
    }
  }
}

function fist(m:Mesh,p:Point,side:number,glove:boolean,grip:boolean) {
  const color=glove ? leather : skin
  const shade=glove ? dark : 0xb5704b
  m.oval(p,.048,.067,.053,color,13)
  if(!m.detailed) return
  for(let i=0;i<4;i++) {
    const y=.038-i*.025
    const base=add(p,[side*.027,y,.032])
    const knuckle=add(p,[side*.019,y,.065-.003*i])
    const tip=add(p,[-side*.033,y-(grip ? 0 : .021),grip ? .062 : .026])
    m.rod(base,knuckle,.016,.014,color,12)
    m.oval(knuckle,.016,.014,.015,color,13,6)
    m.rod(knuckle,tip,.014,.011,color,12)
    m.oval(tip,.012,.011,.014,shade,11,6)
  }
  m.rod(add(p,[-side*.019,.048,-.032]),add(p,[-side*.049,.013,.054]),.031,.018,color,12)
}

// Extend the fingers above the eyes when shielding a gaze from the sun.
function visorHand(m:Mesh,at:Point,side:number,yaw:number,glove:boolean) {
  const tint=glove ? leather : skin
  m.group(at,yaw,1,()=>{
    m.oval([0,0,0],.07,.032,.058,tint,15)
    for(let i=0;i<4;i++) {
      const start:Point=[-side*.041,.005,(i-1.5)*.021]
      const end:Point=[-side*(.142-.007*(i-1)**2),-.013,start[2]-.01]
      m.rod(start,end,.014,.009,tint,14,6)
      m.oval(end,.011,.01,.01,tint,11,6)
    }
    m.rod([0,-.013,.028],[-side*.049,-.045,.055],.026,.017,tint,13)
  },-.155)
}

function fieldTool(m:Mesh,p:Point) {
  const end=add(p,[0,-.116,.293]), joint=add(p,[0,.345,-.872])
  m.rod(end,joint,.029,.026,wood,14,9,'timber')
  m.oval(end,.028,.029,.027,bronze,18)
  m.rod(add(joint,[0,-.075,0]),add(joint,[0,.093,0]),.043,.038,0x624536,69)
  m.surface(5,9,(u,v)=>add(joint,[(u-.5)*(.111+.056*v),.092-.423*v,.069*v*v-.011*cos(u*3.14)]),0x55483b,79)
}

function waist(m:Mesh,c:Costume,hip:number,chest:number) {
  const settler=c.kind==='settler',worker=c.kind==='worker'
  const color=settler ? 0x952f24 : leather
  m.lathe([[hip+.054,.223,.201],[hip+.086,.23,.206],[hip+.145,.216,.2]],color,16,settler ? .026 : 0)
  if(settler || worker) {
    // The knotted sash falls away from the torso with the stride.
    const sash=settler ? 0xa82b1d : 0xc0771f
    m.oval([.111,hip+.079,.184],.068,.064,.056,sash)
    for(const s of hands) m.surface(9,10,(u,v)=>[
      .116+s*v*.061+u*.098,.099+hip-v*(.517+s*.067),.213+.027*sin(u*7)+v*.049*sin(c.phase+v*5)
    ],sash)
  } else {
    m.oval([0,hip+.105,.202],.059,.049,.021,gold,92)
    m.oval([0,hip+.105,.218],.039,.028,.013,bronze,74)
  }
  if(m.detailed) {
    for(let i=0;i<15;i++) {
      const t=i*tau/15
      m.oval([.231*sin(t),hip+.104,.206*cos(t)],.01,.01,.009,gold,90,5)
    }
    for(const s of hands) {
      m.oval([s*.214,hip+.043,.117],.078,.088,.063,leather,15)
      m.oval([s*.212,hip+.082,.137],.08,.054,.056,wood,18)
      m.oval([s*.213,hip+.062,.193],.011,.013,.009,bronze,91)
    }
  }
  if(c.kind==='warrior' || settler) return
  const strap=(u:number,v:number):Point=>[
    -.213+.367*v+(.5-u)*(worker ? .17 : .075),
    chest+.113-(chest-hip)*v,
    .153+.071*sin(v*2.7)+.008*sin(12*u+4*v)]
  m.surface(9,12,strap,worker ? 0xb87623 : leather,worker ? 8 : 13)
  m.oval(strap(.49,.39),.035,.037,.016,bronze,82,8)
  if(worker) {
    // Layer the tied length across the front of the skirt.
    m.surface(14,24,(u,v)=>{
      const a=.609-2.27*v
      const r=.262+.072*v+.012*sin(13*u+5*v)
      return [r*sin(a),hip+.102-.302*v-.164*u-.076*sin(v*3.14),r*.881*cos(a)]
    },0xbb7821)
  } else {
    m.surface(4,10,(u,v)=>[.213-.392*v+(.5-u)*.041,chest+.133-(chest-hip)*v,
      .168+.067*sin(v*2.63)],0x502f1d,14)
  }
}

function cape(m:Mesh,c:Costume,chest:number,mounted:boolean,coat:number) {
  const guard=c.kind==='warrior'
  const cloak=(u:number,v:number):Point=>{
    const a=(u-.5)*3.58
    const fold=sin(u*43+v*3+c.phase*.47)+.4*sin(u*68+v*2)
    const wind=v*v*(.071+.073*sin(c.phase+u*5)+(c.moving ? .19 : 0))
    return [sin(a)*(.281+.227*v+.024*fold),
      chest+.124-v*((mounted ? .91 : 1.221)+.097*cos(3*a))+.096*wind,
      -(.194+.041*fold)*cos(a)-v*(mounted ? .612 : .268)-wind]
  }
  const shade=guard ? coat : c.kind==='explorer' ? mounted ? 0x142954 : 0x39402a : 0xcdb78b
  m.surface(m.detailed ? 64 : 21,m.detailed ? 17 : 8,cloak,shade)
  if(!guard && !mounted) for(const s of hands) {
    m.surface(16,6,(u,v)=>{
      const a=u*3.57-.916,r=.165+.242*v+.014*sin(21*u+v*3)
      return [s*r*cos(a),chest+.155-.208*v*v-.041*cos(a*3+v),.722*r*sin(a)]
    },coat)
  }
  if(guard && m.detailed) for(const band of [.913,.969]) m.surface(57,2,(u,v)=>{
    const [x,y,z]=cloak(u,band+.012*v)
    return [x*1.013,y,z-.007]
  },gold,31)
}

// A passenger shares the same head and torso rig, with separate leg poses for
// the saddle. The walk cycle offsets knees, heels and opposite arms by phase.
export function person(m:Mesh,figure:Costume,mounted=false,standard=true) {
  const c=dressed(figure)
  const {kind,style,era,phase:t,moving}=c
  const guard=kind==='warrior', scout=kind==='explorer', worker=kind==='worker'
  const coat=colours[figure.kind] ?? (guard ? dyes[style] : scout ? mounted ? 0x203967 : 0x404a31 : worker ? 0xb67827 : 0x366687)
  const suit=sealed(c)
  const trousers=suit || ['mechanic','engineer','diplomat','leader','migrant','emissary','seed'].includes(figure.kind)
  const metal=figure.kind==='skyguard' ? 0xe9f1f0 : era>=2 || style==='timber' ? steel : 0xb27b43
  const action=posture(t,c.gesture)
  const {brace,sweep,rest,work,lookout}=action
  const stride=moving && !mounted ? .351 : 0
  const bounce=(moving ? .048 : .009)*cos(t*2)
  const hip=.953+bounce-(mounted ? 0 : .162*brace+.069*rest+.086*work)
  const chest=hip+.466+.017*sin(t)-.043*rest
  const fabric=guard ? metal : colours[figure.kind] ?? (scout && !mounted ? 0x504434 : 0xecd2a2)
  const breeches=guard ? dark : scout ? 0x524535 : worker ? 0x825232 : 0x814839
  for(const side of hands) {
    const swing=stride*sin(t)*side
    const lift=moving && !mounted ? .163*Math.max(0,side*cos(t)) : 0
    const upper:Point=[side*.125,hip,.004]
    const width=.148+.085*brace+.035*work
    const foot:Point=mounted ? [side*.556,hip-.641,.062] : [side*width,.097+lift,swing+(.088+.089*brace)*side]
    // A wide planted stance bends the knees, keeping both soles grounded.
    const knee:Point=mounted ? [side*.548,hip-.224,.243] : [
      side*(width+.053*brace),.508+lift*.46+(hip-.953)*.46-.042*side*brace,
      .079+swing*.54+lift*.55+.138*brace+.084*side*brace+.052*work+.078*rest
    ]
    const legs=suit ? metal : guard && mounted ? steel : scout || mounted || trousers ? breeches : skin
    m.rod(upper,knee,.124,.084,legs,guard && mounted ? 61 : 11)
    m.oval(knee,.087,.095,.089,legs)
    const calf=mix(knee,foot,.343)
    const boot=guard ? metal : scout || trousers ? leather : skin
    m.rod(knee,calf,.074,.086,boot,guard ? 78 : 11)
    m.rod(calf,foot,.086,.049,boot,guard ? 71 : 13)
    m.oval(calf,.086,.086,.087,boot,guard ? 74 : 14)
    if(m.detailed && guard) {
      m.rod(add(calf,[0,0,.079]),add(foot,[0,.081,.063]),.009,.004,gold,87,7)
      for(const s of hands) {
        const stud=add(calf,[s*.061,.018,.062])
        m.oval(stud,.012,.014,.013,gold,98,6)
      }
    }
    if(guard || scout) {
      m.rod(mix(knee,foot,.11),mix(knee,foot,.196),.088,.095,guard ? gold : wood,guard ? 83 : 12)
      m.oval(add(knee,[0,0,.057]),.076,.086,.046,guard ? metal : leather,guard ? 91 : 16)
      m.rod(mix(knee,foot,.77),mix(knee,foot,.81),.066,.064,guard ? gold : bronze,56)
    }
    if(m.detailed) for(let j=0;j<4;j++) {
      const f=.61+.097*j
      const r=.079-.006*j
      m.rod(mix(knee,foot,f),mix(knee,foot,f+.046),r,r-.003,guard ? bronze : leather,guard ? 72 : 14)
    }
    m.oval(add(foot,[0,-.019,.032]),.071,.069,.113,leather,12)
    m.oval(add(foot,[0,-.043,.116]),.08,.044,.114,suit ? metal : scout || mounted || trousers ? leather : skin,14)
    m.oval(add(foot,[0,-.072,.071]),.083,.022,.166,dark)
    if(m.detailed) for(let j=0;j<3;j++)
      m.oval(add(foot,[0,-.039,.083+j*.035]),.079,.054-.004*j,.013,guard ? bronze : leather,26)
  }
  if(!mounted && !suit) {
    const length=kind==='settler' || worker ? .548 : .394
    const skirt=(u:number,v:number):Point=>{
      const a=u*tau,r=.201+.113*v+.021*sin(a*10+sin(t)*.32+v)+.009*sin(18*a-v*4)
      return [r*sin(a),hip+.137-length*v+.023*v*sin(5*a+v*4),.73*r*cos(a)+v*stride*sin(2*a)*sin(t)*.55]
    }
    m.surface(m.detailed ? 64 : 24,9,skirt,guard ? coat : scout ? breeches : fabric,6,true)
    if(guard && m.textured) for(let j=0;j<21;j++) {
      m.surface(4,5,(u,v)=>{
        const [x,y,z]=skirt((j+u*.84)/21,.088+.771*v)
        return [x*1.091,y+.017*v*Math.abs(u-.5),z*1.088]
      },j%2 ? leather : 0x803520,18)
      const [x,y,z]=skirt((j+.42)/21,.781)
      m.oval([1.088*x,y,1.103*z],.014,.016,.013,gold,94,5)
    }
    m.surface(m.detailed ? 64 : 24,1,(u,v)=>{
      const [x,y,z]=skirt(u,.915+v*.057)
      return [x*1.021,y,z*1.021]
    },guard ? gold : scout ? wood : 0xc49b65,12,true)
  }
  if(suit) {
    m.oval([0,hip,.014],.235,.163,.189,coat,65)
    for(const s of hands) {
      m.rod([s*.163,hip+.107,-.201],[s*.163,chest+.122,-.201],.119,.141,metal,91)
      m.oval([s*.163,chest+.112,-.201],.141,.088,.141,coat,84)
    }
  } else if(guard || scout || kind==='leader' || kind==='emissary') cape(m,c,chest,mounted,coat)
  // Rotate about the waist. The head leads each scan and the shoulders
  // follow it. The pelvis remains still during a watch or shift of guard.
  const twist=moving ? .129*sin(t) : lookout ? .32*sweep :
    .055*sin(t)+.124*brace-.143*work+(worker ? .077*sin(t*2) : 0)
  const lean=(mounted ? .54 : 1)*(.149*brace+.16*rest+.212*work-.016*cos(t))
  const pose={mounted,standard,hip,chest,stride,coat,metal,fabric,action}
  m.group([0,hip,0],twist,1,()=>m.group([0,-hip,0],0,1,()=>upperBody(m,c,pose)),lean)
}

type Pose = {
  mounted:boolean,standard:boolean,hip:number,chest:number,stride:number,
  coat:number,metal:number,fabric:number,action:ReturnType<typeof posture>
}

function upperBody(m:Mesh,c:Costume,pose:Pose) {
  const {mounted,standard,hip,chest,stride,coat,metal,fabric}=pose
  const {kind,phase:t,moving,heraldry,era}=c
  const guard=kind==='warrior', scout=kind==='explorer', worker=kind==='worker'
  const armLift=(moving ? .069 : .019)*sin(t)
  m.lathe([[hip,.202,.171],[hip+.124,.19,.173],[chest-.107,.225,.182],
    [chest+.018,.269,.183],[chest+.114,.238,.14],[chest+.157,.099,.108]],
    fabric,guard ? 64 : 9,guard ? .009 : .037)
  if(guard) {
    for(const s of hands) {
      for(let i=0;i<3;i++) {
        const h=hip+.177+i*.069
        m.oval([s*(.057+.008*i),h,.158],.065+.006*i,.053,.041,metal,106)
        m.oval([s*(.146+.011*i),h,.112],.057,.05,.046,metal,85)
      }
      m.oval([s*.107,chest-.013,.141],.124,.087,.057,metal,91)
    }
  }
  m.rod([0,chest+.059,0],[0,chest+.3,.018],.088,.071,skin)
  if(!worker) {
    for(let j=0;j<3;j++) m.surface(28,3,(u,v)=>{
      const a=u*tau,r=.15+j*.033+.009*sin(v*3.14)
      return [r*sin(a),chest+.172-.026*j-.039*v-.052*cos(a+.61),.988*r*cos(a)]
    },coat,8,true)
    m.oval([-.144,chest+.114,.148],.04,.04,.019,gold,98,8)
    m.oval([-.144,chest+.114,.164],.024,.024,.009,bronze,81,8)
  }
  waist(m,c,hip,chest)
  if(scout && !mounted && m.detailed) {
    // Hemp coil tied to the belt.
    for(let i=0;i<5;i++) {
      m.surface(26,7,(u,v)=>{
        const a=u*tau,b=v*tau
        return [-.239+.014*sin(b)-.007*i,hip-.041+.142*cos(a)+.008*i,.164+.079*sin(a)+.014*cos(b)]
      },i%2 ? 0x8c5c32 : 0xb98042,11,true,'straw')
    }
    m.rod([-.278,hip+.066,.173],[-.229,hip+.092,.169],.019,.022,leather)
  }
  if((kind==='settler' || scout) && !mounted) {
    m.oval([0,chest-.131,-.251],.271,.279,.205,0x844926,15)
    if(m.detailed) {
      m.oval([0,chest-.107,-.402],.225,.112,.066,leather,18)
      for(const s of hands) {
        m.rod([s*.134,chest+.012,-.413],[s*.134,chest-.274,-.413],.024,.021,dark,14)
        m.oval([s*.134,chest-.173,-.438],.036,.032,.018,bronze,82)
      }
    }
    m.rod([-.331,chest+.075,-.255],[.331,chest+.075,-.255],.117,.117,linen)
    for(const s of hands) {
      m.oval([s*.331,chest+.075,-.255],.022,.119,.122,0xb9925e)
      m.rod([s*.169,chest+.075,-.255],[s*.217,chest+.075,-.255],.128,.128,leather)
    }
  }
  const {brace,sweep,shade,rest,work,lookout}=pose.action
  const watch=lookout ? -.08+.51*sweep : -.19+(moving ? .14 : scout ? .412 : .202)*sin(t+.31)
  const nod=lookout ? -.081+.046*cos(t*2) : .064*cos(t+.43)+.237*rest+.096*work-.072*brace
  m.group([0,chest+.327,.029],watch,.89,()=>face(m,c,metal,coat,mounted),nod)
  const tending=c.gesture==='work' && c.identity==='worker'
  const satchel=kind==='seed'||kind==='diplomat'||kind==='emissary'||c.identity==='spy'
  const visorSide=mounted || satchel || (guard && !sealed(c)) ? 1 : -1
  const toolAngle=-.668-.805*work
  const grip:Point=[.194,chest-.081-.201*work,.374]
  // Hold the lower end of the field tool with the same rotation as its mesh.
  const offset=.194*cos(toolAngle)-.077*sin(toolAngle)
  const toolEnd=add(grip,[-offset*sin(.34),-.077*cos(toolAngle)-.194*sin(toolAngle),-offset*cos(.34)])
  for(const side of hands) {
    const shoulder:Point=[side*.246,chest+.026,0]
    const carrying=worker && side===1
    const hold=side===1 && !sealed(c) && (scout || guard || kind==='leader' || kind==='emissary')
    const shading=side===visorSide ? shade : 0
    const staff:Point=[.421,chest-.121+armLift+.127*brace,.256+.093*brace]
    const hand:Point=mounted ? [side*.195,chest-.228,.383] :
      tending ? side===1 ? grip : toolEnd :
      carrying ? [.346,chest+.017+.064*sin(t)-.162*rest,.277] :
      hold ? staff :
      side===-1 && guard ? [-.328+.21*brace,chest-.258+armLift+.29*brace-.082*shade,.298+.118*brace] :
      brace ? [side*.21,chest-.431+.427*brace,.186+.168*brace] :
      kind==='settler' && standard ? [side*.363,chest-.507+.039*sin(t),.131] :
      [side*.363,chest-.542+armLift,.131-stride*sin(t)*side]
    let wrist=hand
    if(shading) {
      // Keep the palm over the temple while the head rotates. Swing the arm
      // forward in transit to clear the body and the rim of the pack.
      const z=worker ? .338 : sealed(c) ? .288 : .242
      const brow:Point=[side*.104*cos(watch)+z*sin(watch),chest+.366,.029+z*cos(watch)-side*.104*sin(watch)]
      wrist=add(mix(hand,brow,shading),[side*.054*sin(Math.PI*shading),0,.19*sin(Math.PI*shading)])
    }
    const elbow=armJoint(shoulder,wrist,side)
    m.oval(shoulder,.099,.101,.117,fabric,guard ? 105 : 9)
    if(guard) {
      m.oval(add(shoulder,[side*.027,.026,0]),.119,.099,.132,metal,78)
      m.oval(add(shoulder,[side*.027,.006,0]),.123,.018,.136,gold,87)
    }
    const arm=(guard && !mounted && !sealed(c)) || kind==='settler' ? skin : fabric
    m.rod(shoulder,elbow,.102,.069,arm,guard && mounted ? 74 : 10)
    if(arm!==skin) m.rod(mix(shoulder,elbow,.67),mix(shoulder,elbow,.81),.102,.089,guard ? gold : fabric,guard ? 76 : 11)
    if(m.detailed && arm===fabric) for(let j=0;j<3;j++) {
      const a=.21+j*.143
      m.rod(mix(shoulder,elbow,a),mix(shoulder,elbow,a+.086),.102-.005*j,.096-.005*j,arm,guard ? 73 : 9)
    }
    m.oval(elbow,.074,.09,.078,guard && mounted ? steel : skin)
    const bracer=guard ? mounted || sealed(c) ? metal : bronze : scout ? leather : skin
    const forearm=mix(elbow,wrist,.31)
    m.rod(elbow,forearm,.069,.074,bracer,guard ? 79 : 12)
    m.rod(forearm,wrist,.074,.043,bracer,guard ? 78 : 12)
    if(m.detailed && (guard || scout)) {
      for(let j=0;j<3;j++) {
        const f=.24+j*.162,r=.08-.008*j
        m.rod(mix(elbow,wrist,f),mix(elbow,wrist,f+.036),r,r-.002,guard ? gold : wood,guard ? 81 : 18)
      }
    }
    m.rod(mix(elbow,wrist,.697),mix(elbow,wrist,.809),.061,.058,guard ? gold : leather,guard ? 87 : 14)
    if(shading>.72) visorHand(m,wrist,side,watch,sealed(c))
    else fist(m,wrist,side,guard && (mounted || sealed(c)),hold || carrying || mounted || tending)
    if(side===-1 && guard && !mounted) m.group(add(wrist,[-.026,0,.081]),-.58+.434*brace,1,()=>{
      if(c.identity==='legion') {
        const face=(u:number,v:number):Point=>[(u-.5)*.622,(v-.5)*.912,.144*sin(u*Math.PI)]
        m.surface(16,3,face,coat,39)
        for(const f of [.019,.95]) {
          m.surface(18,1,(u,v)=>add(face(u,f+.029*v),[0,0,.01]),gold,89)
          m.surface(2,2,(u,v)=>add(face(f+.03*u,v),[0,0,.01]),gold,89)
        }
        m.oval([0,0,.139],.112,.117,.086,gold,98)
      } else if(!sealed(c)) {
        m.group([0,0,0],0,c.identity==='phalanx' ? 1.22 : 1,()=>shield(m,coat,metal,heraldry))
      }
    })
    if(carrying) {
      if(tending) m.group(wrist,Math.PI+.34,1,()=>fieldTool(m,[0,0,0]),toolAngle)
      else if(c.identity==='worker') m.group(wrist,0,1,()=>fieldTool(m,[0,0,0]),.107*sin(t-.45))
      else m.rod(add(wrist,[0,-.344,0]),add(wrist,[0,.349,0]),.054,.064,c.identity==='engineer' ? linen : steel,62)
    }
    if(side===-1 && !mounted && satchel) {
      const at=add(wrist,[0,-.171,0])
      m.oval(at,.129,.19,.231,kind==='seed' ? 0x3a9d77 : leather,23)
      m.oval(add(at,[-.117,.021,0]),.021,.044,.049,gold,91)
    }
    if(hold && !mounted) {
      if(c.identity==='archer' || c.identity==='hunter') {
        const point=(u:number):Point=>add(hand,[.07*sin(3*u),u*.759,-.446*u*u])
        for(let i=-8;i<8;i++) m.rod(point(i/8),point((i+1)/8),.025,.024,wood,14,7,'timber')
        m.rod(point(-1),point(1),.005,.005,linen)
        continue
      }
      if(c.identity && ['spy','marine','partisan','paratrooper','rifleman'].includes(c.identity)) {
        if(shading<=.72) m.oval(wrist,.071,.074,.081,leather)
        continue
      }
      // Leave the staff planted while the hand shields the eyes.
      const sway=sin(t)*stride*.43
      const top:Point=[hand[0]+.047,guard || kind==='leader' || kind==='emissary' ? 2.26 : 2.166,hand[2]+sway]
      m.rod([hand[0]-.042,.026,hand[2]-sway],top,.021,.017,wood,16,9,'timber')
      m.rod(add(top,[0,-.062,0]),top,.03,.031,gold,91)
      m.oval(top,.031,.023,.031,bronze,83,8)
      if(standard && (guard && era>=1 || kind==='leader' || kind==='emissary')) {
        m.group(top,-1.319,1,()=>pennant(m,[0,0,0],.728,.259,t,heraldry))
      }
      if(scout) {
        m.rod(add(top,[0,-.181,0]),top,.031,.034,leather)
        m.oval(top,.052,.054,.052,gold,107)
      }
    }
  }
}
