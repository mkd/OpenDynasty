// SPDX-License-Identifier: AGPL-3.0-only
import type { Server } from './api.ts'
import { turnDate } from './calendar.ts'
import { civs } from './content.ts'
import { campaignResult, campaignStats, hallRecords, personalArchive, replayCamera, replayFrame } from './epilogue.ts'
import { flightScenes, flightTitles } from './flight.ts'
import { count, newsText, numberText, term, tr } from './i18n.ts'
import { icon } from './icons.ts'
import { difficultyNames, glyph, mapName } from './lobby.ts'
import { mediaPath } from './media.ts'
import { escapeHtml } from './names.ts'
import { prefs } from './preferences.ts'
import type { View } from './types.ts'
import './flight.css'
import './endgame.css'

type Archive=Pick<Server,'list'|'read'|'user'>
const hallTitle=()=>tr('Hall of Fame','Salón de la fama')
const statsTitle=()=>tr('Campaign statistics','Estadísticas de campaña')
const storyTitle=()=>tr('Territory replay','Evolución del territorio')
const victory=()=>tr('Victory','Victoria')
const closeTitle=()=>tr('Close','Cerrar')
const staticMode=()=>prefs.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches
const closeButton=()=>`<button type="button" class="od-dismiss" data-end="dismiss" aria-label="${closeTitle()}">×</button>`
const action=(id:string,label:string,primary=false)=>`<button type="button" data-end="${id}"${primary?' class="gold"':''}>${label}</button>`

// Native dialogs own focus and Escape. Leaving any pane detaches its timer,
// including when a different room is restored or a clock ends a campaign.
function sheet(title:string) {
  const box=document.createElement('dialog'),screen=document.createElement('section')
  box.className='od-ending'
  screen.className='od-screen'
  box.append(screen)
  box.setAttribute('aria-label',title)
  document.body.append(box)
  let dispose=()=>{}
  box.addEventListener('close',()=>{dispose();box.remove()},{once:true})
  const render=(html:string)=>{
    dispose()
    dispose=()=>{}
    screen.innerHTML=html
    screen.scrollTop=0
    if(!box.open) box.showModal()
    screen.querySelector<HTMLElement>('[tabindex="-1"]')?.focus({preventScroll:true})
  }
  box.addEventListener('click',e=>{
    if((e.target as Element).closest('[data-end="dismiss"]')) box.close()
  })
  return {box,screen,render,cleanup:(f:()=>void)=>{dispose=f}}
}

function expedition(host:HTMLElement,color:string,finish:()=>void) {
  const film=host.querySelector<HTMLElement>('.od-flight')!
  const toggle=film.querySelector<HTMLButtonElement>('[data-end="toggle"]')!
  const frame=film.querySelector<HTMLElement>('.od-film-frame')!
  const title=film.querySelector<HTMLElement>('.od-film-title')!
  const manual=staticMode()
  let at=0,stopped=false
  const paint=()=>{
    if(at>=flightScenes.length) return finish()
    const svg=flightScenes[at](color)
    frame.dataset.scene=String(at)
    frame.innerHTML=svg
    // Keep an entire station in view on portrait screens.
    if(at===1) frame.querySelector('svg')!.setAttribute('preserveAspectRatio','xMidYMid meet')
    title.innerHTML=`<small>${tr('Flight','Vuelo')} · ${at+1} / ${flightScenes.length}</small>${flightTitles()[at]}`
  }
  if(manual) {
    toggle.textContent=tr('Next scene','Siguiente escena')
    toggle.onclick=()=>{at++;paint()}
  } else {
    film.classList.add('moving')
    const sync=()=>{
      film.toggleAttribute('data-paused',stopped||document.hidden)
      toggle.textContent=stopped?tr('Resume','Reanudar'):tr('Pause','Pausa')
    }
    toggle.onclick=()=>{stopped=!stopped;sync()}
    document.addEventListener('visibilitychange',sync)
    sync()
    frame.onanimationend=e=>{
      if(e.animationName!=='od-scene'||!frame.isConnected) return
      at++
      paint()
    }
    // A user can enable reduced motion at the OS level during the film.
    frame.addEventListener('animationcancel',e=>{
      if(e.animationName==='od-scene'&&frame.isConnected&&staticMode()) finish()
    })
    paint()
    return ()=>document.removeEventListener('visibilitychange',sync)
  }
  paint()
  return ()=>{}
}

function flag(civ:string) {
  const color=civs[civ].color
  const shield=civ==='finland'?'<path fill="#fff" d="M0 0h48v30H0z"/><path fill="#164887" d="M13 0h8v30h-8zM0 11h48v8H0z"/>':
    civ==='sweden'?'<path fill="#1a5793" d="M0 0h48v30H0z"/><path fill="#f3cf53" d="M14 0h6v30h-6zM0 12h48v6H0z"/>':''
  return shield?`<svg width="48" height="30" aria-hidden="true" viewBox="0 0 48 30">${shield}</svg>`:
    `<span class="od-crest" style="color:${color}">${glyph(civ)}</span>`
}

function hero(v:View,archive:boolean) {
  const {leader,won,mars,id}=campaignResult(v)!
  const headline=mars?tr('A home on Mars','Un hogar en Marte'):tr('A world united','Un mundo unido')
  const outcome=won?victory():tr('The campaign ends','Fin de la campaña')
  return `<div class="od-hero">
    <div class="od-end-source">${flag(id)}<div><b>${term(leader.name)} · ${tr('Winner','Ganador')}</b><small>${turnDate(v.turn)}</small></div></div>
    <div class="od-message">
      <div class="od-eyebrow">${outcome}</div>
      <h2 tabindex="-1">${headline}</h2>
      <p>${escapeHtml(term(v.reason))}</p>
      <div class="od-controls">
        ${archive?action('dismiss',hallTitle(),true):action('dismiss',tr('Inspect Earth','Ver el mapa'),true)+action('home',tr('Return to worlds','Volver a tus mundos'))}
      </div>
    </div>
    <div class="od-links od-controls">
      ${action('stats',statsTitle())}
      ${action('story',storyTitle())}
      ${mars?action('film',tr('Replay flight','Repetir vuelo')):''}
      ${archive?'':action('hall',hallTitle())}
    </div>
  </div>`
}

function subpage(title:string,html:string) {
  return `<div class="od-card">
    <div class="od-nav">${action('result',icon('undo')+' '+tr('Outcome','Resultado'))}${closeButton()}</div>
    <h2 tabindex="-1">${title}</h2>${html}</div>`
}

export function finalStats(v:View) {
  const stats=campaignStats(v)
  const leaders=v.players.map((p,id)=>({p,id})).sort((a,b)=>Number(b.id===v.winner)-Number(a.id===v.winner)||
    Number(a.p.eliminated)-Number(b.p.eliminated)||b.p.progress-a.p.progress)
  return `<p>${term(civs[v.self.civ].name)} · ${turnDate(v.turn)}</p>
    <dl class="od-totals">${stats.map(([label,n])=>`<div><dt>${label}</dt><dd>${numberText(n)}</dd></div>`).join('')}</dl>
    <h3>${tr('Final standings','Clasificación final')}</h3>
    <ol class="od-ranks">${leaders.map(({id,p})=>`<li>
      <span style="color:${civs[p.civ].color}">${id===v.winner?icon('crown'):glyph(p.civ)} ${term(civs[p.civ].name)}${id===v.me?' · '+term('You'):''}</span>
      <span>${id===v.winner?tr('Winner','Ganador'):p.eliminated?term('Fallen'):''}</span>
      <span>${numberText(p.progress)}% ${tr('toward Mars','hacia Marte')}</span></li>`).join('')}</ol>`
}

const terrainColors=new Map(Object.entries({
  plains:'#a28d58',coast:'#3f7b96',ocean:'#21536f',grass:'#7e9b64',tundra:'#9d9f9e',
  forest:'#43705e',desert:'#c3a472',jungle:'#306961',mountains:'#737f91',ice:'#a6ccdc',hills:'#9d6d50'
}))

export function replayArtwork(data:ReturnType<typeof replayFrame>) {
  const {places,ground,event,partial}=data
  const camera=replayCamera([...ground.keys()])
  const xy=(tile:number)=>{
    const {x,y}=camera.position(tile)
    return `translate(${x.toFixed(2)} ${y.toFixed(2)})`
  }
  // An unknown neighbor remains transparent. All names originate in the
  // selected archive prefix, including the last known names after a loss.
  const cells=Array.from(ground,([tile,type])=>`<path fill="${terrainColors.get(type)??'#385764'}" transform="${xy(tile)}" d="M0-18L15.6-9V9L0 18L-15.6 9V-9Z"/>`)
  const pins=Array.from(places,([tile,{held,name}])=>`<g transform="${xy(tile)}"><title>${escapeHtml(name)}</title>
    <circle r="10" fill="#0b2832" stroke="${held?'#f7d184':'#f9af98'}" stroke-width="2"/>
    <path d="${held?'M-5 5V-2L0-6L5-2V5Z':'M-4-4L4 4M-4 4L4-4'}" fill="none" stroke="#fff9ed" stroke-width="2"/></g>`)
  const held=Array.from(places.values()).filter(place=>place.held)
  const current=event.tile!==undefined&&ground.has(event.tile)?`<circle transform="${xy(event.tile)}" r="15" fill="none" stroke="#fff" stroke-width="2"/>`:''
  return `<div class="od-map">
    ${cells.length?`<svg viewBox="${camera.bounds}" aria-hidden="true">${cells.join('')}${pins.join('')}${current}</svg>`:
      `<p>${tr('No known terrain yet.','Todavía no hay terreno conocido.')}</p>`}
    </div>
    <div class="od-reading">
      <div class="od-eyebrow">${turnDate(event.turn)}</div>
      <p>${escapeHtml(newsText(event))}</p>
      <small>${tr('Last recorded holdings','Últimas posesiones registradas')} · ${held.length}${held.length?' · '+held.map(c=>escapeHtml(c.name)).join(', '):''}</small>
      ${partial?`<small>${tr('Some older reports may be missing.','Pueden faltar informes antiguos.')}</small>`:''}
    </div>`
}

function story(host:HTMLElement,v:View) {
  const history=personalArchive(v)
  const body=host.querySelector<HTMLElement>('.od-story')!
  if(!history.length) {
    body.textContent=tr('This world has no recorded milestones.','Este mundo no tiene hitos registrados.')
    return ()=>{}
  }
  const last=history.length-1
  body.innerHTML=`<p>${term(civs[v.self.civ].name)} · ${tr('Recorded settlements and surrounding terrain. A cross marks a lost city.','Asentamientos registrados y terreno conocido. Una cruz indica una ciudad perdida.')}</p>
    <div class="od-controls">
      ${action('previous',tr('Previous','Anterior'))}
      ${action('play',tr('Play','Reproducir'),true)}
      ${action('next',tr('Next','Siguiente'))}
      <output></output>
    </div>
    <input type="range" min="0" max="${last}" step="1" value="0" aria-label="${tr('Milestone','Hito')}">
    <div class="od-scene"></div>`
  let index=0, timer:number|undefined
  const slider=body.querySelector('input')!,counter=body.querySelector('output')!
  const play=body.querySelector<HTMLButtonElement>('[data-end="play"]')!
  const prev=body.querySelector<HTMLButtonElement>('[data-end="previous"]')!
  const next=body.querySelector<HTMLButtonElement>('[data-end="next"]')!
  const scene=body.querySelector<HTMLElement>('.od-scene')!
  function pause() {
    window.clearInterval(timer)
    timer=undefined
    play.textContent=tr('Play','Reproducir')
    scene.setAttribute('aria-live','polite')
  }
  function show(n:number) {
    index=n
    if(n===last) pause()
    prev.disabled=n===0
    next.disabled=n===last
    counter.textContent=(n+1)+' / '+history.length
    slider.value=String(n)
    slider.setAttribute('aria-valuetext',turnDate(history[n].turn)+' · '+newsText(history[n]))
    scene.innerHTML=replayArtwork(replayFrame(history,n))
  }
  prev.onclick=()=>{pause();show(index-1)}
  next.onclick=()=>{pause();show(index+1)}
  slider.oninput=()=>{pause();show(slider.valueAsNumber)}
  play.disabled=last===0
  play.onclick=()=>{
    if(timer!==undefined) return pause()
    if(index===last) show(0)
    play.textContent=tr('Pause','Pausa')
    scene.setAttribute('aria-live','off')
    timer=window.setInterval(()=>show(index+1),1850)
  }
  pause()
  show(0)
  return pause
}

export function openOutcome(v:View,api:Archive,home?:()=>void,animate=false) {
  const result=campaignResult(v)
  if(!result) return
  const {box,screen,render,cleanup}=sheet(result.won?victory():tr('The campaign ends','Fin de la campaña'))
  const backdrop=new URL(mediaPath(result.mars?'panoramas/mars.webp':'concepts/living-antiquity.png'),document.baseURI).href
  screen.style.setProperty('--od-image',`url("${backdrop}")`)
  const cover=()=>render(hero(v,!home))
  const film=()=>{
    // Start the full-resolution request during liftoff.
    new Image().src=backdrop
    render(`<div class="od-flight">
      <div class="od-film-frame"></div>
      <div class="od-controls">${action('toggle',tr('Pause','Pausa'))}${action('result',tr('Skip to result','Ver resultado'))}</div>
      <div class="od-film-title" role="status" tabindex="-1"></div></div>`)
    cleanup(expedition(screen,result.leader.color,cover))
  }
  screen.addEventListener('click',e=>{
    const button=(e.target as Element).closest<HTMLButtonElement>('[data-end]')
    if(!button) return
    switch(button.dataset.end) {
      case 'home':box.close();home?.();break
      case 'stats':render(subpage(statsTitle(),finalStats(v)));break
      case 'story':render(subpage(storyTitle(),'<div class="od-story"></div>'));cleanup(story(screen,v));break
      case 'result':cover();break
      case 'film':film();break
      case 'hall':openHall(api);break
    }
  })
  if(animate&&result.mars&&!staticMode()) film()
  else cover()
}

export async function openHall(api:Archive) {
  const {screen,render,box}=sheet(hallTitle())
  const shell=(body:string)=>`<div class="od-card">
    <div class="od-nav"><div class="od-eyebrow">OpenDynasty</div>${closeButton()}</div>
    <h2 tabindex="-1">${hallTitle()}</h2>
    ${body}</div>`
  const loading=tr('Loading…','Cargando…')
  const failure=tr('Could not load this record. Try again.','No se pudo cargar el registro. Vuelve a intentarlo.')
  render(shell(`<p role="status">${loading}</p>`))
  const user=api.user
  const valid=()=>box.open&&api.user===user
  try {
    const records=hallRecords(await api.list(),user)
    if(!valid()) return
    if(!records.length) {
      return render(shell(`<p>${tr('Finish a campaign to see its result here. Only your saved worlds on this server appear.','Termina una campaña para ver el resultado. Solo se muestran tus mundos guardados en este servidor.')}</p>`))
    }
    const won=records.filter(r=>r.won).sort((a,b)=>a.turn-b.turn)
    render(shell(`<p>${tr('Your finished worlds on this server','Tus mundos terminados en este servidor')} · ${numberText(records.length)}</p>
      <div class="od-controls">
        ${action('all',tr('All results','Todos los resultados'))}
        ${action('won',count(won.length,'victory','victories','victoria','victorias'))}
      </div>
      <p role="status"></p><div class="od-entries"></div>`))
    const panel=screen.querySelector<HTMLElement>('.od-entries')!
    const status=screen.querySelector<HTMLElement>('[role=status]')!
    const pick=(wins:boolean)=>{
      panel.replaceChildren()
      for(const row of wins?won:records) {
        const {self,turn,victor,won,opponents}=row
        const level=row.bots?' · '+term(difficultyNames[row.difficulty??'normal']):''
        const title=victor?(won?victory():tr('Winner','Ganador')+' · '+term(civs[victor.civ].name))+' · '+(victor.route==='mars'?tr('Mars','Marte'):term('Earth')):tr('Finished','Terminada')
        const button=document.createElement('button')
        button.innerHTML=`<span>${won?icon('crown'):glyph(self)} ${term(civs[self].name)} · ${title}</span>
          <small>${mapName(row.mapSeed,row.frontier)} · ${count(opponents,'opponent','opponents','rival','rivales')}${level}<br>${turnDate(turn)}${row.title?' · '+escapeHtml(row.title):''}</small>`
        button.onclick=async()=>{
          if(panel.inert) return
          panel.inert=true
          status.textContent=loading
          try {
            const {view}=await api.read(row.code)
            if(!view||view.winner===null) throw new Error()
            if(!valid()) return
            status.textContent=''
            panel.inert=false
            button.focus({preventScroll:true})
            openOutcome(view,api)
          } catch {
            if(valid()) status.textContent=failure
          } finally {panel.inert=false}
        }
        panel.append(button)
      }
      screen.querySelector('[data-end="all"]')!.setAttribute('aria-pressed',String(!wins))
      screen.querySelector('[data-end="won"]')!.setAttribute('aria-pressed',String(wins))
      status.textContent=wins?tr('Fewest turns first','Primero las victorias más rápidas'):''
    }
    screen.querySelector<HTMLButtonElement>('[data-end="all"]')!.onclick=()=>pick(false)
    const wins=screen.querySelector<HTMLButtonElement>('[data-end="won"]')!
    wins.disabled=!won.length
    wins.onclick=()=>pick(true)
    pick(false)
  } catch {
    if(valid()) render(shell(`<p role="status">${failure}</p>`))
  }
}
