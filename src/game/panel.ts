// SPDX-License-Identifier: AGPL-3.0-only
import { buildings, houses, labels, priorities, resources, scenarios, sites, techs, neighbors, weather, weatherText,
  type Cost, type Game, type Option, type Priority } from './rules.ts'
import { defense, era, income, owned, production, renown, sight, tier } from './economy.ts'
import { icon } from './icons.ts'

export const pages = { realm:'Realm', lore:'Discoveries', treaty:'Council' } as const
export type Page = keyof typeof pages

export function price(cost:Cost) {
  return resources.filter(r=>cost[r]).map(r=>`<span class="value ${r}" title="${labels[r]}">${icon(r)}${cost[r]}<span class="sr"> ${labels[r]}</span></span>`).join('')
}
export function treasury(g:Game) {
  const net = income(g)
  return resources.filter(r=>r!=='guard'||g.mode==='crown').map(r=>
    `<button data-ui="ledger" class="balance ${r}" aria-label="${labels[r]} ${g.nations[0].stock[r]}, plus ${net[r]} per turn" title="${labels[r]}">
      ${icon(r)}<span><small>${labels[r]}</small><b>${g.nations[0].stock[r]}</b>${net[r]?`<em>+${net[r]}</em>`:''}</span>
    </button>`).join('')
}
export function ledger(g:Game) {
  const local = owned(g,0).map(i=>`<div class="between"><span>${sites[i].name}</span><div>${price(production(g,i))}</div></div>`).join('')
  return `<p>Green numbers show the next harvest. Guards stay until lost in a claim.</p>${local}
    <p>${weather[g.climate[g.turn]]} · ${weatherText[g.climate[g.turn]]}${g.peaceUntil>=g.turn?' · Pact +2 gold':''}</p>
    <div class="between"><b>Next harvest</b><div>${price(income(g))||'Found your capital first'}</div></div>
    <p>Each town carries out its standing priority every turn. Switch priorities freely before you end your turn.</p>`
}
export function objective(g:Game) {
  const mode = scenarios[g.mode], linked=g.nations[0].capital>=0
  return `<div class="between"><span class="kicker">${era(g)}</span><b>Turn ${g.turn} / ${mode.turns}</b></div>
    <button class="heading" data-ui="help">${mode.name} ${icon('compass')}</button>
    ${linked ? `<div class="scores">${g.nations.map((n,i)=>`<div class="house${i}">
      <div class="between"><strong>${i?'Veyr':'You'}</strong><span>${n.sent}/${mode.target} grain</span></div>
      <div class="rail"><i style="width:${Math.min(100,n.sent/mode.target*100)}%"></i></div></div>`).join('')}</div>` :
      `<div class="switch">${(['crown','winter'] as const).map(m=>`<button data-mode="${m}" aria-pressed="${g.mode===m}">${m==='crown'?'Campaign':'Quick game'}</button>`).join('')}</div>`}
    `
}
export function court(g:Game, selected:number, page:Page, opts:Option[]) {
  const n = g.nations[0], location = sites[selected]
  const city = sight(g,0,selected) ? g.cities[selected] : null
  const head = (label:string,title:string,text='')=>`<div class="kicker">${label}</div><h2>${title}</h2>${text?`<p>${text}</p>`:''}`
  const order = (o:Option|undefined, main=false)=>{
    if (!o) return ''
    const cmd = o.command
    const hint = cmd.type==='found' ? '' : o.text
    return `<button class="action ${main?'primary':''}" data-order="${opts.indexOf(o)}" ${o.reason?'disabled':''}>
      <span class="between"><b>${o.title}</b><span>${price(o.cost)||icon('next')}</span></span>
      ${hint?`<small>${hint}</small>`:''}${o.reason?`<small class="reason">${o.reason}</small>`:''}</button>`
  }
  const action = (type:Option['command']['type'],main=false)=>order(opts.find(({command:c})=>c.type===type && (!('site'in c)||c.site===selected)),main)
  const shipment = ()=>action('road',true)+action('ship',true)
  if (g.result) return head('Final record', resultTitle(g),g.result.reason)+
    `<button class="primary" data-ui="result">See results</button><button data-ui="log">Read chronicle</button>`
  if (n.capital===-1) {
    return head('Your first decision','Choose a capital',scenarios[g.mode].summary)+
      [0,1].map(i=>`<button class="opening" data-site="${i}" aria-pressed="${i===selected}">
        ${icon(i?'tower':'port')}<span><b>${sites[i].name}</b>
        <small>${i?'Control the pass and collect tolls.':'Harvest the delta and trade by sea.'}</small>
        <span class="rates">${price(i ? {grain:3,wood:2,coin:2,lore:1}:{grain:5,wood:1,coin:1,lore:1})} <small>per turn</small></span></span>
      </button>`).join('')+`<p class="muted">House Veyr will settle the other site.</p>`
  }
  if (page==='lore') {
    return head(n.tech.length+' of '+(g.mode==='crown'?7:6)+' discovered','Discoveries','Switch a city to Study or build a library to earn knowledge.')+
      action('tower',true)+opts.filter(o=>o.command.type==='learn').map(o=>order(o)).join('')+
      n.tech.map(t=>`<div class="done">${icon('check')}${techs[t].name} · ${techs[t].text}</div>`).join('')
  }
  if (page==='treaty') {
    return head('Foreign affairs',houses[1], 'Based in '+sites[1-n.capital].name+'. '+(g.peaceUntil>=g.turn?
      'Peace through turn '+g.peaceUntil+'. Each house earns 2 extra gold per turn.':'The pass collects a toll of 1 gold from each coastal shipment. Navigation avoids it.'))+
      (g.mode==='crown'?`<p>Rival guard ${g.nations[1].stock.guard} · Your guard ${n.stock.guard}</p>`:'')+
      action('accept',true)+action('decline')+shipment()+action('pact')+action('train')+ '<h3>Market</h3>'+action('buy')+action('sell')
  }
  const offer = g.offer===g.turn ? '<div class="kicker">Treaty offer · Free decision</div>'+action('accept',true)+action('decline') : ''
  const frontier = neighbors(n.capital).some(i=>sight(g,0,i) && g.cities[i]?.owner===1)
  const exposed = g.mode==='crown' && frontier && g.peaceUntil<g.turn &&
    g.nations[1].stock.guard+4>defense(g,n.capital)
  const warning = exposed ? '<p class="danger">Veyr could claim your capital. Raise guards, build walls or seek a pact.</p>' : ''
  const census = offer + warning + `<div class="cities">${owned(g,0).map(i=>`<button data-site="${i}" aria-pressed="${i===selected}">${sites[i].name}</button>`).join('')}
    <button data-site="2" aria-pressed="${selected===2}">Alder</button><button data-ui="regions">All sites</button></div>`
  if (selected===2) return census+head('Independent council','Alder',scenarios[g.mode].summary)+shipment()+action('buy')
  if (!sight(g,0,selected)) return census+head('Beyond your borders','Uncharted land','Survey this region to uncover a resource cache and see who controls it. You can settle next to any of your cities.') + action('explore',true)
  if (!city) return census+head(location.kind,location.name,location.text)+
    `<p>Local yield ${price({[location.bonus]:1})} plus a standing priority.</p>`+action('settle',true)
  if (city.owner===1) return census+head('House Veyr · '+tier(city),location.name,location.text)+
    (g.mode==='crown'? `<p>Defense ${defense(g,selected)} · Your guard ${n.stock.guard}</p>`+action('attack',true)+action('train'):'')+
    `<button data-page="treaty">Visit council</button>`
  const priority = (Object.keys(priorities) as Priority[]).map(choice=>{
    const i=opts.findIndex(({command:c})=>c.type==='priority' && c.site===selected && c.choice===choice)
    return `<button ${i<0?'disabled':'data-order="'+i+'"'} aria-pressed="${choice===city.priority}">${icon(choice)}${priorities[choice]}</button>`
  }).join('')
  return census+head(location.kind+' · '+tier(city),location.name)+
    `<div class="between"><span>${price(production(g,selected))}</span><span class="muted">per turn</span></div>
    <div class="between"><h3>Standing priority</h3><span class="muted">Free</span></div>
    <div class="switch priorities">${priority}</div>`+shipment()+
    (!n.road?'<p class="muted">Or select a ? on the map to send scouts.</p>':'')+
    (g.mode==='crown'? `<div class="between"><h3>Defense ${defense(g,selected)}</h3><span>Guard ${n.stock.guard}</span></div>`+action('train'):'')+
    '<h3>City buildings</h3>'+opts.filter(({command:c})=>c.type==='build'&&c.site===selected).map(o=>order(o)).join('')+
    city.buildings.map(b=>`<div class="done">${icon('check')}${buildings[b].name} · ${buildings[b].text}</div>`).join('')+
    `<p>Founded by ${houses[city.founder]} on turn ${city.founded}. ${location.text}</p>`
}
export function resultTitle(g:Game) {
  return g.result?.winner===0 ? 'Victory' : g.result?.winner===1 ? 'Defeat' : 'A divided valley'
}
export function scores(g:Game) {
  const count = (amount:number,noun:string)=>amount+' '+(amount===1?noun:noun.slice(0,-1)+'ies')
  return g.nations.map((n,i)=>`<h3 class="house${i}">${houses[i]} · ${renown(g,i===0?0:1)} renown</h3>
    <p>${n.sent} grain delivered · ${count(owned(g,i===0?0:1).length,'city')} · ${count(n.tech.length,'discovery')}</p>`).join('')
}
