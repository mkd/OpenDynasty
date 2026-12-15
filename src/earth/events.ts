// SPDX-License-Identifier: AGPL-3.0-only
import type {EventKind, News, View} from './types.ts'

// Joining, restoring a save and reconnecting begin with a snapshot. Older
// reports stay in the chronicle without replaying their sounds or captions.
export function freshEvents(before:View|null|undefined, after:View):News[] {
  if(!before || before.me!==after.me || before.turn>after.turn) return []
  const cursor=before.self.news.at(-1)?.id??0
  return after.self.news.filter(e=>e.audience===after.me && (e.id??0)>cursor)
}

const priority:Partial<Record<EventKind,number>>={
  loss:9,defend:8,capture:7,battle:6,blocked:5,trade:4,contact:3,discovery:2,recruit:1
}
export function eventHighlights(events:News[]) {
  // Stable order within the same priority. Keep the underlying history in time order.
  const rank=(e:News)=>priority[e.kind??'report']??0
  return events.filter(rank).sort((a,b)=>rank(b)-rank(a))
}
