// SPDX-License-Identifier: AGPL-3.0-only
import type { Audition, Soundscape } from './audio.ts'
import { tilePosition } from './grid.ts'
import { term, tr } from './i18n.ts'
import { ageLabel } from './ages.ts'
import { civs, production, techs } from './content.ts'
import { kinds, roster } from './roster.ts'
import { accents, landmarks } from './foley.ts'
import { ages, cities, construction, discoveries, endings, recruits, themes, type Phrase } from './cuebook.ts'

export function scorePreviews() {
  return `<div class="row sound-tests">
    <button data-preview="city">${tr('City','Ciudad')}</button>
    <button data-preview="research">${tr('Discovery','Descubrimiento')}</button>
    <button data-preview="launch">${tr('Mars launch','Lanzamiento a Marte')}</button>
  </div>
  <div class="highlight"><details id="sound-library">
    <summary>${tr('Sound library','Biblioteca sonora')}</summary>
    <div class="highlight">
      <select aria-label="${tr('Sound group','Grupo de sonidos')}" id="sound-group"></select>
      <select aria-label="${tr('Sound cue','Sonido')}" id="sound-cue"></select>
      <button type="button" id="sound-audition">${tr('Play sound','Reproducir sonido')}</button>
      <small id="sound-channel"></small>
    </div>
  </details></div>`
}

export function listeningControls() {
  return `<div class="row sound-tests">
    <button data-do="pin-sound" aria-describedby="listening">${tr('Pin selected hex','Fijar hexágono seleccionado')}</button>
    <button data-do="follow-sound" aria-describedby="listening">${tr('Follow map','Seguir el mapa')}</button>
  </div><small id="listening"></small>`
}

export function updateListener(root:HTMLElement,score:Soundscape) {
  const pin=root.querySelector<HTMLButtonElement>('[data-do="pin-sound"]')
  const follow=root.querySelector<HTMLButtonElement>('[data-do="follow-sound"]')
  const label=root.querySelector('#listening')
  if(!pin||!follow||!label) return
  updateLibrary(root,score)
  const {pinned,canPin}=score.listener
  pin.disabled=!canPin
  pin.setAttribute('aria-pressed',String(pinned!==undefined))
  follow.setAttribute('aria-pressed',String(pinned===undefined))
  const status=pinned!==undefined ?
    tr('Pinned at ','Fijado en ')+tilePosition(pinned)+tr('. Hidden terrain stays silent.','. El terreno oculto permanece en silencio.') :
    tr('Listening near the map center. Zoom in for details or pin a visible hex.',
      'Escuchando el centro del mapa. Acércate para oír más detalles o fija un hexágono visible.')
  if(label.textContent!==status) label.textContent=status
}

export function playingLabel(score:Soundscape,enabled:boolean,level:number) {
  if(!enabled) return tr('Audio muted','Sonido desactivado')
  if(!level) return tr('Music volume is zero','Volumen de música a cero')
  const mood={quiet:tr('Quiet','Calma'),full:tr('Full','Pleno'),tension:tr('Tension','Tensión'),
    resolution:tr('Resolution','Resolución')}
  return tr('Now playing','En reproducción')+' · '+score.nowPlaying()+' · '+mood[score.mood()]
}

type Pair=[string,string]
type Clip={label:string,sound:Audition}
type Category={name:string,clips:Clip[]}

const places:Record<keyof typeof landmarks,Pair>={
  iceCrack:['Cracking ice','Hielo quebrándose'],sand:['Singing dunes','Dunas cantoras'],
  woodpecker:['Woodpecker','Pájaro carpintero'],treeFrog:['Tree frog','Rana arborícola'],
  wolf:['Tundra howl','Aullido en la tundra'],rockfall:['Falling rocks','Rocas que caen'],
  cowbells:['Hillside bells','Cencerros en la colina'],drops:['Water drops','Gotas de agua'],
  grasshopper:['Grasshopper','Saltamontes'],whale:['Whale song','Canto de ballena'],
  pebbles:['Pebble beach','Playa de guijarros'],hens:['Hens','Gallinas'],
  picks:['Mine','Mina'],bridge:['Bridge','Puente'],temple:['Temple bell','Campana del templo'],
  rail:['Passing train','Tren de paso'],lab:['Laboratory','Laboratorio'],
  relay:['Mission control','Control de misión'],port:['Harbor','Puerto'],press:['Printing press','Imprenta']
}
const travel:Record<keyof typeof accents,Pair>={
  tools:['Tools','Herramientas'],baggage:['Baggage','Equipaje'],leather:['Leather','Cuero'],
  branches:['Twigs','Ramitas'],boots:['Boots','Botas'],bridle:['Bridle','Brida'],
  trumpet:['Elephant','Elefante'],cargo:['Cargo','Carga'],axle:['Axle','Eje'],
  treads:['Tracks','Orugas'],gear:['Gear change','Cambio de marcha'],canvas:['Sailcloth','Velamen'],
  paddle:['Paddle wheel','Rueda de paletas'],sonar:['Sonar','Sonar'],hull:['Hull','Casco'],
  propeller:['Propeller','Hélice'],rotor:['Rotor','Rotor'],jet:['Jet','Reactor'],
  orbit:['Orbital ascent','Ascenso orbital'],cloth:['Cloth','Tela'],growl:['Growl','Gruñido'],
  hover:['Hovering','Vuelo estacionario'],foam:['Foam','Espuma'],ignition:['Liftoff','Despegue']
}

export function soundLibrary():Category[] {
  const song=(label:string,phrase:Phrase,beat:number):Clip=>({label,sound:{ambient:false,phrase,beat}})
  const groups:Category[]=[
    {name:tr('Landscapes','Paisajes'),clips:(Object.keys(landmarks) as (keyof typeof landmarks)[])
      .map(sample=>({label:tr(...places[sample]),sound:{ambient:true,sample}}))},
    {name:tr('Travel','Viajes'),clips:(Object.keys(accents) as (keyof typeof accents)[])
      .map(sample=>({label:tr(...travel[sample]),sound:{ambient:false,sample}}))},
    {name:tr('Civilizations','Civilizaciones'),clips:Object.entries(themes)
      .map(([id,line])=>song(term(civs[id].name),line,.175))},
    {name:tr('Discoveries','Descubrimientos'),clips:Object.entries(discoveries)
      .map(([id,line])=>song(term(techs[id].name),line,.121))},
    {name:tr('Construction','Construcción'),clips:Object.entries(construction)
      .map(([id,line])=>song(term(production[id].name),line,.147))},
    {name:tr('Recruitment','Reclutamiento'),clips:Object.entries(recruits)
      .map(([form,line])=>song(term(roster[kinds.find(id=>roster[id].form===form)!].name),line,.126))},
    {name:tr('Ages','Edades'),clips:ages.map((line,i)=>song(ageLabel(i),line,.184))},
    {name:tr('Cities','Ciudades'),clips:cities.map((line,i)=>song(ageLabel(i),line,.105))},
    {name:tr('Victory','Victoria'),clips:[
      song(tr('Earth','Tierra'),endings.earth,.302),song(tr('Mars','Marte'),endings.mars,.302)]}
  ]
  return groups
}

const librarySelection=new WeakMap<HTMLButtonElement,()=>Audition>()
function updateLibrary(root:HTMLElement,score:Soundscape) {
  const group=root.querySelector<HTMLSelectElement>('#sound-group')
  const cue=root.querySelector<HTMLSelectElement>('#sound-cue')
  const play=root.querySelector<HTMLButtonElement>('#sound-audition')
  const hint=root.querySelector<HTMLElement>('#sound-channel')
  if(!group || !cue || !play || !hint) return
  // The now-playing label refreshes periodically. Bind once per opening and
  // keep both selected options stable through those refreshes.
  let selected=librarySelection.get(play)
  if(!selected) {
    const library=soundLibrary()
    for(const [i,page] of library.entries()) group.add(new Option(page.name+' · '+page.clips.length,String(i)))
    const fill=()=>{
      cue.replaceChildren()
      const clips=library[group.selectedIndex].clips
      for(const [i,item] of clips.entries()) cue.add(new Option(item.label,String(i)))
    }
    fill()
    const current=()=>library[group.selectedIndex].clips[cue.selectedIndex].sound
    librarySelection.set(play,current)
    selected=current
    group.onchange=()=>{
      fill()
      updateLibrary(root,score)
    }
    play.onclick=()=>score.preview(current())
  }
  const choice=selected()
  const ambient=choice.ambient
  play.disabled=!score.canPreview(choice)
  const label=ambient?tr('Ambient sounds','Sonidos ambientales'):tr('Sound effects','Efectos de sonido')
  const text=play.disabled?
    tr('Enable audio and raise the volume for ','Activa el sonido y sube el volumen de ')+label:
    tr('Volume control · ','Volumen · ')+label
  if(hint.textContent!==text) hint.textContent=text
}
