// SPDX-License-Identifier: AGPL-3.0-only
import { civicPanel,reformHint } from './charter-panel.ts'
import { programPanel } from './program.ts'
import { exchangePanel } from "./exchange-panel.ts"
import { civs, eras, governments, idleResearch, nextTech, production, projects, religions, techs, year } from './content.ts'
import { terrain, riverTiles, tilePosition } from './geography.ts'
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
import { buildError, localDefense, canFortify, cityDefense, cost, currentBuild, growth, improveError, movement, rushCost, siteError, strength } from './rules.ts'
import { researchTarget } from './state.ts'
import type { City, Command, Improvement, Unit, View, Yield } from './types.ts'

export const sections={land:'Map',science:'Research',state:'Society',world:'World'}
export type Section=keyof typeof sections
export type Selection={unit:number|null,tile:number,section:Section,route:boolean}
const defs={food:'grain',production:'wood',science:'lore',gold:'coin',faith:'sun'} as const
const names={food:'Food',production:'Production',science:'Science',gold:'Gold',faith:'Faith'}
const heading=(label:string,title:string)=>`<div class="kicker">${label}</div><h2>${title}</h2>`
const bar=(now:number,max:number)=>`<div class="rail"><i style="width:${Math.min(100,100*now/max)}%"></i></div>`
const tileName=(i:number)=>terrain[i][0].toUpperCase()+terrain[i].slice(1)+(riverTiles.has(i)?' · River':'')
const rise=(value:number)=>value>0?'+'+value:String(value)
function improvementHint(v:View,tile:number,choice:Improvement) {
  const previous=v.improvements[tile], lines:string[]=[]
  if(previous) lines.push('<span class="reason">Replaces the '+escapeHtml(previous)+'.</span>')
  for(const {city,before,after} of improvementForecast(v,tile,choice)) {
    const changes=(Object.keys(defs) as (keyof Yield)[]).filter(key=>before[key]!==after[key])
      .map(key=>rise(after[key]-before[key])+' '+key)
    const result=changes.length?changes.join(', ')+' per turn':'No change at this population'
    lines.push('<bdi>'+escapeHtml(city.name)+'</bdi> · '+result)
  }
  if(choice==='road') lines.push('Travel between road hexes costs half a move.')
  return lines.join('<br>')
}
export function resources(v:View) {
  return (Object.keys(defs) as (keyof Yield)[]).map(id=>{
    const value=id==='gold'||id==='faith'?v.self[id]:null
    return `<button data-do="economy" class="plain res ${id==='gold'?'treasury':id}" title="${names[id]}"
      aria-label="${names[id]} ${value===null?'':value+', '}${rise(v.income[id])} per turn">${icon(defs[id])}
      <span><small>${names[id]}</small>${value??''}<em>${rise(v.income[id])}</em></span></button>`
  }).join('')
}
export function localYield(y:Yield) {
  return (Object.keys(defs) as (keyof Yield)[]).map(id=>`<span class="rate ${id==='gold'?'treasury':id}" title="${names[id]}">${icon(defs[id])}${y[id]}</span>`).join('')
}
export function dateCard(v:View) {
  const goal=researchTarget(v.self),p=v.self
  return `<div class="between"><b style="color:${civs[p.civ].color}">${civs[p.civ].name}</b><small>Turn ${v.turn}</small></div>
    <div class="between"><h2>${year(v.turn)}</h2><small>${eras[p.era]}</small></div>
    <button class="plain research" data-tab="science"><span class="between">
    <span>${icon('lore')} ${goal?techs[goal].name:idleResearch(p.techs)}</span>
    ${goal?'<small>'+p.science+' / '+cost(goal)+'</small>':''}</span>
    ${goal?bar(p.science,cost(goal)):''}</button>`
}
export function citiesOf(v:View){return v.cities.filter(c=>c.owner===v.me)}
export function unitsOf(v:View){return v.units.filter(u=>u.owner===v.me)}
export function summary(v:View) {
  const list=citiesOf(v)
  return `<p>Every harvest adds science, gold and faith to your empire. Cities use food to grow and production to build.</p>
    ${list.map(c=>`<div class="between line"><b dir="auto">${escapeHtml(c.name)}</b><span>${localYield(v.yields[c.id])}</span></div>`).join('')||'<p>Found a city to begin earning resources.</p>'}
    <p>Each citizen automatically works one local resource within one hex of the city. City income includes these bonuses. Defense boosts the garrison.</p>
    <p>${v.partnership?'Alliances add '+v.partnership.science+' science and '+(2*v.partnership.allies)+' gold. Exchange income adds '+v.partnership.trade.gold+' gold and '+v.partnership.trade.science+' science.':'Alliances add 10% science and 2 gold per partner.'} Spend gold to finish city production early. Establish a faith to hold festivals.</p>`
}
export function council(v:View,s:Selection,actions:Command[],wildlife='') {
  const p=v.self
  const mine=citiesOf(v)
  function act(c:Command,title:string,hint='',disabled='',gold=false) {
    const i=actions.push(c)-1
    return `<button data-action="${i}" ${c.type==='seek'?'data-seek ':''}class="choice ${gold?'gold':''}" ${disabled||p.ready||p.eliminated||v.winner!==null?'disabled':''}>
      <b>${title}</b>${hint?'<small>'+hint+'</small>':''}${disabled?'<small class="reason">'+disabled+'</small>':''}</button>`
  }
  function lab() {
    const now=researchTarget(p)
    const chain:string[]=[]
    for(let id=now;id;id=nextTech(p.goal,[...p.techs,...chain],p.program)) chain.push(id)
    const eta=v.income.science?Math.max(1,Math.ceil(((now?cost(now):0)-p.science)/v.income.science)):0
    const plan=chain.length>1?`<details><summary>${chain.length} steps to ${techs[p.goal].name}</summary>
      <ol>${chain.map(t=>'<li>'+techs[t].name+'</li>').join('')}</ol></details>`:''
    return heading(p.techs.length+' of '+Object.keys(techs).length+' discovered','Research goal')+
      (now?`<p>Working toward <b>${techs[p.goal].name}</b>. Your scholars learn prerequisites automatically.</p>
      <div class="highlight"><div><b>${techs[now].name}</b> · ${eta?eta+(eta===1?' turn':' turns'):'Found a city'}</div><small>${techs[now].effect}</small>${plan}</div>`:'<p>'+idleResearch(p.techs)+'. Build your space projects to reach Mars.</p>')+
      '<button class="gold" data-tab="science">Open research tree</button>'+
      (p.techs.length?'<h3>Discovered</h3><p>'+p.techs.map(id=>techs[id].name).join(' · ')+'</p>':'')
  }
  function domestic() {
    return heading('Politics & belief',governments[p.government].name)+civicPanel(v,act)+programPanel(v,act)+
      '<p>'+governments[p.government].effect+'. Reforms stand for eight turns.</p>'+
      Object.entries(governments).map(([id,f])=>act({type:'government',choice:id},f.name,f.effect+reformHint(v,id),p.government===id?'In force':
        f.requires&&!p.techs.includes(f.requires)?'Requires '+techs[f.requires].name:p.policyTurn>v.turn?'Next reform on turn '+p.policyTurn:'')).join('')+
      '<h3>Religion · '+p.faith+' faith</h3>'+
      (p.religion?`<div class="highlight"><b>${p.religion}</b><small>${religions[p.religion]}</small></div><p>Spend 40 faith in a city to hold a festival.</p>`:
        '<p>Choose your civilization’s enduring belief for 25 faith. A shrine adds 3 faith per turn.</p>'+
        Object.entries(religions).map(([id,effect])=>act({type:'religion',choice:id},id,effect,
          !p.techs.includes('lore')?'Requires Oral traditions':p.faith<25?'Requires 25 faith':'')).join(''))
  }
  function foreign() {
    function projectStatus(key:string) {
      if(p.projects.includes(key)) return 'Complete'
      const active=mine.find(c=>c.building===key)
      if(active) return 'In progress · '+active.name+' · '+forecast(v,active)[key]+' turns'
      const queued=mine.find(c=>c.queue?.includes(key))
      if(queued) return 'Queued · '+queued.name
      if(!mine.length) return 'Found a city first'
      return buildError(mine[0],key,p,mine)||'Available'
    }
    return tradePanel(v,act)+exchangePanel(v,act)+heading('Planetary race','Road to Mars')+
      '<p>Discover planetary engineering and complete four projects in your cities. The first permanent colony wins.</p>'+
      projects.map(key=>`<div class="between line"><span>${production[key].name}</span><small>${escapeHtml(projectStatus(key))}</small></div>`).join('')+
      (v.milestones?'<div class="highlight"><b>Public milestones</b>'+v.milestones.map((list,i)=>
        '<small>'+civs[v.players[i].civ].name+' · '+list.length+'/4'+(list.length?' · '+list.map(id=>production[id].name).join(' · '):'')+
        (list.length===3?' · <strong>Final launch window</strong>':'')+'</small>').join('')+'</div>':'')+
      '<h3>Diplomacy</h3><p>Make contact by exploring. Allies share knowledge and earn gold.</p>'+
      v.players.map((other,i)=>{
        const rel=v.relations[i]
        const d=(choice:'war'|'offer'|'accept'|'decline'|'cancel',label:string)=>
          act({type:'diplomacy',player:i,choice},label,'',choice==='offer'&&(v.trade?.allianceAfter??0)>v.turn?
            'Wait until turn '+v.trade!.allianceAfter:'')
        const detail=i===v.me?'You':other.eliminated?'Fallen':!p.contacts.includes(i)?'No contact':rel
        return `<section class="civil"><div class="between"><b style="color:${civs[other.civ].color}">${civs[other.civ].name}</b>
          <small>${other.bot?'AI':'Human'} · ${detail}</small></div>
          ${bar(other.progress,100)}<small>${other.progress}% toward Mars · ${governments[other.government].name}${other.religion?' · '+other.religion:''}</small>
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
    return heading('City · '+c.population+' population',escapeHtml(c.name))+
      '<div>'+localYield(y)+'</div><small>Growth '+(c.population>=cap?'at capacity':c.food+' / '+growth(c))+' · Founded '+year(c.founded)+'</small>'+
      `<div class="highlight"><div class="between"><b>${b?.name??'Research'}</b><small>${c.building==='governor'?'Governor':'Your order'}</small></div>
      ${b?bar(c.production,b.cost)+'<small>'+c.production+' / '+b.cost+' · '+eta+(eta===1?' turn':' turns')+(price===null?'':price?' · '+price+' gold to fund':' · Funded')+'</small>':'<small>Half of production becomes science.</small>'}</div>`+
      `<button data-city="${c.id}" class="gold">Manage city</button>`+district(v,c)
  }
  function unit(u:Unit) {
    const tile=u.tile
    const meta=roster[u.kind], duty=status(u)
    const deposit=meta.skill==='found' && resourceAt(tile)
    const home=mine.find(c=>c.tile===tile)
    const defense=localDefense(u,v.units)+(home?cityDefense(home,p):0)
    const combat=meta.combat||defense?' · Strength '+strength(u,p)+(defense?' (+'+defense+' defending)':''):''
    const options=alternatives(v,u)
    const compare=options.length?`<details class="unit-upgrades"><summary>Compare upgrades · ${options.filter(x=>!x.problem).length} ready</summary>
      <small>Keep health and identity. Uses all movement.${options[0].cancelled?' Cancels '+options[0].cancelled+'.':''}</small>
      ${options.map(({kind,price,problem})=>act({type:'upgrade',unit:u.id,choice:kind},
        roster[kind].name+' · '+price+' gold',comparison(v,u,kind)+'<br>'+skills[roster[kind].skill],problem)).join('')}</details>`:''
    const base=`<div class="kicker">${tileName(tile)}${deposit?' · '+deposits[deposit].name:''} · ${tilePosition(tile)}</div><div class="between"><h2>${meta.name}</h2><button class="inspect" data-do="inspect">3D view</button></div>`+
      `<div class="order-state">${duty.glyph}<b>${duty.label}</b><span>Movement ${u.moves} / ${movement(u.kind,p)} · Health ${u.hp}${combat}</span></div>`+compare
    if(u.stance||u.asleep||u.auto||u.target!==null) {
      const hint=u.stance==='sentry'?'Wakes within two hexes of an enemy.':
        u.stance==='fortifying'?'Defense increases next turn.':u.stance==='fortified'?'Holding position with increased defense.':
        u.stance==='recover'?'Wakes at full health.':u.asleep?'Resting until recalled.':
        u.seeking?'Looking for neighbors near the River Fair.':
        u.job?'Reserved '+u.job.choice+' at '+tilePosition(u.job.tile)+'.':u.auto?'Acting at turn end.':'Heading to '+tilePosition(u.target!) +'.'
      return base+act({type:'wake',unit:u.id},u.stance?'Wake':'Take control',hint,'',true)+hexResource(v,tile)
    }
    let main=''
    if(meta.skill==='found') {
      const problem=siteError(tile,v.cities)
      main=act({type:'found',unit:u.id},'Found city','',!u.moves?'Movement spent':problem,true)
      if(!problem&&u.moves&&!p.ready&&!p.eliminated&&v.winner===null) {
        main=`<form id="found-city">
          <label>City name<input id="found-name" data-unit="${u.id}" dir="auto" maxlength="${CITY_NAME_LIMIT}"
            placeholder="${escapeHtml(nextCityName(p,mine))}" autocomplete="off" spellcheck="false"></label>
          ${main}</form>`
      }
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
    if(meta.combat) main+=`<small>${skills[meta.skill]}</small>`
    function dutyButton(type:'sentry'|'fortify'|'sleep'|'wait'|'recover',label:string,hint:string,disabled=false) {
      return `<button title="${hint}" data-action="${actions.push({type,unit:u.id})-1}" ${disabled||p.ready||p.eliminated||v.winner!==null?'disabled':''}>${label}</button>`
    }
    const threat=onWatch(u,v.units,v.relations)
    return base+(meta.skill==='found'?'':hexResource(v,tile))+main+`<p>${s.route?'Point to preview a route. Select a hex to travel.':u.moves?'Select a highlighted hex to move.':'This unit has finished moving.'}</p>
      <div class="unit-orders"><button data-do="route" ${p.ready||p.eliminated||v.winner!==null?'disabled':''} aria-pressed="${s.route}">${s.route?'Cancel route':'Go to…'}</button>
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
  const menu=`<div class="unitlist" aria-label="All units">${unitsOf(v).map(x=>`<button class="${readyForOrders(x)?'available':'assigned'}" title="${roster[x.kind].name} · ${status(x).label}" data-unit="${x.id}" aria-pressed="${s.unit===x.id}" aria-label="Select ${roster[x.kind].name}">
    ${portrait(x.kind)}<small>${status(x).glyph}</small></button>`).join('')}</div>`+
    (mine.length?`<div class="citylist">${mine.map(x=>`<button data-city="${x.id}" aria-label="${escapeHtml(x.name)}" aria-pressed="${c===x&&!u}"><bdi>${escapeHtml(x.name)}</bdi> · ${x.population} <span>${growthLabel(x,v)}</span></button>`).join('')}</div>`:'')
  const group=unitsOf(v).filter(x=>x.tile===s.tile)
  const stack=group.length>1?`<button class="show-stack" data-do="stack">${icon('layers')} ${group.length} units here <span>Choose unit ${icon('next')}</span></button>`:''
  return menu+stack+frontierGuide(v,actions,s.unit)+tradePanel(v,act,s.tile)+(u?unit(u):c?city(c):heading(tilePosition(s.tile),tileName(s.tile))+hexResource(v,s.tile)+wildlife+
    (other?'<h3>'+civs[v.players[other.owner].civ].name+'</h3><p>'+('name' in other?escapeHtml(other.name):roster[other.kind].name)+'</p>':'')+
    '<p>'+(v.visible.includes(s.tile)?(v.improvements[s.tile]??'Open terrain'):'Outside your current sight.')+'</p>')
}
