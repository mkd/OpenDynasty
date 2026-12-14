// SPDX-License-Identifier: AGPL-3.0-only
// Original motion studies, CC BY-SA 4.0.
import type { Unit } from './types.ts'
import { roster } from './roster.ts'
import { add, mix, mul, sub, type Point } from './modelmesh.ts'

export type Gesture = 'idle'|'sentry'|'fortifying'|'fortified'|'recover'|'sleep'|'work'|'survey'
type Actor=Pick<Unit,'id'|'kind'|'stance'|'asleep'|'task'|'auto'>

export function gestureFor(unit?:Actor):Gesture {
  if(!unit) return 'idle'
  if(unit.stance) return unit.stance
  if(unit.asleep) return 'sleep'
  if(unit.auto && roster[unit.kind].skill==='scout') return 'survey'
  if(unit.auto || (unit.task && ['farm','mine','road','repair'].includes(unit.task))) return 'work'
  return 'idle'
}

// Integer phase offsets let two members of a formation keep different rhythms
// while sharing the same small set of cached frames. Zero time is the resting
// key pose, including when reduced motion is enabled.
export function motionFrame(timeMs:number,moving:boolean,detailed:boolean,unit?:Actor) {
  const gesture=moving ? 'idle' : gestureFor(unit)
  const steps=moving ? detailed ? 24 : 16 : 32
  const interval=moving ? 34 : gesture==='sleep'||gesture==='recover' ? 173 : 131
  const offset=!moving && timeMs && unit ? unit.id*17 : 0
  return {gesture,steps,frame:(Math.floor(timeMs/interval)+offset)%steps}
}

function smooth(x:number) {
  const a=Math.max(0,Math.min(1,x))
  return a*a*(3-2*a)
}

export function posture(t:number,gesture:Gesture='idle') {
  const wave=Math.cos(t)
  const lookout=gesture==='sentry'||gesture==='survey'
  const rest=gesture==='recover' ? .74 : gesture==='sleep' ? 1 : 0
  const brace=gesture==='fortifying' ? .29+.65*smooth(.5+.65*wave) :
    gesture==='fortified' ? .943+.049*wave : 0
  const sweep=lookout ? Math.tanh(1.43*Math.sin(t)) : 0
  const shade=lookout ? smooth((wave+.92)*1.13) : 0
  const work=gesture==='work' ? .5+.5*Math.cos(t*2) : 0
  return {brace,sweep,shade,rest,work,lookout}
}

// Solve the two rigid links of the arm against a wrist target. The outward
// direction follows the hand from the side to the brow without flipping elbows.
export function armJoint(shoulder:Point,wrist:Point,side:number) {
  const delta=sub(wrist,shoulder)
  const d=Math.hypot(...delta)||1
  const [x,y,z]=mul(delta,1/d)
  const pole:Point=[side*.81*(1-x*x),-side*.81*x*y-z,-side*.81*x*z+y]
  const height=Math.sqrt(Math.max(0,.325**2-d*d*.25))
  return add(mix(shoulder,wrist,.5),mul(pole,height/(Math.hypot(...pole)||1)))
}
