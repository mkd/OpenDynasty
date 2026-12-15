// SPDX-License-Identifier: AGPL-3.0-only
import { neighbors,terrain } from './geography.ts'
import type { Game,News } from './types.ts'

export type Memory=News & {ground?:string,landmark?:'harbor'|'inland',district?:string[]}

// Freeze only known geography. No current owner, army or city data are
// consulted when a later player opens the historical map.
export function remember(g:Game,seat:number,e:News) {
  if(!g.modern) return
  const p=g.players[seat]
  if(!['found','contact','capture','trade','diplomacy','loss'].includes(e.kind??'')&&
     !['government','religion','victory','finalRace','era','age','tradition','patron','program'].includes(e.key??'')) return
  const entry:Memory={...e}
  if(e.tile!==undefined) {
    // Founding and ownership transfers are always seen by the participants.
    const witnessed=['found','capture','loss'].includes(e.kind??'')||p.explored.includes(e.tile)
    if(witnessed) {
      entry.ground=terrain[e.tile]
      const known=new Set(p.explored)
      entry.district=neighbors(e.tile).map(i=>known.has(i)?terrain[i]:'')
    }
    if(e.kind==='found'&&g.frontier) {
      if(e.tile===g.frontier.harbor)entry.landmark='harbor'
      if(e.tile===g.frontier.inland)entry.landmark='inland'
    }
  }
  const story=p.history??=[]
  story.push(entry)
  // Retain the origin and first treaties even in very long campaigns.
  if(story.length>384)story.splice(64,story.length-384)
}
export function archive(g:Game,seat:number) {
  const events=g.players[seat].history??[]
  return events.filter(e=>e.audience===seat)
}
