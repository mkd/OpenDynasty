// SPDX-License-Identifier: AGPL-3.0-only
// A miniature renderer for the 2D map. Model space is right-handed, Y up,
// +Z facing the viewer. Draw into a small depth buffer, then cache the sprite.
export type Point = [number, number, number]
type Vertex = [number, number, number, number, number, number, number] // x, y, depth, diffuse, specular, u, v
type Surface = (u:number, v:number) => Point
type Material = 'woven' | 'hide' | 'metal' | 'timber' | 'fur' | 'skin' | 'straw'

const {sin, cos, PI, abs, min, max, floor, ceil} = Math
export const tau = 2 * PI

// Create small, periodic material swatches only for the close-up viewer.
// The samples follow each panel's UVs through rotation and animation.
const swatches=new Map<Material,Float32Array>()
function swatch(material:Material) {
  const cached=swatches.get(material)
  if(cached) return cached
  const map=new Float32Array(128*128)
  const random=(x:number,y:number)=>{
    const seed=Math.imul(x+131*y+77,2654435761)
    return (Math.imul(seed^(seed>>>16),2246822519)>>>24)/128-1
  }
  // Seamless value noise gives the weave and brushed surfaces a weathered
  // finish without a repeating diagonal pattern across a large sail.
  const noise=(x:number,y:number,n:number)=>{
    const i=floor(x*n/128), j=floor(y*n/128)
    const u=x*n/128-i,v=y*n/128-j
    const a=random(i,j)*(1-u)+random((i+1)%n,j)*u
    const b=random(i,(j+1)%n)*(1-u)+random((i+1)%n,(j+1)%n)*u
    return a*(1-v)+b*v
  }
  for(let i=0;i<map.length;i++) {
    const x=i&127,y=i>>7,a=x*tau/128,b=y*tau/128
    const grain=random(x,y)
    const cloud=1.6*noise(x,y,5)+noise(x,y,13)+.67*noise(x,y,36)
    switch(material) {
      case 'woven': map[i]=1+.038*cloud+.055*grain+.04*cos(32*a)*sin(32*b);break
      case 'skin': map[i]=1+.018*cloud+.027*grain;break
      case 'hide': map[i]=1+.051*cloud+.079*grain-.045*abs(sin(a*7+sin(b*13)));break
      case 'metal': map[i]=1+.028*cloud+.055*grain+.026*sin(33*b+sin(a));break
      case 'timber': {
        const rings=14*a+sin(2*b+3*a)*1.8+1.6*cos(a+b)
        map[i]=1+.093*sin(rings)+.057*sin(3*rings)+.05*grain+.04*cloud
        break
      }
      case 'fur': map[i]=1+.075*sin(34*a+3*sin(b))+.036*cloud+.049*grain;break
      case 'straw': map[i]=1+.09*sin(32*b+sin(24*a))+.07*grain+.05*cloud
    }
  }
  swatches.set(material,map)
  return map
}
export function add(a:Point, b:Point):Point { return [a[0]+b[0], a[1]+b[1], a[2]+b[2]] }
export function sub(a:Point, b:Point):Point { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]] }
export function mul(a:Point, f:number):Point { return [a[0]*f, a[1]*f, a[2]*f] }
export function mix(a:Point, b:Point, t:number):Point { return add(a,mul(sub(b,a),t)) }
function cross(a:Point,b:Point):Point {
  return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
}
function normal(a:Point):Point {
  return mul(a,1/(Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2])||1))
}

export class Mesh {
  readonly detailed:boolean
  readonly textured:boolean
  private up:number
  private forward:number
  private texture?:Float32Array
  private size:number
  private depth:Float32Array
  private pixels:ImageData
  private scale:number
  private origin:Point
  private axisX:Point
  private axisY:Point
  private axisZ:Point

  constructor(image:ImageData, scale:number, ground:number,detailed=false,pitch=.37,textured=detailed) {
    this.up=cos(pitch)
    this.forward=sin(pitch)
    this.detailed=detailed
    this.textured=textured
    this.size = image.width
    this.depth = new Float32Array(this.size*this.size).fill(-Infinity)
    this.pixels = image
    this.scale = scale*this.size
    this.origin = [this.size*.5,ground*this.size,0]
    this.axisX=[this.scale,0,0]
    this.axisY=[0,-this.up*this.scale,this.forward*this.scale]
    this.axisZ=[0,this.forward*this.scale,this.up*this.scale]
  }

  private project([x,y,z]:Point):Point {
    const {axisX:a,axisY:b,axisZ:c,origin:o}=this
    return [o[0]+x*a[0]+y*b[0]+z*c[0],o[1]+x*a[1]+y*b[1]+z*c[1],o[2]+x*a[2]+y*b[2]+z*c[2]]
  }

  // Compose local joint rotations once per part. Pitch turns about the
  // yawed local X axis, so nods and a ship's bow follow the orbit camera.
  group(at:Point,yaw:number,scale:number,build:()=>void,pitch=0) {
    const {origin,axisX,axisY,axisZ}=this, previous=this.scale
    this.origin=this.project(at)
    this.scale*=scale
    const c=cos(yaw)*scale,s=sin(yaw)*scale
    this.axisX=sub(mul(axisX,c),mul(axisZ,s))
    const y=mul(axisY,scale),z=add(mul(axisZ,c),mul(axisX,s))
    this.axisY=pitch ? add(mul(y,cos(pitch)),mul(z,sin(pitch))) : y
    this.axisZ=pitch ? sub(mul(z,cos(pitch)),mul(y,sin(pitch))) : z
    build()
    this.origin=origin
    this.scale=previous
    this.axisX=axisX
    this.axisY=axisY
    this.axisZ=axisZ
  }

  // The key light is warm and high on the left. Cool skylight fills the
  // shadows and a narrow rim keeps dark silhouettes legible on forest tiles.
  private shade(point:Point, n:Point, gloss:number,u:number,v:number):Vertex {
    const {up,forward}=this
    const [x,y,z] = n
    const side = z*up+y*forward < 0 ? -1 : 1
    const sun = max(0,side*(-.64*x+.72*y+.27*z))
    const edge = 1-abs(z*up+y*forward)
    let light = .51+.13*y*side+.64*sun+.21*edge*edge
    const shine = max(0,side*(-.37*x+.622*y+.69*z))
    const half = shine*shine*shine*shine
    let highlight = gloss*half*half*half*half + 39*edge*edge*edge
    if(this.textured) {
      // Soft cool fill, warm sunlight and grazing light from the horizon.
      const rim=max(0,side*(.8*x+.47*y-.33*z))
      light=.44+.18*y*side+.73*sun+.3*rim*rim
      highlight=gloss*(.29*half+.98*half**7)+21*edge**3+23*rim**4
      if(gloss>50) {
        const reflectedY=2*y*(z*up+y*forward)-forward
        light+=.17*Math.tanh(6*reflectedY)
        highlight+=gloss*(.29*rim**3+.33*edge**4+.23*max(0,1-7*abs(reflectedY-.2)))
      }
    }
    return [point[0],point[1],point[2],light,highlight,u,v]
  }

  private triangle(a:Vertex,b:Vertex,c:Vertex,color:number) {
    const [ax,ay,az,al,ah] = a, bx = b[0]-ax, by = b[1]-ay, cx = c[0]-ax, cy = c[1]-ay
    const det = bx*cy-cx*by
    if(abs(det)<.01) return
    const size = this.size
    const left=max(0,ceil(min(ax,b[0],c[0]))), right=min(size-1,floor(max(ax,b[0],c[0])))
    const top=max(0,ceil(min(ay,b[1],c[1]))), bottom=min(size-1,floor(max(ay,b[1],c[1])))
    const du=cy/det, dv=-by/det
    const red = color>>16, green = color>>8&255, blue = color&255
    const pixels = this.pixels.data, depth = this.depth,texture=this.texture
    for(let y=top; y<=bottom; y++) {
      let u = (left-ax)*du-(y-ay)*cx/det, v=(left-ax)*dv+(y-ay)*bx/det
      for(let x=left; x<=right; x++,u+=du,v+=dv) {
        if(u<-.00001 || v<-.00001 || u+v>1.00001) continue
        const z=az+u*(b[2]-az)+v*(c[2]-az), i=y*size+x
        if(depth[i]>=z) continue
        depth[i]=z
        let f=al+u*(b[3]-al)+v*(c[3]-al)
        let h=ah+u*(b[4]-ah)+v*(c[4]-ah)
        if(texture) {
          const s=a[5]+u*(b[5]-a[5])+v*(c[5]-a[5])
          const t=a[6]+u*(b[6]-a[6])+v*(c[6]-a[6])
          const k=texture[(s&127)+((t&127)<<7)]
          f*=k
          h*=k*k
        }
        const p=4*i
        pixels[p]=red*f*1.04+h
        pixels[p+1]=green*f+h*.94+3
        pixels[p+2]=blue*f*.93+h*.8+max(0,13-10*f)
        pixels[p+3]=255
      }
    }
  }

  // Continuous parametric panels, with normals derived in camera space.
  surface(cols:number,rows:number,point:Surface,color:number,gloss=6,loop=false,material?:Material) {
    const {up,forward}=this
    const stride=cols+1, points:Point[] = [], vertices:Vertex[] = []
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      points.push(this.project(point(i/cols,j/rows)))
    }
    let texU=0,texV=0
    if(this.textured) {
      this.texture=swatch(material ?? (gloss>=50 ? 'metal' : gloss>=11 ? 'hide' : 'woven'))
      // Measure one cross-section in each axis so weave scale stays roughly
      // constant from small cuffs to the largest sails.
      const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
      for(let k=floor(rows/2)*stride;k<floor(rows/2)*stride+cols;k++) texU+=distance(points[k],points[k+1])
      for(let k=floor(cols/2);k<rows*stride;k+=stride) texV+=distance(points[k],points[k+stride])
      texU/=cols
      texV/=rows
    }
    for(let j=0,k=0;j<=rows;j++) for(let i=0;i<=cols;i++,k++) {
      const row = k-i
      const du=sub(points[i===cols ? loop ? row+1 : k : k+1],points[i===0 ? loop ? row+cols-1 : k : k-1])
      const dv=sub(points[j===rows ? k : k+stride],points[j===0 ? k : k-stride])
      const n = normal(cross(du,dv))
      vertices.push(this.shade(points[k],[n[0],-n[1]*up+n[2]*forward,n[1]*forward+n[2]*up],gloss,i*texU,j*texV))
      if(i && j) {
        this.triangle(vertices[k-stride-1],vertices[k-1],vertices[k],color)
        this.triangle(vertices[k-stride-1],vertices[k],vertices[k-stride],color)
      }
    }
  }

  oval(center:Point,rx:number,ry:number,rz:number,color:number,gloss=6,detail=9,material?:Material) {
    if(this.detailed) detail=max(detail,min(32,ceil(this.scale*max(rx,ry,rz)*.64)))
    this.surface(detail,ceil(detail*.62),(u,v)=>{
      const a=u*tau,b=(v-.5)*3.139
      return [center[0]+rx*sin(a)*cos(b),center[1]+ry*sin(b),center[2]+rz*cos(a)*cos(b)]
    },color,gloss,true,material)
  }

  rod(a:Point,b:Point,r:number,end:number,color:number,gloss=6,detail=7,material?:Material) {
    if(this.detailed) detail=max(detail,min(16,ceil(this.scale*max(r,end)*.56)))
    const axis=normal(sub(b,a))
    const x=normal(cross(axis,abs(axis[2])>.94 ? [1,0,0] : [0,0,1]))
    const y=cross(axis,x)
    this.surface(detail,1,(u,v)=>{
      const p=v===0 ? a : b, radius=v===0 ? r : end
      const s=sin(u*tau)*radius, c=cos(u*tau)*radius
      return [p[0]+x[0]*s+y[0]*c,p[1]+x[1]*s+y[1]*c,p[2]+x[2]*s+y[2]*c]
    },color,gloss,true,material)
  }

  // A shaped garment, drum or belt. Each row gives its height, width and depth.
  lathe(rows:Point[],color:number,gloss=8,folds=0) {
    this.surface(this.detailed ? folds ? 64 : 32 : folds ? 28 : 14,rows.length-1,(u,v)=>{
      const [y,rx,rz]=rows[Math.round(v*(rows.length-1))]
      const a=u*tau, pleat=1+folds*(cos(a*8+v)+.39*sin(a*12-v)+.23*sin(19*a+v*4))
      return [rx*sin(a)*pleat,y,rz*cos(a)*pleat]
    },color,gloss,true)
  }

  // Deepen only creases between overlapping surfaces. Project the silhouette
  // back onto the ground for a cast shadow that follows legs, cloth and masts.
  finish(water:boolean,phase:number) {
    const {up,forward}=this
    const pixels=this.pixels.data, depth=this.depth, size=this.size
    const ground=this.origin[1], shadow=new Uint8Array(size*size)
    const step=max(1,floor(size/115))
    for(let i=0;i<depth.length;i++) {
      const d=depth[i]
      if(d===-Infinity) continue
      const x=i%size, y=floor(i/size)
      let occlusion=0
      if(depth[i-step]>d+step*3) occlusion++
      if(depth[i+step]>d+step*3) occlusion++
      if(depth[i-step*size]>d+step*3) occlusion++
      if(depth[i+step*size]>d+step*3) occlusion++
      const hash=Math.imul(i+77,2654435761)
      const grain=(Math.imul(hash^(hash>>>16),2246822519)>>>28)-8
      // Short traces towards the projected sun let hats shade faces and
      // sleeves shade torsos without building a second full shadow map.
      let light=1
      const reach=min(x,y,size*.137)
      for(let k=step*2;k<reach;k+=step*2) {
        const blocker=depth[i-k-size*Math.round(k*.9)]
        if(blocker>d+k*.8+step*1.3) {
          light=.698+k/size*1.73
          break
        }
      }
      if(this.textured) {
        // A second, wider ring captures contact under brims, straps and
        // overlapping layers. Fade out when the blocker is far in front.
        occlusion*=.62
        const r=step*2
        for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++) {
          const gap=depth[i+r*(j+k*size)]-d
          if(gap>r*.82 && gap<r*8) occlusion+=.37*(1-gap/(r*8))
        }
      }
      const f=light*(1-.133*occlusion+(this.textured ? 0 : grain*.005))
      for(let c=0;c<3;c++) pixels[i*4+c]*=f
      const h=max(0,(ground-y)*up+d*forward)
      const sx=floor(x+h*.42),sy=floor(y+h*(up-.089))
      if(sx<size && sy<size && sy>=0 && !water) {
        const k=sx+sy*size
        shadow[k]=max(shadow[k],125-h/size*122)
      }
    }
    // A small coverage filter softens single-pixel steps on silhouettes
    // and fine embroidery. Accumulate premultiplied colours so transparent
    // pixels never introduce a black outline.
    if(this.textured) {
      const source=pixels.slice(), row=4*size
      for(let p=row+4;p<source.length-row-4;p+=4) {
        const a=source[p+3]*6,l=source[p-1],r=source[p+7],t=source[p+3-row],b=source[p+3+row]
        const weight=a+l+r+t+b
        if(!weight) continue
        for(let k=p;k<p+3;k++) {
          pixels[k]=(source[k]*a+source[k-4]*l+source[k+4]*r+source[k-row]*t+source[k+row]*b)/weight
        }
        pixels[p+3]=weight*.1
      }
    }
    // Ripples follow the waterline in projection. Their reflection samples
    // the hull above the surface and falls off away from the keel.
    if(water) {
      for(let x=0;x<size;x++) {
        let line=size-1
        while(line>0 && depth[x+line*size]===-Infinity) line--
        if(line<=ground-.127*size) continue
        const foam=sin(x*.431+phase*2)+sin(x*.23-phase)
        const span=floor(size*(.048+.017*foam))
        for(let j=1;j<=span && line+j<size;j++) {
          const i=4*(x+(line+j)*size)
          const from=4*(x+(line-j*2)*size)
          const crest=j<=size*(.009+.004*foam)
          pixels[i]=crest ? 199 : pixels[from]*.57
          pixels[i+1]=crest ? 244 : pixels[from+1]*.6+29
          pixels[i+2]=crest ? 230 : pixels[from+2]*.73+36
          pixels[i+3]=(crest ? 147+foam*55 : 105)*(1-j/span)
        }
      }
      return
    }
    if(this.textured) {
      // Separate horizontal and vertical passes soften the cast silhouette.
      const tmp=new Uint8Array(shadow.length)
      for(let y=0;y<size;y++) {
        let acc=0
        for(let x=-step;x<size;x++) {
          if(x+step<size) acc+=shadow[y*size+x+step]
          if(x>step) acc-=shadow[y*size+x-step-1]
          if(x>=0) tmp[y*size+x]=acc/(2*step+1)
        }
      }
      for(let x=0;x<size;x++) {
        let acc=0
        for(let y=-step;y<size;y++) {
          if(y+step<size) acc+=tmp[(y+step)*size+x]
          if(y>step) acc-=tmp[(y-step-1)*size+x]
          if(y>=0) shadow[y*size+x]=acc/(2*step+1)
        }
      }
    }
    for(let i=size+1;i<shadow.length-size-1;i++) {
      if(pixels[i*4+3]) continue
      const opacity=(shadow[i]+shadow[i+1]+shadow[i-1]+shadow[i-size]+shadow[i+size])*.2
      if(!opacity) continue
      pixels[i*4]=27
      pixels[i*4+1]=19
      pixels[i*4+2]=24
      pixels[i*4+3]=opacity
    }
  }
}
