// SPDX-License-Identifier: AGPL-3.0-only
import { act, options, restore, save, start } from './engine.ts'
import { scenarios, sites, weather, weatherText, type Game, type Mode } from './rules.ts'
import { cartography, mapControls } from './map.ts'
import { court, ledger, objective, pages, resultTitle, scores, treasury, type Page } from './panel.ts'
import { frames } from './chronicle.ts'
import { icon } from './icons.ts'
import { mountAccount } from './account.ts'

const el = (id:string)=>document.getElementById(id)!
const modal = el('modal') as HTMLDialogElement
const map = mapControls(el('map'),el('scene'))
const file = el('import') as HTMLInputElement
const key = 'opendynasty:campaign:v1'
let current:string|null = null, storage = true, conflict = false, sound = false
let g = start(731,'crown')
try {
  current=localStorage.getItem(key)
  if (current) g=restore(JSON.parse(current))
} catch {
  storage=false
}
let selected = Math.max(0,g.nations[0].capital)
let page:Page='realm', opts = options(g)
let historyFrames:Game[]|null=null
let frameIndex=0
let audio:AudioContext|undefined
function ring(notes:number[]) {
  if (!sound) return
  try {
    audio ??= new AudioContext()
    const ctx = audio
    void ctx.resume()
    notes.forEach((hz,i)=>{
      const start = ctx.currentTime+i*.095
      const gain=ctx.createGain(), tone=ctx.createOscillator()
      tone.frequency.value=hz
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.055,start+.02)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.62)
      tone.connect(gain);gain.connect(ctx.destination)
      tone.start(start);tone.stop(start+.65)
    })
  } catch { sound=false }
}
function persist(next:Game) {
  if (conflict) { staleTab(); return false }
  if (storage) {
    try {
      if (localStorage.getItem(key)!==current) {
        conflict=true
        staleTab()
        return false
      }
      const data=JSON.stringify(save(next))
      localStorage.setItem(key,data)
      current=data
    } catch { storage=false }
  }
  g=next
  return true
}
function staleTab() {
  open('Another tab changed the game',
    '<p>Your copy is paused. Export it to keep a separate file, or reload the latest campaign.</p><button data-ui="export">Export this copy</button><button class="primary" data-ui="reload">Reload latest</button>')
}
window.addEventListener('storage',e=>{
  if ((e.key===key || e.key===null) && e.newValue!==current) {
    conflict=true
    staleTab()
  }
})
function open(title:string,html:string) {
  el('modal-title').textContent=title
  el('body').innerHTML=html
  el('body').scrollTop=0
  if (!modal.open) modal.showModal()
}
function replace(game:Game) {
  if (!persist(game)) return
  selected=Math.max(0,g.nations[0].capital)
  page='realm'
  modal.close()
  map.home()
  render()
  if (g.result) result()
}
function chronicle(index:number) {
  modal.close()
  historyFrames ??= frames(g)
  frameIndex=Math.min(historyFrames.length-1,Math.max(0,index))
  const state=historyFrames[frameIndex], turn=frameIndex+1
  const story=state.log.filter(e=>e.turn===turn)
  const last=frameIndex===historyFrames.length-1
  el('map').classList.add('past')
  el('stock').innerHTML=treasury(state)
  el('stock').inert=true
  el('tabs').hidden=true
  el('objective').innerHTML='<div class="between"><b>Chronicle</b><span>Turn '+turn+' of '+historyFrames.length+'</span></div>'+
    '<div id="history-controls"><button data-ui="previous" aria-label="Previous turn" '+(frameIndex?'':'disabled')+'>'+icon('next')+'</button>'+
    '<input aria-label="Historical turn" type="range" min="1" max="'+historyFrames.length+'" value="'+turn+'" id="history">'+
    '<button data-ui="next" aria-label="Next turn" '+(last?'disabled':'')+'>'+icon('next')+'</button></div>'
  // Commit on release so the control stays mounted during a drag.
  const range=el('history') as HTMLInputElement
  range.onchange=()=>{chronicle(range.valueAsNumber-1);el('history').focus()}
  el('weather').innerHTML=icon('log')+'<span>Turn '+turn+'<small>Historical view</small></span>'
  el('overlay').innerHTML=cartography(state,-1)
  el('overlay').inert=true
  el('details').innerHTML='<div class="kicker">House Maris · House Veyr</div><h2>'+state.nations[0].sent+' to '+state.nations[1].sent+' grain</h2>'+
    story.map(e=>'<p class="entry">'+e.text+'</p>').join('')+
    (!story.length?'<p>There are no recorded events this turn.</p>':'')
  el('details').scrollTop=0
  el('orders').innerHTML='<button data-ui="return" class="primary">'+(g.result?'Return to results':'Return to game')+'</button>'
}
function render(reset=true) {
  historyFrames=null
  el('map').classList.remove('past')
  el('stock').inert=false
  el('overlay').inert=false
  const pos=el('details').scrollTop
  const n=g.nations[0], founding=n.capital<0
  opts=options(g)
  el('stock').innerHTML=treasury(g)
  el('objective').innerHTML=objective(g)
  el('weather').innerHTML=icon('sun')+'<span>'+weather[g.climate[g.turn]]+'<small>'+weatherText[g.climate[g.turn]]+'</small></span>'
  el('overlay').innerHTML=cartography(g,selected)
  el('tabs').hidden=founding||!!g.result
  el('tabs').innerHTML=(Object.keys(pages) as Page[]).map(id=>
    `<button data-page="${id}" aria-pressed="${page===id}">${icon(id==='realm'?'city':id)}${pages[id]}</button>`).join('')
  el('details').innerHTML=court(g,selected,page,opts)
  el('details').scrollTop=reset?0:pos
  const choice=opts.findIndex(({command:c})=>c.type==='found' && c.site===selected)
  el('orders').innerHTML=g.result ? '<button data-ui="again" class="primary">Play again</button>' : founding ?
    `<button class="primary" data-order="${choice}">${icon('crown')} Found ${sites[selected].name}${icon('next')}</button>` :
    `<div class="turns"><strong>${n.orders} / 2</strong><small>Orders left</small></div>
      <button title="Undo last order" aria-label="Undo last order" data-ui="undo" ${canUndo()?'':'disabled'}>${icon('undo')}</button>
      <button class="primary" data-ui="end">End turn ${icon('next')}</button>`
  const recent=g.log.slice(-2)
  el('notice').innerHTML=!storage?'<button data-ui="menu">Autosave unavailable · Export your game</button>':
    founding? '<span>Choose Reedhaven or Highgate on the map.</span>':
    `<button data-ui="log">${recent.map(e=>`<span><b>T${e.turn}</b>${e.text}</span>`).join('')}</button>`
}
function canUndo() {
  const last = g.commands.at(-1)
  return last && last.type!=='found' && last.type!=='end' && !g.result
}
function execute(index:number) {
  const o=opts[index]
  if (!o || o.reason || historyFrames) return
  if (conflict) return staleTab()
  const c=o.command
  if (!persist(act(g,c))) return
  const move=c.type==='end'||c.type==='found'
  if (move) {page='realm';selected=g.nations[0].capital}
  if (c.type==='ship') el('map').classList.add('shipping')
  else el('map').classList.remove('shipping')
  ring(g.result ? (g.result.winner===0?[330,416,494,660]:[330,294,220]) :
    move?[294,440]:c.type==='learn'?[392,494,587]:[392])
  render(move||c.type==='explore'||c.type==='settle'||c.type==='attack')
  if (g.result) result()
}
function result() {
  open(resultTitle(g),`<div class="kicker">${scenarios[g.mode].name} · Turn ${g.turn}</div><p>${g.result!.reason}</p>
    ${scores(g)}<div class="row"><button class="primary" data-ui="again">Replay seed ${g.seed}</button><button data-ui="new">New campaign</button>
    <button data-ui="log">Chronicle</button></div>`)
}
function campaignSettings() {
  open('New campaign',`<label>Valley seed <input type="number" min="0" max="4294967295" id="seed" value="${crypto.getRandomValues(new Uint32Array(1))[0]}"></label>
    <p>Keep a seed to replay the same weather, finds and rival temperament. The geography stays fixed.</p>
    ${(['crown','winter'] as Mode[]).map(m=>`<button class="action" data-new="${m}"><b>${scenarios[m].name} · ${scenarios[m].turns} turns</b><small>${scenarios[m].summary}</small></button>`).join('')}`)
}
function menu() {
  open('Game menu',`<div class="kicker">Seed ${g.seed} · Turn ${g.turn}</div>
    <p>${storage?'Your game saves on this device after every order.':'Local saving is unavailable. Export before closing this window.'}</p>
    <div class="row"><button class="primary" data-ui="new">New campaign</button>
      <button data-ui="again">Replay seed</button><button data-ui="sound">Sound ${sound?'on':'off'}</button></div>
    <h3>Campaign files</h3><div class="row"><button data-ui="export">Export save</button><button data-ui="import">Import save</button></div>
    <div id="account"></div>
    <hr><p class="muted">OpenDynasty contributors · AGPL-3.0-only code and CC BY-SA 4.0 artwork</p>
    <div class="row">${location.protocol!=='file:'?'<a href="./atlas.html">Art studies</a>':''}
    <a target="_blank" rel="noopener" href="https://github.com/mkd/OpenDynasty">Project</a></div>`)
  mountAccount(el('account'),()=>save(g),value=>replace(restore(value)))
}
function guide() {
  open('How to play',`<div class="kicker">${scenarios[g.mode].name}</div>
    <p>${scenarios[g.mode].summary}</p>
    <h3>Start with a river route</h3><p>Choose your capital. Spend 4 timber to open a route and use your second order to send grain. The council accepts one shipment each turn. The pass collects a gold toll from the port.</p>
    <h3>Grow your domain</h3><p>Select a question mark to scout. Found a village beside your territory for another source of income. Stoneford adds 1 grain of capacity. Select a city to build, or change its priority for free. Capitals get +2 from their priority and villages get +1.</p>
    <h3>Change course</h3><p>Study generates knowledge. Spend 6 on Navigation to bypass the toll and carry 2 extra grain. A trade pact protects both houses for four turns. Each house may propose one pact per game.</p>
    <h3>Resolve the turn</h3><p>End turn lets Veyr act, then both houses harvest. Unused orders expire. Both houses can reach the target in one turn. The higher delivery total wins. Renown breaks ties. Each delivery earns 1 renown per grain, each discovery 3, each city 4 and each building 1.</p>
    ${g.mode==='crown'?'<h3>Two other paths</h3><p>Discover all technologies, then raise the Star Tower. Or recruit guards and claim adjacent settlements. Exceed local defense to win a claim. Capturing a capital ends the game immediately. The tower takes precedence over deliveries. After 30 turns the council compares renown.</p>':'<p>If neither house reaches 12 by the tenth harvest, both lose the charter. For conflict and scholarship, start Crown of the Valley from the game menu.</p>'}
    <p class="muted">Drag the map to pan. Use + and − to zoom. Press E to end a turn and Escape to close a window.</p>`)
}
function download() {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(save(g))],{type:'application/json'}))
  a.download='OpenDynasty-'+g.seed+'-turn-'+g.turn+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
file.onchange=async()=>{
  const data=file.files?.[0]
  if (!data) return
  file.value=''
  try {
    if (data.size>262144) throw new Error()
    const game=restore(JSON.parse(await data.text()))
    if (confirm('Replace this campaign with turn '+game.turn+' of '+scenarios[game.mode].name+'?')) replace(game)
  } catch {open('Unable to load','<p>Use an unmodified OpenDynasty save from this version. Your current game is unchanged.</p>')}
}
function select(i:number) {
  if (g.nations[0].capital<0 && i===2) return guide()
  selected=i
  page='realm'
  modal.close()
  render()
  map.focus(i)
}
function ui(name:string) {
  switch(name) {
    case 'menu': return menu()
    case 'close': return modal.close()
    case 'reload': return location.reload()
    case 'help': return guide()
    case 'ledger': return open('Treasury',ledger(g))
    case 'log':
      if (!g.log.length) return open('Chronicle','<p>Found your capital to begin your chronicle.</p>')
      return chronicle(g.turn-1)
    case 'next': return chronicle(frameIndex+1)
    case 'previous': return chronicle(frameIndex-1)
    case 'return':
      render()
      if (g.result) result()
      return
    case 'result': return result()
    case 'new': return campaignSettings()
    case 'again':
      if (g.result||!g.commands.length||confirm('Start over on this seed? This replaces the current game.')) replace(start(g.seed,g.mode))
      return
    case 'regions': return open('Valley settlements',sites.map((site,i)=>
      `<button class="action" data-site="${i}">${g.nations[0].known.includes(i)?site.name:'Uncharted region '+(i-2)}</button>`).join(''))
    case 'home': return map.home()
    case 'in': return map.scale(1.22)
    case 'out': return map.scale(1/1.22)
    case 'export': return download()
    case 'import': return file.click()
    case 'sound': sound=!sound;ring([392,494]);return menu()
    case 'end': return execute(opts.findIndex(o=>o.command.type==='end'))
    case 'undo': {
      if (!canUndo()) return
      const data=save(g)
      data.commands.pop()
      if (persist(restore(data))) render(false)
      return
    }
  }
}
document.addEventListener('click',event=>{
  const button=(event.target as Element).closest('button')
  if (!button||button.disabled) return
  const d=button.dataset
  if (d.ui==='end' && event.detail>1) return
  if (d.ui) return ui(d.ui)
  if (d.site) return select(+d.site)
  if (d.order) return execute(+d.order)
  if (d.page) {page=d.page as Page;return render()}
  if (d.mode && !g.commands.length) {
    if (persist(start(g.seed,d.mode as Mode))) render()
  }
  if (d.new) {
    const field=el('seed') as HTMLInputElement
    if (!field.value || !field.reportValidity()) return field.focus()
    if (!g.result && g.commands.length && !confirm('Start a new game and replace this campaign?')) return
    replace(start(field.valueAsNumber,d.new as Mode))
  }
})
document.addEventListener('keydown',e=>{
  if (modal.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  switch(e.key.toLowerCase()){
    case 'e': ui('end');break
    case '?': guide();break
    case '+': ui('in');break
    case '-': ui('out');break
    case 'escape': historyFrames ? ui('return') : menu();break
  }
})
for (const name of ['log','menu','home'] as const) document.querySelector('[data-ui="'+name+'"]')!.innerHTML=icon(name)
render()
if (g.result) result()
