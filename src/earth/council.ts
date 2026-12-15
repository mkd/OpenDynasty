// SPDX-License-Identifier: AGPL-3.0-only
import { buyLabel } from './purchase.ts'
import type { RoomSummary } from './types.ts'
import { ageName } from './ages.ts'
import { infrastructurePanel } from './infrastructure.ts'
import { displayDate, turnLabel } from './calendar.ts'
import { orbitPanel } from './flight.ts'
import { prefs } from './preferences.ts'
import { count, term, tr } from './i18n.ts'
import { civicPanel,reformHint } from './charter-panel.ts'
import { programPanel } from './program.ts'
import { exchangePanel } from "./exchange-panel.ts"
import { civs, governments, idleResearch, nextTech, production, projects, religions, techs } from './content.ts'
import { terrain, riverTiles, tilePosition } from './geography.ts'
import { hexNeighbor } from './grid.ts'
import { directions } from './hex-cursor.ts'
import { availableMoves, shipSiteError } from './rules.ts'
import { icon } from './icons.ts'
import { CITY_NAME_LIMIT, escapeHtml, nextCityName } from './names.ts'
import { alternatives, comparison } from './upgrades.ts'
import { frontierGuide } from './frontier-guide.ts'
import { growthLabel } from './pieces.ts'
import { resourceAt, resources as deposits } from './resources.ts'
import { district, hexResource } from './resourceui.ts'
import { forecast, improvementForecast } from './forecast.ts'
import { portrait } from './atlas.ts'
import { roster, canAutomate, skills } from './roster.ts'
import { mission, onWatch, readyForOrders } from './duty.ts'
import { tradePanel } from './tradeui.ts'
import { status } from './status.ts'
import { ratingLine, ratingPanel } from './ratings.ts'
import { buildError, canFortify, cost, currentBuild, growth, improveError, movement, rushCost, siteError } from './rules.ts'
import { researchTarget } from './state.ts'
import type { City, Command, Improvement, Unit, View, Yield } from './types.ts'

export const sections={land:'Map',science:'Research',state:'Society',world:'World'}
export type Section=keyof typeof sections
export type Selection={unit:number|null,tile:number,section:Section,route:boolean}
const defs={food:'grain',production:'wood',science:'lore',gold:'coin',faith:'sun'} as const
const names={food:'Food',production:'Production',science:'Science',gold:'Gold',faith:'Faith'}
const heading=(label:string,title:string)=>`<div class="kicker">${label}</div><h2>${title}</h2>`
const bar=(now:number,max:number)=>`<div class="rail"><i style="width:${Math.min(100,100*now/max)}%"></i></div>`
const tileName=(i:number)=>term(terrain[i][0].toUpperCase()+terrain[i].slice(1))+(riverTiles.has(i)?tr(' · River',' · Río'):'')
const rise=(value:number)=>value>0?'+'+value:String(value)
function improvementHint(v:View,tile:number,choice:Improvement) {
  const previous=v.improvements[tile], lines:string[]=[]
  if(previous) lines.push('<span class="reason">'+tr('Replaces the ','Sustituye la mejora de ')+escapeHtml(term(previous))+'.</span>')
  for(const {city,before,after} of improvementForecast(v,tile,choice)) {
    const changes=(Object.keys(defs) as (keyof Yield)[]).filter(key=>before[key]!==after[key])
      .map(key=>rise(after[key]-before[key])+' '+term(key))
    const result=changes.length?changes.join(', ')+tr(' per turn',' por turno'):tr('No change at this population','Sin cambio con esta población')
    lines.push('<bdi>'+escapeHtml(city.name)+'</bdi> · '+result)
  }
  if(choice==='road') lines.push(tr('Travel between road hexes costs half a move.','Viajar entre hexágonos con camino cuesta medio punto de movimiento.'))
  return lines.join('<br>')
}
export function resources(v:View) {
  return (Object.keys(defs) as (keyof Yield)[]).map(id=>{
    const value=id==='gold'||id==='faith'?v.self[id]:null
    return `<button data-do="economy" class="plain res ${id==='gold'?'treasury':id}" title="${term(names[id])}"
      aria-label="${term(names[id])} ${value===null?'':value+', '}${rise(v.income[id])} ${tr('per turn','por turno')}">${icon(defs[id])}
      <span><small>${term(names[id])}</small>${value??''}<em>${rise(v.income[id])}</em></span></button>`
  }).join('')
}
export function localYield(y:Yield) {
  return (Object.keys(defs) as (keyof Yield)[]).map(id=>`<span class="rate ${id==='gold'?'treasury':id}" title="${term(names[id])}">${icon(defs[id])}${y[id]}</span>`).join('')
}
export function dateCard(v:View,displayName?:string) {
  const goal=researchTarget(v.self),p=v.self
  const civ=civs[p.civ],name=term(civ.name),era=ageName(p)
  const ruler=displayName?escapeHtml(displayName)+' · ':''
  return `<div class="between"><h2>${turnLabel(v.turn)}</h2><small style="color:${civ.color}" title="${ruler}${name}">${displayName?'<bdi>'+escapeHtml(displayName)+'</bdi> · ':''}${name}</small></div>
    <div class="between"><b title="${era}">${era}</b>${prefs.calendar?'<small>'+displayDate(v.turn)+'</small>':''}</div>
    <button class="plain research" data-tab="science"><span class="between">
    <span>${icon('lore')} ${goal?term(techs[goal].name):idleResearch(p.techs)}</span>
    ${goal?'<small>'+p.science+' / '+cost(goal)+'</small>':''}</span>
    ${goal?bar(p.science,cost(goal)):''}</button>`
}
export function citiesOf(v:View){return v.cities.filter(c=>c.owner===v.me)}
export function unitsOf(v:View){return v.units.filter(u=>u.owner===v.me)}
export function summary(v:View) {
  const list=citiesOf(v),p=v.partnership
  const partners=p?tr(
    `Alliances add ${p.science} science and ${2*p.allies} gold. Exchange income adds ${p.trade.gold} gold and ${p.trade.science} science.`,
    `Las alianzas aportan ${p.science} de ciencia y ${2*p.allies} de oro. Los intercambios añaden ${p.trade.gold} de oro y ${p.trade.science} de ciencia.`
  ):tr('Alliances add 10% science and 2 gold per partner.','Cada alianza aporta un 10 % de ciencia y 2 de oro.')
  return `<p>${tr('Every harvest adds science, gold and faith to your empire. Cities use food to grow and production to build.',
      'Cada cosecha aporta ciencia, oro y fe al imperio. Las ciudades usan alimentos para crecer y producción para construir.')}</p>
    ${list.map(c=>`<div class="between line"><b dir="auto">${escapeHtml(c.name)}</b><span>${localYield(v.yields[c.id])}</span></div>`+infrastructurePanel(v,c)).join('')||'<p>'+tr('Found a city to begin earning resources.','Funda una ciudad para obtener recursos.')+'</p>'}
    <p>${tr('Each citizen automatically works one local resource within one hex of the city. City income includes these bonuses. Defense boosts the garrison.',
      'Cada habitante aprovecha un recurso en la ciudad o en un hexágono adyacente. Estos beneficios se incluyen en los ingresos de la ciudad. La defensa refuerza la guarnición.')}</p>
    <p>${partners} ${tr('Spend gold to finish city production early. Establish a faith to hold festivals.',
      'Usa oro para acelerar la producción. Funda una religión para celebrar festivales.')}</p>`
}
export function council(v:View,s:Selection,actions:Command[],wildlife='',members:RoomSummary['players']=[]) {
  const p=v.self
  const mine=citiesOf(v)
  function act(c:Command,title:string,hint='',disabled='',gold=false) {
    const i=actions.push(c)-1
    return `<button data-action="${i}" ${c.type==='seek'?'data-seek ':''}class="choice ${gold?'gold':''}" ${disabled||p.ready||p.eliminated||v.winner!==null?'disabled':''}>
      <b>${term(title)}</b>${hint?'<small>'+term(hint)+'</small>':''}${disabled?'<small class="reason">'+term(disabled)+'</small>':''}</button>`
  }
  function lab() {
    const now=researchTarget(p)
    const chain:string[]=[]
    for(let id=now;id;id=nextTech(p.goal,[...p.techs,...chain],p.program)) chain.push(id)
    const eta=v.income.science?Math.max(1,Math.ceil(((now?cost(now):0)-p.science)/v.income.science)):0
    const plan=chain.length>1?`<details><summary>${chain.length} ${tr('steps to','pasos para')} ${term(techs[p.goal].name)}</summary>
      <ol>${chain.map(t=>'<li>'+term(techs[t].name)+'</li>').join('')}</ol></details>`:''
    return heading(p.techs.length+tr(' of ',' de ')+Object.keys(techs).length+tr(' discovered',' descubiertos'),tr('Research goal','Objetivo de investigación'))+
      (now?`<p>${tr('Working toward','Objetivo')} <b>${term(techs[p.goal].name)}</b>. ${tr('Your scholars learn prerequisites automatically.','Tus investigadores estudian los requisitos automáticamente.')}</p>
      <div class="highlight"><div><b>${term(techs[now].name)}</b> · ${eta?count(eta,'turn','turns','turno','turnos'):tr('Found a city','Funda una ciudad')}</div><small>${term(techs[now].effect)}</small>${plan}</div>`:'<p>'+idleResearch(p.techs)+tr('. Build your space projects to reach Mars.','. Construye tus proyectos espaciales para llegar a Marte.')+'</p>')+
      '<button class="gold" data-tab="science">'+tr('Open research tree','Abrir árbol de investigación')+'</button>'+
      (p.techs.length?'<h3>'+term('Discovered')+'</h3><p>'+p.techs.map(id=>term(techs[id].name)).join(' · ')+'</p>':'')
  }
  function domestic() {
    return heading(tr('Politics & belief','Política y creencias'),term(governments[p.government].name))+civicPanel(v,act)+programPanel(v,act)+
      '<p>'+term(governments[p.government].effect)+tr('. Reforms stand for eight turns.','. Las reformas duran ocho turnos.')+'</p>'+
      Object.entries(governments).map(([id,f])=>act({type:'government',choice:id},f.name,term(f.effect)+reformHint(v,id),p.government===id?'In force':
        f.requires&&!p.techs.includes(f.requires)?term('Requires')+' '+term(techs[f.requires].name):p.policyTurn>v.turn?tr('Next reform on turn ','Próxima reforma en el turno ')+p.policyTurn:'')).join('')+
      '<h3>'+tr('Religion · ','Religión · ')+p.faith+tr(' faith',' de fe')+'</h3>'+
      (p.religion?`<div class="highlight"><b>${term(p.religion)}</b><small>${term(religions[p.religion])}</small></div><p>${tr('Spend 40 faith in a city to hold a festival.','Usa 40 de fe en una ciudad para celebrar un festival.')}</p>`:
        '<p>'+tr('Choose your civilization’s enduring belief for 25 faith. A shrine adds 3 faith per turn.','Elige la religión de tu civilización por 25 de fe. Un santuario aporta 3 de fe por turno.')+'</p>'+
        Object.entries(religions).map(([id,effect])=>act({type:'religion',choice:id},id,effect,
          !p.techs.includes('lore')?'Requires Oral traditions':p.faith<25?'Requires 25 faith':'')).join(''))
  }
  function foreign() {
    function projectStatus(key:string) {
      if(p.projects.includes(key)) return 'Complete'
      const active=mine.find(c=>c.building===key)
      if(active) return tr('In progress · ','En curso · ')+active.name+' · '+count(forecast(v,active)[key],'turn','turns','turno','turnos')
      const queued=mine.find(c=>c.queue?.includes(key))
      if(queued) return tr('Queued · ','En cola · ')+queued.name
      if(!mine.length) return 'Found a city first'
      return buildError(mine[0],key,p,mine)||'Available'
    }
    return tradePanel(v,act)+exchangePanel(v,act)+heading(tr('Planetary race','Carrera espacial'),tr('Road to Mars','Rumbo a Marte'))+
      '<p>'+tr('Discover planetary engineering and complete four projects in your cities. The first permanent colony wins.','Descubre la ingeniería planetaria y completa cuatro proyectos en tus ciudades. Gana la primera colonia permanente.')+'</p>'+
      orbitPanel(v)+projects.map(key=>`<div class="between line"><span>${term(production[key].name)}</span><small>${escapeHtml(term(projectStatus(key)))}</small></div>`).join('')+
      (v.milestones?'<div class="highlight"><b>'+tr('Public milestones','Hitos públicos')+'</b>'+v.milestones.map((list,i)=>
        '<small>'+term(civs[v.players[i].civ].name)+' · '+list.length+'/4'+(list.length?' · '+list.map(id=>term(production[id].name)).join(' · '):'')+
        (list.length===3?' · <strong>'+tr('Final launch window','Última ventana de lanzamiento')+'</strong>':'')+'</small>').join('')+'</div>':'')+
      '<h3>'+tr('Diplomacy','Diplomacia')+'</h3><p>'+tr('Make contact by exploring. Allies share knowledge and earn gold.','Explora para conocer a tus vecinos. Los aliados comparten conocimientos y ganan oro.')+'</p>'+
      v.players.map((other,i)=>{
        const rel=v.relations[i]
        const d=(choice:'war'|'offer'|'accept'|'decline'|'cancel',label:string)=>
          act({type:'diplomacy',player:i,choice},label,'',choice==='offer'&&(v.trade?.allianceAfter??0)>v.turn?
            tr('Wait until turn ','Espera al turno ')+v.trade!.allianceAfter:'')
        const alias=!other.bot&&members.find(m=>m.civ===other.civ)?.displayName
        const detail=i===v.me?'You':other.eliminated?'Fallen':!p.contacts.includes(i)?'No contact':rel
        return `<section class="civil"><div class="between"><b style="color:${civs[other.civ].color}">${term(civs[other.civ].name)}</b>
          <small>${alias?'<bdi>'+escapeHtml(alias)+'</bdi>':other.bot?tr('AI','IA'):tr('Human','Humano')} · ${term(detail)}</small></div>
          ${bar(other.progress,100)}<small>${other.progress}% ${tr('toward Mars','hacia Marte')} · ${term(governments[other.government].name)}${other.religion? ' · '+term(other.religion):''}</small>
          ${i!==v.me&&p.contacts.includes(i)&&!other.eliminated ? '<div class="row">'+
            (rel.endsWith('offered')?d('accept','Accept')+d('decline','Decline'):rel==='peace'||rel==='war'?
              d('offer',rel==='war'?'Offer peace':'Offer alliance'):d('cancel',rel==='allied'?'End alliance':'Cancel offer'))+
            (rel==='peace'?d('war','Declare war'):'')+'</div>':''}</section>`
      }).join('')
  }
  function city(c:City) {
    const target=currentBuild(c,p), b=production[target], y=v.yields[c.id]
    const eta=forecast(v,c)[target]
    const price=rushCost(c,target)
    const cap=p.techs.includes('biology')?20:12
    return heading(tr('City · ','Ciudad · ')+c.population+tr(' population',' habitantes'),escapeHtml(c.name))+
      '<div>'+localYield(y)+'</div><small>'+tr('Growth ','Crecimiento ')+(c.population>=cap?tr('at capacity','al máximo'):c.food+' / '+growth(c))+tr(' · Founded ',' · Fundación ')+displayDate(c.founded)+'</small>'+
      `<div class="highlight"><div class="between"><b>${term(b?.name??'Research')}</b><small>${c.building==='governor'?term('Governor'):tr('Your order','Tu orden')}</small></div>
      ${b?bar(c.production,b.cost)+'<small>'+c.production+' / '+b.cost+' · '+count(eta,'turn','turns','turno','turnos')+(price===null?'':' · '+buyLabel(c,price))+'</small>':'<small>'+tr('Half of production becomes science.','La mitad de la producción se convierte en ciencia.')+'</small>'}</div>`+
      `<button data-city="${c.id}" class="gold">${tr('Manage city','Gestionar ciudad')}</button>`+infrastructurePanel(v,c)+district(v,c)
  }
  function unit(u:Unit) {
    const tile=u.tile
    const meta=roster[u.kind], duty=status(u)
    const deposit=meta.skill==='found' && resourceAt(tile)
    const options=alternatives(v,u)
    const compare=options.length?`<details class="unit-upgrades"><summary>${term('Compare upgrades')} · ${options.filter(x=>!x.problem).length} ${tr('ready','disponibles')}</summary>
      <small>${term('Keep health and identity. Uses all movement.')}${options[0].cancelled?tr(' Cancels ',' Cancela ')+term(options[0].cancelled)+'.':''}</small>
      ${options.map(({kind,price,problem})=>act({type:'upgrade',unit:u.id,choice:kind},
        term(roster[kind].name)+' · '+price+tr(' gold',' de oro'),comparison(v,u,kind)+'<br>'+term(skills[roster[kind].skill]),problem)).join('')}</details>`:''
    const base=`<div class="kicker">${tileName(tile)}${deposit?' · '+term(deposits[deposit].name):''} · ${tilePosition(tile)}</div><div class="between"><h2>${term(meta.name)}</h2><button class="inspect" data-do="inspect">${tr('3D view','Vista 3D')}</button></div>`+
      `<div class="order-state">${duty.glyph}<b>${term(duty.label)}</b><span>${tr('Movement','Movimiento')} ${u.moves} / ${movement(u.kind,p)} · ${tr('Health','Salud')} ${u.hp}</span>${ratingPanel(v,u)}</div>`+compare
    if(u.stance||u.asleep||u.auto||u.target!==null) {
      const hint=u.stance==='sentry'?'Wakes within two hexes of an enemy.':
        u.stance==='fortifying'?'Defense increases next turn.':u.stance==='fortified'?'Holding position with increased defense.':
        u.stance==='recover'?'Wakes at full health.':u.asleep?'Resting until recalled.':
        u.seeking?'Looking for neighbors near the River Fair.':
        u.job?tr('Reserved ','Reserva de ')+term(u.job.choice)+tr(' at ',' en ')+tilePosition(u.job.tile)+'.':u.auto?'Acting at turn end.':tr('Heading to ','En camino a ')+tilePosition(u.target!) +'.'
      return base+act({type:'wake',unit:u.id},u.stance?'Wake':'Take control',hint,'',true)+hexResource(v,tile)
    }
    let main=''
    if(meta.domain==='sea'&&u.moves>0&&!s.route&&mine.some(c=>c.tile===tile)) {
      // Map taps on friendly stacks select those units instead. Offer a
      // direct move even there, but leave attacks to the map.
      const legal=availableMoves(u,p,v.units,v.cities,v.relations,v.improvements)
      const exits=directions.map(([,index,en,es])=>{
        const to=hexNeighbor(tile,index)
        if(!legal.includes(to)||!['coast','ocean'].includes(terrain[to])) return ''
        if(v.units.some(x=>x.tile===to&&x.owner!==v.me)) return ''
        return act({type:'move',unit:u.id,tile:to},tr('Sail · ','Zarpar · ')+tr(en,es),'','',true)
      }).join('')
      main=exits?'<div class="row">'+exits+'</div>':
        '<small>'+(term(shipSiteError(tile,p))||tr('Water exits occupied','Salidas ocupadas'))+'</small>'
    }
    if(meta.skill==='found') {
      const problem=siteError(tile,v.cities)
      main=act({type:'found',unit:u.id},'Found city','',!u.moves?'Movement spent':problem,true)
      if(!problem&&u.moves&&!p.ready&&!p.eliminated&&v.winner===null) {
        main=`<form id="found-city">
          <label>${tr('City name','Nombre de la ciudad')}<input id="found-name" data-unit="${u.id}" dir="auto" maxlength="${CITY_NAME_LIMIT}"
            placeholder="${escapeHtml(nextCityName(p,mine))}" autocomplete="off" spellcheck="false"></label>
          ${main}</form>`
      }
      if(!problem) main+='<small>'+(term(shipSiteError(tile,p))||
        tr('Coastal site · Ships with Sailing','Costa · Barcos con Navegación'))+'</small>'
      main+=problem?hexResource(v,tile):district(v,tile)
    }
    if(meta.skill==='improve') main=(['farm','mine','road'] as const).map(choice=>{
      const reason=!u.moves?'Movement spent':improveError(tile,choice,v.cities,v.me,p,v.improvements,v.claims)
      return act({type:'improve',unit:u.id,choice},'Build '+choice,reason?'':improvementHint(v,tile,choice),reason)
    }).join('')
    if(v.frontier&&meta.skill==='scout'&&!p.contacts.length)
      main+=act({type:'seek',unit:u.id},'Seek neighbors','Travel to the River Fair and stop on first contact.')
    if(canAutomate(u.kind)) main+=act({type:'auto',unit:u.id},meta.skill==='improve'?'Automate improvements':'Auto-explore','Act at the end of each turn.')
    const job=mission(u,p,v.units,v.cities)
    if(job) main+=act({type:'mission',unit:u.id},job.label,job.help,job.error)
    if(meta.combat) main+=`<small>${term(skills[meta.skill])}</small>`
    function dutyButton(type:'sentry'|'fortify'|'sleep'|'wait'|'recover',label:string,hint:string,disabled=false) {
      return `<button title="${term(hint)}" data-action="${actions.push({type,unit:u.id})-1}" ${disabled||p.ready||p.eliminated||v.winner!==null?'disabled':''}>${term(label)}</button>`
    }
    const threat=onWatch(u,v.units,v.relations)
    return base+(meta.skill==='found'?'':hexResource(v,tile))+main+`<p>${s.route?tr('Point to preview a route. Select a hex to travel.','Señala un destino y selecciona su hexágono para viajar.'):u.moves?tr('Select a highlighted hex to move.','Elige un hexágono resaltado para moverte.'):tr('This unit has finished moving.','Esta unidad ya no puede moverse.')}</p>
      <div class="unit-orders"><button data-do="route" ${p.ready||p.eliminated||v.winner!==null?'disabled':''} aria-pressed="${s.route}">${term(s.route?'Cancel route':'Go to…')}</button>
      ${dutyButton('sentry','Sentry',threat?'Hostile unit nearby':'Wake when an enemy is within two hexes',threat)}
      ${canFortify(u)?dutyButton('fortify','Fortify','Start with full movement. Gain 35% base defense next turn.',u.moves!==movement(u.kind,p)):''}
      ${dutyButton('wait','Wait','Skip this turn',u.moves<=0)}
      ${dutyButton('sleep','Rest','Rest until recalled')}
      ${u.hp<100?dutyButton('recover','Recover','Rest until fully healed'):''}</div>`
  }
  if(s.section==='science') return lab()
  if(s.section==='state') return domestic()
  if(s.section==='world') return foreign()
  const u=unitsOf(v).find(x=>x.id===s.unit), c=mine.find(x=>x.tile===s.tile)
  const other=[...v.units,...v.cities].find(x=>x.owner!==v.me&&x.tile===s.tile)
  const menu=`<div class="unitlist" aria-label="${tr('All units','Todas las unidades')}">${unitsOf(v).map(x=>`<button class="${readyForOrders(x)?'available':'assigned'}" title="${term(roster[x.kind].name)} · ${term(status(x).label)}" data-unit="${x.id}" aria-pressed="${s.unit===x.id}" aria-label="${tr('Select','Seleccionar')} ${term(roster[x.kind].name)}">
    ${portrait(x.kind)}<small>${status(x).glyph}</small></button>`).join('')}</div>`+
    (mine.length?`<div class="citylist">${mine.map(x=>`<button data-city="${x.id}" aria-label="${escapeHtml(x.name)}" aria-pressed="${c===x&&!u}"><bdi>${escapeHtml(x.name)}</bdi> · ${x.population} <span>${growthLabel(x,v)}</span></button>`).join('')}</div>`:'')
  const group=unitsOf(v).filter(x=>x.tile===s.tile)
  const stack=group.length>1?`<button class="show-stack" data-do="stack">${icon('layers')} ${group.length} ${tr('units here','unidades aquí')} <span>${tr('Choose unit','Elegir unidad')} ${icon('next')}</span></button>`:''
  return menu+stack+frontierGuide(v,actions,s.unit)+tradePanel(v,act,s.tile)+(u?unit(u):c?city(c):heading(tilePosition(s.tile),tileName(s.tile))+hexResource(v,s.tile)+wildlife+
    (other?'<h3>'+term(civs[v.players[other.owner].civ].name)+'</h3><p>'+('name' in other?escapeHtml(other.name):term(roster[other.kind].name)+ratingLine(v,other))+'</p>':'')+
    '<p>'+term(v.visible.includes(s.tile)?(v.improvements[s.tile]??'Open terrain'):'Outside your current sight.')+'</p>')
}
