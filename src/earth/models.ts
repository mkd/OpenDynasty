// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import type { Kind, Unit } from './types.ts'
import { motionFrame, posture } from './modelpose.ts'
import type { Terrain } from './geography.ts'
import type { Style } from './content.ts'
import { roster, type Form } from './roster.ts'
import { Mesh, tau } from './modelmesh.ts'
import { person, type Costume } from './people.ts'
import { mount, ship } from './transport.ts'
import { aircraft, celestial } from './modelair.ts'
import { beast, elephant } from './modelbeasts.ts'
import { convoy, engine, vehicle } from './modelland.ts'
import { fleet } from './modelnavy.ts'

export type Formation = 'vanguard' | 'company' | 'column'

function appearance(kind:Kind,terrain:Terrain) {
  const {form,domain}=roster[kind]
  if(domain==='land' && (terrain==='coast' || terrain==='ocean')) return 'embarked'
  if(kind==='explorer' && terrain==='desert') return 'camel'
  if(kind==='chariot') return 'wagon'
  if(kind==='nomad') return 'camel'
  if(kind==='researchship') return 'steamship'
  if(kind==='pioneer') return 'motor'
  return form
}

// Dimensions are independent of zoom, so changing detail never moves a
// figure's feet or replaces its silhouette when the camera turns.
type Model=Form|'camel'|'embarked'
// [relative size, ground line below center, camera pitch]
const framing:Partial<Record<Model,[number,number,number]>>={
  rider:[.267,.312,.35],camel:[.263,.313,.35],elephant:[.247,.298,.352],
  beast:[.264,.237,.374],settler:[.302,.269,.355],wagon:[.295,.269,.355],
  siege:[.282,.267,.383],tank:[.289,.212,.491],motor:[.307,.223,.48],
  sail:[.268,.252,.37],embarked:[.28,.261,.37],steamship:[.281,.201,.483],
  storm:[.271,.228,.467],carrier:[.261,.18,.521],sub:[.295,.148,.477],
  plane:[.272,.199,.619],jet:[.296,.198,.629],rotor:[.291,.213,.505],
  orb:[.319,.326,.388],saucer:[.308,.284,.463]
}

function single(m:Mesh,c:Costume,form:Model,lead:boolean) {
  switch(form) {
    case 'embarked': case 'sail': return ship(m,c,lead)
    case 'carrier': case 'sub': case 'steamship': case 'storm': return fleet(m,c,form,lead)
    case 'rotor': case 'plane': case 'jet': return aircraft(m,c,form)
    case 'orb': case 'saucer': return celestial(m,c,form)
    case 'tank': case 'motor': return vehicle(m,c,form)
    case 'siege': return engine(m,c)
    case 'beast': return beast(m,c)
    case 'elephant': return elephant(m,c,lead)
    case 'camel': case 'rider': return mount(m,c,form==='camel',lead)
    case 'settler': if(!lead) return person(m,c)
      return convoy(m,c,lead)
    case 'wagon': return convoy(m,c,lead)
    default: return person(m,c,false,lead)
  }
}

// Shared by the canvas cache and the headless model checks.
export function renderPose(image:ImageData,c:Costume,variant:Formation,terrain:Terrain,yaw:number,detailed:boolean) {
  const form=appearance(c.kind,terrain)
  const water=roster[c.kind].domain==='sea' || form==='embarked'
  const flying=roster[c.kind].domain==='air'
  const large=!!framing[form]
  const [scale,ground,pitch]=framing[form] ?? [.329,.322,detailed ? .205 : .37]
  const count=variant==='vanguard' ? 1 : variant==='company' ? 2 : 3
  const factor=count===1 ? 1 : count===2 ? large ? .586 : .79 : large ? .408 : .648
  const m=new Mesh(image,scale*factor,.5+ground*factor,detailed,pitch,detailed || image.width>=256)
  const heading=water ? .84 : flying ? .877 : form==='rider'||form==='camel' ? 1.143 : large ? .956 : .49
  m.group([0,0,0],yaw,1,()=>{
    for(let i=0;i<count;i++) {
      const offset=i-(count-1)/2
      const x=offset*(flying ? 2.682 : large ? 2.186 : 1.078)
      const z=count===3 ? (i===1 ? .517 : -.42) : offset*.297
      const figure={...c,phase:c.phase+i*1.72}
      const lead=count===3 ? i===1 : i===count-1
      const {sweep,brace,rest}=posture(figure.phase,figure.gesture)
      const turn=water ? (.027-.018*brace)*Math.sin(figure.phase)+.074*sweep :
        .084*offset+(flying ? .21*sweep : 0)
      const pitch=water ? (.024-.009*brace)*Math.sin(figure.phase+.59) :
        flying ? .053*sweep+.067*rest : 0
      m.group([x,0,z],heading+turn,lead ? 1 : .922,()=>single(m,figure,form,lead),pitch)
    }
  })
  m.finish(water,c.phase)
}

// A bounded LRU shares poses between every unit of the same appearance.
// Staying on the map never retains more than ~20 MiB in canvas backing stores.
// Only retain occupied pixels, including translucent shadows and spray.
function crop(image:ImageData) {
  const size=image.width,pixels=image.data
  let left=size,top=size,right=0,bottom=0
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    if(!pixels[4*(x+y*size)+3]) continue
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=y
  }
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,right-left+3)
  canvas.height=Math.max(1,bottom-top+3)
  canvas.getContext('2d')!.putImageData(image,1-left,1-top)
  return {canvas,x:left-1-size/2,y:top-1-size/2}
}
type Pose=ReturnType<typeof crop>
const poses=new Map<string,Pose>()
let cachedPixels=0
function remember(key:string,pose:Pose) {
  cachedPixels+=pose.canvas.width*pose.canvas.height
  while(cachedPixels>5_000_000) {
    const oldest=poses.keys().next().value
    if(!oldest) break
    const old=poses.get(oldest)!
    cachedPixels-=old.canvas.width*old.canvas.height
    poses.delete(oldest)
  }
  poses.set(key,pose)
}

// Density changes the raster budget, never the pose, gesture, or silhouette.
export function poseResolution(size:number,dpr:number) {
  const pixels=size*Math.min(2,dpr)
  return size>260 ? 640 : pixels>384 ? 512 : pixels>256 ? 384 :
    pixels>164 ? 256 : pixels>88 ? 160 : pixels>48 ? 128 : 96
}

export function drawFormation(
  ctx:CanvasRenderingContext2D,x:number,y:number,size:number,kind:Kind,color:string,
  era:number,terrain:Terrain,timeMs:number,moving:boolean,facing:1|-1,
  yawRadians=0,style:Style='stone',variant:Formation='vanguard',unit?:Unit,dpr=1
) {
  const form=appearance(kind,terrain)
  const detailed=size>260
  const {gesture,steps,frame}=motionFrame(timeMs,moving,detailed,unit)
  const angles=detailed ? 192 : 96
  const yaw=Math.round(yawRadians/tau*angles)%angles
  const resolution=poseResolution(size,dpr)
  const key=[form,kind,color,Math.min(3,era),style,variant,moving,gesture,frame,yaw,resolution].join('/')
  let pose=poses.get(key)
  if(pose) {
    poses.delete(key)
    poses.set(key,pose)
  } else {
    const image=ctx.createImageData(resolution,resolution)
    const costume:Costume={kind,style,era,moving,gesture,phase:frame*tau/steps,heraldry:parseInt(color.slice(1),16)}
    renderPose(image,costume,variant,terrain,yaw*tau/angles,detailed)
    pose=crop(image)
    remember(key,pose)
  }
  const ratio=size/resolution
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(facing*ratio,ratio)
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(pose.canvas,pose.x,pose.y)
  ctx.restore()
}
