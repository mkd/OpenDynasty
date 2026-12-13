// SPDX-License-Identifier: AGPL-3.0-only
import { civs, eras, governments, nextTech, production, projects, religions, techs, year } from './content.ts'
import { terrain, rivers, WIDTH } from './geography.ts'
import { icon } from './icons.ts'
import { buildError, cost, currentBuild, growth, improveError, movement, siteError, strength } from './rules.ts'
import { researchTarget } from './state.ts'
import type { City, Command, Unit, View, Yield } from './types.ts'

export const sections={land:'Map',science:'Research',state:'Society',world:'World'}
export type Section=keyof typeof sections
export type Selection={unit:number|null,tile:number,section:Section,route:boolean}
const types={worker:'Worker',settler:'Settler',warrior:'Warrior',explorer:'Explorer'}
const tools={worker:'wood',settler:'city',warrior:'guard',explorer:'compass'} as const
const defs={food:'grain',production:'wood',science:'lore',gold:'coin',faith:'sun'} as const
const names={food:'Food',production:'Production',science:'Science',gold:'Gold',faith:'Faith'}
const heading=(label:string,title:string)=>`<div class="kicker">${label}</div><h2>${title}</h2>`
const bar=(now:number,max:number)=>`<div class="rail"><i style="width:${Math.min(100,100*now/max)}%"></i></div>`
const tileName=(i:number)=>terrain[i][0].toUpperCase()+terrain[i].slice(1)+(rivers.includes(i)?' · River':'')
const tilePosition=(i:number)=>{
  const lat=89-2*Math.floor(i/WIDTH),lon=i%WIDTH*2-179
  return Math.abs(lat)+'°'+(lat>=0?'N':'S')+' '+Math.abs(lon)+'°'+(lon>=0?'E':'W')
}
const rise=(value:number)=>value>0?'+'+value:String(value)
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
    <span>${icon('lore')} ${goal?techs[goal].name:'All discoveries'}</span><small>${goal?p.science+' / '+cost(goal):'Complete'}</small></span>
    ${goal?bar(p.science,cost(goal)):''}</button>`
}
export function citiesOf(v:View){return v.cities.filter(c=>c.owner===v.me)}
export function unitsOf(v:View){return v.units.filter(u=>u.owner===v.me)}
export function summary(v:View) {
  const list=citiesOf(v)
  return `<p>Every harvest adds science, gold and faith to your empire. Cities use food to grow and production to build.</p>
    ${list.map(c=>`<div class="between line"><b>${c.name}</b><span>${localYield(v.yields[c.id])}</span></div>`).join('')||'<p>Found a city to begin earning resources.</p>'}
    <p>Alliances add 10% science and 2 gold per partner. Spend gold to finish city production early. Establish a faith to hold festivals.</p>`
}
export function council(v:View,s:Selection,actions:Command[]) {
  const p=v.self
  const mine=citiesOf(v)
  function act(c:Command,title:string,hint='',disabled='',gold=false) {
    const i=actions.push(c)-1
    return `<button data-action="${i}" class="choice ${gold?'gold':''}" ${disabled||p.ready||p.eliminated||v.winner!==null?'disabled':''}>
      <b>${title}</b>${hint?'<small>'+hint+'</small>':''}${disabled?'<small class="reason">'+disabled+'</small>':''}</button>`
  }
  function lab() {
    const now=researchTarget(p)
    const chain:string[]=[]
    for(let id=now;id;id=nextTech(p.goal,[...p.techs,...chain])) chain.push(id)
    const eta=v.income.science?Math.max(1,Math.ceil(((now?cost(now):0)-p.science)/v.income.science)):0
    const plan=chain.length>1?`<details><summary>${chain.length} steps to ${techs[p.goal].name}</summary>
      <ol>${chain.map(t=>'<li>'+techs[t].name+'</li>').join('')}</ol></details>`:''
    return heading(p.techs.length+' of '+Object.keys(techs).length+' discovered','Research goal')+
      (now?`<p>Working toward <b>${techs[p.goal].name}</b>. Your scholars learn prerequisites automatically.</p>
      <div class="highlight"><div><b>${techs[now].name}</b> · ${eta?eta+(eta===1?' turn':' turns'):'Found a city'}</div><small>${techs[now].effect}</small>${plan}</div>`:'<p>Build your space projects to reach Mars.</p>')+
      eras.map((name,i)=>{
        const ids=Object.keys(techs).filter(key=>techs[key].era===i&&!p.techs.includes(key))
        return ids.length?'<h3>'+name+'</h3>'+ids.map(id=>{
          const t=techs[id]
          const pending=t.requires.filter(r=>!p.techs.includes(r))
          return act({type:'research',choice:id},t.name+' · '+cost(id),t.effect+(pending.length?' Requires '+pending.map(key=>techs[key].name).join(', ')+'.':''),p.goal===id?'Selected':'')
        }).join(''):''
      }).join('')+(p.techs.length?'<h3>Discovered</h3><p>'+p.techs.map(id=>techs[id].name).join(' · ')+'</p>':'')
  }
  function domestic() {
    return heading('Politics & belief',governments[p.government].name)+
      '<p>'+governments[p.government].effect+'. Reforms stand for eight turns.</p>'+
      Object.entries(governments).map(([id,f])=>act({type:'government',choice:id},f.name,f.effect,p.government===id?'In force':
        f.requires&&!p.techs.includes(f.requires)?'Requires '+techs[f.requires].name:p.policyTurn>v.turn?'Next reform on turn '+p.policyTurn:'')).join('')+
      '<h3>Religion · '+p.faith+' faith</h3>'+
      (p.religion?`<div class="highlight"><b>${p.religion}</b><small>${religions[p.religion]}</small></div><p>Spend 40 faith in a city to hold a festival.</p>`:
        '<p>Choose your civilization’s enduring belief for 25 faith. A shrine adds 3 faith per turn.</p>'+
        Object.entries(religions).map(([id,effect])=>act({type:'religion',choice:id},id,effect,
          !p.techs.includes('lore')?'Requires Oral traditions':p.faith<25?'Requires 25 faith':'')).join(''))
  }
  function foreign() {
    return heading('Planetary race','Road to Mars')+
      '<p>Discover planetary engineering and complete four projects in your cities. The first permanent colony wins.</p>'+
      projects.map(key=>`<div class="between line"><span>${production[key].name}</span><small>${p.projects.includes(key)?'Complete':
        mine.find(c=>c.building===key)?.name??(p.techs.includes(production[key].requires)?'Available':techs[production[key].requires].name)}</small></div>`).join('')+
      '<h3>Diplomacy</h3><p>Make contact by exploring. Allies share knowledge and earn gold.</p>'+
      v.players.map((other,i)=>{
        const rel=v.relations[i]
        const d=(choice:'war'|'offer'|'accept'|'decline'|'cancel',label:string)=>act({type:'diplomacy',player:i,choice},label)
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
    const cap=p.techs.includes('biology')?20:12
    return heading('City · '+c.population+' population',c.name)+
      '<div>'+localYield(y)+'</div><small>Growth '+(c.population>=cap?'at capacity':c.food+' / '+growth(c))+' · Founded '+year(c.founded)+'</small>'+
      `<div class="highlight"><div class="between"><b>${b?.name??'Research'}</b><small>${c.building==='governor'?'Governor':'Your order'}</small></div>
      ${b?bar(c.production,b.cost)+'<small>'+c.production+' / '+b.cost+' · '+(target==='settler'&&c.population===1?'Needs 2 population':Math.max(1,Math.ceil((b.cost-c.production)/y.production))+' turns')+'</small>':'<small>Half of production becomes science.</small>'}</div>`+
      (b&&b.category!=='project'&&c.production<b.cost?act({type:'rush',city:c.id},'Fund completion · '+3*(b.cost-c.production)+' gold','Finish at the next harvest.',p.gold<3*(b.cost-c.production)?'Insufficient gold':''):'')+
      (p.religion?act({type:'festival',city:c.id},'Hold festival · 40 faith','Grow next turn.',p.faith<40?'Insufficient faith':c.population>=cap||c.food>=growth(c)?'Already full':''):'')+
      '<h3>Production</h3>'+
      (c.building!=='governor'?act({type:'build',city:c.id,choice:'governor'},'Return to governor','Build available infrastructure, then research.'):'')+
      [...projects,...Object.keys(production).filter(key=>!projects.includes(key))].map(id=>{
        const item=production[id]
        const error=buildError(c,id,p,v.cities)
        if(error && (item.category!=='project'||!p.techs.includes(item.requires)||p.projects.includes(id))) return ''
        return act({type:'build',city:c.id,choice:id},item.name+' · '+item.cost,item.detail,c.building===id?'Under construction':error,item.category==='project')
      }).join('')+act({type:'build',city:c.id,choice:'research'},'Focus on research','Convert production to science.')+
      (c.buildings.length?'<h3>Built here</h3><p>'+c.buildings.map(id=>production[id].name).join(' · ')+'</p>':'')
  }
  function unit(u:Unit) {
    const tile=u.tile
    const base=heading(tileName(tile)+' · '+tilePosition(tile),types[u.kind])+
      `<p>Movement ${u.moves} / ${movement(u.kind,p)} · Health ${u.hp}${u.kind==='warrior'?' · Strength '+strength(u,p):''}</p>`
    if(u.asleep||u.auto||u.target!==null) return base+act({type:'wake',unit:u.id},'Take control',u.auto?'Automated at turn end.':u.asleep?'Resting until recalled.':'Heading to '+tilePosition(u.target!) +'.','',true)
    let main=''
    if(u.kind==='settler') main=act({type:'found',unit:u.id},'Found city','Settle here and begin production.',!u.moves?'Movement spent':siteError(u.tile,v.cities),true)
    if(u.kind==='worker') main=(['farm','mine','road'] as const).map(choice=>act({type:'improve',unit:u.id,choice},
      'Build '+choice,({farm:'+2 food',mine:'+1 production',road:'Faster movement and +1 gold'})[choice],
      !u.moves?'Movement spent':improveError(tile,choice,v.cities,v.me,p,v.improvements))).join('')
    if(u.kind==='explorer'||u.kind==='worker') main+=act({type:'auto',unit:u.id},u.kind==='worker'?'Automate improvements':'Auto-explore','Act at the end of each turn.')
    return base+main+`<p>${s.route?'Choose a destination anywhere on Earth.':u.moves?'Select a highlighted tile to move.':'This unit has finished moving.'}</p>
      <div class="row"><button data-do="route" ${p.ready||p.eliminated||v.winner!==null?'disabled':''} aria-pressed="${s.route}">${s.route?'Cancel route':'Go to…'}</button>
      <button data-action="${actions.push({type:'sleep',unit:u.id})-1}" ${p.ready||p.eliminated||v.winner!==null?'disabled':''}>Rest</button></div>`
  }
  if(s.section==='science') return lab()
  if(s.section==='state') return domestic()
  if(s.section==='world') return foreign()
  const u=unitsOf(v).find(x=>x.id===s.unit), c=mine.find(x=>x.tile===s.tile)
  const other=[...v.units,...v.cities].find(x=>x.owner!==v.me&&x.tile===s.tile)
  const menu=`<div class="unitlist">${unitsOf(v).map(x=>`<button title="${types[x.kind]}" data-unit="${x.id}" aria-pressed="${s.unit===x.id}" aria-label="Select ${types[x.kind]}">
    ${icon(tools[x.kind])}<small>${x.asleep?'Rest':x.auto?'Auto':x.moves}</small></button>`).join('')}</div>`+
    (mine.length?`<div class="citylist">${mine.map(x=>`<button data-city="${x.id}" aria-pressed="${c===x&&!u}">${x.name}</button>`).join('')}</div>`:'')
  return menu+(u?unit(u):c?city(c):heading(tilePosition(s.tile),tileName(s.tile))+
    (other?'<h3>'+civs[v.players[other.owner].civ].name+'</h3><p>'+('name' in other?other.name:types[other.kind])+'</p>':'')+
    '<p>'+(v.visible.includes(s.tile)?(v.improvements[s.tile]??'Open terrain'):'Outside your current sight.')+'</p>')
}
