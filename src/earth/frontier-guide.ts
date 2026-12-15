// SPDX-License-Identifier: AGPL-3.0-only
import { readPref, writePref } from './preferences.ts'
import { readyForOrders } from './duty.ts'
import type { Command, View } from './types.ts'

const topics=['site','worker','fair']
const hidden=new Set(topics.filter(id=>readPref('tip-'+id)==='hidden'))
export function dismissTip(id:string) {
  if(!topics.includes(id)) return
  hidden.add(id)
  writePref('tip-'+id,'hidden')
}
export function resetTips() {
  hidden.clear()
  for(const id of topics) writePref('tip-'+id,'show')
}
function prompt(id:string,title:string,text:string,action:string) {
  if(hidden.has(id)) return ''
  return `<section class="highlight frontier-guide" aria-label="Frontier tip">
    <div class="between"><b>${title}</b><button class="plain" data-hide-tip="${id}" aria-label="Dismiss tip">×</button></div>
    <small>${text}</small>${action}</section>`
}
export function frontierGuide(v:View,actions:Command[],selected:number|null) {
  const f=v.frontier
  if(!f||v.turn>25||v.winner!==null||v.self.ready||v.self.eliminated) return ''
  const mine=v.units.filter(u=>u.owner===v.me)
  function action(cmd:Command,title:string) {
    return `<button data-action="${actions.push(cmd)-1}">${title}</button>`
  }
  if(!v.self.founded) {
    const settler=mine.find(u=>u.kind==='settler')
    if(!settler||selected!==settler.id||hidden.has('site')) return ''
    if(settler.tile===f.inland)
      return prompt('site','At the inland site',
        'Masonry unlocks stone. Found a city here to collect the toll on a signed River Fair route.'+
        (settler.moves?'':' End the turn to recover movement.'),'')
    if(settler.target===f.inland)
      return prompt('site','Walking inland','End the turn to continue. The settler will stop at the inland site for your orders.','')
    if(settler.tile!==f.harbor)
      return prompt('site','Choose a site','The harbor has fish. Inland stone lies closer to the River Fair.',
        `<button data-focus="${f.inland}">Locate inland site</button>`)
    return prompt('site','Harbor or inland?',
      'Fish after Sailing here. Inland, get stone after Masonry and reach the fair sooner. Moving costs time.',
      readyForOrders(settler)?action({type:'goto',unit:settler.id,tile:f.inland},'Walk inland'):'')
  }
  const worker=mine.find(u=>u.kind==='worker'&&readyForOrders(u))
  if(worker&&(selected===null||selected===worker.id)&&!hidden.has('worker')&&v.turn<=6)
    return prompt('worker','Delegate local work','Your worker can improve nearby land as you learn new skills. Take control again at any time.',
      action({type:'auto',unit:worker.id},'Delegate to worker'))
  if(v.self.contacts.length)
    return v.trade?.route||v.trade?.cooldown?'':prompt('fair','Your first neighbor','Check World for agreements. Review the route and terms before you decide.',
      '<button data-tab="world">Review agreements</button>')
  const scout=mine.find(u=>u.kind==='explorer')
  const locate=`<button data-focus="${f.crossing}">Locate River Fair</button>`
  if(scout&&scout.id===selected) {
    if(!readyForOrders(scout)) return ''
    return prompt('fair','Meet at the River Fair','The crossing is public. Your explorer stops on contact.',locate)
  }
  if(selected!==null&&selected!==worker?.id) return ''
  return prompt('fair','Meet at the River Fair','The crossing is public. Send an explorer there with Seek neighbors. It will stop on contact.',
    scout&&readyForOrders(scout)?`<button data-unit="${scout.id}">Select explorer</button>`+locate:locate)
}
