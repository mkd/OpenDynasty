// SPDX-License-Identifier: AGPL-3.0-only
// Close-camera foreshore strokes. Original procedural artwork, CC BY-SA 4.0.
import { GRAIN, SIZE } from './relief.ts'
import type { Brush } from './paint.ts'

// Trace subpixel crossings of the projected shelf rather than drawing hex
// outlines. A river bed has a constant depth of 134 and no breaking surf.
// Generate only on demand. The paths belong to their existing cache entry.
export function breakers(depth:Uint8Array) {
  const lip=new Path2D(), foam=new Path2D(), light=new Path2D()
  for(let y=0;y<SIZE-1;y++) for(let x=0;x<SIZE-1;x++) {
    const p=y*SIZE+x, a=depth[p], b=depth[p+1], d=depth[p+SIZE], e=depth[p+SIZE+1]
    if(a===134 || b===134 || d===134 || e===134) continue
    const low=Math.min(a,b,d,e), high=Math.max(a,b,d,e)
    if(high<48 || low>171) continue
    // Wavelets follow a second, more distant run of the tide. The varying
    // crosswind breaks the crest into irregular, short ribbons of spray.
    const wind=Math.sin(x*.55+y*.2)+Math.sin(y*.74-x*.1)
    if(a>=48 && a<=149 && (p*31337%631)<13 && wind>-.4){
      light.moveTo(x,y+.4)
      light.quadraticCurveTo(x+.7,y+.1,x+1.5+wind*.5,y+.28)
    }
    for(const level of [119.5,162.5]){
      if(low>level || high<level) continue
      const inner=level>150
      if(inner?wind<-.94:wind<-.12) continue
      const line=inner?lip:foam
      let first=true
      function point(dx:number,dy:number) {
        const u=x+.5+dx, v=y+.5+dy
        if(first) line.moveTo(u,v)
        else line.lineTo(u,v)
        first=!first
      }
      if((a<level)!==(b<level)) point((level-a)/(b-a),0)
      if((b<level)!==(e<level)) point(1,(level-b)/(e-b))
      if((d<level)!==(e<level)) point((level-d)/(e-d),1)
      if((a<level)!==(d<level)) point(0,(level-a)/(d-a))
    }
  }
  return {lip,foam,light}
}

export function paintStrand(c:Brush,paths:ReturnType<typeof breakers>,x:number,y:number,w:number,h:number) {
  c.save()
  c.translate(x,y)
  c.scale(w/GRAIN,h/GRAIN)
  c.globalAlpha=Math.min(1,(w-100)/65)
  c.lineCap=c.lineJoin='round'
  c.strokeStyle='#3a877874'; c.lineWidth=1.25; c.stroke(paths.lip)
  c.strokeStyle='#fffbd8af'; c.lineWidth=.5; c.stroke(paths.lip)
  c.strokeStyle='#b9ffef92'; c.lineWidth=1.06; c.stroke(paths.foam)
  c.strokeStyle='#ffffe3c9'; c.lineWidth=.36; c.stroke(paths.light)
  c.restore()
}
