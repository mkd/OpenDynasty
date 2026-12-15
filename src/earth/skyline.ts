// SPDX-License-Identifier: AGPL-3.0-only
// Original architectural miniatures by OpenDynasty contributors, CC BY-SA 4.0.
// One hundred units span a hex. Keep the centre line of the high-rise cluster
// free of the standard to the left, the garrison to the right and labels below.
import { cityHouse, stamp } from './atlas.ts'
import type { Style } from './content.ts'
import { ellipse, polygon, type Brush, type Landscape } from './paint.ts'
import { random } from './relief.ts'
import type { City } from './types.ts'
import { drawWard } from './wards.ts'

type Shore=Pick<Landscape,'hasWater'>
const colors:Record<Style,[string,string,string]>={
  timber:['#c98149','#762e23','#e4bf80'],
  stone:['#e7d8b8','#ad4b2b','#dfba83'],
  tile:['#cf4633','#1c464a','#fcc463'],
  adobe:['#f0ca91','#a76d49','#ffc449'],
  step:['#d6b082','#703e2b','#6cc0ab']
}

function line(c:Brush,color:string,width:number,x:number,y:number,u:number,v:number) {
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

// All upper city layers use the same oblique projection and sun direction.
function block(c:Brush,x:number,y:number,w:number,h:number,left:string,right:string,roof:string) {
  const d=w*.5, rise=w*.19
  polygon(c,left,x-d,y-rise,x,y+rise*.33,x,y-h+rise*.33,x-d,y-rise-h)
  polygon(c,right,x+d,y-rise,x,y+rise*.33,x,y-h+rise*.33,x+d,y-rise-h)
  polygon(c,roof,x-d,y-rise-h,x,y-h+rise*.33,x+d,y-rise-h,x,y-rise*2.35-h)
}

function scatter(c:Brush,seed:number,w:number,h:number,color:string) {
  const rand=random(seed)
  for(let i=0;i<32;i++) {
    const a=rand()*Math.PI*2,r=Math.sqrt(rand())
    ellipse(c,Math.sin(a)*r*w,Math.cos(a)*r*h,3+rand()*8,1+rand()*5,color)
  }
}

// Give the first roofs enough room to read as a settlement. Later
// population gains keep expanding within the same perimeter.
export const campScale=(footprint:number)=>footprint*.57+.62

function encampment(c:Brush,city:City,style:Style,scale:number) {
  const [canvas,shade,edge]=colors[style]
  c.save()
  const size=campScale(scale)
  c.scale(size,size)
  scatter(c,city.id,31,17,'#b59266ab')
  scatter(c,city.id+7,27,15,'#3523156c')
  stamp(c,'nature',style==='adobe'?'palm':'pine',-21,0,23,29)
  stamp(c,'nature','oak',20,-1,24,29)
  ellipse(c,0,0,31,16,'#b3905d86')
  // An inherited house at the rear remains the village's old quarter.
  cityHouse(c,style,0,5,0,33)
  cityHouse(c,style,'landmark',4,-3,style==='step'?31:18)
  for(const [x,y,w] of [[-16,6,24],[13,10,19],[-5,14,city.population>=2?15:0]]) {
    if(!w) continue
    c.save();c.translate(x,y);c.scale(w/20,w/20)
    ellipse(c,2,0,13,3,'#201711aa')
    polygon(c,'#472d22',-12,-1,0,-18,11,-1,2,2)
    polygon(c,shade,-1,-17,10,-2,3,1)
    polygon(c,canvas,-11,-1,-1,-17,3,1)
    polygon(c,edge,-11,-1,-1,-17,-5,0)
    for(let i=1;i<5;i++)line(c,'#3818046e',.44,-1,-17,-11+i*4,i%2)
    polygon(c,'#38241c',-4,0,-1,-10,1,1)
    line(c,'#fff1c8',.8,-11,-1,1,-20)
    line(c,'#dbbc88',.8,-3,-19,10,-1)
    c.restore()
  }
  for(let j=0;j<12;j++)ellipse(c,5*Math.cos(j*.53),4+Math.sin(j*.53)*2.5,1.3,.81,j%2?'#76644e':'#d6b895')
  ellipse(c,0,4,4,2,'#492d20')
  polygon(c,'#ff9342',-2,4,0,-2,2,4)
  ellipse(c,0,3,1,1.3,'#fffbd1')
  c.restore()
}

function belfry(c:Brush,style:Style,age:number,scale:number) {
  const [material,roof,gilt]=colors[style]
  c.save()
  c.translate(5,-11*scale);c.scale(scale,scale)
  block(c,0,0,16,23,material,'#644336','#e9c387')
  const rand=random(age*991)
  for(let i=0;i<43;i++) {
    const x=rand()*14-7,y=-Math.abs(x)*.25-2-rand()*19
    line(c,i%3?'#3b1a1638':'#fbdaab6c',.66,x,y,x+1.6,y+.37)
  }
  block(c,0,-13,17,1.5,gilt,'#50362d','#a76f35')
  for(const x of [-6,-3,2,5])line(c,'#311c18',1.8,x,-16-Math.abs(x)*.25,x,-21-Math.abs(x)*.25)
  block(c,0,-21,18,2,gilt,'#986743','#fce0a2')
  for(let x=-1;x<2;x++)line(c,'#371d11',1.31,x*4,-6-Math.abs(x),x*4,-10-Math.abs(x))
  if(age===2) {
    if(style==='adobe'||style==='step') {
      for(let j=0;j<3;j++)block(c,0,-23-j*3,15-j*3,3,material,roof,gilt)
    } else {
      polygon(c,roof,-11,-26,0,-46,11,-26,0,-22)
      polygon(c,'#29192594',0,-46,11,-26,0,-22)
      for(let j=1;j<7;j++)line(c,'#2d110d66',.52,-j*1.6,-46+3*j,0,-46+3.44*j)
      line(c,gilt,.85,-11,-26,0,-46)
      if(style==='tile') for(const y of [-32,-38]) polygon(c,roof,-11,y,0,y-6,11,y,0,y+3)
    }
  } else {
    // Oxidised copper with a drum, six ribs and a gilt lantern.
    ellipse(c,0,-25,11,4,'#432d1b')
    for(let i=0;i<6;i++) {
      const bulb=(style==='adobe'?14:12)
      const arc=(k:number)=>Math.cos(Math.PI*k/6)
      const a=arc(i),b=arc(i+1)
      c.beginPath();c.moveTo(0,-39)
      c.bezierCurveTo(a*bulb,-35,a*bulb,-29,10*a,-25)
      c.lineTo(10*b,-25)
      c.bezierCurveTo(b*bulb,-29,b*bulb,-35,0,-39)
      c.fillStyle=['#143039','#1d4b51','#256065','#4b9688','#b0d7b8','#629e8a'][i]
      c.fill();c.strokeStyle='#e2b970';c.lineWidth=.34;c.stroke()
    }
    ellipse(c,0,-39,2.1,2.8,'#ffc252')
    line(c,'#ffd57b',.9,0,-40,0,-45)
  }
  c.restore()
}

function highRise(c:Brush,x:number,y:number,w:number,h:number,age:number,seed:number,detail:boolean) {
  const glass=age>=6, pale=seed%3===0, trim=age===7?'#d9faff':pale?'#ead6a4':'#c3d6d3'
  const l=glass?(pale?'#77b2ba':'#497e9a'):(pale?'#eed39f':'#a8b8be')
  const r=glass?(pale?'#1e485b':'#17304f'):(pale?'#855f50':'#405368')
  block(c,x,y,w,h,l,r,'#e1e3d5')
  const rand=random(361*seed)
  if(detail) {
    for(let j=0;j<2;j++) {
      const px=x+(j-.5)*w*.4,py=y-h-w*.14
      block(c,px,py,w*.33,rand()*1.5+.25,'#b2b9b8','#4b5c6e',trim)
    }
    for(let side of [-1,1]) for(let j=0;j<3;j++) {
      const px=x+side*(j+.5)*w/6, py=y-Math.abs(px-x)*.51+w*.063
      line(c,rand()>.5?'#161c2e2f':'#e6f4f439',w/6,px,py,px,py-h)
      for(let row=1;row<h-1;row+=3) if(rand()<.38) {
        line(c,rand()<.25?'#ffe9a7':'#1423356c',.94,px-.61,py-row,px+.61,py-row-side*.34)
      }
    }
  }
  const top=y-h
  // Reflected sky falls across the two faces at different elevations.
  polygon(c,'#ecffff46',x-w*.5,top-w*.19,x,top+w*.063,x,top+h*.23,x-w*.5,top+h*.43)
  polygon(c,'#89eaff27',x,top+h*.55,x+w*.5,top+h*.29,x+w*.5,top+h*.39,x,top+h*.72)
  const step=detail?3:5
  for(let i=1.5;i<h;i+=step) {
    const row=top+i+w*.063
    const light=glass?'#c2fffb8c':'#38556a'
    line(c,light,.8,x-w*.46,row-w*.23,x-.3,row)
    line(c,Math.floor(i+seed)%7===0?'#ffcd76':glass?'#4290a1':'#17353e',.86,x+.25,row,x+w*.46,row-w*.23)
  }
  if(detail) for(const offset of [-.49,-.23,0,.25,.49]) {
    const dy=Math.abs(offset)*w*.51-w*.063
    line(c,offset>0?'#b9dbe387':trim,offset===0?.85:.5,x+offset*w,top-dy,x+offset*w,y-dy)
  }
  if(age>=6 && seed%2===0) {
    block(c,x,top-w*.13,w*.7,2,'#a5bac1','#45586b','#d3e2d4')
    line(c,'#eafffb',.64,x,top-w*.34,x,top-w*.4-5)
    ellipse(c,x,top-w*.4-5,.65,.65,'#ef7841')
  }
}

function dome(c:Brush,x:number,y:number,w:number) {
  c.save();c.translate(x,y);c.scale(w/32,w/32)
  ellipse(c,2,0,17,5,'#13282b')
  ellipse(c,0,-2,17,5,'#ebeedc')
  ellipse(c,0,-3,16,4,'#67caa9')
  c.beginPath();c.arc(0,-3,16,Math.PI,0);c.fillStyle='#1b5963';c.fill()
  c.beginPath();c.arc(-2,-3,14,Math.PI,0);c.fillStyle='#4b9eb1';c.fill()
  ellipse(c,-6,-12,5,3,'#d7fdea92')
  for(const k of [-1,-.66,-.33,0,.33,.66,1]) {
    c.beginPath();c.moveTo(0,-19)
    c.bezierCurveTo(10*k,-19,16*k,-10,16*k,-2+3*(1-k*k))
    c.lineWidth=.88;c.strokeStyle='#f9fff4df';c.stroke()
  }
  for(const j of [1,2,3]) {
    const y=-j*4-2,w=Math.sqrt(256-(-3-y)**2)
    c.beginPath();c.moveTo(-w,y);c.quadraticCurveTo(0,y+5,w,y)
    c.strokeStyle='#dde9da';c.lineWidth=.7;c.stroke()
  }
  c.restore()
}

function spaceport(c:Brush) {
  ellipse(c,0,0,11,4,'#4b595c')
  ellipse(c,0,-1,10,3,'#eeebd4')
  ellipse(c,0,-1,7,2,'#283139')
  c.fillStyle='#37404d';c.fillRect(4,-36,5,34)
  for(let j=0;j<6;j++) {
    line(c,'#f1a652',1,4,-2-j*5,9,-7-j*5)
    line(c,'#ffc66c',1,4,-7-j*5,9,-7-j*5)
  }
  line(c,'#bf642b',1.2,0,-34,10,-34)
  polygon(c,'#353342',-4,0,-3,-31,0,-43,3,-32,4,0)
  polygon(c,'#e5e9f4',-3,-5,-3,-31,0,-43,3,-32,3,-5)
  polygon(c,'#fff9e0',-3,-5,-3,-31,0,-43,-1,-5)
  polygon(c,'#7c8996',0,-43,3,-32,3,-5,.9,-5)
  polygon(c,'#273f58',-3,-29,3,-29,3,-25,-3,-25)
  polygon(c,'#db7139',-3,-11,3,-11,3,-8,-3,-8)
  for(const d of [-1,1]) {
    polygon(c,'#bfcede',d*2,-16,d*6,-8,d*7,-2,d*2,-4)
    line(c,'#f9fcff',1,d*2,-16,d*6,-8)
  }
}

export const districtScale=(population:number)=>Math.min(1,.6+.05*population)

function foundations(city:City,shore?:Shore) {
  const scale=districtScale(city.population)
  return (x:number,y:number)=>!shore||!shore.hasWater(city.tile,x*scale/100,y*scale/74)
}

export function padOffset(city:City,shore?:Shore) {
  return foundations(city,shore)(20,3)?20:9
}

// The art and the night layer share the same dry sites, floor heights and
// setbacks. A wet lot must never acquire a floating grid of lighted windows.
function towers(city:City,age:number,shore?:Shore) {
  const dry=foundations(city,shore),rand=random(city.id*317)
  const sites=[]
  for(const [i,[x,y,h,w]] of [[-26,-4,19,12],[-12,-11,29,14],[18,-8,32,12],
      [1,-8,35,16],[11,-4,23,12],[-9,2,22,10]].entries()) {
    if(dry(x,y))sites.push({i,x,y,w,height:h+(age-5)*4+rand()*5})
  }
  return sites
}

export function cityWindows(city:City,age:number,shore?:Shore) {
  const windows:{x:number,y:number,color:string}[]=[]
  if(age<5)return windows
  const sites=towers(city,age,shore),rand=random(city.id*919)
  const pad=age===7?padOffset(city,shore):Infinity
  for(const {x,y,w,height,i} of sites) {
    // At ground level, market halls, the spaceport and the front row of
    // apartments obscure the lower storeys of the office buildings.
    const bottom=Math.min(y-3,-10)
    for(const side of [-1,1]) for(let j=0;j<3;j++) {
      const px=x+side*(j+.5)*w/6
      const top=y-height+w*.063-Math.abs(px-x)*.51
      for(let py=top+3;py<bottom;py+=3) {
        const a=rand()
        if(a<.68||px>pad-5)continue
        if(sites.some(next=>next.i>i&&Math.abs(next.x-px)<next.w*.5&&py>next.y-next.height))continue
        windows.push({x:px,y:py,color:a<.77?'#ffeab1':side===1?'#e7fffb':'#8adbfa'})
      }
    }
  }
  return windows
}

// A roofline, pigment and physical fragment of the first settlement survive
// redevelopment. New construction is layered back to front in the same hex.
function metropolis(c:Brush,city:City,style:Style,age:number,detail:boolean,shore?:Shore) {
  const [material,roof,accent]=colors[style],scale=districtScale(city.population)
  const dry=foundations(city,shore)
  const rand=random(city.id*317)
  c.save();c.scale(scale,scale)
  scatter(c,city.id,38,19,'#27302779')
  for(const [x,y] of [[-32,-5],[-31,-8],[30,-5],[38,0]])
    if(dry(x,y))stamp(c,'nature',style==='adobe'?'palm':'oak',x,y,18,19)
  ellipse(c,0,0,36,19,'#737369')
  ellipse(c,-2,0,34,16,'#aba78a')
  for(const dir of [-1,1]) {
    line(c,'#56555a',5,-30,dir*8,30,-dir*8)
    line(c,'#f7f0c4',.8,-30,dir*8,30,-dir*8)
  }
  if(age===4) {
    for(const dir of [-1,1]) if(dry(dir*24,-5))cityHouse(c,style,dir>0?0:1,dir*24,-5,24)
    // Railroad shed with parallel monitors, engine hall and twin smokestacks.
    for(let i=0;i<4;i++) {
      const x=-14+i*10
      block(c,x,-6,16,19+i%2*4,'#c57b43','#693a32','#7f8988')
      for(let j=0;j<4;j++)line(c,'#313c42',1,x-1-j*1.8,-12-j*.41,x-1-j*1.8,-19-j*.41)
    }
    drawWard(c,'works',5,9,47)
  } else {
    // Spaced tower groups leave the rail cutting and historic square open.
    for(const {i,x,y,height,w} of towers(city,age,shore)) {
      highRise(c,x,y,w,height,age,i+city.id,detail)
      if(i===2 && style==='tile') {
        for(let j=0;j<3;j++) {
          const top=y-height+4*j
          polygon(c,roof,x-10,top-5,x,top-8,x+10,top-5,x,top-1)
          line(c,accent,.71,x-9,top-5,x,top-1)
        }
      } else if(i===2 && style==='adobe') {
        ellipse(c,x,y-height-2,5,4,accent)
        line(c,'#fff2cd',1,x,y-height-1,x,y-height-8)
      } else if(i===3 && style==='timber' && age>=6) {
        polygon(c,'#badddb',x-w*.5,y-height-w*.19,x+1,y-height-9,x,y-height+1)
        polygon(c,'#40768a',x+w*.5,y-height-w*.19,x+1,y-height-9,x,y-height+1)
      }
      if(age===5 && i===3) {
        for(let j=0;j<3;j++)block(c,1,y-height-1-3*j,12-j*3,3,'#f5cb91','#895b47','#ffe9b1')
        line(c,'#ede2c2',.93,1,y-height-9,1,y-height-14)
      }
    }
  }
  for(let j=0;j<=8;j++) {
    const x=(j-4)*9,y=16-Math.abs(x)*.23
    if(!dry(x,y)) continue
    const h=4+rand()*9
    block(c,x,y,12,h,material,age<5?'#683e2a':'#5a6672',age<5?roof:'#dbd6c6')
    if(detail) {
      for(let i=2;i<h;i+=3)line(c,'#394950',1,x-5,y-i-1,x,y-i)
      line(c,accent,.7,x-5,y-h-1,x,y-h)
    }
  }
  for(let j=0;j<8;j++){
    const x=rand()*72-36,y=19-Math.abs(x)*.21
    if(dry(x,y))stamp(c,'nature',style==='adobe'?'palm':j%2?'oak':'cypress',x,y,10,9+rand()*10)
  }
  if(city.buildings.includes('factory')&&age>4&&dry(-26,-6))drawWard(c,'works',-26,-6,18)
  if(city.buildings.includes('institute')&&age<7&&dry(21,8))drawWard(c,'observatory',21,8,21)
  if(age===7) {
    dome(c,1,11,35)
    c.save();c.translate(padOffset(city,shore),3);spaceport(c);c.restore()
  } else if(age===6) {
    highRise(c,0,12,16,25,6,2,detail)
    if(dry(-16,9))drawWard(c,'orbital',-16,9,19)
  }
  // Old neighbourhood and its preserved tower in the original founder's style.
  if(dry(-16,15))cityHouse(c,style,0,-16,15,19)
  cityHouse(c,style,'landmark',-10,15,style==='step'?16:10)
  if(city.buildings.includes('market')&&dry(7,19))drawWard(c,'market',7,19,15)
  c.restore()
}

// Tents and high rises replace the central atlas drawing entirely. The middle
// three ages retain the regional atlas and receive a separate silhouette.
export function cityCore(c:Brush,city:City,style:Style,age:number,scale:number,detail:boolean,shore?:Shore) {
  if(age===0) encampment(c,city,style,scale)
  else if(age>=4) metropolis(c,city,style,age,detail,shore)
  else return false
  return true
}
export function cityLandmark(c:Brush,style:Style,age:number,scale:number) {
  if(age===2 || age===3) belfry(c,style,age,.32+scale*.67)
}
