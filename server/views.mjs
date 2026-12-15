// SPDX-License-Identifier: AGPL-3.0-only
// Only used by seat-filtered list queries. Project two public fields without
// retrieving all the game snapshots. Use the actual winner, not the order of
// the remaining members (a player may have retired and bots have no member).
export function resultColumns(managed) {
  const json=managed?'state':'rooms.game'
  const root=managed?'$.game':'$'
  const winner=`json_extract(${json}, '${root}.winner')`
  const field=suffix=>`CASE WHEN ${winner} IS NOT NULL THEN
    json_extract(${json}, '${root}.players[' || ${winner} || '].${suffix}') END`
  return `${field('civ')} AS victor, ${field('projects[#-1]')} AS lastProject`
}

export function publicResult({victor,lastProject}) {
  if(!victor) return {}
  return {result:{civ:victor,route:lastProject==='colony'?'mars':'earth'}}
}

// Only pass projected room responses AFTER authentication and membership checks.
// The opaque token selects a private baseline, never a room or a user.
// A rolling log may retain founding events, evict some older entries, then
// append new events. Compare complete records, including unnumbered v1 news.
function reuseLog(previous,next) {
  if(!Array.isArray(previous) || !Array.isArray(next) || !previous.length) return
  const old=previous.map(e=>JSON.stringify(e)), fresh=next.map(e=>JSON.stringify(e))
  let prefix=0
  while(prefix<old.length && old[prefix]===fresh[prefix]) prefix++
  const index=old.indexOf(fresh[prefix],prefix)
  const start=index===-1?old.length:index
  if(!prefix && start===old.length) return
  if(!old.slice(start).every((item,i)=>item===fresh[prefix+i])) return
  return {length:old.length,prefix,start,tail:next.slice(prefix+old.length-start)}
}

function delta(before, after, base) {
  const changed={}, removed=[], lists={}
  for (const key of Object.keys(before)) if (after[key]===undefined) removed.push(key)
  for (const key of Object.keys(after)) {
    if (key==='explored' || after[key]===undefined || JSON.stringify(before[key])===JSON.stringify(after[key])) continue
    changed[key]=after[key]
    if (key==='self') {
      changed.self={...after.self}
      for(const field of ['news','history']) {
        const log=reuseLog(before.self[field],after.self[field])
        if(log) {
          lists[field]=log
          delete changed.self[field]
        }
      }
    }
  }
  const matches=(tile,i)=>tile===after.explored[i]
  const samePrefix=before.explored.every(matches)
  // D1 packs dense exploration into a bitset. Its next read enumerates the
  // old tiles in ascending order, then simulation appends new discoveries.
  const sortedPrefix=!samePrefix && before.explored.length>=8192 &&
    before.explored.slice().sort((a,b)=>a-b).every(matches)
  if (!samePrefix && !sortedPrefix) changed.explored=after.explored
  return {
    ...base, changed, removed, lists,
    ...(sortedPrefix ? {sortExplored:true} : {}),
    ...(samePrefix || sortedPrefix ? {exploredCount:before.explored.length, additions:after.explored.slice(before.explored.length)} : {}),
  }
}

export function viewDelivery() {
  const entries=new Map()
  // Keep serialized projections, never the canonical game. Charge two bytes
  // per JS code unit and keep at most 64 snapshots or 8 MiB per process.
  const budget=8*1024*1024
  let used=0
  return (room,user,token) => {
    if (!room?.view || !user || !token) return room
    const {view,...meta}=room
    const {explored,...self}=view.self
    const current={...view,self}
    const json=JSON.stringify(current)
    const size=json.length*2
    const now=Date.now()
    const old=entries.get(token)
    const viewToken=crypto.randomUUID()
    const snapshot={...meta,viewToken,view:current}
    if (size>budget) return snapshot
    for (const [key,item] of entries) {
      if (item.until>now && used+size<=budget && entries.size<64) break
      entries.delete(key)
      used-=item.size
    }
    entries.set(viewToken,{user,code:room.code,seat:view.me,revision:room.revision,json,size,until:now+120_000})
    if (!old || old.until<=now || old.user!==user || old.code!==room.code ||
        old.seat!==view.me || old.revision>=room.revision) return snapshot
    const patch=delta(JSON.parse(old.json),current,{token,revision:old.revision,seat:old.seat})
    if (JSON.stringify(patch).length>=json.length) return snapshot
    return {...meta,viewToken,delta:patch}
  }
}
