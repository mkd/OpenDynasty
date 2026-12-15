// SPDX-License-Identifier: AGPL-3.0-only
// Index original transparent artwork once. Anchors are ground contacts, not
// centers, so a change of costume or a taller tree never moves its footing.
import { mediaPath } from './media.ts'
import type { Kind, City } from './types.ts'

// These six pages are original unit studies in row order.
const portraits={
  company:['phalanx','archer','legion','pikeman','musketeer','partisan','alpine','rifleman',
    'marine','paratrooper','militia','fanatic','hunter','mercenary','tracker','engineer'],
  stable:['horseman','chariot','knight','dragoon','cavalry','elephant','crusader','nomad',
    'migrant','diplomat','spy','leader','chieftain','emissary','caravan','mechanic'],
  fleet:['trireme','caravel','galleon','frigate','ironclad','destroyer','cruiser','aegis',
    'battleship','submarine','carrier','transport','ssbn','longboat','sail','boat'],
  machines:['catapult','cannon','artillery','howitzer','tank','mech','freight','biplane',
    'fighter','bomber','helicopter','stealthfighter','stealthbomber','awacs','atomic','missile'],
  frontier:['pioneer','exosuit','android','sensor','packbeast','titan','runner','shell',
    'bathyscaphe','researchship','hovercraft','disc','halo','walker','seed','glider'],
  expedition:['drake','basalt','hound','storm','icbm','skyguard']
} satisfies Record<string,Kind[]>
const names:Record<'fauna'|'trees'|'nature'|'cities'|'units'|'resources'|keyof typeof portraits,string[]>={
  fauna:['elephant','zebra','tiger','kangaroo','bison','bear','fox','boar','ibex','llama','polar','yak'],
  trees:['birch','maple','fir','willow','acacia','baobab','cedar','mangrove','blossom'],
  nature:['oak','pine','yellow','cypress','palm','rocks','snow','peak','mesa'],
  cities:['stone','tile','adobe','timber','step'],
  units:['settler','warrior','explorer','worker','knight','camel','boat','ship','caravan'],
  resources:['fish','fruit','cattle','deer','stone','iron','copper','gold','horses'],
  // Unit sheets beyond the opening party are requested on first sight.
  ...portraits
}
type Sheet=keyof typeof names
type Crop=[number,number,number,number]
const figures:Crop[]=[
  [22,32,399,407],[463,0,761,417],[882,9,1158,416],
  [101,419,377,836],[425,418,816,835],[845,418,1250,836],
  [13,839,404,1230],[412,839,825,1223],[839,838,1251,1243]
]
// The source cells have uneven margins. Crop each at the feet or trunk,
// leaving transparent headroom between adjoining silhouettes.
const bounds:Partial<Record<Sheet,Crop[]>>={
  cities:[
    [11,6,308,311],[335,6,641,310],[657,15,958,306],[982,7,1287,309],[1304,34,1614,308],
    [7,328,319,622],[332,335,644,620],[656,339,964,620],[975,339,1288,618],[1299,334,1612,613],
    [6,633,321,928],[333,638,645,933],[653,633,965,928],[975,638,1287,929],[1295,633,1618,928],
  ],
  company:[[71,11,256,307],[377,13,553,309],[691,5,876,309],[1036,0,1162,309],[69,321,266,619],[383,321,541,620],[674,321,885,620],[1024,323,1210,619],[79,632,236,933],[379,632,533,933],[697,633,874,933],[993,632,1178,932],[56,948,256,1246],[380,945,541,1247],[655,945,880,1246],[1009,946,1185,1246]],
  stable:[[48,17,269,301],[334,19,601,304],[679,14,887,308],[981,17,1215,308],[43,319,271,624],[337,315,615,616],[666,329,889,623],[971,324,1216,619],[71,643,232,931],[399,636,539,934],[696,639,836,935],[973,633,1176,931],[48,944,224,1243],[380,947,535,1241],[643,948,928,1240],[1006,949,1168,1243]],
  machines:[[32,46,290,305],[334,89,604,291],[636,90,920,290],[969,57,1234,292],[12,379,307,586],[324,348,610,595],[638,364,931,607],[948,393,1243,582],[16,678,304,886],[318,675,620,867],[643,661,930,888],[947,664,1245,873],[9,1003,299,1185],[320,985,620,1193],[659,972,893,1212],[952,1007,1242,1165]],
  fleet:[[24,63,285,289],[346,39,595,292],[651,21,917,297],[970,26,1237,289],[11,372,303,573],[324,369,615,576],[637,347,926,583],[946,360,1247,574],[8,640,306,902],[323,675,616,878],[636,656,933,902],[948,644,1240,886],[11,994,302,1203],[323,957,594,1220],[643,969,913,1212],[956,1024,1230,1202]],
  frontier:[[102,22,252,300],[373,14,586,303],[715,13,862,302],[972,57,1216,242],[10,331,308,611],[325,342,608,601],[636,331,909,598],[946,339,1244,589],[8,648,302,899],[321,627,622,915],[634,667,936,878],[948,658,1245,854],[9,971,305,1168],[353,942,599,1237],[650,945,915,1212],[940,1000,1249,1199]],
  expedition:[[0,85,494,400],[519,13,1014,416],[1035,37,1525,423],[24,514,499,970],[531,529,1004,919],[1181,503,1399,993]],
  units:figures,
  fauna:[
    [0,41,354,343],[370,75,712,331],[719,44,1079,341],[1081,30,1444,331],
    [5,387,359,686],[363,394,715,679],[718,418,1076,655],[1091,417,1446,668],
    [5,717,337,1056],[374,716,710,1069],[713,748,1081,1048],[1086,737,1448,1042]
  ],
  trees:[
    [34,3,385,414],[409,9,838,412],[874,3,1214,413],
    [3,421,392,816],[392,470,842,791],[842,422,1252,816],
    [3,838,407,1238],[415,836,828,1235],[835,836,1253,1232]
  ]
}
const sheets=new Map<Sheet,HTMLImageElement>()
export const artPath=(sheet:Sheet)=>mediaPath('art/'+sheet+'.webp')
export const cityIndex=(id:string)=>names.cities.indexOf(id)
export const cityArtReady=()=>!!sheets.get('cities')?.naturalWidth
export const cityTier=(city:Pick<City,'population'|'buildings'>)=>city.buildings.includes('walls')?2:city.population>=4||city.buildings.length>=3?1:0
export const resourceIndex=(id:string)=>names.resources.indexOf(id)

// Trace the two foreground houses in each founding scene, in source pixels.
// The rooflines cut around the tower behind them so an expanding town keeps
// one central landmark, with smaller, culturally consistent streets around it.
function house(...outline:number[]) {
  const xs=outline.filter((_,i)=>!(i&1)), ys=outline.filter((_,i)=>i&1)
  const l=Math.min(...xs), t=Math.min(...ys)
  return {outline,l,t,w:Math.max(...xs)-l,h:Math.max(...ys)-t}
}
const houses=[
  [house(12,219,23,199,22,171,64,143,147,165,141,174,142,239,130,243,124,266,77,283,15,285),
    house(182,241,199,231,199,205,193,201,263,174,306,197,311,290,208,295,181,279)],
  [house(338,186,355,176,352,171,375,145,388,154,459,133,486,166,456,181,451,217,411,256,336,259),
    house(504,205,530,188,593,168,625,201,615,213,638,246,625,275,565,282,547,262,517,249)],
  [house(661,207,680,208,683,170,744,146,810,164,813,199,826,207,824,245,755,275,673,290),
    house(838,233,846,209,886,187,949,201,959,273,891,292,847,273)],
  [house(984,217,1020,204,1083,221,1118,256,1109,262,1106,283,1059,299,982,287),
    house(1153,222,1189,165,1259,176,1286,219,1279,282,1212,285,1161,261)],
  [house(1334,238,1401,218,1448,244,1439,249,1439,269,1457,287,1456,305,1333,299),
    house(1491,239,1511,224,1510,194,1502,191,1534,159,1613,191,1610,274,1528,291,1492,268)],
]

// Source pixels in the founding row. Preserve that skyline when the larger
// settlement and ramparts replace the original streets at later tiers.
const landmarks=[
  house(137,53,187,6,212,7,253,56,233,69,234,160,197,196,157,175,155,67),
  house(443,68,470,9,499,6,571,61,535,92,544,115,525,118,525,194,494,208,470,147,468,94),
  house(742,66,748,32,866,14,882,119,855,148,805,169,747,136),
  house(1103,54,1120,7,1193,7,1212,59,1193,80,1194,156,1165,186,1127,133,1127,76),
  house(1390,132,1420,111,1428,52,1460,31,1513,46,1536,149,1502,178,1425,173)
]
export function cityHouse(c:CanvasRenderingContext2D,style:string,side:0|1|'landmark',x:number,y:number,width:number) {
  const img=sheets.get('cities')
  if(!img?.complete || !img.naturalWidth) return
  const {outline,l,t,w,h}=side==='landmark'?landmarks[cityIndex(style)]:houses[cityIndex(style)][side]
  c.save()
  c.translate(x-width/2,y)
  c.scale(width/w,width/w)
  c.translate(-l,-t-h)
  c.beginPath()
  c.moveTo(outline[0],outline[1])
  for(let i=2;i<outline.length;i+=2) c.lineTo(outline[i],outline[i+1])
  c.closePath()
  c.clip()
  c.drawImage(img,l,t,w,h,l,t,w,h)
  c.restore()
}

const listeners=new Set<(sheet:Sheet)=>void>()
function acquire(key:Sheet) {
  const page=sheets.get(key)
  if(page||!listeners.size)return page
  const source=new Image()
  source.decoding='async'
  sheets.set(key,source)
  source.src=artPath(key)
  if(!source.complete) source.addEventListener('load',()=>{
    for(const refresh of listeners)refresh(key)
  },{once:true})
  return source
}

export function onArt(refresh:(sheet:Sheet)=>void,signal:AbortSignal) {
  if(signal.aborted)return
  const update=(sheet:Sheet)=>refresh(sheet)
  listeners.add(update)
  signal.addEventListener('abort',()=>listeners.delete(update),{once:true})
  for(const key of Object.keys(names) as Sheet[]) {
    if(!Object.hasOwn(portraits,key))acquire(key)
  }
}

export function stamp(c:CanvasRenderingContext2D,sheet:Sheet,name:string,x:number,y:number,width:number,height:number,row=0) {
  const i=names[sheet].indexOf(name)
  if(i<0) return false
  const img=acquire(sheet)
  if(!img?.complete || !img.naturalWidth) return false
  const col=sheet==='cities'?i:i%3
  const sx=sheet==='cities'?img.naturalWidth/5:img.naturalWidth/3
  const sy=img.naturalHeight/3
  const r=sheet==='cities'?row:Math.floor(i/3)
  const [l,t,right,bottom]=bounds[sheet]?.[sheet==='cities'?5*row+i:i]??
    [Math.round(col*sx)+1,Math.round(r*sy)+1,Math.round((col+1)*sx)-1,Math.round((r+1)*sy)-1]
  const w=right-l,h=bottom-t,scale=Math.min(width/w,height/h)
  c.drawImage(img,l,t,w,h,x-w*scale/2,y-h*scale,w*scale,h*scale)
  return true
}

const books=new Map<Kind,Sheet>()
for(const key of Object.keys(portraits) as Array<keyof typeof portraits>)
  for(const kind of portraits[key]) books.set(kind,key)
export function unitSheet(kind:Kind) {return books.get(kind)??'units'}

// Share the map's measured crops with production controls. The SVG viewport
// clips neighboring subjects and preserves the exact aspect of each figure.
export function portrait(kind:Kind) {
  const page=unitSheet(kind)
  const [x,y,r,b]=bounds[page]![names[page].indexOf(kind)]
  const [w,h]=page==='expedition'?[1536,1024]:[1254,1254]
  return `<svg class="unit-portrait" aria-hidden="true" viewBox="${x} ${y} ${r-x} ${b-y}">
    <svg x="${x}" y="${y}" width="${r-x}" height="${b-y}" overflow="hidden">
      <image x="-${x}" y="-${y}" width="${w}" height="${h}" href="${artPath(page)}"/>
    </svg></svg>`
}
