// SPDX-License-Identifier: AGPL-3.0-only
import type {Room, View} from './types.ts'

type Patch={
  token:string, revision:number, seat:number, changed:Partial<View>, removed:(keyof View)[],
  lists:Partial<Record<'news'|'history',{length:number,prefix:number,start:number,tail:unknown[]}>>,
  exploredCount?:number, additions?:number[], sortExplored?:true
}
type Delivery=Room & {delta?:Patch}

// Do not mutate the last view. Animation, selection and event delivery still
// need it. A missing baseline requests a full read instead of replaying a write.
export function unpack(room:Delivery,base?:Room):Room|null {
  if(!room.viewToken) return room
  const {delta,...next}=room
  if(delta) {
    if(!base?.view || base.code!==room.code || base.viewToken!==delta.token ||
      base.revision!==delta.revision || base.view.me!==delta.seat || room.revision<=base.revision) return null
    const view={...base.view,...delta.changed}
    for(const key of delta.removed) Reflect.deleteProperty(view,key)
    if(delta.exploredCount!==undefined) {
      if(base.view.explored.length!==delta.exploredCount || !Array.isArray(delta.additions)) return null
      const prior=delta.sortExplored?base.view.explored.slice().sort((a,b)=>a-b):base.view.explored
      view.explored=prior.concat(delta.additions)
    }
    for(const field of ['news','history'] as const) {
      const log=delta.lists[field]
      if(!log) continue
      const previous=Reflect.get(base.view.self,field)
      if(!delta.changed.self || !Array.isArray(previous) || previous.length!==log.length ||
        log.prefix<0 || log.prefix>log.start || log.start>log.length || !Array.isArray(log.tail)) return null
      view.self={...view.self}
      Reflect.set(view.self,field,[...previous.slice(0,log.prefix),...previous.slice(log.start),...log.tail])
    }
    next.view=view
  }
  if(!next.view || !Array.isArray(next.view.explored) || !next.view.self) return null
  return {...next,view:{...next.view,self:{...next.view.self,explored:next.view.explored}}}
}
