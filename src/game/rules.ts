// SPDX-License-Identifier: AGPL-3.0-only
// Map coordinates follow the 1671 × 941 Merchant Quay plate. Roads form a graph.
// Art is never consulted for pathfinding, sight, production or political control.
export const sites = [
  { name: 'Reedhaven', x: 599, y: 633, kind: 'Merchant Quay', bonus: 'grain', text: 'The delta feeds a fleet. Highgate charges a toll on your shipments until you discover Navigation.' },
  { name: 'Highgate', x: 1246, y: 260, kind: 'Mountain pass', bonus: 'coin', text: 'Collect the river toll and hold the high ground. Prioritize farming to fill your stores.' },
  { name: 'Alder', x: 1354, y: 592, kind: 'Independent council', bonus: 'grain', text: 'Alder rewards the dynasty that sends enough grain to fill its winter stores.' },
  { name: 'Stoneford', x: 656, y: 449, kind: 'Old crossing', bonus: 'coin', text: 'The bridge can move one extra grain per shipment for its keeper.' },
  { name: 'Saltwick', x: 253, y: 528, kind: 'Salt cliffs', bonus: 'coin', text: 'Merchants cut salt from white pools above the sea.' },
  { name: 'Pinewatch', x: 275, y: 246, kind: 'Old forest', bonus: 'wood', text: 'The high woods offer tall straight beams for shipwrights.' },
  { name: 'Cloudrest', x: 706, y: 183, kind: 'Hill shrine', bonus: 'lore', text: 'Above the clouds, scholars record the passage of the stars.' },
  { name: 'Stagwood', x: 1483, y: 390, kind: 'Royal grove', bonus: 'wood', text: 'The grove supplies the valley with oak.' },
  { name: 'Sunreach', x: 1040, y: 734, kind: 'Coastal plain', bonus: 'grain', text: 'A long summer ripens a second harvest by the sea.' },
  { name: 'Rosebank', x: 982, y: 448, kind: 'River terraces', bonus: 'grain', text: 'Stone walls hold fields of barley above the current.' },
] as const
export const paths: [number, number][] = [
  [0, 3], [0, 4], [0, 8], [0, 2], [1, 2], [1, 6], [1, 7], [1, 9], [1, 3],
  [3, 4], [3, 5], [3, 6], [3, 9], [4, 5], [5, 6], [6, 9], [7, 9], [8, 9],
]
export function neighbors(id: number) {
  return paths.flatMap(([a, b]) => id === a ? [b] : id === b ? [a] : [])
}
export const scenarios = {
  winter: { name: 'The Winter Charter', turns: 10, target: 12, summary: 'Send 12 grain to Alder before your rival. The council decides at the end of each turn.' },
  crown: { name: 'Crown of the Valley', turns: 30, target: 48, summary: 'Deliver 48 grain, raise the Star Tower, or take the rival capital. Highest renown wins after 30 turns.' },
} as const
export type Mode = keyof typeof scenarios
export type Side = 0 | 1
export const houses = ['House Maris', 'House Veyr']
export const resources = ['grain', 'wood', 'coin', 'lore', 'guard'] as const
export type Resource = typeof resources[number]
export const labels = { grain: 'Grain', wood: 'Timber', coin: 'Gold', lore: 'Knowledge', guard: 'Guard' }
export type Stock = Record<Resource, number>
export type Cost = Partial<Stock>
export const priorities = { grain: 'Farm', wood: 'Log', coin: 'Trade', lore: 'Study' } as const
export type Priority = keyof typeof priorities
type Discovery = { name:string, cost:number, needs?:string, text:string }
export const techs = {
  irrigation: { name: 'Irrigation', cost: 4, text: 'Every farm priority produces one more grain.' },
  navigation: { name: 'Navigation', cost: 6, text: 'Bypass tolls and deliver two more grain per shipment.' },
  masonry: { name: 'Masonry', cost: 5, text: 'All cities gain 2 defense. Settlers need 2 less timber.' },
  banking: { name: 'Banking', cost: 9, needs: 'navigation', text: 'Each market earns 2 more gold. Unlock bulk grain purchases.' },
  writing: { name: 'Writing', cost: 8, needs: 'irrigation', text: 'Each library produces 2 more knowledge. Unlock Astronomy.' },
  engineering: { name: 'Engineering', cost: 10, needs: 'masonry', text: 'Move two extra grain. Guard training raises one more guard.' },
  astronomy: { name: 'Astronomy', cost: 20, needs: 'writing', text: 'With Banking and Engineering, build the Star Tower to win the crown.' },
} as const satisfies Record<string, Discovery>
export type Tech = keyof typeof techs
export const buildings = {
  mill: { name: 'Mill', cost: {wood: 4}, yield: 'grain', text: '+2 grain each turn' },
  yard: { name: 'Lumber yard', cost: {coin: 4}, yield: 'wood', text: '+2 timber each turn' },
  market: { name: 'Market', cost: {wood: 4, grain: 2}, yield: 'coin', text: '+2 gold each turn' },
  library: { name: 'Library', cost: {wood: 4, coin: 2}, yield: 'lore', text: '+2 knowledge each turn' },
  walls: { name: 'Walls', cost: {wood: 5, coin: 2}, yield: 'guard', text: '+4 local defense' },
} as const
export type Building = keyof typeof buildings
export type City = {owner:Side, founder:Side, founded:number, priority:Priority, buildings:Building[], builders:Side[]}
export type Nation = {
  stock: Stock, capital: number, known: number[], tech: Tech[], road: boolean, sent:number, shipped:boolean,
  orders:number, monument:boolean, pact:boolean, trained:boolean,
}
export type Command =
  | {type:'found'|'explore'|'settle'|'attack', site:number}
  | {type:'priority', site:number, choice:Priority}
  | {type:'build', site:number, choice:Building}
  | {type:'learn', choice:Tech}
  | {type:'road'|'ship'|'pact'|'accept'|'decline'|'train'|'buy'|'sell'|'tower'|'end'}
export type Outcome = { winner:Side | null, reason:string }
export type Entry = {turn:number, text:string}
export type Save = {version:1, seed:number, mode:Mode, commands:Command[]}
export type Game = Save & {
  turn:number, cities:(City|null)[], nations:[Nation,Nation], log:Entry[], peaceUntil:number, offer:number,
  result:Outcome|null, spoils: Resource[], climate:number[],
}
export type Option = {
  command:Command, title:string, text:string, cost:Cost, reason:string, free:boolean
}
export const weather = ['Clear skies', 'Bumper harvest', 'Spring floods', 'Market fair', 'Quiet study']
export const weatherText = ['Normal production', '+2 grain', '−1 timber', '+2 gold', '+2 knowledge']
