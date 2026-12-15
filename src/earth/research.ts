// SPDX-License-Identifier: AGPL-3.0-only
import { displayDate, duration } from './calendar.ts'
import { term, tr, numberText } from './i18n.ts'
import { ageIndex, ageLabel, techAge } from './ages.ts'
import { ageGroups, studyPlan, immediateEffects } from './study-plan.ts'
import { infrastructureHint } from './infrastructure.ts'
import { ageImage } from './age-image.ts'
import { governments, prerequisites, type Program, production, techs } from './content.ts'
import { resources, resourceEffect, type ResourceId } from './resources.ts'
import { icon } from './icons.ts'
import { cost } from './rules.ts'
import { researchTarget } from './state.ts'
import type { View } from './types.ts'
import './research.css'

const ids=Object.keys(techs)
const number=numberText
const time=(turns:number,start:number)=>Number.isFinite(turns)
  ? duration(turns,start)
  : tr('Awaiting science','Sin ciencia')

// One original line drawing per discovery, matching the game's 24-unit glyphs.
const symbols:Record<string,string>={
  farming:icon('grain'),lore:icon('lore'),writing:icon('log'),sailing:icon('port'),law:icon('crown'),
  navigation:icon('compass'),republic:icon('city'),ecology:icon('treaty'),
}
const paths:Record<string,string>={
  pottery:'M8 3h8l-1 4c0 3 5 3 4 8l-3 6H8l-3-6c-1-5 4-5 4-8ZM9 7h6M5 13h14M7 17h10M7 9Q1 6 3 13l3 3m11-7q6-3 4 4l-3 3',
  stone:'M3 5h18v15H3ZM3 10h18M3 15h18M9 5v5m6-5v5m-3 0v5m-3 0v5m6-5v5',
  wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-7 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 12h7m6 0h7M12 2v7m0 6v7M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5',
  metal:'M2 14l4-7h14l2 7-5 4H4ZM2 14h16l-2-7m1 11 1-4 4-1M8 10h4M7 3h8',
  geometry:'M3 21 21 3v18Zm10-4h4v-4ZM4 5h5m-5 4h2M4 3v9',
  academy:'M2 9l10-6 10 6-10 5Zm4 3v5q6 5 12 0v-5m3-2v7',
  printing:'M5 7V3h14v4M5 16H2V8h20v8h-3M5 13h14v8H5ZM9 16h6m-6 2h4M17 10h2',
  engineering:'M10 3h4l1 3 3-1 2 3-2 2 3 1v3l-3 1 2 2-2 3-3-1-1 3h-4l-1-3-3 1-2-3 2-2-3-1v-3l3-1-2-2 2-3 3 1Zm6 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  steam:'M3 20V9l6 4V9l6 4 1-9h3l2 16ZM7 16h2m4 0h2M7 6Q5 3 9 3h3',
  medicine:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  electricity:'M14 2 4 14h7l-1 8 10-13h-7Z',
  parliament:'M2 20h20M4 17h16M6 17v-6m4 6v-6m4 6v-6m4 6v-6M3 10h18M5 10a7 6 0 0 1 14 0M12 4V2',
  transport:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M5 7h14M5 17h14M12 3q-8 9 0 18 8-9 0-18Z',
  physics:'M4 4c5-5 21 11 16 16S-1 9 4 4Zm16 0c-5-5-21 11-16 16S25 9 20 4ZM12 12h.2',
  computers:'M5 5h14v14H5ZM9 9h6v6H9ZM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3',
  biology:'M5 2c0 13 14 7 14 20M19 2c0 13-14 7-14 20M6 5h12M9 9h6m-6 6h6m-9 4h12',
  flight:'M7 13Q9 4 21 3q0 11-10 14ZM7 13H3l6-6 4-1M11 17v4l6-6 1-4M7 17l-4 4M15 9h.2',
  robotics:'M5 7h14v13H5ZM12 7V3m-2 0h4M9 11v2m6-2v2m-6 4h6M2 11v5m20-5v5',
  fusion:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 2l5 5m10 10 5 5M22 2l-5 5M7 17l-5 5',
  mars:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM5 9Q1 12 2 15q2 3 11-1t9-6q0-2-5-2M9 8h1m4 8h2'
}
function glyph(id:string) {
  return symbols[id]||'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>'
}

// Art-directed columns keep eras contiguous. Long paths use lanes in the
// gutters, never passing through a card. Edges themselves come from the rules.
const columns=[
  ['', 'lore','pottery'],['farming','','wheel','stone'],
  ['','writing','sailing','metal'],['law','geometry'],
  ['republic','academy','','engineering'],['','printing','navigation'],
  ['parliament','medicine','steam'],['','electricity','','transport'],
  ['','','physics'],['biology','computers','','flight'],
  ['ecology','','robotics'],['','','fusion'],['','mars']
]
const width=216,height=96,columnStep=288,rowStep=146
const canvasWidth=columns.length*columnStep,canvasHeight=4*rowStep+46
const positions:Record<string,{x:number,y:number}>={}
columns.forEach((column,i)=>column.forEach((id,j)=>{
  if(id) positions[id]={x:i*columnStep+32,y:65+j*rowStep}
}))
const lanes:Record<string,number>={
  farming:-.5,pottery:1.5,stone:2.42,wheel:2.5,academy:1.5,
  sailing:2.57,geometry:1.55,parliament:-.55,navigation:2.5,engineering:3.5,printing:1.41,physics:2.5,medicine:.5,flight:2.43
}
const successors=(id:string,program?:Program)=>ids.filter(key=>prerequisites(key,program).includes(id))

function path(from:string,to:string,program?:Program) {
  const a=positions[from],b=positions[to]
  const targets=successors(from,program), sources=prerequisites(to,program)
  const x=a.x+width,y=a.y+height/2+(targets.indexOf(to)-(targets.length-1)/2)*13
  const end=b.x-6,bottom=b.y+height/2+(sources.indexOf(from)-(sources.length-1)/2)*13
  let d='M'+x+' '+y
  if(b.x-a.x===columnStep||!(from in lanes)) {
    d+=' C'+(x+32)+' '+y+' '+(end-32)+' '+bottom+' '+end+' '+bottom
  } else {
    const lane=65+height/2+rowStep*lanes[from]+(targets.indexOf(to)-(targets.length-1)/2)*8
    const l=x+19+targets.indexOf(to)*7, r=end-16-sources.indexOf(from)*7
    d+=' C'+l+' '+y+' '+(l-12)+' '+lane+' '+(l+12)+' '+lane+' H'+(r-12)
    d+=' C'+(r+12)+' '+lane+' '+r+' '+bottom+' '+end+' '+bottom
  }
  return '<path d="'+d+'"/><path d="M'+(end-3)+' '+(bottom-4)+'l5 4-5 4"/>'
}

function chart(program?:Program) {
  const bands=ageGroups.map((_,i)=>{
    const columnsInEra=columns.filter(column=>column.some(id=>id&&techAge(id)===i))
    return '<div style="width:'+columnsInEra.length*columnStep+'px"><span>'+ageLabel(i)+'</span></div>'
  }).join('')
  const links=ids.flatMap(to=>prerequisites(to,program).map(from=>
    '<g data-from="'+from+'" data-to="'+to+'">'+path(from,to,program)+'</g>')).join('')
  const nodes=ids.map(id=>{
    const {x,y}=positions[id]
    return `<button class="rt-node" data-tech="${id}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px">
      ${glyph(id)}<span>${term(techs[id].name)}</span><small></small></button>`
  }).join('')
  return `<div class="rt-eras">${bands}</div>
    <svg aria-hidden="true" width="${canvasWidth}" height="${canvasHeight}">${links}</svg>${nodes}`
}

function effects(view:View,steps:ReturnType<typeof studyPlan>) {
  if(!steps.length)return ''
  const {change,moves,science,progress,age}=immediateEffects(view,steps)
  const icons={food:'grain',gold:'coin',faith:'sun',science:'lore',production:'wood'} as const
  const amounts=(Object.keys(change) as (keyof typeof icons)[]).filter(key=>change[key]).map(key=>
    '<span data-down="'+(change[key]<0)+'">'+icon(icons[key])+' '+(change[key]>0?'+':'')+
    number(change[key])+' '+term(key)+'</span>').join('')
  return `<section class="rt-impact">
    <h4>${tr('If learned today','Si lo aprendieras hoy')}</h4>
    <div class="rt-impact-values">
      ${age>ageIndex(view.self)?'<span>'+icon('sun')+' '+ageLabel(age)+'</span>':''}
      ${progress!==view.self.progress?'<span>'+glyph('mars')+' '+view.self.progress+'% → '+progress+tr('% toward Mars','% hacia Marte')+'</span>':''}
      ${moves?'<span>'+icon('route')+' +'+moves+tr(' movement',' movimiento')+'</span>':''}${amounts}
    </div>
    <small>${tr('Science still needed','Ciencia pendiente')} · ${number(science)}</small>
    ${amounts?'<small>'+tr('Per turn across current cities, including prerequisites and any change in governor orders. Excludes trade and alliances.',
      'Por turno en tus ciudades actuales, con requisitos y cambios de órdenes del gobernador. Se excluyen comercio y alianzas.')+'</small>':''}
  </section>`
}

function details(view:View,id:string,steps:ReturnType<typeof studyPlan>) {
  const t=techs[id],last=steps.at(-1),known=view.self.techs
  const link=(key:string,extra='')=>`<button data-jump="${key}">
    ${known.includes(key)?icon('check'):glyph(key)}<span>${term(techs[key].name)}</span>${extra}</button>`
  const group=(title:string,keys:string[])=>keys.length?
    '<h4>'+term(title)+'</h4>'+keys.map(k=>link(k)).join(''):''
  const unlocks=[
    ...Object.values(production).filter(p=>p.requires===id)
      .map(p=>[term(p.name),term(p.detail),p.category==='unit'?'guard':p.category==='project'?'globe':'city'] as const),
    ...Object.values(governments).filter(g=>g.requires===id).map(g=>[term(g.name),term(g.effect),'crown'] as const),
    ...(Object.keys(resources) as ResourceId[]).filter(key=>resources[key].requires===id)
      .map(key=>[term(resources[key].name)+tr(' in city districts',' en distritos urbanos'),resourceEffect(key),'layers'] as const)
  ].map(([name,detail,type])=>'<p class="rt-unlock">'+icon(type)+'<span><b>'+name+'</b> · '+detail+'</span></p>').join('')
  const timing=last&&Number.isFinite(last.total)?
    `<strong>${time(last.total,view.turn)}</strong>
    <small>${tr('Estimated by ','Fecha estimada ')}${displayDate(view.turn+last.total)}${tr(' at +',' con +')}${number(view.income.science)}${tr(' science per turn.',' de ciencia por turno.')}</small>`
    : '<small>'+tr('Establish a city to start earning science.','Funda una ciudad para ganar ciencia.')+'</small>'
  return `<div class="rt-name">${glyph(id)}<div>
    <span class="kicker">${ageLabel(techAge(id))}</span><h3>${term(t.name)}</h3></div></div>
    <div class="rt-estimate">
      <small>${number(cost(id))}${tr(' science',' de ciencia')}${last?(steps.length>1?' · '+steps.length+tr(' steps in total',' pasos en total'):''):' · '+term('Discovered')}</small>
      ${last?timing:''}
    </div>
    <p class="rt-effect">${term(t.effect)}${infrastructureHint(view.self,id)}</p>
    ${view.modern&&id==='flight'&&!view.self.techs.includes(id)?'<p>'+tr('Change the prerequisites in Society → Flight program.','Cambia los requisitos en Sociedad → Programa espacial.')+'</p>':''}
    ${effects(view,steps)}
    ${unlocks?'<h4>'+tr('Unlocks','Desbloquea')+'</h4>'+unlocks:''}
    ${group('Requires',prerequisites(id,view.self.program))}${group('Leads to',successors(id,view.self.program))}
    ${steps.length>1?`<h4>${tr('Research order','Orden de investigación')}</h4>
    <small>${tr('Scholars follow the steps automatically at the current science rate.','Los investigadores siguen los pasos automáticamente al ritmo científico actual.')}</small>
    <ol>${steps.map(s=>'<li>'+link(s.id,'<small>'+time(s.turns,view.turn+s.total-s.turns)+'</small>')+'</li>').join('')}</ol>`:''}`
}

let current:{dialog:HTMLDialogElement,refresh:(view:View)=>void}|undefined

export function refreshResearch(view:View) {
  if(current?.dialog.open) current.refresh(view)
}

export function openResearch(view:View,choose:(id:string)=>void) {
  if(current?.dialog.open) return current.refresh(view)
  const dialog=document.createElement('dialog')
  dialog.className='research-tree'
  dialog.setAttribute('aria-labelledby','rt-title')
  const options=ageGroups.map((group,i)=>'<optgroup label="'+ageLabel(i)+'">'+group
    .map(id=>'<option value="'+id+'">'+term(techs[id].name)+'</option>').join('')+'</optgroup>').join('')
  dialog.innerHTML=`
    <div class="rt-header">
      <div><h2 id="rt-title">${tr('Research tree','Árbol de investigación')}</h2><small></small></div>
      <button class="rt-current" data-cmd="current"></button>
      <button class="plain" data-cmd="close" aria-label="${tr('Close research tree','Cerrar árbol de investigación')}" autofocus>×</button>
    </div>
    <div class="rt-main">
      <nav class="rt-ages" aria-label="${tr('Browse by age','Ver por edad')}">
        ${ageGroups.map((group,i)=>`<button data-age="${i}"><span>${ageLabel(i)}</span>
          <small></small><i aria-hidden="true"></i></button>`).join('')}
      </nav>
      <div class="rt-tools">
        <select aria-label="${tr('Jump to discovery','Ir al descubrimiento')}">${options}</select>
        <button data-cmd="focus" aria-pressed="false" aria-label="${tr('Trace path','Ver ruta')}" title="${tr('Highlight the steps to your selection','Resaltar los pasos hasta tu selección')}">${icon('route')} <span>${tr('Trace path','Ver ruta')}</span></button>
        <button data-cmd="out" aria-label="${tr('Zoom out','Alejar')}">−</button>
        <button data-cmd="reset" title="${tr('Reset zoom','Restablecer zoom')}" aria-label="${tr('Reset zoom','Restablecer zoom')}"></button>
        <button data-cmd="in" aria-label="${tr('Zoom in','Acercar')}">+</button>
        <button data-cmd="fit" title="${tr('Fit all discoveries','Ver todos los descubrimientos')}">${tr('Fit','Ajustar')}</button>
      </div>
      <div class="rt-scroll" tabindex="0" role="region" aria-label="${tr('Technology dependencies','Dependencias tecnológicas')}">
        <div class="rt-bounds"><div class="rt-chart" style="width:${canvasWidth}px;height:${canvasHeight}px">${chart(view.self.program)}</div></div>
      </div>
    </div>
    <div class="rt-flyout" hidden aria-hidden="true"></div>
    <div class="rt-aside">
      <div class="rt-detail" tabindex="0"></div>
      <div class="rt-action">
        <button data-cmd="goal"></button>
        <button data-cmd="choose" class="gold"></button>
      </div>
    </div>`
  const get=(selector:string)=>dialog.querySelector<HTMLElement>(selector)!
  const scroll=get('.rt-scroll'),bounds=get('.rt-bounds'),canvas=get('.rt-chart'),detail=get('.rt-detail')
  const select=dialog.querySelector('select')!,action=dialog.querySelector<HTMLButtonElement>('[data-cmd="choose"]')!
  const nodes=Array.from(dialog.querySelectorAll<HTMLButtonElement>('.rt-node'))
  const links=Array.from(dialog.querySelectorAll<SVGGElement>('g[data-from]'))
  const ages=Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-age]'))
  const flyout=get('.rt-flyout')
  let selected=researchTarget(view.self)||ids.find(id=>!view.self.techs.includes(id))||'mars'
  // Scale cards and paths together. Resizing text alone breaks the geometry.
  const textScale=Number(document.documentElement.style.getPropertyValue('--read-scale'))||1
  let scale=1,fit=false

  function update(v:View) {
    view=v
    const p=v.self,now=researchTarget(p),known=p.techs
    const steps=studyPlan(v,selected),path=new Set(steps.map(s=>s.id))
    get('.rt-header small').textContent=known.length+' / '+ids.length+tr(' discovered · +',' descubiertos · +')+number(v.income.science)+tr(' science',' de ciencia')
    get('.rt-current').innerHTML=now?`${glyph(now)}<span>
      <small>${tr('Researching · ','Investigando · ')}${number(p.science)} / ${number(cost(now))}</small>${term(techs[now].name)}
      <progress value="${p.science}" max="${cost(now)}" aria-label="${tr('Research progress','Progreso de investigación')}"></progress>
    </span>`:known.length===ids.length?tr('All discovered','Todo descubierto'):tr('Choose a goal','Elige un objetivo')
    const goal=get('[data-cmd="goal"]')
    goal.hidden=selected===p.goal||known.includes(p.goal)
    goal.innerHTML=term('Goal')+' · '+term(techs[p.goal].name)+icon('next')
    ages.forEach((button,index)=>{
      const group=ageGroups[index]
      const done=group.filter(k=>known.includes(k)).length
      button.setAttribute('aria-pressed',String(techAge(selected)===index))
      button.querySelector('small')!.textContent=done+' / '+group.length
      button.style.setProperty('--ratio',100*done/group.length+'%')
    })
    for(const node of nodes) {
      const id=node.dataset.tech!,t=techs[id]
      const plan=studyPlan(v,id)
      const status=!plan.length?'Discovered':id===now?'Researching':id===p.goal?'Goal':plan.length===1?'Available':''
      const estimate=plan.length?time(plan.at(-1)!.total,v.turn):'Discovered'
      const label=term(t.name)+' · '+number(cost(id))+tr(' science · ',' de ciencia · ')+term(estimate)
      node.setAttribute('aria-label',label+(status&&status!==estimate?' · '+term(status):''))
      node.setAttribute('aria-description',term(t.effect)+infrastructureHint(v.self,id))
      node.setAttribute('aria-pressed',String(id===selected))
      node.tabIndex=id===selected?0:-1
      node.dataset.status=status
      node.dataset.badge=term(status)
      node.classList.toggle('rt-route',path.has(id))
      node.querySelector('small')!.innerHTML=(status==='Discovered'?icon('check'):'')+term(estimate)
    }
    for(const edge of links) {
      const from=edge.dataset.from!,to=edge.dataset.to!
      edge.classList.toggle('rt-known',known.includes(from))
      edge.classList.toggle('rt-route',(path.has(to)||to===selected)&&(path.has(from)||known.includes(from)))
    }
    select.value=selected
    const top=detail.scrollTop
    const focused=detail.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.jump:''
    detail.innerHTML=details(view,selected,steps)
    detail.style.setProperty('--art',ageImage(techAge(selected)))
    if(focused) detail.querySelector<HTMLElement>('[data-jump="'+focused+'"]')?.focus({preventScroll:true})
    detail.scrollTop=top
    const reason=known.includes(selected)?'Already discovered':p.goal===selected?'Current goal':
      p.eliminated||v.winner!==null?'Research ended':p.ready?'Waiting for next turn':''
    action.disabled=!!reason
    action.textContent=term(reason||'Set research goal')
  }

  function showAge(){
    const tab=ages[techAge(selected)]
    tab.parentElement!.scrollLeft=tab.offsetLeft+(tab.offsetWidth-tab.parentElement!.clientWidth)/2
  }
  function center() {
    showAge()
    const {x,y}=positions[selected]
    scroll.scrollLeft=(x+width/2)*scale-scroll.clientWidth/2
    scroll.scrollTop=(y+height/2)*scale-scroll.clientHeight/2
  }
  const fitScale=()=>Math.min(scroll.clientWidth/canvasWidth,scroll.clientHeight/canvasHeight,1)
  const readingZoom=()=>Math.min(textScale,Math.max(.78,Math.min(
    (scroll.clientWidth-24)/width,(scroll.clientHeight-34)/height
  )))
  function zoom(next:number,overview=false) {
    fit=overview
    scale=overview?fitScale():Math.max(fitScale(),Math.min(Math.max(1.6,textScale),next))
    canvas.style.transform='scale('+scale+')'
    bounds.style.width=Math.floor(canvasWidth*scale)+'px'
    bounds.style.height=Math.floor(canvasHeight*scale)+'px'
    get('[data-cmd="reset"]').textContent=Math.round(scale*100)+'%'
    center()
  }
  function preview(id:string,jump:boolean,focusNode=false) {
    flyout.hidden=true
    selected=id
    showAge()
    detail.scrollTop=0
    update(view)
    if(scale<.65) zoom(readingZoom())
    else if(jump) center()
    if(focusNode) get('[data-tech="'+id+'"]').focus({preventScroll:true})
  }
  select.onchange=()=>preview(select.value,true)
  dialog.onkeydown=e=>{
    e.stopPropagation()
    const from=(e.target as HTMLElement).dataset.tech
    if(from&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault()
      const vertical=e.key==='ArrowUp'||e.key==='ArrowDown'
      const direction=e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1
      const start=positions[from]
      const delta=(id:string)=>direction*(vertical?positions[id].y-start.y:positions[id].x-start.x)
      const distance=(id:string)=>delta(id)+Math.abs(vertical?positions[id].x-start.x:positions[id].y-start.y)
      const next=ids.filter(id=>delta(id)>0).sort((a,b)=>distance(a)-distance(b))[0]
      if(next) preview(next,true,true)
      return
    }
    if(e.target!==select&&['+','=','-'].includes(e.key)) {
      e.preventDefault()
      zoom(scale+(e.key==='-'?-.15:.15))
    }
  }
  dialog.onclick=e=>{
    e.stopPropagation()
    const button=(e.target as Element).closest('button')
    if(!button) return
    const {cmd,tech,jump,age}=button.dataset
    if(age!==undefined){
      const group=ageGroups[+age]
      return preview(group.find(k=>!view.self.techs.includes(k))??group[0],true)
    }
    if(tech||jump) return preview((tech||jump)!,!!jump,!!jump)
    switch(cmd) {
      case 'focus':
        button.setAttribute('aria-pressed',String(canvas.classList.toggle('rt-focus')))
        return
      case 'current':return preview(researchTarget(view.self)||ids.find(id=>!view.self.techs.includes(id))||'mars',true)
      case 'goal':return preview(view.self.goal,true,true)
      case 'out':return zoom(scale-.15)
      case 'in':return zoom(scale+.15)
      case 'fit':return zoom(1,true)
      case 'reset':return zoom(textScale)
      case 'choose':
        if(action.disabled) return
        dialog.close()
        choose(selected)
        return
      case 'close':dialog.close()
    }
  }
  // A hover preview never selects a goal or hides the focused technology.
  // The same description is available on tap in the detail pane and by
  // keyboard through the node's accessible description.
  canvas.onpointerover=e=>{
    if(e.pointerType!=='mouse')return
    const node=(e.target as Element).closest<HTMLElement>('[data-tech]')
    if(!node)return
    const id=node.dataset.tech!,name=term(techs[id].name)
    flyout.innerHTML='<b>'+name+'</b><p>'+term(techs[id].effect)+infrastructureHint(view.self,id)+'</p>'
    flyout.hidden=false
    const box=node.getBoundingClientRect(),base=dialog.getBoundingClientRect()
    const above=box.top-base.top-flyout.offsetHeight-9
    flyout.style.left=Math.max(8,Math.min(box.left-base.left,dialog.clientWidth-flyout.offsetWidth-8))+'px'
    const below=box.bottom-base.top+9
    if(above<0&&below+flyout.offsetHeight>dialog.clientHeight) flyout.hidden=true
    else flyout.style.top=(above>0?above:below)+'px'
  }
  canvas.onpointerout=()=>{flyout.hidden=true}
  scroll.onscroll=()=>{flyout.hidden=true}
  // Native two-axis touch scrolling, plus mouse drag on the chart background.
  scroll.onpointerdown=e=>{
    if(e.pointerType!=='mouse'||e.button!==0||(e.target as Element).closest('button')) return
    const x=scroll.scrollLeft+e.clientX,y=scroll.scrollTop+e.clientY
    scroll.setPointerCapture(e.pointerId)
    scroll.onpointermove=event=>{
      scroll.scrollLeft=x-event.clientX
      scroll.scrollTop=y-event.clientY
    }
    scroll.onlostpointercapture=()=>{scroll.onpointermove=null}
  }
  scroll.onwheel=e=>{
    if(!e.deltaX&&scroll.scrollHeight<=scroll.clientHeight&&!e.ctrlKey&&!e.metaKey) {
      e.preventDefault()
      scroll.scrollLeft+=e.deltaY
    }
  }
  const resize=new ResizeObserver(()=>fit?zoom(1,true):center())
  dialog.onclose=()=>{
    resize.disconnect()
    if(current?.dialog===dialog) current=undefined
    dialog.remove()
  }
  current={dialog,refresh:update}
  document.body.append(dialog)
  update(view)
  dialog.showModal()
  zoom(textScale>1?readingZoom():Math.min(1,Math.max(.78,(scroll.clientHeight-12)/canvasHeight)))
  resize.observe(scroll)
}
