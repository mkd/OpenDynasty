// SPDX-License-Identifier: AGPL-3.0-only
import './resource.css'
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
  return tile===center?'City hex':directions.find((_,i)=>hexNeighbor(center,i)===tile)
}

function status(deposits:Deposits,index:number) {
  const {active,locked,id}=deposits[index]
  if(active) return 'Worked'
  if(locked) return 'Needs '+techs[resources[id].requires].name
  // The simulation ranks all unlocked resources ahead of locked ones.
  return 'Needs population '+(index+1)
}

// Use only what the viewer can see. Never infer a rival’s technology or workers.
function hexResourceInfo(v:View,tile:number,seen?:ReadonlySet<number>) {
  const known=(t:number)=>seen?seen.has(t):v.visible.includes(t)||v.explored.includes(t)
  if(!known(tile)) return
  const id=resourceAt(tile)
  if(!id) return
  const city=v.cities.find(c=>distance(c.tile,tile)<=1)
  if(city) {
    if(city.owner!==v.me) return {id,active:false,detail:'Near '+city.name}
    const {deposits}=cityResources(city,v.self)
    const index=deposits.findIndex(d=>d.tile===tile)
    const active=deposits[index].active
    return {id,active,detail:active?'Worked by '+city.name:city.name+' · '+status(deposits,index)}
  }
  // Deep ocean and isolated peaks can be too far from any settlement.
  if([tile,...neighbors(tile)].every(t=>siteError(t,v.cities) && known(t))) {
    return {id,active:false,detail:'No city site within one hex'}
  }
  const tech=resources[id].requires
  const detail='Needs a city within one hex'+(tech && !v.self.techs.includes(tech)?' and '+techs[tech].name:'')
  return {id,active:false,detail}
}

function art(id:ResourceId) {
  return `<span class="resource-art" aria-hidden="true">${resourceArt(id)}</span>`
}
function row(id:ResourceId,detail:string,active:boolean,name=resources[id].name) {
  return `<div class="resource-row" data-worked="${active}">
    ${art(id)}<div><div class="resource-label"><b>${name}</b>
    <span>${resourceEffect(id)}</span></div><small>${escapeHtml(detail)}</small></div></div>`
}

export function hexResource(v:View,tile:number,seen?:ReadonlySet<number>) {
  const info=hexResourceInfo(v,tile,seen)
  if(!info) return ''
  return row(info.id,info.detail,info.active,info.id==='fish'?fishes[shoalAt(tile)]:resources[info.id].name)
}

/** A settler previews the same assignment as the first citizen of the new city. */
export function district(v:View,site:City|number,expanded=false) {
  const city=typeof site==='number'?{tile:site,population:1}:site
  const totals=cityResources(city,v.self)
  const {deposits}=totals
  const defense=typeof site==='number'?totals.defense:cityDefense(site,v.self)
  const walls=defense-totals.defense
  const garrison=defense?`Defending units gain ${defense} strength${walls?', including '+walls+' from walls':''}.`:''
  if(!deposits.length) return `<small class="resource-empty">No resources on this hex or its neighbors. ${garrison}</small>`
  const worked=deposits.filter(d=>d.active).length
  const first=deposits[0].id
  const effect=worked?resourceEffect(totals):status(deposits,0)
  return `<details class="district"${expanded?' open':''}>
    <summary>
      ${art(first)}
      <span class="resource-overview">
        <span class="resource-label"><b>${typeof site==='number'?'First harvest':'Local resources'}</b>
        <span>${worked} of ${deposits.length} worked</span></span>
        <small>${worked<=1?resources[first].name+' · ':''}${effect}</small>
      </span>
    </summary>
    ${deposits.map(({tile,id,active},i)=>row(id,location(city.tile,tile)+' · '+status(deposits,i),active)).join('')}
    <p>Each citizen automatically works one resource on the city hex or a neighboring hex. Food comes first, then production, defense and gold. ${garrison||'Defense strengthens the garrison.'}</p>
  </details>`
}
