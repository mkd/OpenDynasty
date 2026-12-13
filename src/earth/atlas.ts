// SPDX-License-Identifier: AGPL-3.0-only
// Index original transparent artwork once. Anchors are ground contacts, not
// centers, so a change of costume or a taller tree never moves its footing.
import type { City } from './types.ts'

const names={
  fauna:['elephant','zebra','tiger','kangaroo','bison','bear','fox','boar','ibex','llama','polar','yak'],
  trees:['birch','maple','fir','willow','acacia','baobab','cedar','mangrove','blossom'],
  nature:['oak','pine','yellow','cypress','palm','rocks','snow','peak','mesa'],
  cities:['stone','tile','adobe','timber','step'],
  units:['settler','warrior','explorer','worker','knight','camel','boat','ship','caravan'],
  resources:['fish','fruit','cattle','deer','stone','iron','copper','gold','horses']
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
export const artPath=(sheet:Sheet)=>'./art/'+sheet+'.webp'
export const cityIndex=(id:string)=>names.cities.indexOf(id)
export const cityTier=(city:Pick<City,'population'|'buildings'>)=>city.buildings.includes('walls')?2:city.population>=4||city.buildings.length>=3?1:0
export const resourceIndex=(id:string)=>names.resources.indexOf(id)

export function onArt(refresh:(sheet:Sheet)=>void,signal:AbortSignal) {
  for(const key of Object.keys(names) as Sheet[]) {
    let source=sheets.get(key)
    if(!source) {
      source=new Image()
      source.decoding='async'
      source.src=artPath(key)
      sheets.set(key,source)
    }
    if(!source.complete) source.addEventListener('load',()=>refresh(key),{once:true,signal})
  }
}

export function stamp(c:CanvasRenderingContext2D,sheet:Sheet,name:string,x:number,y:number,width:number,height:number,row=0) {
  const img=sheets.get(sheet)
  if(!img?.complete || !img.naturalWidth) return false
  const i=names[sheet].indexOf(name)
  if(i<0) return false
  const col=sheet==='cities'?i:i%3
  const sx=sheet==='cities'?img.naturalWidth/5:img.naturalWidth/3
  const sy=img.naturalHeight/3
  const r=sheet==='cities'?row:Math.floor(i/3)
  const [l,t,right,bottom]=bounds[sheet]?.[i]??
    [Math.round(col*sx)+1,Math.round(r*sy)+1,Math.round((col+1)*sx)-1,Math.round((r+1)*sy)-1]
  const w=right-l,h=bottom-t,scale=Math.min(width/w,height/h)
  c.drawImage(img,l,t,w,h,x-w*scale/2,y-h*scale,w*scale,h*scale)
  return true
}
