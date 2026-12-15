// SPDX-License-Identifier: AGPL-3.0-only
// Artwork is illustrative. City values and available orders always refer to the current view.
import { ageIndex, ageLabel } from './ages.ts'
import { displayDate } from './calendar.ts'
import { civs, production, projects, techs } from './content.ts'
import { forecast } from './forecast.ts'
import { neighbors, terrain } from './geography.ts'
import { count, term, tr } from './i18n.ts'
import { icon } from './icons.ts'
import { mediaPath } from './media.ts'
import { escapeHtml } from './names.ts'
import { currentBuild, growth } from './rules.ts'
import type { City, View } from './types.ts'

export const landscapes=['age','coast','ridge'] as const
export type Landscape=typeof landscapes[number]
export function landscape(ground:string,ring:readonly string[]):Landscape {
  if(ring.includes('coast')) return 'coast'
  if(ground==='hills'||ring.includes('mountains')||ring.filter(t=>t==='hills').length>=2) return 'ridge'
  return 'age'
}
export function localLandscape(city:City) {
  return landscape(terrain[city.tile],neighbors(city.tile).map(i=>terrain[i]))
}
export const landscapeName=(site:Landscape)=>site==='coast'?tr('Coast','Costa'):
  site==='ridge'?tr('Highlands','Sierra'):tr('Inland','Interior')
export function panoramaUrl(site:Landscape,age:number) {
  return mediaPath('panoramas/'+site+'-'+age+'.webp')
}
export function civicSummary(v:View,c:City) {
  const age=ageIndex(v.self), site=localLandscape(c), key=currentBuild(c,v.self)
  const item=production[key],eta=forecast(v,c)[key]
  const project=item?.category==='project'
  const founder=civs[v.players[c.founder].civ]
  const income=v.yields[c.id]
  const places=c.buildings.map(id=>term(production[id].name))
  const capacity=v.self.techs.includes('biology')?20:12
  const meters=[
    ['grain','Food',income.food],['wood','Production',income.production],['lore','Science',income.science],
    ['coin','Gold',income.gold],['sun','Faith',income.faith]
  ] as const
  const output=meters.map(([glyph,label,value])=>`<span>${icon(glyph)}<b>${value>0?'+':''}${value}</b><small>${term(label)}</small></span>`).join('')
  const works=item?`<div class="pv-line"><h3>${term(item.name)}</h3><span>${count(eta,'turn','turns','turno','turnos')}</span></div>
    <progress max="${item.cost}" value="${Math.min(c.production,item.cost)}" aria-label="${term('Production')}"></progress>
    <div class="pv-line"><small>${c.production} / ${item.cost} ${term('production')}</small>
    <small>+${income.production} ${tr('per turn','por turno')}</small></div>`:
    `<h3>${term('Research')}</h3><p>${tr('Converting production to science','Transformando producción en ciencia')}</p>`
  const extras=project?projects.filter(id=>v.self.projects.includes(id)).map(id=>'✓ '+term(production[id].name)):places
  return `<section class="pv-scene">
    <img alt="" src="${panoramaUrl(site,age)}" decoding="async">
    <div class="pv-head"><span class="kicker">${term(civs[v.self.civ].name)} · ${ageLabel(age)}</span>
      <h2 id="pv-title"><bdi>${escapeHtml(c.name)}</bdi></h2>
      <span>${landscapeName(site)} · ${tr('Founded by','Fundación de')} ${term(founder.name)} · ${displayDate(c.founded)}</span>
    </div>
    <div class="pv-tags">
      <button data-jump="population">${tr('Population','Población')} ${c.population} / ${capacity}</button>
      <button data-jump="district">${tr('Worked land','Terrenos')}</button>
      <button data-jump="garrison">${tr('Garrison','Guarnición')} · ${v.units.filter(u=>u.owner===v.me&&u.tile===c.tile).length}</button>
    </div>
  </section>
  <div class="pv-data">
    <section><h3>${tr('City output','Producción local')}</h3><div class="pv-output">${output}</div>
      <small>${c.population>=capacity?tr('At capacity','Población máxima'):
        tr('Food for growth','Alimentos para crecer')+' · '+c.food+' / '+growth(c)}</small>
    </section>
    <section><div class="pv-line"><span class="kicker">${term('In production')}</span>
      <button data-jump="catalogue">${tr('Manage','Gestionar')} ${icon('next')}</button></div>
      ${works}
      <small class="pv-built">${extras.join('  ·  ')}</small>
    </section>
  </div>`
}

const landmarks=['farming','writing','engineering','printing','steam','physics','computers','mars']
export function galleryPage(site:Landscape,age:number) {
  const tech=techs[landmarks[age]]
  return `<section class="pv-scene"><img src="${panoramaUrl(site,age)}" alt="" decoding="async">
    <div class="pv-head"><span class="kicker">OpenDynasty · ${tr('Through the ages','A través del tiempo')}</span>
    <h2 id="pv-title">${ageLabel(age)}</h2>
    <span>${term(tech.name)} · ${term(tech.effect)}</span></div>
    <div class="pv-tags">${landscapes.map(id=>`<button data-site="${id}" aria-pressed="${id===site}">${landscapeName(id)}</button>`).join('')}</div>
  </section>
  <nav class="pv-ages" aria-label="${tr('Ages','Edades')}">
  ${landmarks.map((_,i)=>`<button data-age="${i}" aria-pressed="${age===i}"><small>0${i+1}</small>${ageLabel(i)}</button>`).join('')}
  </nav>`
}

