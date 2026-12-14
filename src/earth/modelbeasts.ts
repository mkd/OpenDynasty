// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { posture } from './modelpose.ts'
import { Mesh, add, mix, tau, type Point } from './modelmesh.ts'
import { bronze, dark, gold, leather, linen, pennant, person, type Costume } from './people.ts'
import { glass, iron, medallion, panel, sides } from './modelparts.ts'

const {sin,cos,max}=Math

function chain(m:Mesh,p:Point[],width:number[],color:number,gloss=10) {
  for(let i=1;i<p.length;i++) {
    const r=width[i]
    m.rod(p[i-1],p[i],width[i-1],r,color,gloss,11)
    if(i<p.length-1) m.oval(p[i],r,r,r,color,gloss,10)
  }
}

function eyes(m:Mesh,point:Point,size:number) {
  for(const s of sides) {
    const p:Point=[s*point[0],point[1],point[2]]
    m.oval(p,size*.81,size,size*1.14,0x331d17,69)
    m.oval(add(p,[s*.5*size,.29*size,.517*size]),size*.32,size*.33,size*.32,linen,88,7)
  }
}

export function elephant(m:Mesh,c:Costume,lead:boolean) {
  const hide=0x8e8074,fold=0x63554b,trim=0xa23d25,t=c.phase
  const y=1.135+.033*cos(2*t)
  for(const s of sides) for(const end of sides) {
    const a=t+(s<0 ? Math.PI : 0)+(end<0 ? 1.422 : 0)
    const lift=c.moving ? .163*max(0,cos(a)) : 0
    const step=c.moving ? .275*sin(a) : .064*s
    const hip:Point=[s*.297,y,end*.508]
    const knee:Point=[s*.339,.564+lift*.42,end*.531+.062+step*.38]
    const foot:Point=[s*.364,.135+lift,end*.577+step]
    m.oval(hip,.234,.442,.344,hide,12,14,'hide')
    chain(m,[hip,knee,foot],[.226,.164,.151],hide)
    m.oval(foot,.189,.159,.217,hide,11,12,'hide')
    for(let i=-1;i<=1;i++) m.oval(add(foot,[i*.09,-.071,.166-i*i*.021]),.052,.058,.043,0xbaa489)
    if(m.detailed) for(let j=1;j<=6;j++) {
      const p=mix(knee,foot,j*.138)
      m.oval(p,.171-.002*j,.016,.17-.002*j,0x76675c,12)
    }
  }
  m.oval([0,y,0],.583,.618,.992,hide,11,23,'hide')
  m.oval([0,y+.153,.573],.521,.554,.528,hide,12,20,'hide')
  chain(m,[[0,y+.173,-.899],[.072*sin(t),y-.451,-1.067],[.191*sin(t),.322,-1.153]],
    [.056,.025,.054],fold)
  const head=y+.292+.033*sin(t)
  m.oval([0,head,.965],.427,.456,.434,hide,12,21,'hide')
  for(const s of sides) {
    const ear=(u:number,v:number):Point=>{
      const a=u*tau
      return [s*(.426+.358*v*cos(a)),head-.047+.412*v*sin(a)-.11*v*v,
        .814+.11*v*sin(a)+.11*v*v*cos(2*a)+.071*sin(t+a)-.093*cos(a)*v]
    }
    m.surface(32,9,ear,0x8b7569,13,true,'hide')
    if(m.detailed) for(let i=0;i<16;i++) {
      const f=i/16
      m.rod(ear(f,.302),ear(f,.898),.012,.003,0x796457,11)
    }
    const root:Point=[s*.222,head-.169,1.204]
    chain(m,[root,add(root,[s*.072,-.256,.141]),add(root,[s*.132,-.316,.371]),
      add(root,[s*.169,-.185,.599])],[.086,.066,.044,.002],linen,23)
    m.oval(add(root,[s*.018,-.083,.062]),.093,.059,.093,gold,87)
    m.rod([0,head+.351,1.228],[s*.333,head+.113,1.193],.046,.042,trim,19)
    m.oval([s*.341,head+.094,1.209],.043,.056,.049,gold,86)
  }
  eyes(m,[.292,head+.017,1.273],.041)
  const trunk=(u:number):Point=>[.115*sin(t+u*3)*u,head+.089-1.357*u+.343*u**7,
    1.249+.237*sin(u*3.2)+.443*u**4+.096*u*sin(t)]
  m.surface(m.detailed ? 27 : 14,m.detailed ? 76 : 23,(u,v)=>{
    const a=u*tau,r=.179-.116*v+.008*sin(138*v)
    return add(trunk(v),[r*cos(a),r*sin(a)*(.34-1.3*v**5),r*sin(a)*(1-v**6)])
  },hide,9,true,'hide')
  m.oval(trunk(1),.065,.044,.062,fold)
  // The embroidered cloth drapes over the hips, with a weighted gold hem.
  for(const s of sides) {
    const cloth=(u:number,v:number):Point=>[s*(.062+.551*sin(v*1.78)+.013*sin(23*u+t)),
      y+.687-.921*v*v+.016*sin(u*16),.582-1.281*u-.038*v*sin(t)]
    m.surface(19,13,cloth,trim)
    for(const f of [.873,.966]) m.surface(21,1,(u,v)=>add(cloth(u,f+.028*v),[s*.013,0,0]),gold,62)
    medallion(m,add(cloth(.512,.697),[s*.026,0,0]),.156,c.heraldry)
    if(m.detailed) for(let i=0;i<12;i++) {
      const hem=cloth((i+.5)/12,1)
      m.rod(hem,add(hem,[0,-.116,.034*sin(t+i)]),.012,.021,i%2 ? gold : trim)
    }
  }
  panel(m,[0,y+.608,0],.801,.163,.829,leather,15)
  m.group([0,y+.125,-.019],-.17,.597,()=>person(m,c,true))
  if(lead) {
    const top:Point=[-.267,y+1.47,-.391]
    m.rod([-.267,y+.591,-.391],top,.026,.021,bronze)
    m.group(top,-1.355,1,()=>pennant(m,[0,0,0],.755,.293,t,c.heraldry))
  }
}

// Bioengineered scouts. A common quadruped gait supports both the low shell
// and the long-necked silhouette of the larger highland species.
export function beast(m:Mesh,c:Costume) {
  const id:string=c.kind,t=c.phase
  const shell=id==='shell',hound=id==='hound',drake=id==='basalt'||id==='drake'
  const reptile=id==='runner'||id==='titan'||drake
  const hide=shell ? 0x717348 : hound ? 0x766c62 : id==='basalt' ? 0x353942 :
    drake ? 0x287761 : reptile ? 0x588479 : 0xad6934
  const {brace,sweep,rest,shade}=posture(t,c.gesture)
  const y=(shell ? .631 : 1.013)+.036*cos(2*t)-.118*brace-.135*rest
  for(const s of sides) for(const d of sides) {
    const a=t+(s*d<0 ? Math.PI : 0)
    const stride=c.moving ? .224*sin(a) : .078*s
    const lift=c.moving ? .151*max(0,cos(a)) : 0
    const foot:Point=[s*(shell ? .548 : .32),.112+lift,.595*d+stride]
    const hip:Point=[s*.326,y,d*.46]
    const knee:Point=[s*(shell ? .593 : .373),.472*y+lift*.41,d*.592+.067+stride*.549]
    chain(m,[hip,knee,foot],[.216,.123,.099],hide)
    m.oval(foot,.148,.106,.183,iron,25)
    for(let j=-1;j<2;j++) m.oval(add(foot,[j*.067,-.051,.109]),.027,.031,.072,linen)
  }
  m.oval([0,y,0],hound ? .378 : .509,.409,.924,hide,11,18,hound ? 'fur' : 'hide')
  const h:Point=[.031*sin(t)+.191*sweep,y+(shell ? .09 : reptile ? .593 : .441)+.069*sin(t)+.164*shade-.184*rest,1.094]
  chain(m,[[0,y,.404],mix([0,y+.226,.293],h,.544),h],[.331,.21,.177],hide)
  // Keep the muzzle, eyes and ears together when a scout turns its head.
  m.group(h,.38*sweep,1,()=>{
    m.oval([0,0,0],.232,.207,.28,hide,12,16,'hide')
    m.oval([0,-.081,.213],.172,.119,.201,reptile ? 0x436358 : 0x493729)
    if(hound) m.oval([0,-.04,.384],.105,.078,.079,dark,68)
    eyes(m,[.219,.037,.09],.051)
    for(const s of sides) {
      const tip:Point=[s*.141,.11,-.086]
      if(hound) m.rod(tip,add(tip,[s*.06,.264,-.079]),.088,.003,hide,14,9,'fur')
      else chain(m,[tip,add(tip,[s*.091,.137,-.09]),add(tip,[s*.139,.193,-.263])],[.056,.047,.003],gold,57)
      if(reptile && id!=='runner') m.rod([s*.173,.083,.061],[s*.216,.449,.307],.072,.005,linen,36)
    }
  },.213*rest-.135*shade)
  const tail:Point=[.323*sin(t),y-.13,-1.342]
  chain(m,[[0,y,-.429],[0,y,-.856],tail,add(tail,[.17*sin(t),.207,-.138])],[.287,.195,.063,.024],hide)
  if(hound) {
    m.rod([0,y,-.823],tail,.168,.117,hide,14,12,'fur')
    m.rod(tail,add(tail,[.17*sin(t),.264,-.138]),.118,.017,linen,12,10,'fur')
    for(let i=0;i<16;i++) {
      const a=i*tau/16
      m.rod([.286*sin(a),y+.23+.242*cos(a),.789],
        [.468*sin(a),y+.028+.358*cos(a),.473],.118,.026,i%2 ? hide : 0xa39a88,13,9,'fur')
    }
  } else if(shell) {
    m.oval([0,y+.217,0],.703,.584,.944,0x383c31,17,24)
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const x=i*.251,z=(j+.26*(i%2))*.322,d=x*x/.48+z*z/.881
      if(d<1) m.oval([x,y+.211+.576*Math.sqrt(1-d),z],.181,.119,.201,(i+j)%2 ? 0xad863d : 0x94763a,56)
    }
  } else if(id==='titan' || drake) {
    for(let i=-2;i<=2;i++) {
      const p:Point=[0,y+.183-.027*i*i,i*.267]
      m.oval(p,id==='basalt' ? .648 : .591,.351,.231,drake ? i%2 ? hide : id==='drake' ? 0x50a687 : 0x24212a : i%2 ? iron : bronze,77,13)
      m.rod(add(p,[0,.262,0]),add(p,[0,.511,-.119]),.097,.009,gold,87)
    }
    for(const s of sides) {
      if(drake) {
        const wing=(u:number,v:number):Point=>{
          const web=Math.abs(sin(3*Math.PI*u))
          return [s*(.29+(.475+.129*cos(t))*(v-.143*web*v*v)),
            y+.369+v*(.803-.571*u-.124*web)+.069*v*sin(t),.302-u*(.62+.622*v)-.361*v]
        }
        m.surface(36,8,wing,id==='basalt' ? 0x594248 : 0x3e986e,26)
        for(let j=0;j<=3;j++) {
          const tip=wing(j/3,1)
          m.rod(wing(j/3,0),tip,.041,.016,hide,23)
          m.oval(tip,.023,.023,.028,gold,81)
        }
      }
    }
  } else if(reptile) {
    for(let i=-4;i<=4;i++) {
      const p:Point=[0,y+.397-.011*i*i,i*.19]
      m.rod(p,add(p,[0,.361-.012*i*i,-.126]),.138,.004,0xc17b38,25)
    }
  } else for(const s of sides) {
    panel(m,[s*.453,y+.221,0],.352,.477,.757,leather,16)
    m.rod([s*.478,y+.532,-.38],[s*.478,y+.532,.38],.113,.113,linen)
    for(const z of [-.29,.29]) m.rod([s*.633,y+.453,z],[s*.633,y-.026,z],.027,.024,gold)
  }
  for(const s of sides) {
    const side=hound ? .312 : shell ? .679 : id==='runner' ? .428 : .591
    medallion(m,[s*side,y+.206,0],.166,c.heraldry)
    m.oval([s*(side+.052),y+.206,0],.038,.057,.058,glass,116)
  }
}
