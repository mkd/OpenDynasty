// SPDX-License-Identifier: AGPL-3.0-only
// A miniature renderer for the 2D map. Model space is right-handed, Y up,
// +Z facing the viewer. Draw into a small depth buffer, then cache the sprite.
export type Point = [number, number, number]
type Vertex = [number, number, number, number, number] // x, y, depth, diffuse, specular
type Surface = (u:number, v:number) => Point

const {sin, cos, PI, abs, min, max, floor, ceil} = Math
const pitch = .37, up = cos(pitch), forward = sin(pitch)
export const tau = 2 * PI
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
  private size:number
  private depth:Float32Array
  private pixels:ImageData
  private scale:number
  private origin:Point
  private c = 1
  private s = 0

  constructor(image:ImageData, scale:number, ground:number) {
    this.size = image.width
    this.depth = new Float32Array(this.size*this.size).fill(-Infinity)
    this.pixels = image
    this.scale = scale*this.size
    this.origin = [this.size*.5,ground*this.size,0]
  }

  private project([x,y,z]:Point):Point {
    const d = (z*this.c-x*this.s)*this.scale
    const h = y*this.scale
    return [this.origin[0]+(x*this.c+z*this.s)*this.scale,
      this.origin[1]-h*up+d*forward,this.origin[2]+d*up+h*forward]
  }

  group(at:Point,yaw:number,scale:number,build:()=>void) {
    const {origin,c,s} = this, previous = this.scale
    this.origin = this.project(at)
    this.scale *= scale
    this.c = c*cos(yaw)-s*sin(yaw)
    this.s = s*cos(yaw)+c*sin(yaw)
    build()
    this.origin = origin
    this.scale = previous
    this.c = c
    this.s = s
  }

  // The key light is warm and high on the left. Cool skylight fills the
  // shadows and a narrow rim keeps dark silhouettes legible on forest tiles.
  private shade(point:Point, n:Point, gloss:number):Vertex {
    const [x,y,z] = n
    const side = z*up+y*forward < 0 ? -1 : 1
    const sun = max(0,side*(-.64*x+.72*y+.27*z))
    const edge = 1-abs(z*up+y*forward)
    const light = .51+.13*y*side+.64*sun+.21*edge*edge
    const shine = max(0,side*(-.37*x+.622*y+.69*z))
    const half = shine*shine*shine*shine
    const highlight = gloss*half*half*half*half + 39*edge*edge*edge
    return [point[0],point[1],point[2],light,highlight]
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
    const pixels = this.pixels.data, depth = this.depth
    for(let y=top; y<=bottom; y++) {
      let u = (left-ax)*du-(y-ay)*cx/det, v=(left-ax)*dv+(y-ay)*bx/det
      for(let x=left; x<=right; x++,u+=du,v+=dv) {
        if(u<-.00001 || v<-.00001 || u+v>1.00001) continue
        const z=az+u*(b[2]-az)+v*(c[2]-az), i=y*size+x
        if(depth[i]>=z) continue
        depth[i]=z
        const f=al+u*(b[3]-al)+v*(c[3]-al)
        const h=ah+u*(b[4]-ah)+v*(c[4]-ah)
        const p=4*i
        pixels[p]=red*f*1.04+h
        pixels[p+1]=green*f+h*.94+3
        pixels[p+2]=blue*f*.93+h*.8+max(0,13-10*f)
        pixels[p+3]=255
      }
    }
  }

  // Continuous parametric panels, with normals derived in camera space.
  surface(cols:number,rows:number,point:Surface,color:number,gloss=6,loop=false) {
    const stride=cols+1, points:Point[] = [], vertices:Vertex[] = []
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      points.push(this.project(point(i/cols,j/rows)))
    }
    for(let j=0,k=0;j<=rows;j++) for(let i=0;i<=cols;i++,k++) {
      const row = k-i
      const du=sub(points[i===cols ? loop ? row+1 : k : k+1],points[i===0 ? loop ? row+cols-1 : k : k-1])
      const dv=sub(points[j===rows ? k : k+stride],points[j===0 ? k : k-stride])
      const n = normal(cross(du,dv))
      vertices.push(this.shade(points[k],[n[0],-n[1]*up+n[2]*forward,n[1]*forward+n[2]*up],gloss))
      if(i && j) {
        this.triangle(vertices[k-stride-1],vertices[k-1],vertices[k],color)
        this.triangle(vertices[k-stride-1],vertices[k],vertices[k-stride],color)
      }
    }
  }

  oval(center:Point,rx:number,ry:number,rz:number,color:number,gloss=6,detail=9) {
    this.surface(detail,ceil(detail*.62),(u,v)=>{
      const a=u*tau,b=(v-.5)*3.139
      return [center[0]+rx*sin(a)*cos(b),center[1]+ry*sin(b),center[2]+rz*cos(a)*cos(b)]
    },color,gloss,true)
  }

  rod(a:Point,b:Point,r:number,end:number,color:number,gloss=6,detail=7) {
    const axis=normal(sub(b,a))
    const x=normal(cross(axis,abs(axis[2])>.94 ? [1,0,0] : [0,0,1]))
    const y=cross(axis,x)
    this.surface(detail,1,(u,v)=>{
      const p=v===0 ? a : b, radius=v===0 ? r : end
      const s=sin(u*tau)*radius, c=cos(u*tau)*radius
      return [p[0]+x[0]*s+y[0]*c,p[1]+x[1]*s+y[1]*c,p[2]+x[2]*s+y[2]*c]
    },color,gloss,true)
  }

  // A shaped garment, drum or belt. Each row gives its height, width and depth.
  lathe(rows:Point[],color:number,gloss=8,folds=0) {
    this.surface(folds ? 28 : 14,rows.length-1,(u,v)=>{
      const [y,rx,rz]=rows[Math.round(v*(rows.length-1))]
      const a=u*tau, pleat=1+folds*(cos(a*8)+.39*sin(a*12))
      return [rx*sin(a)*pleat,y,rz*cos(a)*pleat]
    },color,gloss,true)
  }

  // Deepen only creases between overlapping surfaces. Project the silhouette
  // back onto the ground for a cast shadow that follows legs, cloth and masts.
  finish(water:boolean,phase:number) {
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
      const f=light*(1-.133*occlusion+grain*.005)
      for(let c=0;c<3;c++) pixels[i*4+c]*=f
      const h=max(0,(ground-y)*up+d*forward)
      const sx=floor(x+h*.42),sy=floor(y+h*(up-.089))
      if(sx<size && sy<size && sy>=0 && !water) {
        const k=sx+sy*size
        shadow[k]=max(shadow[k],125-h/size*122)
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
