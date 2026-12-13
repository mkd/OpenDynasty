// SPDX-License-Identifier: AGPL-3.0-only
// Original marine wildlife, CC BY-SA 4.0. X and Y span the ocean, Z is height
// above the swell. A pose is drawn once, regardless of how many tiles use it.
type Species = 'whale' | 'dolphins'
type Water = {hasWater(tile:number,dx:number,dy:number):boolean}
type Point = [number,number,number]
type Sample = [number,number,number,number] // position, skin reflectance
type Vertex = [number,number,number,number,number] // screen XY, depth, height, luminance
const {sin,cos,abs,min,max,sqrt,floor,ceil,PI}=Math
const tau=2*PI, angle=PI/4
const up=sin(angle), forward=cos(angle)
const clamp=(x:number)=>max(0,min(1,x))
const ramp=(a:number,b:number,x:number)=>clamp((x-a)/(b-a))
function ease(a:number,b:number,x:number) {
  const u=ramp(a,b,x)
  return u*u*(3-2*u)
}
const progress=(phase:number)=>phase-.5-.091*sin(tau*phase)
function random(i:number) {
  const h=Math.imul(i+73,2654435761)
  return (Math.imul(h^(h>>>16),2246822519)>>>0)/4294967296
}

// A small depth buffer keeps the flippers, arched back and tail in the correct
// order, and interpolates actual height to find the moving waterline.
class Sea {
  depth:Float32Array
  pixels:Uint8ClampedArray
  source:Uint8ClampedArray
  image:ImageData
  time=0
  constructor(image:ImageData) {
    this.image=image
    this.pixels=image.data
    this.source=new Uint8ClampedArray(image.data.length)
    this.depth=new Float32Array(image.width*image.height)
  }
  reset(time:number) {
    this.time=time
    this.depth.fill(-Infinity)
    this.pixels.fill(0)
  }

  triangle(a:Vertex,b:Vertex,c:Vertex) {
    const {width,height}=this.image
    const [x,y,d,z,l]=a,bx=b[0]-x,by=b[1]-y,cx=c[0]-x,cy=c[1]-y
    const det=bx*cy-cx*by
    if(abs(det)<.001) return
    const left=max(0,ceil(min(x,b[0],c[0]))),right=min(width-1,floor(max(x,b[0],c[0])))
    const top=max(0,ceil(min(y,b[1],c[1]))),bottom=min(height-1,floor(max(y,b[1],c[1])))
    for(let j=top;j<=bottom;j++) for(let i=left;i<=right;i++) {
      const u=((i-x)*cy-(j-y)*cx)/det,v=((j-y)*bx-(i-x)*by)/det
      if(u<-.00001 || v<-.00001 || u+v>1.00001) continue
      const k=j*width+i,depth=d+u*(b[2]-d)+v*(c[2]-d)
      if(this.depth[k]>=depth) continue
      this.depth[k]=depth
      const h=z+u*(b[3]-z)+v*(c[3]-z)
      const wave=sin(i*.18+j*.43-this.time*25)+.53*cos(j*.89-i*.14+this.time*19)
      const wet=h+.0035*wave
      const immersion=ramp(.003,-.012,wet)
      const fade=ramp(-.178,-.014,wet)
      // Moving caustic filaments, cool scatter below and a thin line of foam.
      const crest=clamp(1-abs(wet)*196)
      const light=l+u*(b[4]-l)+v*(c[4]-l)
      const caustic=clamp(1-abs(wave+.55*sin(.21*i+this.time*18))*3.9)
      const f=light*(1-immersion*.53)+immersion*(caustic*41+14)+crest*79
      const p=4*k,rgba=this.pixels
      rgba[p]=f*.93
      rgba[p+1]=f+12+immersion*26
      rgba[p+2]=f+23+immersion*33
      rgba[p+3]=255*fade
    }
  }

  surface(cols:number,rows:number,shape:(u:number,v:number)=>Sample) {
    const {width,height}=this.image
    const points:Sample[]=[],vertices:Vertex[]=[],stride=cols+1
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) points.push(shape(i/cols,j/rows))
    for(let j=0,k=0;j<=rows;j++) for(let i=0;i<=cols;i++,k++) {
      const [x,y,z,albedo]=points[k]
      const a=points[i?k-1:k],b=points[i<cols?k+1:k]
      const c=points[j?k-stride:k],d=points[j<rows?k+stride:k]
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2]
      const bx=d[0]-c[0],by=d[1]-c[1],bz=d[2]-c[2]
      let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
      const f=(ny*forward+nz*up>=0 ? 1 : -1)/(sqrt(nx*nx+ny*ny+nz*nz)||1)
      nx*=f;ny*=f;nz*=f
      const sun=max(0,-nx*.54-ny*.29+nz*.79)
      const glint=max(0,-nx*.328+ny*.253+nz*.91)
      const edge=1-(ny*forward+nz*up)
      const l=albedo*(.48+.85*sun)+91*glint**32+20*glint**6+34*edge**3
      vertices.push([width*(.5+x),height*.5+width*(y*up-z*forward),y*forward+z*up,z,l])
      if(i && j) {
        this.triangle(vertices[k-stride-1],vertices[k-1],vertices[k])
        this.triangle(vertices[k-stride-1],vertices[k],vertices[k-stride])
      }
    }
  }

  // Blend in premultiplied space to preserve the pale edges of droplets and
  // fins against transparent water when zoomed in to a single texel per pixel.
  resolve() {
    const dst=this.pixels,src=this.source,row=this.image.width*4
    src.set(dst)
    for(let i=row+4;i<src.length-row-4;i+=4) {
      const centre=src[i+3]*8,l=src[i-1],r=src[i+7],above=src[i-row+3],below=src[i+row+3]
      const sum=centre+l+r+above+below
      if(!sum) continue
      for(let j=i;j<i+3;j++) {
        dst[j]=(centre*src[j]+l*src[j-4]+r*src[j+4]+above*src[j-row]+below*src[j+row])/sum
      }
      dst[i+3]=sum/12
    }
  }

  // Elliptical kernels keep the fine tips of a breaking wave and airborne
  // droplets visible when the map is scaled down.
  mist(p:Point,rx:number,ry:number,opacity:number,color=0xe6fcff) {
    if(opacity<=0) return
    const {width,height}=this.image
    const x=(p[0]+.5)*width,y=height*.5+(p[1]*up-p[2]*forward)*width
    const r=max(.8,rx*width),s=max(.8,ry*width),buf=this.pixels
    for(let j=max(0,ceil(y-s));j<=min(height-1,y+s);j++) for(let i=max(0,ceil(x-r));i<=min(width-1,x+r);i++) {
      const k=(i+j*width)*4
      const a=opacity*clamp(1-((x-i)/r)**2-((y-j)/s)**2)
      if(!a) continue
      const b=buf[k+3]/255*(1-a),alpha=a+b
      buf[k]=((color>>16)*a+buf[k]*b)/alpha
      buf[k+1]=((color>>8&255)*a+buf[k+1]*b)/alpha
      buf[k+2]=((color&255)*a+buf[k+2]*b)/alpha
      buf[k+3]=alpha*255
    }
  }
}

// Sections run from the caudal peduncle to the muzzle, with half breadth,
// vertical radius and offset. A dolphin's melon rises sharply behind its beak.
const humpback=[
  [-.426,.016,.018,0],[-.385,.024,.027,0],[-.306,.029,.043,.004],
  [-.196,.053,.065,.008],[-.053,.085,.092,.004],[.116,.104,.104,0],
  [.224,.104,.097,-.004],[.327,.091,.077,-.008],[.408,.067,.053,-.011],
  [.461,.039,.037,-.014],[.482,.017,.024,-.017],[.488,.002,.006,-.017]
]
const bottlenose=[
  [-.423,.014,.017,0],[-.361,.021,.029,0],[-.249,.03,.044,.008],
  [-.112,.061,.077,.014],[.045,.087,.096,.011],[.189,.093,.092,0],
  [.276,.078,.081,-.004],[.342,.067,.069,-.01],[.383,.052,.054,-.02],
  [.402,.042,.032,-.032],[.425,.029,.021,-.039],[.486,.019,.016,-.038],[.5,.003,.006,-.035]
]

function swim(sea:Sea,whale:boolean,t:number,lane:number) {
  const size=whale ? .73 : [.369,.336,.318][lane]
  const yaw=whale ? -.201+.087*sin(t*tau) : .167+.114*sin(t*tau+lane)
  const dx=cos(yaw),dy=sin(yaw)
  const x=whale ? (t-.5)*.145 : progress(t)*.288+[.131,-.126,-.118][lane]
  const y=whale ? .013-.051*(t-.5) : progress(t)*.047+[.058,-.159,.204][lane]
  // Only the leading dolphin clears the water. Its companions roll their
  // backs through the surface at different depths and phases of the stroke.
  const leader=!whale && lane===0
  const lift=whale ? ease(.046,.37,t)*ease(.906,.528,t) : clamp(1-((t-.468)/.193)**2)
  const transit=ease(0,.149,t)*ease(1,.856,t)
  const surface=whale ? -.202-.141*(1-transit)+.204*lift :
    -.581+.491*transit+[.239,.106,.074][lane]*lift
  const pitch=whale ? .072*sin((t-.194)*tau)-.292*ease(.481,.74,t)*ease(.94,.78,t) :
    (leader ? .449 : .185)*sin((.467-t)*10.8)*ease(.097,.309,t)*ease(.816,.648,t)
  const tailLift=whale ? .198*ease(.487,.703,t)*ease(.897,.746,t) : 0
  const flick=t*tau*(whale ? 2 : 4)+lane*1.6
  const cp=cos(pitch),sp=sin(pitch)
  const project=(u:number,v:number,z:number):Point=>[x+size*(u*dx-v*dy),y+size*(u*dy+v*dx),z*size]
  // Progressively lag the vertical stroke towards the tail. The flukes turn
  // with the peduncle as it sweeps up out of the water during a sounding dive.
  const body=(u:number,v:number,z:number,shade:number):Sample=>{
    const f=ramp(.12,-.49,u)
    const bend=(.074*sin(flick-f*3.1)+tailLift)*f*f
    const curl=whale ? .016 : (leader ? .262 : .12)*lift
    const h=z+bend-curl*u*u
    const px=u*cp-h*sp+.027*f*f*(1-cos(flick-2.6))+tailLift*.461*f*f*f
    const [a,b,c]=project(px,v+.023*f*sin(flick-2*f),surface+u*sp+h*cp)
    return [a,b,c,shade]
  }
  const opacity=ramp(0,.159,t)*ramp(1,.845,t)
  for(let i=0;i<13;i++) {
    const f=i/12
    sea.mist(project(f*.8-.364,.058,-.024),size*.113,size*(.047+.056*sin(f*PI)),.126*opacity,0x031a26)
  }
  const sections=whale ? humpback : bottlenose
  sea.surface(whale ? 28 : 22,sections.length-1,(u,v)=>{
    const [a,r,h,z]=sections[Math.round(v*(sections.length-1))],theta=u*tau
    const side=sin(theta),top=cos(theta)
    const belly=ramp(-.104,-.591,top+.13*sin(a*7))
    let l=whale ? 58+143*belly+11*sin(79*a+16*theta)+6*cos(89*a+14*theta) : 85+137*belly+31*side**2
    if(whale && a>.06 && top<-.27) l-=32*cos(theta*12)
    if(!whale) {
      // Swept white flank blaze and contrasting dark cape.
      const stripe=.317+.31*sin(a*7)
      l+=51*clamp(1-abs(top-stripe)*3.26)-23*ramp(.42,.91,top)
      if(a>.394 && top>0) l-=36
    }
    return body(a,r*side,z+h*top,l)
  })
  // Dorsal fin, swept pectoral flippers and the two lobes of the fluke.
  sea.surface(8,10,(u,v)=>{
    const trailing=-.091+.039*sin(v*PI)-.021*v
    const leading=.079-.048*v-.143*v*v
    const along=trailing+(leading-trailing)*u
    return body(whale ? -.113+.743*along : along,.022*sin(u*PI)*(1-v),
      (whale ? .04 : .081)+v*(whale ? .101 : .144)+.013*u*(1-v),41+38*u)
  })
  for(const s of [-1,1]) {
    sea.surface(7,13,(u,v)=>{
      const r=(whale ? .089 : .105)*(1-v*v)
      const scallop=whale ? .007*sin(v*37) : 0
      return body(.169-(whale ? .227 : .139)*v*v+(u-.5)*r+scallop,
        s*(.067+(whale ? .223 : .127)*v),-.011-.051*v+.021*sin(PI*u)+.039*v*sin(flick*.5),
        whale ? 107+111*ramp(.15,.83,v)+46*u : 61+59*u)
    })
    sea.surface(8,10,(u,v)=>{
      const trailing=-.458-.077*v-.031*sin(v*PI)-.015*sin(v*tau)
      const leading=-.356-.179*v**2
      return body(trailing+(leading-trailing)*u,
        s*v*(whale ? .182 : .149),.016*sin(u*PI)-.019*v+.031*v*v*sin(flick-2.74),
        46+35*u+(whale ? 77*ramp(.314,.014,u) : 0))
    })
    // Lip, eye and sunlight along the jaw.
    const eye=body(whale ? .257 : .31,s*(whale ? .103 : .074),-.009,0)
    if(s===1 && eye[2]>-.082) {
      for(let j=0;j<21;j++) {
        const f=j/20
        const lip=whale ? body(.281+.195*f,.098*sqrt(1-f*f),-.021+.012*f,0) :
          body(.344+.143*f,.05-.031*f,-.038,0)
        sea.mist([lip[0],lip[1],lip[2]],size*.009,size*.005,.72*ramp(-.082,0,lip[2]),0x08131d)
      }
      sea.mist([eye[0],eye[1],eye[2]],size*.016,size*.013,.98*ramp(-.082,0,eye[2]),0x020913)
      sea.mist([eye[0],eye[1],eye[2]+size*.005],size*.005,size*.004,.9*ramp(-.082,0,eye[2]))
    }
  }
  if(whale) {
    // Three rows of small knobbly tubercles on the humpback's rostrum.
    for(let i=0;i<8;i++) for(const side of [-1,0,1]) {
      const u=i/8
      const [x,y,z]=body(.313+.164*u,side*(.061-.031*u),.068-.052*u*u-.018*abs(side),0)
      const glint=ramp(-.021,.009,z)
      sea.mist([x,y,z],.005,.004,glint*.81,0x263344)
      sea.mist([x-.001,y,z+.003],.003,.003,glint*.87)
    }
    const [a,b,z]=body(.283,0,.085,0)
    sea.mist([a,b,z],.017,.008,.91*ramp(-.025,.01,z),0x06161d)
    sea.mist([a,b-.004,z],.013,.003,.64*ramp(-.025,.01,z),0x93bdc9)
  }
  const hide=leader ? ease(.29,.406,t)*ease(.647,.544,t) : 0
  const wash=whale ? lift*lift : (1-hide)*ease(.147,.271,t)*ease(.779,.639,t)*(leader ? 1 : .38)
  // Widening, broken wave fronts peel off the shoulders. The oldest bubbles
  // stay behind the animal and the leading water curls up around its crown.
  if(wash>0) for(const side of [-1,1]) {
    const n=whale ? 173 : 63
    for(let i=0;i<n;i++) {
      const age=(random(i)+t*1.314)%1,spread=random(i+193)
      const u=.45-.828*age
      const v=.037+.15*sqrt(age)+(.019+age*.109)*spread+.01*sin(age*33+t*21)
      const p=project(u,side*v,0)
      sea.mist(p,size*(.014+.033*age),size*.014,.37*wash*(1-age),0x6abbd3)
      if(i%4!==0) sea.mist(p,size*.012,size*.006,.55*wash*(1-age))
    }
    for(let i=0;i<42;i++) {
      const f=i/41
      const p=project(.431-.194*f,side*(.06+.069*sin(f*1.52)),0)
      sea.mist(p,size*.012,size*.009,wash*(.21+.23*cos(f*45+t*32)**2))
    }
  }
  if(whale) plume(sea,t,size,tailLift,body)
  else if(leader) splash(sea,t,x,y)
}

function plume(sea:Sea,t:number,size:number,tailLift:number,
  body:(u:number,v:number,z:number,shade:number)=>Sample) {
  // A brief curtain of falling water streams from the raised tail.
  if(tailLift>.04) for(let i=0;i<31;i++) {
    const v=random(i+118)-.5
    const [x,y,z]=body(-.485-.053*abs(v),v*.341,0,0)
    if(z<=0) continue
    const f=(t*(10+6*random(i*37))+random(i))%1
    sea.mist([x+.029*f,y,z*(1-f*f)],.002,.006,clamp(z*7)*.72)
    sea.mist([x+.021+random(i*7)*.033,y,0],.018,.006,clamp(z*6)*.17)
  }
  // Paired blowholes drive a short, spreading jet. Fine droplets are carried
  // backwards in the wind while heavier ones fall on ballistic arcs.
  const [a,b,z]=body(.283,0,.085,0)
  const breath=ease(.313,.369,t)*ease(.545,.423,t)
  if(breath>0) for(let i=0;i<120;i++) {
    const age=(i/120+t*6.38)%1
    const dx=(random(i*7)-.5)*.212,dy=(random(i*19)-.5)*.083
    const drift=(dx-.064)*age**1.5+(i%2 ? -.017 : .017)*sin(2.4*age)
    const h=age*(.494+.304*random(i*31)-.58*age)
    const p:Point=[a+drift,b+dy*age,z+h*size]
    sea.mist(p,.006+.026*age,.011+.031*age,.247*breath*(1-age*.67),0xcde6ef)
    sea.mist(p,.0035,.005,.59*breath*(1-age*.48))
  }
}

function splash(sea:Sea,t:number,x:number,y:number) {
  // Rings stay at the take-off and landing positions as the pod moves on.
  for(const entry of [.274,.641]) {
    const age=(t-entry)*4.3
    if(age<0 || age>=1) continue
    const ahead=entry>.5 ? .067 : -.055
    const shift=progress(entry)-progress(t)
    const sx=x+shift*.288+ahead,sy=y+shift*.047+ahead*.169
    for(let j=0;j<68;j++) {
      const a=tau*j/68,r=.026+.075*age+.007*sin(3*a+age)
      const p:Point=[sx+r*cos(a),sy+r*sin(a),0]
      sea.mist(p,.013,.005,(1-age)*(.36+.24*sin(7*a)))
      if(j%2 || age>.72) continue
      const reach=(.043+random(j)*.101)*age
      sea.mist([sx+cos(a)*reach,sy+sin(a)*reach,.49*age*(.72-age)*random(j*17)],
        .004,.009,.61*(1-age))
    }
  }
}

// At most 156 transparent frames (~28 MiB). Each pose is shared across oceans
// and zoom levels, with no simulation state, fetches or work between draws.
const poses:Record<Species,HTMLCanvasElement[]>={whale:[],dolphins:[]}
function stage(width:number,height:number) {
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')!
  return {canvas,ctx,sea:new Sea(ctx.createImageData(width,height)),key:''}
}
// Reuse one high-resolution buffer for close-ups instead of retaining a
// second, much larger animation cache. The map only requests small frames.
let preview:ReturnType<typeof stage>|undefined
function pose(species:Species,frame:number,steps:number,large:boolean) {
  const cached=poses[species][frame]
  if(!large && cached) return cached
  const target=large?(preview??=stage(640,460)):stage(256,184)
  const key=species+frame
  if(target.key===key) return target.canvas
  const {canvas,ctx,sea}=target
  const t=frame/steps
  sea.reset(t)
  if(species==='whale') swim(sea,true,t,0)
  else {
    swim(sea,false,(t+.139)%1,1)
    swim(sea,false,t,0)
    swim(sea,false,(t+.837)%1,2)
  }
  sea.resolve()
  ctx.putImageData(sea.image,0,0)
  target.key=key
  if(!large) poses[species][frame]=canvas
  return canvas
}

type Area={dx:number,dy:number,scale:number}

// Check the tidal margin and the interior of the whole swimming lane, not
// just the current silhouette. Fit once per ground pass to avoid camera jitter.
export function swimmingArea(tile:number,water:Water,species:Species):Area|undefined {
  const extent=species==='whale' ? .471 : .463
  const clear=(dx:number,dy:number,scale:number)=>{
    if(!water.hasWater(tile,dx,dy)) return false
    for(let i=-6;i<=6;i++) for(let j=-5;j<=5;j++) {
      if(!water.hasWater(tile,dx+scale*extent*i/6,dy+scale*j*.092)) return false
    }
    return true
  }
  for(const scale of [1,.88,.74,.61,.49]) {
    if(clear(0,0,scale)) return {dx:0,dy:0,scale}
    const radius=.49-extent*scale
    for(let i=0;i<8;i++) {
      const dx=radius*sin(i*PI/4),dy=radius*cos(i*PI/4)
      if(clear(dx,dy,scale)) return {dx,dy,scale}
    }
  }
}

export function drawCetaceans(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,
  tile:number,timeMs:number,species:Species,water:Water,area=swimmingArea(tile,water,species)):void {
  if(!area) return
  const hash=Math.imul(tile+31,2654435761)>>>0
  const whale=species==='whale',large=w>384
  // Sample the uncached guide more finely as the animals move more slowly.
  const steps=large ? (whale ? 210 : 132) : (whale ? 84 : 72)
  const cycle=(whale ? 10100 : 6270)+(hash%717)
  const t=timeMs===0 ? whale ? .408 : .461 : (timeMs/cycle+hash/4294967296)%1
  const frame=floor(t*steps)
  c.save()
  c.translate(x+area.dx*w,y+area.dy*h)
  c.scale(hash&8 ? -area.scale : area.scale,area.scale)
  c.drawImage(pose(species,frame,steps,large),-w*.5,-h*.5,w,h)
  c.restore()
}
