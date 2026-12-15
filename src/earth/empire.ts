// SPDX-License-Identifier: AGPL-3.0-only
import { turnDate, duration } from './calendar.ts'
import './empire.css'
import {
  chronicle, empireTotals, fields, forces, places, settlements,
  type Chapter, type CityFilter, type Filter, type Sort
} from './directory.ts'
import { newsText, tr, term, numberText } from './i18n.ts'
import { tilePosition } from './geography.ts'
import { WIDTH } from './grid.ts'
import { escapeHtml as esc } from './names.ts'
import { plans, planPreview } from './plans.ts'
import { production, civs } from './content.ts'
import { portrait } from './atlas.ts'
import { ageIndex, ageName } from './ages.ts'
import { mediaPath } from './media.ts'
import { icon } from './icons.ts'
import type { Command, View } from './types.ts'
import type { Memory } from './history.ts'

const filters:Filter[]=['all','ready','travel','sentry','upgrade','wounded','foreign']
const cityFilters:CityFilter[]=['all','due','concern']
const chapters:Chapter[]=['all','cities','relations','council','conflict']
type Page='cities'|'units'|'places'|'timeline'
const pages:Page[]=['cities','units','places','timeline']
const paint:Record<string,string>={coast:'#5895aa',ocean:'#235273',grass:'#91ad63',forest:'#417852',
  hills:'#c59061',desert:'#e0bd79',ice:'#efffff',plains:'#c2be70',jungle:'#23785c',mountains:'#ada199',tundra:'#a7b9b1'}
function miniature(e:Memory){
  if(e.tile===undefined||!e.ground)return icon('log')
  const spots=[[0,0],[-9,-16],[9,-16],[-18,0],[18,0],[-9,16],[9,16]]
  const ground=[e.ground,...(e.tile<WIDTH?['','']:[]),...e.district??[]]
  return '<svg class="memory" viewBox="-28 -27 56 54" aria-hidden="true">'+
    ground.map((k,i)=>'<path d="M0 -10l8.7 5v10L0 10l-8.7-5V-5Z" transform="translate('+spots[i].join(' ')+')" fill="'+
    (paint[k]??'#28444b')+'" stroke="'+(i?'#12333a':'#ffe6ae')+'"/>').join('')+
    '<circle r="3.5" fill="#ffffdd" stroke="#1b353c"/></svg>'
}

let active:HTMLDialogElement|undefined
let current:View|undefined
let refresh:(()=>void)|undefined
let by:Sort='name',desc=false,filter:Filter='all',page:Page='cities',plan=0,offset=0
let cityFilter:CityFilter='all',chapter:Chapter='all'
let picked=new Set<number>(),query={cities:'',units:'',places:'',timeline:''}
export function closeEmpire(){
  active?.close()
  picked.clear()
  by='name';desc=false;filter='all';cityFilter='all';chapter='all';page='cities';offset=0;plan=0
  query={cities:'',units:'',places:'',timeline:''}
}
export function refreshEmpire(v:View) {
  if(!active?.open||current===v)return
  current=v
  refresh?.()
}
export function openEmpire(v:View,jump:(tile:number,id?:number)=>void,order:(cmd:Command)=>void,timeline=false){
  if(active?.open)return
  if(timeline){page='timeline';offset=0;query.timeline='';chapter='all'}
  current=v
  const dlg=active=document.createElement('dialog')
  dlg.className='empire'
  dlg.setAttribute('aria-labelledby','empire-title')
  const names=[tr('Cities','Ciudades'),tr('Units','Unidades'),tr('Places','Lugares'),tr('Timeline','Cronología')]
  const labels=[tr('City','Ciudad'),tr('People','Población'),tr('Growth','Crecimiento'),tr('Production','Producción'),
    tr('Priority','Prioridad'),tr('Finish','Fin'),tr('Problem','Problema')]
  const modes=[tr('All units','Todas'),tr('Awaiting orders','Sin órdenes'),tr('Traveling','En camino'),tr('Sentry','Vigía'),
    tr('Can upgrade','Mejorables'),tr('Wounded','Heridas'),tr('Other nations','Otras naciones')]
  const priorities=[tr('All cities','Todas las ciudades'),tr('Due next turn','Acaban en un turno'),tr('Needs attention','Necesitan atención')]
  const sections=[tr('All events','Todos los eventos'),tr('Settlement','Fundación y ciudades'),tr('Diplomacy and trade','Diplomacia y comercio'),
    tr('Milestones','Hitos'),tr('Conflict','Conflictos')]
  const shortcuts=[
    ['due','wood',tr('Due next turn','En un turno')],
    ['concern','city',tr('City issues','Problemas')],
    ['ready','route',tr('Need orders','Sin órdenes')],
    ['wounded','guard',tr('Wounded','Heridas')]
  ] as const
  const hints=[tr('City, order or priority','Ciudad, orden o prioridad'),tr('Unit, role or destination','Unidad, tarea o destino'),
    tr('Name, nation or coordinates','Nombre, nación o coordenadas'),tr('Event or turn','Evento o turno')]
  dlg.innerHTML=`
    <div class="between ed-summary">
      <div><h2 id="empire-title">${icon('city')} ${tr('Empire','Imperio')}</h2><small></small></div>
      <div class="ed-figures"></div>
      <button data-exit class="plain" aria-label="${tr('Close empire','Cerrar imperio')}">×</button>
    </div>
    <div class="ed-shortcuts" role="group" aria-label="${tr('Filter by priority','Filtrar por prioridad')}">
      ${shortcuts.map(([key,glyph,label])=>`<button data-spot="${key}">${icon(glyph)}<span>${label}</span> <b></b></button>`).join('')}
    </div>
    <div class="ed-tabs">${pages.map((k,i)=>`<button data-page="${k}">${names[i]}</button>`).join('')}</div>
    <div class="ed-tools">
      <input type="search" maxlength="96">
      <select></select>
      <small aria-live="polite"></small>
    </div>
    <div class="ed-list"></div><div class="ed-batch"></div>`
  document.body.append(dlg)
  const input=dlg.querySelector('input')!, choose=dlg.querySelector('select')!, total=dlg.querySelector<HTMLElement>('.ed-tools small')!
  const list=dlg.querySelector<HTMLElement>('.ed-list')!,batch=dlg.querySelector<HTMLElement>('.ed-batch')!
  const header=dlg.querySelector<HTMLElement>('.ed-summary')!
  const spots=Array.from(dlg.querySelectorAll<HTMLButtonElement>('[data-spot]'))
  const turns=(n:number)=>isFinite(n)?'<span title="'+duration(n,current!.turn)+'">'+numberText(n)+' t</span>':'—'
  function summary(){
    const v=current!,counts=empireTotals(v)
    header.style.setProperty('--age-art',"url('"+mediaPath('panoramas/age-'+ageIndex(v.self)+'.webp')+"')")
    header.querySelector('small')!.textContent=term(civs[v.self.civ].name)+' · '+ageName(v.self)+' · '+turnDate(v.turn)
    header.querySelector('.ed-figures')!.innerHTML=`
      <span><small>${tr('Population','Población')}</small>${numberText(counts.population)}</span>
      <span><small>${tr('Mars','Marte')}</small>${v.self.progress}%</span>`
    spots.forEach((button,i)=>{
      const count=counts[shortcuts[i][0]]
      button.querySelector('b')!.textContent=numberText(count)
      button.classList.toggle('ed-active',!!count)
    })
  }
  const pin=(tile:number,label:string,id?:number)=>'<button data-jump="'+tile+'" '+(id===undefined?'':'data-unit="'+id+'"')+'>'+label+'</button>'
  const name=(key:string)=>esc(term(production[key].name))
  const ids=()=>Array.from(picked)
  function edit(){
    const v=current!
    batch.hidden=page!=='cities'||!picked.size||!v.modern||v.self.ready||v.self.eliminated||v.winner!==null
    if(batch.hidden){batch.replaceChildren();return}
    const options=plans(v)
    if(!options[plan])plan=0
    const rows=planPreview(v,ids(),options[plan].items)
    batch.innerHTML='<div class="ed-tools"><select aria-label="'+tr('Production plan','Plan de producción')+'">'+
      options.map((o,i)=>'<option value="'+i+'" '+(i===plan?'selected':'')+'>'+esc(i<options.length-(v.self.plans?.length??0)?term(o.name):o.name)+'</option>').join('')+
      '</select><button data-apply class="gold" '+(rows.some(r=>r.items.length)?'':'disabled')+'>'+
      tr('Replace orders','Reemplazar órdenes')+' · '+picked.size+'</button><button data-clear>'+tr('Clear','Limpiar')+'</button></div>'+
      '<div class="ed-review">'+rows.map(r=>'<div><b>'+esc(r.city.name)+'</b> · '+
      (r.items.map(name).join(' → ')||tr('Unchanged','Sin cambios'))+
      (r.skips.length?'<small> · '+tr('Skip','Omitir')+' '+r.skips.map(s=>name(s.item)+' ('+esc(term(s.reason))+')').join(', ')+'</small>':'')+'</div>').join('')+'</div>'
  }
  function draw(){
    const v=current!,q=input.value
    const activeFilter=page==='cities'?cityFilter:page==='units'?filter:undefined
    for(const button of spots)button.setAttribute('aria-pressed',String(button.dataset.spot===activeFilter))
    const mine=new Set(v.cities.filter(c=>c.owner===v.me).map(c=>c.id))
    picked=new Set(ids().filter(id=>mine.has(id)))
    let n=0,html=''
    if(page==='cities'){
      const rows=settlements(v,by,desc,q,cityFilter)
      n=rows.length
      const can=!!v.modern&&!v.self.ready&&!v.self.eliminated&&v.winner===null
      html='<table><thead><tr>'+fields.map((f,i)=>'<th scope="col" aria-sort="'+(by!==f?'none':desc?'descending':'ascending')+'"><button data-sort="'+f+'">'+labels[i]+(f===by?desc?' ↓':' ↑':'')+'</button></th>').join('')+'</tr></thead><tbody>'+
        rows.map(c=>'<tr><td>'+(can?'<input type="checkbox" aria-label="'+esc(tr('Plan for ','Plan para ')+c.name)+'" data-pick="'+c.id+'" '+(picked.has(c.id)?'checked':'')+'>':'')+
        pin(c.tile,esc(c.name))+'</td><td data-label="'+labels[1]+'">'+c.population+'</td><td data-label="'+labels[2]+'">'+turns(c.growth)+'</td><td data-label="'+labels[3]+'">'+esc(c.work)+' · +'+c.production+
        (c.queue?' <span>(+'+c.queue+')</span>':'')+
        (c.cost?`<progress aria-label="${esc(c.work+' · '+c.name)}" max="${c.cost}" value="${Math.min(c.earned,c.cost)}"></progress>
          <small>${numberText(c.earned)} / ${numberText(c.cost)}</small>`:'')+
        '</td><td data-label="'+labels[4]+'">'+esc(c.priority)+'</td><td data-label="'+labels[5]+'">'+turns(c.completion)+
        '</td><td data-label="'+labels[6]+'">'+esc(c.problem||'—')+'</td></tr>').join('')+
        '</tbody></table>'+(can?'<p>'+tr('Select cities to preview a shared production plan. Times are in turns.','Marca ciudades para ver un plan de producción común. Los plazos se indican en turnos.')+'</p>':'')
    }else if(page==='units'){
      const rows=forces(v,q,filter)
      n=rows.length
      html=rows.map(u=>pin(u.tile,`
        <span class="ed-unit">${portrait(u.kind)}</span>
        <span class="ed-ident"><b>${esc(u.name)}</b>
          <span class="ed-status" data-ready="${u.awaiting}">${u.glyph}${esc(u.order)}</span>
          <small>${esc(u.owner)} · ${esc(u.role)}</small>
        </span>
        <span class="ed-vitals" data-wounded="${u.hp<100}">
          <span>${tr('Health','Salud')} · ${u.hp}%</span>
          <span aria-hidden="true" style="--health:${u.hp}%"></span>
          <small>${tilePosition(u.tile)}${u.destination?' → '+u.destination:''}</small>
        </span>`,u.own?u.id:undefined)).join('')
    }else if(page==='places'){
      const rows=places(v,q)
      n=rows.length
      html=rows.map(r=>pin(r.tile,icon('compass')+'<span class=ed-ident><b>'+esc(r.name)+'</b> · '+esc(r.owner)+'</span><small>'+tilePosition(r.tile)+'</small>')).join('')
    }else{
      const events=chronicle(v,q,chapter)
      n=events.length
      html=events.map((e:Memory)=>'<article>'+miniature(e)+'<div><small>'+turnDate(e.turn)+
        (e.ground?' · '+esc(term(e.ground[0].toUpperCase()+e.ground.slice(1))):'')+(e.landmark==='harbor'?tr(' · Harbor',' · Puerto'):e.landmark==='inland'?tr(' · Inland',' · Interior'):'')+
        '</small><div>'+esc(newsText(e))+'</div></div></article>').join('')
    }
    total.textContent=String(n)
    list.innerHTML=n?html:'<p>'+(!q&&page==='cities'&&cityFilter==='all'?tr('Found your first city to manage production.','Funda tu primera ciudad para gestionar la producción.'):
       !q&&page==='timeline'&&chapter==='all'?tr('Your first settlement will appear here.','Aquí aparecerá tu primera ciudad.'):tr('No matches','Sin resultados'))+'</p>'
    edit()
  }
  function navigate(){
    dlg.querySelectorAll('button[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-page')===page)))
    choose.hidden=page==='places'
    const [keys,options,selected,label]=page==='units'?[filters,modes,filter,tr('Unit filter','Filtrar unidades')] as const:
      page==='cities'?[cityFilters,priorities,cityFilter,tr('City filter','Filtrar ciudades')] as const:
      [chapters,sections,chapter,tr('Timeline filter','Filtrar cronología')] as const
    choose.setAttribute('aria-label',label)
    choose.innerHTML=keys.map((key,i)=>'<option value="'+key+'">'+options[i]+'</option>').join('')
    choose.value=selected
    input.value=query[page];input.placeholder=hints[pages.indexOf(page)];input.setAttribute('aria-label',input.placeholder)
    draw()
    list.scrollTop=offset
  }
  input.oninput=()=>{query[page]=input.value;draw();list.scrollTop=0}
  choose.onchange=()=>{
    if(page==='cities')cityFilter=choose.value as CityFilter
    else if(page==='units')filter=choose.value as Filter
    else chapter=choose.value as Chapter
    draw();list.scrollTop=0
  }
  list.onchange=e=>{
    const box=e.target as HTMLInputElement
    const id=Number(box.dataset.pick)
    if(box.checked)picked.add(id)
    else picked.delete(id)
    edit()
  }
  batch.onchange=e=>{plan=Number((e.target as HTMLSelectElement).value);edit();batch.querySelector('select')?.focus()}
  dlg.onclick=e=>{
    const b=(e.target as Element).closest('button')
    if(!b)return
    const d=b.dataset
    if(d.exit!==undefined)return dlg.close()
    if(d.spot){
      const on=b.getAttribute('aria-pressed')==='true'
      if(d.spot==='due'||d.spot==='concern'){
        page='cities';cityFilter=on?'all':d.spot
      }else{
        page='units';filter=on?'all':d.spot as Filter
      }
      query[page]='';offset=0
      return navigate()
    }
    if(d.page){page=d.page as Page;offset=0;return navigate()}
    if(d.jump!==undefined){offset=list.scrollTop;dlg.close();return jump(+d.jump,d.unit===undefined?undefined:+d.unit)}
    if(d.sort){
      desc=by===d.sort?!desc:false;by=d.sort as Sort
      draw();list.scrollTop=0;list.querySelector<HTMLButtonElement>('[data-sort="'+by+'"]')?.focus()
    }
    if(d.clear!==undefined){picked.clear();draw();input.focus()}
    if(d.apply!==undefined){
      const cities=ids(),items=plans(current!)[plan].items
      picked.clear();dlg.close();order({type:'applyPlan',cities,items})
    }
  }
  dlg.onclose=()=>{
    if(active===dlg){active=undefined;current=undefined;refresh=undefined}
    dlg.remove()
  }
  list.onscroll=()=>{if(dlg.open)offset=list.scrollTop}
  refresh=()=>{summary();draw()}
  summary();navigate();dlg.showModal();list.scrollTop=offset
  if(matchMedia('(pointer: fine)').matches)input.focus()
}
