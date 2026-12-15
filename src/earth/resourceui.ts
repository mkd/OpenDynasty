// SPDX-License-Identifier: AGPL-3.0-only
import './resource.css'
import { districtDates } from './cityplans.ts'
import { tr, term } from './i18n.ts'
import { shoalAt } from './shoals.ts'
import { fishes } from './wildlife.ts'
import { techs } from './content.ts'
import { distance, hexNeighbor, neighbors } from './geography.ts'
import { escapeHtml } from './names.ts'
import { resourceArt } from './resourceart.ts'
import { cityResources, resourceAt, resourceEffect, resources, type ResourceId } from './resources.ts'
import { cityDefense, siteError } from './rules.ts'
import type { City, View } from './types.ts'

type Deposits = ReturnType<typeof cityResources>['deposits']
const directions = ['Northeast','East','Southeast','Southwest','West','Northwest']

function location(center:number,tile:number) {
  return term(tile===center?'City hex':directions.find((_,i)=>hexNeighbor(center,i)===tile)??'')
}

function status(deposits:Deposits,index:number) {
  const {active,locked,id}=deposits[index]
  if(active) return tr('Worked','En uso')
  if(locked) return tr('Needs ','Requiere ')+term(techs[resources[id].requires].name)
  // The simulation ranks all unlocked resources ahead of locked ones.
  return tr('Needs population ','Requiere población ')+(index+1)
}

// Use only what the viewer can see. Never infer a rival’s technology or workers.
function hexResourceInfo(v:View,tile:number,seen?:ReadonlySet<number>) {
  const known=(t:number)=>seen?seen.has(t):v.visible.includes(t)||v.explored.includes(t)
  if(!known(tile)) return
  const id=resourceAt(tile)
  if(!id) return
  const city=v.cities.find(c=>distance(c.tile,tile)<=1)
  if(city) {
    if(city.owner!==v.me) return {id,active:false,detail:tr('Near ','Cerca de ')+city.name}
    const {deposits}=cityResources(city,v.self)
    const index=deposits.findIndex(d=>d.tile===tile)
    const active=deposits[index].active
    return {id,active,detail:active?tr('Worked by ','En uso por ')+city.name:city.name+' · '+status(deposits,index)}
  }
  // Deep ocean and isolated peaks can be too far from any settlement.
  if([tile,...neighbors(tile)].every(t=>siteError(t,v.cities) && known(t))) {
    return {id,active:false,detail:tr('No city site within one hex','No hay sitio para una ciudad a un hexágono')}
  }
  const tech=resources[id].requires
  const detail=tr('Needs a city within one hex','Requiere una ciudad a un hexágono o menos')+(tech && !v.self.techs.includes(tech)?tr(' and ',' y ')+term(techs[tech].name):'')
  return {id,active:false,detail}
}

function art(id:ResourceId) {
  return `<span class="resource-art" aria-hidden="true">${resourceArt(id)}</span>`
}
function row(id:ResourceId,detail:string,active:boolean,name=resources[id].name) {
  return `<div class="resource-row" data-worked="${active}">
    ${art(id)}<div><div class="resource-label"><b>${term(name)}</b>
    <span>${resourceEffect(id)}</span></div><small>${escapeHtml(detail)}</small></div></div>`
}

export function hexResource(v:View,tile:number,seen?:ReadonlySet<number>) {
  const info=hexResourceInfo(v,tile,seen)
  if(!info) return ''
  return row(info.id,info.detail,info.active,info.id==='fish'?fishes[shoalAt(tile)]:resources[info.id].name)
}

/** A settler previews the same assignment as the first citizen of the new city. */
export function district(v:View,site:City|number,expanded=false,controls=false) {
  const city=typeof site==='number'?{tile:site,population:1}:site
  const totals=cityResources(city,v.self)
  const {deposits}=totals
  const defense=typeof site==='number'?totals.defense:cityDefense(site,v.self)
  const walls=defense-totals.defense
  const garrison=defense?tr('Defending units gain ','Las unidades defensoras ganan ')+defense+tr(' strength',' de fuerza')+
    (walls?tr(', including ',', incluidos ')+walls+tr(' from walls',' de las murallas'):'')+'.':''
  const legend=v.modern&&controls?
    '<p>'+tr('Map · Dashed gold shows reach. Turquoise marks your city border. Green rings show worked deposits.',
      'Mapa · La línea dorada discontinua indica el alcance. La turquesa marca la frontera y los anillos verdes los recursos activos.')+'</p>':''
  function pin(tile:number,locked:boolean,id:ResourceId) {
    if(!controls||!v.modern||typeof site==='number'||locked||site.owner!==v.me) return ''
    const selected=site.pin===tile
    const action=selected?tr('Unpin','Soltar'):tr('Pin','Fijar')
    const readonly=v.self.ready||v.self.eliminated||v.winner!==null
    const dates=districtDates(v,site,{pin:selected?undefined:tile})
    return `<div class="cs-pin">
      <small>${dates}</small>
      <button aria-label="${action} ${term(resources[id].name)} · ${location(site.tile,tile)}" data-city-ui="pin:${selected?'auto':tile}" aria-pressed="${selected}"${readonly?' disabled':''}>
      ${action}</button></div>`
  }
  if(!deposits.length) return `<small class="resource-empty">${tr('No resources on this hex or its neighbors.','No hay recursos en este hexágono ni en sus vecinos.')} ${garrison}</small>`+legend
  const worked=deposits.filter(d=>d.active).length
  const first=deposits[0].id
  const effect=worked?resourceEffect(totals):status(deposits,0)
  return `<details class="district"${expanded?' open':''}>
    <summary>
      ${art(first)}
      <span class="resource-overview">
        <span class="resource-label"><b>${typeof site==='number'?tr('First harvest','Primera cosecha'):tr('Local resources','Recursos locales')}</b>
        <span>${worked} ${tr('of','de')} ${deposits.length} ${tr('worked','en uso')}</span></span>
        <small>${worked<=1?term(resources[first].name)+' · ':''}${effect}</small>
      </span>
    </summary>
    ${deposits.map(({tile,id,active,locked},i)=>row(id,location(city.tile,tile)+' · '+status(deposits,i),active)+pin(tile,locked,id)).join('')}
    <p>${v.modern?tr('Each citizen works one local deposit. A pin takes priority over the governor. Dates preview the change.',
      'Cada habitante explota un recurso local. La selección manual tiene prioridad. Las fechas muestran el resultado previsto.'):
      tr('Each citizen automatically works one resource on the city hex or a neighboring hex. Food comes first, then production, defense and gold.',
      'Cada habitante explota un recurso de la ciudad o de un hexágono vecino. Tiene prioridad el alimento, seguido de la producción, la defensa y el oro.')} ${garrison||tr('Defense strengthens the garrison.','La defensa refuerza la guarnición.')}</p>
    ${legend}
  </details>`
}
