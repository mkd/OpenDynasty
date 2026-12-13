// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import type { Style } from './content.ts'
import type { Kind } from './types.ts'
import { Mesh, add, mix, tau, type Point } from './modelmesh.ts'

export type Costume = {
  kind: Kind, style: Style, era: number, heraldry: number
  phase: number, moving: boolean
}

export const gold=0xe6ae52, bronze=0xad6e36, steel=0x9ca9aa, linen=0xffebc4
export const wood=0x87512a, dark=0x33211e, leather=0x633522
const skin=0xd89163, hair=0x302021, shadow=0x241d21
const {sin,cos} = Math
const hands = [-1,1]
const dyes = {stone:0xab3021, tile:0xa33427, timber:0x235362, adobe:0x164558, step:0x177866}

export function pennant(m:Mesh,at:Point,width:number,h:number,t:number,color:number) {
  function flag(u:number,v:number):Point {
    const wave=sin(u*7-t*2)
    return add(at,[-u*width, -v*h + u*(wave*.05-.05+v*h*.28), u*.12*wave])
  }
  m.surface(10,4,flag,color)
  for(const border of [.04,.87]) m.surface(10,1,(u,v)=>flag(u,v*.055+border),linen)
  m.oval(add(at,[0,.06,0]),.043,.065,.043,gold,95,6)
}

function face(m:Mesh,c:Costume,metal:number,coat:number) {
  const {kind,style,phase,era}=c
  const hat=kind==='worker', guard=kind==='warrior', scout=kind==='explorer'
  m.oval([0,.046,0],.136,.178,.14,hair)
  m.oval([0,0,.03],.119,.148,.133,skin)
  m.oval([0,-.061,.066],.098,.097,.097,skin)
  m.rod([0,.019,.152],[0,-.036,.191],.017,.022,skin)
  m.oval([0,-.041,.182],.026,.018,.024,skin)
  m.oval([0,-.083,.16],.037,.008,.01,0x793f2f)
  if(guard && era<2 || scout) {
    m.oval([0,-.11,.1],.104,.081,.071,hair)
    for(let i=-2;i<=2;i++) m.rod([i*.04,-.042,.157-.01*i*i],[i*.02,-.209+.016*i*i,.12],.025,.006,hair)
    m.oval([0,-.074,.167],.036,.008,.008,leather)
  }
  for(const side of hands) {
    m.oval([side*.119,-.013,.018],.022,.03,.021,skin,6,6)
    m.oval([side*.054,.008,.152],.037,.012,.008,shadow,0,6)
    m.rod([side*.022,.022,.158],[side*.091,.033,.125],.013,.012,hair)
    m.oval([side*.069,-.021,.117],.041,.022,.029,skin)
  }
  if(guard) {
    m.oval([0,.073,0],.165,.156,.168,metal,122,12)
    m.oval([0,.055,0],.179,.035,.203,gold,84)
    m.rod([0,.063,.17],[0,-.057,.185],.025,.016,metal,99)
    for(const s of hands) {
      m.rod([s*.143,.047,.061],[s*.107,-.127,.106],.048,.033,metal,87)
      m.oval([s*.13,.047,.104],.019,.021,.025,gold,106,6)
    }
    if(era===2) {
      m.oval([0,-.04,.086],.141,.106,.111,metal,120)
      m.oval([0,.005,.13],.144,.021,.077,shadow)
      for(let j=-2;j<=2;j++) m.rod([j*.031,.016,.208],[j*.03,-.101,.186],.006,.006,steel)
    }
    if(style==='tile' || style==='timber') {
      m.rod([0,.103,0],[0,.292,0],.209,.033,metal,74)
      m.oval([0,.29,0],.035,.051,.035,gold,91)
    } else {
      m.surface(8,10,(u,v)=>{
        const h=sin(v*3.14)
        return [.058*sin(u*tau),.2+.102*h-.159*v*v+.05*cos(u*tau),.102-v*.48+.035*sin(phase)*v]
      },coat,23,true)
      m.rod([0,.215,-.1],[0,.246,.07],.029,.026,gold,56)
    }
  } else if(hat) {
    const straw=era>=3 ? gold : 0xe9b560
    const weave=(u:number,v:number):Point=>{
      const a=u*tau, r=.364-v*.203
      return [r*sin(a),.069+v*.083+.046*cos(a)+.008*sin(6*a),r*cos(a)]
    }
    m.surface(24,5,weave,straw,16,true)
    for(const seam of [0,.16,.29]) m.surface(24,1,(u,v)=>add(weave(u,seam+v*.049),[0,.004,0]),0xba7c39,4,true)
    m.lathe([[.09,.189,.189],[.207,.168,.168],[.246,.147,.147],
      [style==='tile' ? .371 : .264,.001,.001]],straw,18)
    m.lathe([[.174,.187,.187],[.214,.172,.172]],coat)
  } else if(scout && style!=='adobe') {
    // Open hood swept behind the face.
    m.surface(13,8,(u,v)=>{
      const a=1.03+u*4.22
      return [.216*sin(a)*(1-.26*v), -.28+v*.45, .239*cos(a)-.064*(1-v)+v*.085]
    },coat)
    m.oval([0,.116,-.024],.173,.151,.22,coat)
    for(const side of hands) {
      m.rod([side*.166,.086,.131],[0,.114,.219],.037,.028,coat)
      m.rod([side*.166,.086,.131],[side*.178,-.214,.062],.029,.035,0x1d3f32)
    }
  } else {
    m.oval([0,.097,0],.184,.134,.192,linen)
    for(let i=0;i<3;i++) {
      m.oval([0,.057+.045*i,.033*i],.193-.021*i,.049,.186-.014*i,i===1 ? coat : linen)
    }
    m.rod([-.134,.093,-.061],[-.18,-.376,-.068],.068,.108,linen)
  }
}

function shield(m:Mesh,coat:number,metal:number,symbol:number) {
  m.oval([0,0,0],.409,.42,.089,metal,101,16)
  m.oval([0,0,.038],.377,.388,.079,coat,24,16)
  m.oval([0,0,.08],.228,.23,.056,symbol,32,12)
  m.oval([0,0,.102],.195,.199,.051,coat,24,12)
  m.oval([0,0,.123],.113,.114,.081,gold,126,12)
  for(let i=0;i<12;i++) {
    const t=i*tau/12
    m.oval([sin(t)*.325,cos(t)*.339,.08],.021,.021,.016,gold,102,5)
  }
}

function harvest(m:Mesh,hand:Point) {
  for(let i=-4;i<=4;i++) {
    const foot=add(hand,[-.04*i,-.32,-.07])
    const tip=add(hand,[.056*i,.53+.084*cos(4*i),.08*sin(i)])
    m.rod(foot,tip,.024,.02,0xc58a31,8,5)
    m.rod(mix(foot,tip,.75),tip,.047,.013,0xffcb53,29,6)
  }
  m.oval(hand,.135,.049,.094,leather)
}

// A passenger shares the same head and torso rig, with separate leg poses for
// the saddle. The walk cycle offsets knees, heels and opposite arms by phase.
export function person(m:Mesh,c:Costume,mounted=false,standard=true) {
  const {kind,style,era,phase:t,moving,heraldry}=c
  const guard=kind==='warrior', scout=kind==='explorer', worker=kind==='worker'
  const coat=guard ? dyes[style] : scout ? 0x315e50 : worker ? 0x8e3b26 : 0x276682
  const metal=era>=2 || style==='timber' ? steel : 0xca8b43
  const stride=moving && !mounted ? .31 : .052
  const bounce=(moving ? .048 : .01)*cos(t*2)
  const hip=.953+bounce
  const chest=hip+.466+.017*sin(t)
  const fabric=guard ? metal : worker ? linen : coat
  const breeches=guard ? dark : scout ? 0x524535 : worker ? 0x825232 : 0x814839
  const armLift=.052*sin(t)
  for(const side of hands) {
    const swing=stride*sin(t)*side
    const lift=moving ? .163*Math.max(0,side*cos(t)) : 0
    const upper:Point=[side*.125,hip,.004]
    const knee:Point=mounted ? [side*.548,hip-.224,.243] : [side*.166,.508+lift*.46,.073+swing*.54]
    const foot:Point=mounted ? [side*.556,hip-.641,.062] : [side*.195,.097+lift,swing]
    m.rod(upper,knee,.132,.096,breeches)
    m.oval(knee,.097,.109,.106,breeches)
    m.rod(knee,foot,.094,.069,guard && era===2 ? steel : leather,guard ? 56 : 11)
    m.rod(mix(knee,foot,.12),mix(knee,foot,.2),.107,.11,guard ? gold : wood)
    if(guard || scout) {
      m.oval(add(knee,[0,0,.074]),.092,.1,.047,guard ? metal : leather,44)
      m.rod(mix(knee,foot,.71),mix(knee,foot,.77),.08,.079,bronze)
    }
    m.oval(add(foot,[0,-.016,.043]),.099,.089,.155,dark)
    m.oval(add(foot,[0,-.061,.05]),.098,.034,.153,leather)
  }
  if(!mounted) {
    const length=kind==='settler' ? .609 : .318
    const skirt=(u:number,v:number):Point=>{
      const a=u*tau,r=.214+.139*v+.02*sin(a*8+sin(t)*.32)
      return [r*sin(a),hip+.137-length*v,.73*r*cos(a)+v*stride*sin(2*a)*sin(t)*.55]
    }
    m.surface(24,5,skirt,guard ? coat : worker ? breeches : fabric,6,true)
    m.surface(24,1,(u,v)=>{
      const [x,y,z]=skirt(u,.915+v*.057)
      return [x*1.021,y,z*1.021]
    },guard ? gold : worker ? wood : heraldry,12,true)
  }
  if(guard || scout || kind==='settler') {
    m.surface(17,8,(u,v)=>{
      const a=(u-.5)*3.58
      return [sin(a)*(.316+.137*v),chest+.155-v*(.91+.091*cos(3*a)),
        -(.205+.033*sin(15*u+t))*cos(a)-v*(.238+.09*sin(t+u*4))]
    },guard ? coat : scout ? 0x294838 : 0xdabc87)
  }
  m.lathe([[hip,.221,.199],[hip+.124,.215,.196],[chest-.107,.283,.199],
    [chest+.018,.331,.214],[chest+.114,.299,.165],[chest+.157,.105,.119]],
    fabric,guard ? 64 : 9,guard ? .009 : .037)
  if(guard) {
    for(let i=0;i<3;i++) {
      const h=hip+.138+i*.062
      m.lathe([[h,.266+i*.016,.212],[h+.032,.263+i*.016,.206],[h+.062,.246+i*.016,.191]],metal,92)
    }
    for(const side of hands) m.oval([.127*side,chest-.006,.147],.151,.11,.08,metal,86)
  }
  m.rod([0,chest+.059,0],[0,chest+.302,.011],.103,.091,skin)
  m.oval([0,chest+.144,.01],.261,.078,.232,guard || worker ? coat : heraldry)
  m.oval([-.142,chest+.136,.179],.047,.042,.032,gold,98,6)
  m.rod([0,hip+.051,0],[0,hip+.139,0],.247,.247,leather,18,14)
  m.oval([0,hip+.1,.24],.071,.054,.027,gold,92)
  m.oval([-.232,hip+.041,.155],.086,.092,.064,wood)
  if(!guard) {
    m.rod([-.213,chest+.099,.168],[.168,hip+.11,.204],.035,.037,leather)
    m.oval([-.131,chest-.008,.197],.043,.047,.048,bronze,93)
  }
  if(kind==='settler' || scout) {
    m.oval([0,chest-.131,-.251],.272,.285,.203,wood)
    m.rod([-.331,chest+.075,-.255],[.331,chest+.075,-.255],.117,.117,linen)
    for(const s of hands) {
      m.oval([s*.331,chest+.075,-.255],.022,.119,.122,0xb9925e)
      m.rod([s*.169,chest+.075,-.255],[s*.217,chest+.075,-.255],.128,.128,leather)
    }
  }
  m.group([0,chest+.327,.029],-.09+.25*sin(t),1,()=>face(m,c,metal,coat))
  for(const side of hands) {
    const shoulder:Point=[side*.288,chest+.026,0]
    const elbow:Point=[side*.392,chest-.248,-.038-.296*stride*sin(t)*side]
    const hold=side===1 && (scout || guard)
    const hand:Point=mounted ? [side*.195,chest-.228,.383] :
      hold ? [.449,chest-.113+armLift,.268] :
      side===-1 && (worker || guard) ? [-.328,chest-.258+armLift,.298] :
      kind==='settler' && standard ? [side*.389,chest-.469,.131] :
      [side*.389,chest-.469+armLift,.131-stride*sin(t)*side]
    m.oval(shoulder,.121,.121,.137,fabric,guard ? 105 : 9)
    if(guard) {
      m.oval(add(shoulder,[side*.027,.026,0]),.155,.109,.166,metal,78)
      m.oval(add(shoulder,[side*.027,.006,0]),.161,.031,.17,gold,87)
    }
    m.rod(shoulder,elbow,.121,.078,fabric,guard ? 74 : 10)
    m.rod(mix(shoulder,elbow,.63),mix(shoulder,elbow,.8),.112,.105,guard ? gold : heraldry,35)
    m.oval(elbow,.074,.09,.078,skin)
    m.rod(elbow,hand,.087,.054,guard || scout ? leather : skin)
    m.rod(mix(elbow,hand,.69),mix(elbow,hand,.83),.071,.069,guard ? gold : leather)
    m.oval(hand,.069,.081,.074,guard ? leather : skin)
    if(side===-1 && guard) m.group(add(hand,[-.026,0,.081]),-.58,1,()=>shield(m,coat,metal,heraldry))
    if(side===-1 && worker) harvest(m,hand)
    if(hold && !mounted) {
      const sway=sin(t)*stride*.43
      const top:Point=[hand[0]+.047,guard ? 2.26 : 2.166,hand[2]+sway]
      m.rod([hand[0]-.042,.026,hand[2]-sway],top,.025,.02,wood)
      m.rod(add(top,[0,-.062,0]),top,.03,.031,gold,91)
      if(standard && guard) pennant(m,top,.728,.259,t,heraldry)
      if(scout) {
        m.rod(add(top,[0,-.181,0]),top,.031,.034,leather)
        m.oval(top,.052,.054,.052,gold,107)
      }
    }
  }
}
