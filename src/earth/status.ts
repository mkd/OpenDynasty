// SPDX-License-Identifier: AGPL-3.0-only
// Original unit order artwork, CC BY-SA 4.0.
import { roster } from './roster.ts'
import type { Unit } from './types.ts'

type Status={label:string,glyph:string}
type Mark={info:Status,d:string,ink:string,path?:Path2D}
const mint='#a7f2ce'

// The sidebar and map share the same hand-drawn 24-unit outlines. Only
// these constants enter SVG markup, never unit names or network data.
function mark(label:string,d:string,ink='#fff2cd'):Mark {
  const glyph='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="2" d="'+d+'"/></svg>'
  return {info:Object.freeze({label,glyph}),d,ink}
}

const stances={
  fortifying:mark('Fortifying','M6 6H18 M3 12H21 M5 18H19 M9 6V12 M15 12V18'),
  fortified:mark('Fortified','M12 2.5L20 6V11Q20 17 12 21.5Q4 17 4 11V6Z M12 7V15'),
  sentry:mark('Sentry','M2 12Q12 -1 22 12Q12 25 2 12Z M11 12H13'),
  recover:mark('Recovering','M4 12H20 M12 4V20',mint)
} satisfies Record<NonNullable<Unit['stance']>,Mark>

const tasks={
  farm:mark('Farm built','M12 21V14Q4 14 3.5 7Q11 7 12 14Q12 5 19 5Q19 13 12 14',mint),
  mine:mark('Mine built','M4 17L9 6L13 13L16 9L20 17Z'),
  road:mark('Road built','M9 4L5 19 M15 4L19 19 M12 8V10 M12 15V18'),
  clash:mark('Clash','M5 5L18 18 M6 18L19 5 M4 14L10 20 M14 20L20 14'),
  repair:mark('Repaired','M4 16L11 9Q10 2 17 4L14 7L17 10L20 7Q22 14 15 13L8 20Z',mint),
  wait:mark('Waiting','M8 5V19 M16 5V19')
} satisfies Record<NonNullable<Unit['task']>,Mark>

const rest=mark('Rest','M13 3C2 3 0 17 10 21C14 22 19 20 21 15C14 17 9 10 13 3Z')
const improve=mark('Auto improve','M5 19L14 10 M8 6L11 3L20 12L17 15Z',mint)
const explore=mark('Auto explore','M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z',mint)
const seeking=mark('Seeking neighbors','M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14M16 16l5 5',mint)
const journey=mark('Go to','M5 19L18 6 M7 6H18V17',mint)
const done=mark('Done','M3.5 12L9.5 18L20 7','#cad8cd')
const ready=mark('Ready','M5 6L11 12L5 18 M13 6L19 12L13 18',mint)

function current(u:Unit):Mark {
  if(u.stance && Object.hasOwn(stances,u.stance)) return stances[u.stance]
  if(u.asleep) return rest
  if(u.seeking) return seeking
  if(u.auto) return roster[u.kind].skill==='improve'?improve:explore
  if(u.target!==null) return journey
  if(u.task && Object.hasOwn(tasks,u.task)) return tasks[u.task]
  return u.moves<=0?done:ready
}

export function status(u:Unit):Status {
  return current(u).info
}

export function drawStatus(c:CanvasRenderingContext2D,x:number,y:number,size:number,u:Unit) {
  const badge=current(u)
  // Compile paths once, on first use in a browser. The dark outer hairline
  // separates the gold rim from sand, snow and other bright terrain.
  badge.path??=new Path2D(badge.d)
  c.save()
  c.translate(x,y)
  c.scale(size/32,size/32)
  c.setLineDash([])
  c.shadowColor='transparent'
  c.lineCap=c.lineJoin='round'
  c.beginPath()
  c.arc(0,0,16,0,Math.PI*2)
  c.fillStyle='#0a1e2b'
  c.fill()
  c.beginPath()
  c.arc(0,0,14,0,Math.PI*2)
  c.strokeStyle='#bd9056'
  c.lineWidth=2
  c.stroke()
  c.beginPath()
  c.arc(0,0,14,Math.PI*1.05,Math.PI*1.82)
  c.strokeStyle='#f9d995'
  c.stroke()
  c.translate(-12,-12)
  c.strokeStyle=badge.ink
  c.lineWidth=Math.max(2.35,36/size)
  c.stroke(badge.path)
  c.restore()
}
