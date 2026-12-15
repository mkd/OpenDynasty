// SPDX-License-Identifier: AGPL-3.0-only
import { roster } from './roster.ts'
import { announce, atWar, net, ongoing, tradeOrder } from './trade.ts'
import type { Game, View } from './types.ts'

// The rival may use only its own sight and terms made public by both seats.
// The ordinary diplomacy order performs any resulting treaty or declaration.
export function frontierDiplomacy(g:Game,v:View):'war'|'accept'|'decline'|void {
  const me=v.me, other=1-me, relation=v.relations[other]
  const t=g.trade??={}, turn=v.turn, fair=v.frontier!.crossing
  const contested=v.units.some(u=>u.owner===other&&u.tile===fair&&roster[u.kind].combat)
  const distrust=(t.brokenUntil??0)>turn
  const risk=contested?'A guard occupies River Fair.':distrust?'A recent promise was broken.':''
  const protectedPass=(t.promiseUntil??0)>turn
  const trade=(choice:'accept'|'decline'|'counter',reason:string)=>
    tradeOrder(g,me,{type:'trade',choice},reason)

  if(relation.endsWith('offered')) {
    if(risk) {
      announce(g,'Treaty declined. '+risk)
      return 'decline'
    }
    announce(g,atWar(relation)?'Peace accepted. The fair is clear.':'Alliance accepted. Trade can pass safely.')
    return 'accept'
  }
  if(atWar(relation)) return

  if(contested&&relation==='peace'&&!protectedPass&&v.difficulty!=='easy') {
    if(t.warning===undefined) {
      t.warning=turn+(v.difficulty==='hard'?2:3)
      announce(g,'Withdraw your guard from River Fair before turn '+t.warning+' to avoid war.')
    } else if(turn>=t.warning) {
      announce(g,'War declared. River Fair remained occupied after the warning.')
      return 'war'
    }
  } else if(t.warning!==undefined) {
    delete t.warning
    announce(g,'The warning has been lifted. River Fair is open to talks.')
  }

  if(t.offer&&t.offer.from===other) {
    if(risk) return trade('decline','Passage refused. '+risk)
    // A carrier can earn one gold on a bypass. A high toll leaves no
    // advantage over that alternative, unless Easy chooses cooperation.
    const gain=net(t.offer,me)-(t.offer.carrier===me?1:0)
    if(gain<=0&&v.difficulty!=='easy') {
      if(t.offer.counter) return trade('decline','Passage refused. The bypass pays as much without a toll.')
      return trade('counter','Counteroffer · 1 gold toll. At 2, the bypass pays just as much.')
    }
    return trade('accept','Passage accepted. Both cities benefit from sharing the crossing.')
  }
  if(contested) {
    if(t.route?.status==='open') tradeOrder(g,me,{type:'trade',choice:'close'})
    if(t.offer) {
      delete t.offer
      if(!t.warning) announce(g,'Offer withdrawn. A guard occupies River Fair.')
    }
    return
  }
  if(t.offer&&turn-t.offer.turn>=5) {
    delete t.offer
    t.cooldown=turn+3
    return announce(g,'The offer lapsed. Propose your own terms when talks reopen.')
  }
  if(!t.offer&&!ongoing(t.route)&&!distrust&&!t.cooldown&&v.cities.some(c=>c.owner===me))
    tradeOrder(g,me,{type:'trade',choice:'offer',toll:1})
}
