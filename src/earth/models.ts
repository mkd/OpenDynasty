// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import type { Kind } from './types.ts'
import type { Terrain } from './geography.ts'
import type { Style } from './content.ts'
import { Mesh, tau } from './modelmesh.ts'
import { person, type Costume } from './people.ts'
import { mount, ox, ship, wagon } from './transport.ts'

export type Formation = 'vanguard' | 'company' | 'column'

function sculpt(mesh:Mesh,c:Costume,variant:Formation,water:boolean,camel:boolean,knight:boolean,yaw:number) {
  const count=variant==='vanguard' ? 1 : variant==='company' ? 2 : 3
  const large=water || camel || knight || c.kind==='settler'
  const spacing=large ? 1.98 : 1.078
  mesh.group([0,0,0],yaw,1,()=>{
    for(let i=0;i<count;i++) {
      const offset=i-(count-1)/2
      const x=offset*spacing, z=count===3 ? (i===1 ? .517 : -.42) : offset*.297
      const figure={...c,phase:c.phase+i*1.72}
      const lead=count===3 ? i===1 : i===count-1
      if(water) {
        mesh.group([x,0,z],.795+.052*Math.sin(figure.phase),1,()=>ship(mesh,figure,lead))
      } else if(camel || knight) {
        mesh.group([x,0,z],1.143+i*.043,1,()=>mount(mesh,figure,camel,lead))
      } else if(c.kind==='settler' && lead) {
        mesh.group([x,0,z],.954,1,()=>{
          mesh.group([0,0,-.644],0,1,()=>wagon(mesh,figure))
          if(mesh.detailed) mesh.group([0,0,.371],0,1,()=>ox(mesh,figure))
          mesh.group([mesh.detailed ? -.724 : 0,0,.757],-.27,.953,()=>person(mesh,figure))
        })
      } else {
        mesh.group([x,0,z],.49+.12*offset,lead ? 1 : .922,()=>person(mesh,figure,false,lead))
      }
    }
  })
}

// A bounded LRU shares poses between every unit of the same appearance.
// Staying on the map never retains more than ~20 MiB in canvas backing stores.
const poses=new Map<string,HTMLCanvasElement>()
let cachedPixels=0
function remember(key:string,canvas:HTMLCanvasElement) {
  cachedPixels+=canvas.width*canvas.height
  while(cachedPixels>5_000_000) {
    const oldest=poses.keys().next().value
    if(!oldest) break
    const old=poses.get(oldest)!
    cachedPixels-=old.width*old.height
    poses.delete(oldest)
  }
  poses.set(key,canvas)
}

export function drawFormation(
  ctx:CanvasRenderingContext2D,x:number,y:number,size:number,kind:Kind,color:string,
  era:number,terrain:Terrain,timeMs:number,moving:boolean,facing:1|-1,
  yawRadians=0,style:Style='stone',variant:Formation='vanguard'
) {
  const water=terrain==='coast' || terrain==='ocean'
  const camel=!water && terrain==='desert' && kind==='explorer'
  const knight=!water && kind==='warrior' && era>=2
  const detailed=size>260
  const steps=moving && !detailed ? 16 : 24
  const frame=Math.floor(timeMs/(moving ? 34 : 139))%steps
  const angles=detailed ? 192 : 96
  const yaw=Math.round(yawRadians/tau*angles)%angles
  const resolution=detailed ? 640 : size>164 ? 320 : size>88 ? 160 : size>48 ? 128 : 96
  const subject=water ? 'ship' : camel ? 'camel' : kind
  const key=[subject,color,Math.min(3,era),style,variant,moving,frame,yaw,resolution].join('/')
  let canvas=poses.get(key)
  if(canvas) {
    poses.delete(key)
    poses.set(key,canvas)
  } else {
    canvas=document.createElement('canvas')
    canvas.width=canvas.height=resolution
    const painter=canvas.getContext('2d')!
    const image=painter.createImageData(resolution,resolution)
    const big=water || camel || knight || kind==='settler'
    const decay=variant==='column' ? (big ? .496 : .689) : variant==='company' ? (big ? .65 : .809) : 1
    const proportion=water ? .281 : camel || knight ? .268 : kind==='settler' ? detailed ? .307 : .323 : .329
    const ground=kind==='settler' && !water ? detailed ? .274 : .219 : water ? .269 : .322
    const mesh=new Mesh(image,proportion*decay,.5+decay*ground,detailed,detailed && !water ? .205 : .37)
    const costume:Costume={kind,style,era,moving,phase:frame*tau/steps,heraldry:parseInt(color.slice(1),16)}
    sculpt(mesh,costume,variant,water,camel,knight,yaw*tau/angles)
    mesh.finish(water,costume.phase)
    painter.putImageData(image,0,0)
    remember(key,canvas)
  }
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(facing,1)
  ctx.imageSmoothingEnabled=true
  ctx.drawImage(canvas,-size/2,-size/2,size,size)
  ctx.restore()
}
