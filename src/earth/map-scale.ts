// SPDX-License-Identifier: AGPL-3.0-only
// Map dimensions in CSS pixels. Close up, landmarks and the built environment
// grow with the hex. At a distance, preserve a readable silhouette and let
// ownership and orders shrink independently. DPR only affects raster detail.
import { roster, type Kind } from './roster.ts'
import type { Terrain } from './grid.ts'
import type { Formation } from './models.ts'
import type { ResourceId } from './resources.ts'

export function unitLayout(width:number,kind:Kind,surface:Terrain,formation:Formation,tactical:boolean,garrison:number) {
  const {domain,form}=roster[kind]
  const afloat=domain==='sea'||(domain==='land'&&(surface==='coast'||surface==='ocean'))
  const foot=!afloat && ['worker','warrior','explorer','infantry','civil'].includes(form)
  const mounted=form==='rider'||form==='settler'||form==='wagon'||form==='beast'
  // Keep the distant silhouettes. As the camera approaches, enlarge the
  // people in every formation by the same number of pixels. This preserves
  // the extra width of vessels and vehicles without magnifying it again.
  const progress=Math.max(0,(width-45)/200)
  const person=32+.096*width
  const frame=afloat?32+.31*width:foot?person:mounted?33+.15*width:32+.225*width
  const enlarged=frame+person*1.2*progress
  // Three broad pieces side by side extend past half their frame. Reserve
  // space on the edge of a town as the formation moves into its garrison.
  const townLimit=!foot&&formation==='column'?.36:.41
  const size=Math.min(enlarged*(tactical?.92:1),width*(.79-(.79-townLimit)*garrison))
  const shift=Math.max(0,Math.min(width*.305,width*.5-17))*garrison
  const compact=width<40
  const crest=Math.min(16,Math.max(compact?12:13,width*.108))
  const status=Math.min(16,Math.max(compact?12:14,width*.113))
  const extent=foot&&formation==='vanguard'?.265:.425
  const gap=Math.min(width*.29,size*extent+status*.62)
  const flank=Math.min(gap,width*.5-shift-status*.56)
  return {
    size,shift,crest,status,
    crestX:compact?-width*.247:-gap,
    crestY:compact?-2:Math.min(size*.17,width*.12)*(1-garrison),
    statusX:compact?width*.24:flank,
    statusY:compact?-2:-Math.max(size*.21,garrison*status*.62)
  }
}

// Reserve the left shoulder for smaller deposits beside roads and buildings.
// Give grazing animals less height than trees or large mineral outcrops.
export function depositSize(width:number,id:ResourceId,busy:boolean,road:boolean) {
  const orchard=id==='fruit', herd=id==='horses'||id==='cattle'||id==='deer'
  const span=orchard?17+.205*width:herd?17+.095*width:19+.155*width
  return Math.min(span*(road?.67:busy?.8:1),width*(road?.225:busy?.31:orchard?.49:.425))
}

// Preserve room for the original swim paths. Only reduce the occupied
// length as the sea expands, so shoals and pods still stay in clear water.
export function marineScale(width:number,species:'whale'|'dolphins'|'fish') {
  const span=species==='whale'?48+.39*width:species==='dolphins'?39+.24*width:33+.19*width
  return Math.min(1,span/width)
}
