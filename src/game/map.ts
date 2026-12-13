// SPDX-License-Identifier: AGPL-3.0-only
import { sites, paths, type Game, type City, type Side } from './rules.ts'
import { sight } from './economy.ts'
import { icon } from '../earth/icons.ts'

const w = 1671, h = 941
const colors = ['#7df1dc', '#ffa28e', '#f9d189']
const tradeRoutes = [
  'M612 637 C723 582 717 532 857 537 S979 600 1061 612 S1165 677 1319 607',
  'M1246 267 C1181 396 1067 385 982 448 S1148 594 1354 592',
]
// Small editable study pieces. Roof silhouette records the original house after conquest.
function district(site:number, city:City) {
  const {x,y} = sites[site], count = city.buildings.length + (site<2?0:3)
  const homes = Array.from({length:count}, (_,i)=>{
    const gable = (city.builders[i-(site<2?0:3)] ?? city.founder) === 1
    const a = i%2 ? 1 : -1
    const px = site<2 ? a*(90+Math.floor(i/2)*31) : (i%4-1.5)*26
    const py = site<2 ? 21+(i%3)*7 : 12+Math.floor(i/4)*24
    return `<g transform="translate(${px} ${py})">
      <ellipse cx="9" cy="3" rx="22" ry="5" fill="#190c0470"/>
      <path d="M-12 0v-17H9V1Z" fill="${gable?'#deb779':'#ffdfaa'}"/>
      <path d="M9 1v-18l9-4v16Z" fill="#945c38"/>
      <path d="M-16-16-6 ${gable?-38:-26}H12l9 17-11 4Z" fill="${gable?'#543c2b':'#b95426'}"/>
      <path d="M-16-16-6 ${gable?-38:-26} 5-15Z" fill="${gable?'#e1bd83':'#ef9950'}"/>
      <path d="M-6 0v-9h5v9M2-12h4v5H2Z" fill="#452f21"/>
    </g>`
  }).join('')
  return `<g transform="translate(${x} ${y})">${homes}</g>`
}

function route(g:Game, side:Side) {
  const n = g.nations[side]
  if (!n.road) return ''
  const d = tradeRoutes[n.capital]
  return `<path class="road" d="${d}" stroke="#422814" stroke-width="10"/>
    <path class="road trade" d="${d}" stroke="${colors[side]}" stroke-width="5"/>
    ${n.sent ? `<circle class="caravan" r="7" stroke="#382005" stroke-width="3" fill="#ffefbb">
      <animateMotion dur="7s" repeatCount="indefinite" path="${d}"/></circle>`:''}`
}
export function cartography(g:Game, selected:number) {
  const founded = g.nations[0].capital >= 0
  const known = (i:number) => sight(g,0,i)
  const roads = paths.map(([a,b])=>{
    if (a===2 || b===2 || !founded) return ''
    const owned = (i:number)=>known(i) && g.cities[i]?.owner===0
    const linked = owned(a) && owned(b)
    if (!linked && !((a===selected && owned(a)) || (b===selected && owned(b)) ||
        (a===selected && owned(b)) || (b===selected && owned(a)))) return ''
    const {x,y} = sites[a], end = sites[b], amount = (a*b)%2 ? 35:-30
    const d = a===1 && b===3 ? 'M1246 267 C1181 396 1092 351 955 412 S839 495 656 449' :
      a===0 && b===3 ? 'M599 633 C719 573 850 566 840 521 S764 453 656 449' :
      `M${x} ${y}Q${(x+end.x)/2} ${(y+end.y)/2+amount} ${end.x} ${end.y}`
    return linked ? `<path class="road" stroke="#614932" stroke-width="10" d="${d}"/><path class="road" stroke="#f4d296" stroke-width="5" d="${d}"/>`
      : `<path class="road" stroke="#fff4d8c0" stroke-dasharray="3 14" stroke-width="5" d="${d}"/>`
  }).join('')
  const art = sites.map(({x,y},i)=>{
    if (!known(i)) return founded ? `<ellipse cx="${x}" cy="${y}" rx="215" ry="178" fill="url(#mist)"/>`:''
    const city = g.cities[i]
    if (!city) return ''
    const radius = (i===0?153:i===1?101:75)+city.buildings.length*6
    return `<ellipse class="border" cx="${x}" cy="${y+8}" rx="${radius}" ry="${radius*.52}" stroke="${colors[city.owner]}"
      fill="${colors[city.owner]}" fill-opacity=".08" stroke-width="3"/>${district(i,city)}`
  }).join('')
  const marks = sites.map(({x,y,name},i)=>{
    if (i>=3 && !founded) return ''
    const visible = known(i), town = visible && g.cities[i]
    const color = colors[town ? town.owner : 2]
    const symbol = i===0 ? 'port' : i===1 ? 'tower' : i===2 ? 'grain' : town ? 'city' : 'compass'
    const label = visible ? name : 'Uncharted region '+(i-2)
    const description = town ? (town.owner ? 'Rival' : 'Yours') : i===2?'Council':i<2?'Starting site':''
    return `<button data-site="${i}" aria-label="${label}" aria-pressed="${selected===i}" class="pin ${visible?'':'unknown'}"
      style="left:${x/w*100}%;top:${y/h*100}%;--flag:${color}">
      ${visible ? `<span>${icon(symbol)}${name}</span>${description ? `<small>${description}</small>`:''}`:'?'}
    </button>`
  }).join('')
  return `<svg viewBox="0 0 ${w} ${h}" id="paths" aria-hidden="true">
    <defs><radialGradient id="mist"><stop stop-color="#1b3439" stop-opacity=".91"/><stop offset=".48" stop-color="#29404a" stop-opacity=".65"/><stop offset="1" stop-color="#384956" stop-opacity="0"/></radialGradient></defs>
    ${art}${roads}${route(g,0)}${route(g,1)}
  </svg>${marks}`
}

export function mapControls(view:HTMLElement, scene:HTMLElement) {
  let zoom = 1, cx = .5, cy = .5, width = 0, height = 0, dragged = false
  let drag:{x:number,y:number,cx:number,cy:number}|null=null
  const clamp = (v:number,min:number,max:number)=>Math.max(min, Math.min(v,max))
  function layout() {
    const vw = view.clientWidth, vh = view.clientHeight
    const scale = Math.max(vw/w,vh/h)*zoom
    width = w*scale
    height = h*scale
    cx = clamp(cx, vw/(2*width),1-vw/(2*width))
    cy = clamp(cy, vh/(2*height),1-vh/(2*height))
    Object.assign(scene.style,{width:width+'px',height:height+'px',left:vw/2-cx*width+'px',top:vh/2-cy*height+'px'})
  }
  function focus(id:number) {
    const point = sites[id], vw = view.clientWidth, vh = view.clientHeight
    const dx = (point.x/w-cx)*width, dy = (point.y/h-cy)*height
    if (Math.abs(dx) > vw/2-80 || dy < -vh/2+96 || dy>vh/2-58) {
      cx = point.x/w; cy = point.y/h - .04; layout()
    }
  }
  function scale(factor:number,x=0,y=0) {
    const before = zoom
    zoom = clamp(zoom*factor,1,2.6)
    cx += x/width*(1-before/zoom)
    cy += y/height*(1-before/zoom)
    layout()
  }
  view.addEventListener('wheel',e=>{
    if (e.ctrlKey) return
    e.preventDefault()
    const r = view.getBoundingClientRect()
    scale(Math.exp(-e.deltaY*.0015),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
  },{passive:false})
  scene.onpointerdown = e=>{
    dragged = false
    drag = {x:e.clientX,y:e.clientY,cx,cy}
  }
  scene.onpointermove = e=>{
    if (!drag) return
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y
    if (!dragged && Math.hypot(dx,dy)<6) return
    dragged=true
    scene.setPointerCapture(e.pointerId)
    cx=drag.cx-dx/width
    cy=drag.cy-dy/height
    layout()
  }
  scene.onpointercancel = scene.onpointerup = ()=>{drag=null}
  scene.addEventListener('click',e=>{ if (dragged && e.detail) e.stopPropagation() },true)
  new ResizeObserver(layout).observe(view)
  layout()
  return { focus, scale, home(){cx=cy=.5;zoom=1;layout()} }
}
