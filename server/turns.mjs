// SPDX-License-Identifier: AGPL-3.0-only
// Wall clocks belong to live rooms. The game and named checkpoints stay
// deterministic and the clients never supply a deadline or elapsed time.
import { applyCommand } from '../src/earth/engine.ts'
import { report } from '../src/earth/messages.ts'
import { news } from '../src/earth/state.ts'

export const timedOut = 'The turn deadline passed. Your seat is safe. Review the new turn before giving orders.'
export const clockError = 'Choose unlimited turns, 5 minutes, 1 hour or 24 hours.'
export const validClock = value => value === undefined || [0,5,60,1440].includes(value)

export function lobbyClock(minutes) {
  return minutes ? {minutes, graceMs:minutes===5?60_000:300_000} : undefined
}

export function nextClock(clock, previousTurn, game) {
  if (!clock || !game) return clock
  if (game.winner!==null || game.players.filter(p=>!p.bot&&!p.eliminated).length<2) return undefined
  if (game.turn===previousTurn) return clock
  const duration=clock.minutes*60_000
  return clock.remainingMs===undefined ? {...clock,deadline:Date.now()+duration}
    : {...clock,remainingMs:duration+clock.graceMs}
}

export function clockChange(clock, pause) {
  if (!clock || typeof pause!=='boolean') return
  const {minutes,graceMs,remainingMs,deadline}=clock
  if (pause && deadline) return {minutes,graceMs,remainingMs:Math.max(0,deadline+graceMs-Date.now())}
  if (!pause && remainingMs!==undefined) return {minutes,graceMs,deadline:Date.now()+remainingMs-graceMs}
}

export const expired = clock => !!clock?.deadline && Date.now() >= clock.deadline+clock.graceMs

// Resolve at most one round on a member's next visit, even after long downtime.
// End turn is the normal Wait for idle units and keeps existing routes intact.
export function waitForAbsent(game) {
  const turn=game.turn
  const waiting=game.players.flatMap((p,i)=>!p.bot&&!p.ready&&!p.eliminated?[i]:[])
  for (const seat of waiting) {
    if (game.turn!==turn || game.winner!==null) break
    game=applyCommand(game,seat,{type:'end'})
  }
  game.players.forEach((p,i)=>{
    if (p.bot) return
    const reason=waiting.includes(i)?'Your unissued orders waited. You keep your seat.':
      'Unfinished players waited and kept their seats.'
    const notice=report('deadline',{turn,reason})
    news(game,i,p.living?notice:notice.text)
  })
  return game
}

// Receipts stay on the private seat, outside named saves and public projections.
// Keep a small window. An older request still cannot pass the revision check.
export function receiptFor(body, history, Failure) {
  if (body.requestId===undefined) return
  const {requestId:id, revision, command}=body
  if (typeof id!=='string' || !/^[a-f0-9]{32}$/.test(id) || !Number.isSafeInteger(revision) ||
      !command || typeof command!=='object' || Array.isArray(command))
    throw new Failure(400,'Invalid order receipt.')
  const signature=JSON.stringify(Object.entries(command).sort(([a],[b])=>a<b?-1:a>b?1:0))
  if (signature.length>1536) throw new Failure(400,'Order too large.')
  const existing=history.find(r=>r.id===id)
  if (existing && (existing.signature!==signature || existing.revision!==revision+1))
    throw new Failure(409,'This order identifier already belongs to a different order.')
  const ack={id,revision:revision+1}
  return {ack, replay:!!existing, next:[...history.slice(-7),{...ack,signature}]}
}
