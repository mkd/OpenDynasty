// SPDX-License-Identifier: AGPL-3.0-only
import { term,tr } from './i18n.ts'
import { prefs } from './preferences.ts'
// Orthographic projection of the same tile data used by the game. The pin is
// the center of the selected civilization's actual starting tile.
import { terrain, coord, coordinates, world, origin } from './geography.ts'
const colors={
  coast:[46,144,157],ocean:[18,76,105],plains:[205,177,106],forest:[92,139,92],
  desert:[225,181,114],hills:[164,141,98],mountains:[203,191,172],tundra:[166,167,133],
  grass:[157,177,98],ice:[227,244,241],jungle:[67,127,81],
}
const radians=Math.PI/180
export function globe(canvas:HTMLCanvasElement) {
  const size=canvas.width, half=size/2
  const context=canvas.getContext('2d')!
  const pixels=context.createImageData(size,size)
  const {data}=pixels
  function draw(lon:number,lat:number,step=1) {
    const cos=Math.cos(lat),sin=Math.sin(lat)
    for(let y=0;y<size;y+=step) for(let x=0;x<size;x+=step) {
      const i=(y*size+x)*4
      const u=(x-half)/half,v=(half-y)/half,z2=1-u*u-v*v
      if(z2<0) {data[i+3]=0;continue}
      const z=Math.sqrt(z2)
      const longitude=lon+Math.atan2(u,z*cos-v*sin)
      const latitude=Math.asin(v*cos+z*sin)
      const a=longitude/radians, b=latitude/radians
      const tile=coord(a,b)
      const rgb=colors[terrain[tile]]
      const light=.27+.9*Math.max(0,.82*z-.6*u+.43*v)
      const edge=80*Math.pow(1-z,3)
      const lines=(Math.abs(a%20)<.17||Math.abs((90-b)%20)<.17)?14:0
      const texture=((Math.imul(i,19777)>>>5)%17)-8
      data[i]=rgb[0]*light+edge*.6+lines+texture
      data[i+1]=rgb[1]*light+edge+lines+texture
      data[i+2]=rgb[2]*light+edge*1.35+lines+texture
      data[i+3]=255
    }
    context.putImageData(pixels,0,0)
  }
  let lon=0,lat=0,frame=0,first=true
  let previous:typeof world|undefined
  return (name:string,seat=0,harbor?:number)=>{
    const center=coordinates(harbor??origin(name,seat))
    const changed=previous!==world
    previous=world
    canvas.setAttribute('aria-label',term(harbor!==undefined?'Living Frontiers':world.seed?'New World':'Earth')+tr(' centered on your starting location',' · Vista centrada en tu posición inicial'))
    const x=center.lon*radians,y=center.lat*radians
    if(!changed&&!first&&Math.abs(lon-x)<1e-6&&Math.abs(lat-y)<1e-6&&!frame) return
    const fromX=lon,fromY=lat,dx=Math.atan2(Math.sin(x-lon),Math.cos(x-lon))
    const begin=performance.now()
    const instant=changed || first || prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
    first=false
    cancelAnimationFrame(frame)
    function spin(time:number) {
      const n=instant?1:Math.min(1,(time-begin)/450)
      const t=n*n*(3-2*n)
      lon=fromX+dx*t
      lat=fromY+(y-fromY)*t
      draw(lon,lat)
      frame=n<1?requestAnimationFrame(spin):0
    }
    spin(begin)
  }
}
