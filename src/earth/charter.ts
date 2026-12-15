// SPDX-License-Identifier: AGPL-3.0-only
import { report } from './messages.ts'
import { neighbors,terrain,riverTiles } from './geography.ts'
import { cityName } from './names.ts'
import { check,news,totals } from './state.ts'
import type { City,Empire,Game,Yield } from './types.ts'

export const traditions={tide:'Tide readers',terrace:'Terrace keepers',forge:'Hill guilds'}
export type Tradition=keyof typeof traditions
export type Heritage={choice:Tradition,name:string,authored?:true}
export type CivicOrder=
 | {type:'tradition',choice:Tradition,name?:string}
 | {type:'patron'|'assembly',city:number}

export function benefits(tile:number,choice:Tradition) {
  const close=[tile,...neighbors(tile)]
  const slot=choice==='tide'?'gold':choice==='terrace'?'food':'production'
  const local=choice==='tide'?close.some(t=>terrain[t]==='coast'):
    choice==='terrace'?close.some(t=>riverTiles.has(t)||terrain[t]==='grass'):
    close.some(t=>terrain[t]==='hills'||terrain[t]==='mountains')
  return {slot,amount:local?2:1} as const
}
export function addCharterYield(out:Yield,c:City,p:Empire) {
  if(!p.modern) return
  if(p.heritage) {
    const {slot,amount}=benefits(c.tile,p.heritage.choice)
    out[slot]+=amount
  }
  if(p.patron===c.id) {out.science+=3;out.faith++}
}
export const assemblyScience=(y:Yield)=>6+y.science*2
export function charterOrder(g:Game,me:number,c:CivicOrder) {
  const p=g.players[me]
  check(g.modern,'This campaign uses the original civic rules.')
  if(c.type==='tradition') {
    check(typeof c.choice==='string'&&Object.hasOwn(traditions,c.choice)&&g.cities.some(x=>x.owner===me),'Choose a tradition after founding a city.')
    check(!p.heritage||p.heritage.choice===c.choice,'Founding traditions last for this campaign.')
    const name=c.name===undefined?traditions[c.choice]:cityName(c.name,[])
    const renamed=!!p.heritage
    // A player can type the exact English name of a built-in tradition.
    // Only the server-selected default is safe to translate on display.
    const authored=p.living&&c.name===undefined
    p.heritage=authored?{choice:c.choice,name,authored:true}:{choice:c.choice,name}
    return news(g,me,report(renamed?'traditionRename':'tradition',authored?{name,authored:1}:{name}))
  }
  const city=g.cities.find(x=>x.id===c.city&&x.owner===me)
  check(city&&p.religion,'Choose a city and establish a faith first.')
  if(c.type==='patron') {
    check(!p.patron&&p.faith>=30,'Dedicate one city for 30 faith.')
    p.patron=city.id
    p.faith-=30
    return news(g,me,report('patron',{city:city.name}),city.tile,'build')
  }
  check(c.type==='assembly'&&p.faith>=60&&(p.nextAssembly??0)<=g.turn,'A scholarly assembly requires 60 faith and a five-turn break.')
  const grant=assemblyScience(totals(g,me).yields[city.id])
  p.faith-=60;p.science+=grant;p.nextAssembly=g.turn+5
  news(g,me,report('assembly',{city:city.name,grant}),city.tile,'build')
}
export function botCharter(g:Game,me:number) {
  const p=g.players[me],city=g.cities.find(c=>c.owner===me)
  if(!city||!g.modern) return
  if(!p.heritage) {
    const choices:Tradition[]=['forge','terrace','tide']
    const choice=choices.find(id=>benefits(city.tile,id).amount===2)??choices[g.frontier?0:me%3]
    charterOrder(g,me,{type:'tradition',choice})
  }
  if(!p.religion) return
  if(!p.patron&&p.faith>=30) charterOrder(g,me,{type:'patron',city:city.id})
  else if(p.faith>=100&&(p.nextAssembly??0)<=g.turn&&g.difficulty!=='easy')
    charterOrder(g,me,{type:'assembly',city:city.id})
}
