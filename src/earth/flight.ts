// SPDX-License-Identifier: AGPL-3.0-only
// Original illustration and motion for OpenDynasty. All parts are drawn in
// vector space. The in-game assembly shares its geometry with the film.
import { production, projects } from './content.ts'
import { term, tr } from './i18n.ts'
import type { View } from './types.ts'

const copies=(n:number,paint:(i:number)=>string)=>Array.from({length:n},(_,i)=>paint(i)).join('')
const svg=(body:string,frame='0 0 1280 720')=>`<svg viewBox="${frame}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${body}</svg>`

function gradients(prefix:string) {
  function shade(id:string,colors:string[],axis:'x'|'y'|'r'='y') {
    const stops=colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c.slice(0,7)}" stop-opacity="${c.length===9?parseInt(c.slice(7),16)/255:1}"/>`).join('')
    return axis==='r'?`<radialGradient id="${prefix}${id}">${stops}</radialGradient>`:
      `<linearGradient id="${prefix}${id}" x2="${axis==='x'?1:0}" y2="${axis==='x'?0:id==='glacier'?.17:1}">${stops}</linearGradient>`
  }
  return `<defs>
    ${shade('metal',['#859399','#fff8d8','#b9cac8','#4b5c68','#2b4052'])}
    ${shade('hull',['#fffce2','#cddfdf','#738b9b','#23364a','#466377'],'x')}
    ${shade('array',['#10506c','#478ca9','#27475c','#102835'])}
    ${shade('star',['#fffef2','#ffda86bb','#ffa44e33','#f0924800'],'r')}
    ${shade('dawn',['#08162c','#245274','#d08662','#ffd89d'])}
    ${shade('glacier',['#fff2c6','#76d9e8','#3788bd','#1d5681','#0a1f3a','#071329'])}
    ${shade('mars',['#462337','#ba604a','#ee9e67','#ffd598'])}
    ${shade('jet',['#ffffff','#fffdd6','#ffb266','#f2642633'])}
    ${shade('cloud',['#ffe9cb','#e2ac89cc','#dfa08000'],'r')}
  </defs>`
}

// Station origin is its docking hub. Omitted projects are ghosted on the
// blueprint. Neither rival production nor queued projects are consulted.
function station(prefix:string,complete:readonly string[],accent:string) {
  const part=(name:string,body:string)=>`<g opacity="${complete.includes(name)?1:.15}">${body}</g>`
  const metal=`url(#${prefix}metal)`,hull=`url(#${prefix}hull)`
  const wing=`<g fill="url(#${prefix}array)" stroke="#d9c99c" stroke-width="1">
    <rect x="94" y="-98" width="172" height="74" rx="3"/><rect x="94" y="24" width="172" height="74" rx="3"/>
    <path d="M92 0H268M172-98V98" stroke="#a9b5b3" stroke-width="7"/>
    <path d="M94 -61H266 M94 61H266 ${copies(15,i=>`M${105+i*10} -98v74m0 48v74`)}" opacity=".56" stroke-width=".7"/>
    <path d="M120 0l52-24L224 0 172 24Z" fill="none" stroke="#a1b3bf" stroke-width="3"/>
    <rect x="111" y="-10" width="40" height="20" fill="${metal}"/>
  </g>`
  return `${part('orbit',`<g class="od-wings">${wing}</g><g transform="scale(-1 1)"><g class="od-wings">${wing}</g></g>
    <rect x="-129" y="-15" width="258" height="30" fill="${metal}" rx="7"/>
    <g fill="#203849">${copies(13,i=>`<rect x="${i*20-122}" y="-14" width="4" height="28"/>`)}</g>
    <path d="M0-108V112M-88 0V-116M-90-88h25" stroke="#e2dec7" stroke-width="3"/>
    <path d="M-112-98Q-85-59-58-98L-85-81Z" fill="#e1dec5"/>`)}
    ${part('reactor',`<g class="od-reactor">
      <rect x="-32" y="-104" width="64" height="84" rx="22" fill="${hull}"/>
      <path d="M-32-82h64M-32-71h64M-32-60h64M-32-49h64" stroke="#16354c" stroke-width="7"/>
      <path d="M-32-82h64M-32-71h64M-32-60h64M-32-49h64" stroke="#8ef0eb" stroke-width="2"/>
      <circle cy="-70" r="52" fill="url(#${prefix}star)" opacity=".19"/>
    </g>`)}
    ${part('habitat',`<g class="od-habitat">
      <rect x="-23" y="21" width="46" height="91" rx="14" fill="${hull}"/>
      <path d="M-93 72h186M0 26v92" stroke="#9eaaa9" stroke-width="6"/>
      <ellipse cy="72" rx="93" ry="38" stroke="#485e72" stroke-width="24" fill="none"/>
      <ellipse cy="68" rx="94" ry="38" stroke="#d4d7cd" stroke-width="20" fill="none"/>
      <ellipse cy="72" rx="94" ry="38" stroke="#fddc8d" stroke-width="4" stroke-dasharray="5 6" fill="none"/>
    </g>`)}
    ${part('orbit',`<circle r="35" fill="${metal}"/><circle r="23" fill="#133047" stroke="#0f2436" stroke-width="7"/><circle r="16" stroke="${accent}" stroke-width="2" fill="none"/>`)}
    ${part('colony',`<g class="od-dock"><path d="M-6 14H6L18-6Q0-26-18-6Z" fill="${hull}"/><path d="M-10-3H10" stroke="${accent}" stroke-width="4"/></g>`)}`
}

export function orbitPanel(v:View) {
  const built=v.self.projects
  if(!built.length&&!v.self.techs.includes('flight')) return ''
  const labels=projects.filter(p=>built.includes(p)).map(id=>term(production[id].name)).join(' · ')
  return `<details class="od-shipyard" data-section="shipyard"${built.length?' open':''}>
    <summary>${tr('Orbital assembly','Montaje orbital')} · ${built.length} / ${projects.length}</summary>
    ${svg(gradients('chart')+stars(550,250)+`<g transform="translate(275 120)">${station('chart',built,'#97f7f3')}</g>`,'0 0 550 250')}
    <small>${labels||tr('Ready to build','Listo para construir')}</small>
  </details>`
}

const stars=(w=1280,h=500)=>`<g fill="#e4f2ff">${copies(92,i=>
  `<circle cx="${(i*833+173*i*i+37)%w}" cy="${(i*371+14*i*i)%h}" r="${i%4/3+.43}" opacity="${.3+(i%7)/11}"/>`)}</g>`

function hills(color:string,h:number,scale:number) {
  const n=36
  return `<path fill="${color}" d="M0 720${copies(n+1,i=>`L${Math.round(1280*i/n)} ${Math.round(h+scale*(Math.sin(i*.61+h)*.53+Math.cos(i*.19)*.36+Math.sin(i*17.331)*.24))}`)}V720Z"/>`
}
const sunlight=`<circle cx="305" cy="382" r="225" fill="url(#filmstar)"/><circle cx="305" cy="382" r="24" fill="#fffada"/>`
const clouds=`<g class="od-exhaust">${copies(20,i=>`<g opacity=".49" style="--dx:${(i%2===0?-1:1)*(150+i*9)}px;--dy:${-28-(i*29%109)}px;animation-delay:${(i*.063).toFixed(3)}s"><circle transform="translate(${638+(i%2===0?-1:1)*(12+i*7)} ${560+(i*59)%58}) scale(1 .5)" r="${96+i*7}" fill="url(#filmcloud)"/></g>`)}</g>`
function launcher(accent:string) {
  return svg(`${gradients('film')}
    <rect width="1280" height="720" fill="url(#filmdawn)"/>${stars(1280,308)}${sunlight}
    ${hills('#a66a60',448,50)}${hills('#634351',491,46)}
    <rect y="528" width="1280" height="192" fill="#233344"/>
    <g fill="#213143">${copies(38,i=>`<rect x="${i*35-10}" y="${492+i*9%30}" width="26" height="44"/>`)}</g>
    <g stroke="#203041" stroke-width="5" fill="none">
      <path d="M511 551V249H553V551M532 249V157M489 551L511 379M584 551L553 379M511 317H589M553 457H593"/>
      <path d="${copies(8,i=>`M511 ${250+i*36}l42 36h-42l42-36`)}" stroke-width="3"/>
      <path d="M684 550L776 389L864 550M764 551V326H787V550M776 326V273"/>
    </g>
    <g fill="#ffe5ab">${copies(26,i=>`<rect x="${(i*137)%1280}" y="${520-(i%3)*3}" width="5" height="2"/>`)}
    <circle cx="532" cy="157" r="3" fill="#ff8466"/><circle cx="776" cy="273" r="3" fill="#ff8466"/></g>
    <path d="M454 592V544H827V592" fill="#152634"/>
    <g stroke="#c07352" stroke-width="1.5" opacity=".85">
      <path d="M518 252V511M554 409H594M589 457V318M780 326V531M781 352L864 550"/>
      <path d="${copies(7,i=>`M506 ${259+i*36}h53`)}"/>
    </g>
    <g stroke="#394a54" stroke-width="3">
      <path d="M487 543V397H489V549M432 538V389M787 383H767"/>
      <path d="${copies(9,i=>`M769 ${326+i*24}l17 24h-17l17-24`)}" fill="none"/>
    </g>
    <path d="M589 457H615M554 315H615" stroke="#84665b" stroke-width="4"/>
    <g class="od-ascent">
      <g class="od-flame"><circle cx="640" cy="552" r="128" fill="url(#filmstar)"/>
        <path d="M621 533L640 875L659 533Z M592 522L607 749L618 522Z M662 522L673 749L688 522Z" fill="url(#filmjet)"/></g>
      <path d="M618 534V288Q621 253 640 224Q659 253 662 288V534Z" fill="url(#filmhull)"/>
      <path d="M618 301H662M618 341H662M618 494H662" stroke="#21384a" stroke-width="8"/>
      <path d="M619 324H661" stroke="${accent}" stroke-width="15"/>
      <path d="M622 279H657M618 475H662M618 470H662M618 390L621 408V460M658 442V370" fill="none" stroke="#1b364c" opacity=".8" stroke-width="1.5"/>
      <path d="M624 383H656L640 403Z" fill="#173346"/><path d="M640 383V398" stroke="${accent}" stroke-width="3"/>
      ${[592,662].map(x=>`<g transform="translate(${x} 0)"><path d="M0 524V384L13 347L26 384V524Z" fill="url(#filmhull)"/><path d="M0 402H26M0 508H26" stroke="#354658" stroke-width="7"/></g>`).join('')}
    </g>
    ${clouds}${hills('#0d1d2b',643,33)}`)
}

function assembly(accent:string) {
  return svg(`${gradients('film')}<rect width="1280" height="720" fill="#051427"/>${stars()}
    <circle cx="568" cy="1548" r="1166" fill="none" stroke="#3078ba" opacity=".15" stroke-width="46"/>
    <circle cx="568" cy="1548" r="1166" fill="url(#filmglacier)" stroke="#a8e7ff" stroke-width="8"/>
    <defs><clipPath id="filmlimb"><circle cx="568" cy="1548" r="1159"/></clipPath></defs>
    <g clip-path="url(#filmlimb)">
      <g fill="#417e84" opacity=".66">
        <path d="M-20 440L204 513L294 525L333 573L411 626L381 682L333 656L299 681L308 746H-30Z"/>
        <path d="M820 724L862 655L910 621L970 642L1060 537L1300 584V724Z"/>
      </g>
      <g fill="none" stroke="#dcfeff" stroke-linecap="round">
        ${copies(12,i=>`<path opacity=".${14+i%5}" stroke-width="${i%7+1}" d="M-24 ${634+i*6}Q493 ${210+i*13} 1320 ${744+i*6}"/>`)}
        ${copies(99,i=>`<path opacity=".${20+i%14}" stroke-width="${i%5+1}" d="M${i*113%1125} ${501+i*31%180}q${16+i%11} -5 ${31+i*7%83} 1"/>`)}
      </g>
      <g transform="rotate(-7 590 550)" fill="none" stroke-linecap="round">
        ${copies(44,i=>`<path d="M${i*169%1173} ${656-i*47%149}q${33+i%12} -9 ${78+i*17%160} 5" stroke="#c6edf5" stroke-width="${i%7+1}" opacity=".21"/>`)}
      </g>
    </g>
    <circle cx="910" cy="434" r="166" fill="url(#filmstar)"/>
    <g transform="translate(640 309) rotate(-17) scale(1.64)">${station('film',projects,accent)}</g>`)
}

function descent(accent:string) {
  return svg(`${gradients('film')}<rect width="1280" height="720" fill="url(#filmmars)"/>
    <circle cx="896" cy="235" r="228" fill="url(#filmstar)"/><circle cx="896" cy="235" r="20" fill="#fff9cd"/>
    ${hills('#ce7951',427,71)}${hills('#90483c',453,47)}${hills('#743c32',489,33)}
    <rect y="520" width="1280" height="200" fill="#b3593f"/>
    <g fill="#632c2a" opacity=".45">${copies(56,i=>`<ellipse cx="${(i*653)%1280}" cy="${(i*47)%180+532}" rx="${4+i%16}" ry="${i%3+2}"/>`)}</g>
    <g fill="#4a2026" opacity=".76">
      ${copies(36,i=>`<path transform="translate(${(i*619)%1280} ${(i*59)%161+518}) scale(${(.32+i%8*.14).toFixed(2)})" d="M-23 0L-3-7L5-6L12 0Z"/>`)}
    </g>
    <ellipse class="od-shadow" cx="671" cy="588" rx="155" ry="12" fill="#45282b"/>
    <g class="od-descend">
      <g class="od-brake">
        <path d="M600 494L614 630L626 494Z M654 494L666 630L680 494Z" fill="url(#filmjet)"/>
        <circle cx="640" cy="562" r="118" fill="url(#filmstar)"/>
      </g>
      <path d="M588 441H692L716 510H564Z" fill="url(#filmhull)"/>
      <path d="M592 493L552 587H526M688 493L728 587H754M619 500L595 592H573M661 500L685 592H707" stroke="#243445" stroke-width="11" fill="none"/>
      <path d="M579 510L530 587M701 510L750 587" stroke="#ddba82" stroke-width="5"/>
      <path d="M579 459L609 338Q640 321 671 338L701 459Z" fill="url(#filmhull)"/>
      <path d="M598 384L603 360H677L682 384Z" fill="#102535"/>
      <path d="M613 395H667" stroke="${accent}" stroke-width="8"/>
      <path d="M585 447L602 382M668 368L687 447M612 424V450H642V424ZM601 345H665" stroke="#284257" stroke-width="2" fill="none"/>
      <path d="M618 371V363H662" stroke="#e5d7b6" stroke-width="3" fill="none"/>
      <path d="M578 460H702M592 429H688M640 355V382" stroke="#2c3f4b" stroke-width="5"/>
      <rect x="633" y="285" width="4" height="47" fill="#2c3e4c"/>
    </g>
    <g class="od-dust">${clouds}</g>${hills('#4b2829',688,35)}`)
}

export const flightScenes=[launcher,assembly,descent]
export const flightTitles=()=>[tr('Leaving Earth','Despegue'),tr('Orbital assembly','Montaje orbital'),tr('Touchdown on Mars','Aterrizaje en Marte')]
