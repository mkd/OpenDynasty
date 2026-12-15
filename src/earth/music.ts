// SPDX-License-Identifier: AGPL-3.0-only
// "Tides of Time" © OpenDynasty contributors, CC BY-SA 4.0.
import { type Voice } from './instruments.ts'
import { conduct, voicings, type Measure, type Note } from './orchestra.ts'
import { crownsBar } from './crowns.ts'
import { passageBar, passageTitles } from './passages.ts'
import { starsBar } from './stars.ts'
export type { Note } from './orchestra.ts'

export const soundtracks = {
  auto: 'Play all',
  crowns: 'Crown of the Sun',
  tides: 'Tides of Time',
  stars: 'Atlas of Stars',
  ...passageTitles,
}
export type Soundtrack = keyof typeof soundtracks
export function isSoundtrack(x: unknown): x is Soundtrack {
  return typeof x === 'string' && Object.hasOwn(soundtracks, x)
}

// A fixed number of bars per movement keeps track boundaries independent
// of turn speed and era. Only the tempo within a bar depends on the era.
export const bars = 96
export const playlist=Object.keys(soundtracks).filter(id=>id!=='auto') as Exclude<Soundtrack,'auto'>[]
export function currentTrack(index: number, soundtrack: Soundtrack) {
  return soundtrack === 'auto' ? playlist[Math.floor(index / bars) % playlist.length] : soundtrack
}

export function scoreBar(index: number, era: number, soundtrack: Soundtrack = 'tides') {
  const local = index % bars
  const piece = currentTrack(index, soundtrack)
  switch (piece) {
    case 'crowns': return crownsBar(local, era)
    case 'tides': return tidesBar(local, era)
    case 'stars': return starsBar(local, era)
    default: return passageBar(piece, local, era)
  }
}

const shore: Measure[] = [
  ['Dm', 0,3, 69,2, 74,3], ['Bb', 72,2, 69,2, 65,4],
  ['F',  67,1, 69,3, 72,3, 69,1], ['C', 67,5, 0,2, 64,1],
  ['Gm', 65,2, 67,1, 70,3, 69,2], ['Dm', 65,4, 62,2, 64,2],
  ['Cs', 67,3, 65,1, 64,3, 60,1], ['Dm', 62,6, 0,2],
]
const tide: Measure[] = [
  ['Dm', 69,2, 74,3, 76,1, 77,2], ['Bb', 76,1, 74,3, 72,2, 69,2],
  ['Fa', 72,4, 69,1, 67,1, 65,2], ['Gm', 67,6, 0,2],
  ['Bb', 70,2, 74,2, 77,3, 76,1], ['C', 76,4, 72,3, 67,1],
  ['Am', 69,3, 67,1, 64,3, 65,1], ['A', 64,5, 61,2, 0,1],
]
const oars: Measure[] = [
  ['Dm', 62,3, 57,1, 65,3, 64,1], ['Gm', 62,4, 58,3, 57,1],
  ['Eb', 55,2, 58,2, 63,2, 67,2], ['Bb', 65,6, 0,2],
  ['Gm', 67,3, 62,1, 70,3, 69,1], ['Bb', 65,4, 62,3, 60,1],
  ['C', 64,2, 67,2, 72,3, 70,1], ['D9', 69,6, 0,2],
]
const crossing: Measure[] = [
  ['F', 72,2, 69,1, 72,1, 77,4], ['Ce', 76,4, 74,1, 72,1, 67,2],
  ['Dm', 69,3, 74,1, 77,3, 81,1], ['Am', 79,2, 76,2, 72,3, 0,1],
  ['Bb', 74,1, 72,1, 70,2, 69,2, 65,2], ['Fa', 69,3, 72,1, 77,4],
  ['Gm', 74,4, 70,3, 67,1], ['Cs', 67,2, 72,2, 74,2, 76,2],
]
const sky: Measure[] = [
  ['F', 77,6, 72,2], ['G', 79,5, 76,1, 74,2],
  ['Am', 72,3, 69,1, 72,2, 76,2], ['G', 74,6, 0,2],
  ['F', 69,4, 65,2, 67,2], ['C', 64,5, 60,3],
  ['Bb', 62,3, 65,1, 69,2, 72,2], ['A', 69,6, 0,2],
]
const still: Measure[] = [
  ['D9', 0,8], ['Bb', 0,4, 69,2, 65,2],
  ['B6', 67,4, 0,4], ['Dm', 0,8],
  ['Eb', 63,3, 67,1, 70,4], ['Gm', 67,6, 0,2],
  ['Cs', 62,5, 60,3], ['C', 64,4, 0,4],
]
const returnHome: Measure[] = [
  ['Bb', 0,1, 69,2, 74,3, 77,2], ['C', 79,4, 76,2, 72,2],
  ['Dm', 74,3, 77,1, 81,3, 79,1], ['Am', 76,5, 0,2, 72,1],
  ['Bb', 74,2, 72,1, 70,3, 69,2], ['Fa', 72,4, 69,2, 65,2],
  ['Gm', 67,3, 70,1, 74,3, 72,1], ['A', 69,5, 64,2, 61,1],
]
const coda: Measure[] = [
  ['Dm', 62,5, 57,3], ['Bb', 65,4, 62,2, 0,2],
  ['F', 60,2, 65,3, 69,3], ['C', 67,5, 0,2, 64,1],
  ['B6', 62,4, 58,3, 57,1], ['Cs', 55,3, 60,3, 64,2],
  ['Dm', 62,7, 0,1], ['D9', 0,8],
]

// Each reprise has its own soloist, tempo and dynamics.
type Phrase = [Measure[], Voice, number, number]
const suite: Phrase[] = [
  [shore, 'flute', 72, .89], [tide, 'strings', 75, 1], [shore, 'horn', 72, .84],
  [oars, 'horn', 79, .93], [crossing, 'flute', 82, 1.06], [sky, 'strings', 78, 1.1],
  [still, 'harp', 63, .73], [oars, 'flute', 70, .83], [sky, 'choir', 72, .95],
  [crossing, 'strings', 80, 1.05], [returnHome, 'flute', 78, 1.12], [coda, 'horn', 66, .76],
]

function tidesBar(index: number, era: number) {
  const part = Math.floor(index / 8) % suite.length
  const bar = index % 8
  const [phrase, solo, bpm, forte] = suite[part]
  const [chord, ...melody] = phrase[bar]
  const pitches = voicings[chord]
  const [bass, tenor, viola, violin, color] = pitches
  const closing = bar === 7
  const quiet = phrase === still || phrase === coda
  const stride = phrase === oars || phrase === crossing
  const climax = phrase === returnHome || phrase === sky
  const beat = 30 / (bpm + [0, 1, 2, 4, 3, -2][era]) * (closing ? 1.075 : 1)
  const { add, finish } = conduct(2039 + index * 1597, 8, beat, forte)

  // Basses and upper strings enter at different speeds, with room in the
  // middle for the response from the horn or choir.
  add('strings', bass, 0, 8.6, .32, .12)
  if (!quiet || bar % 2 === 0) add('strings', tenor, .06, 8.45, .2, .54)
  add('strings', viola, .14, 8.15, .16, -.56)
  if (!quiet || era >= 2) add('strings', violin, .22, 8.1, .16, -.26)
  if ((climax || era >= 2 && stride) && solo !== 'choir')
    add('choir', violin, 1, 7.6, .15, .46)
  if (bar % 2 && !quiet && solo !== 'horn')
    add('horn', viola, 3.5, 4.6, .18, -.35)

  let start = 0
  for (let i = 0; i < melody.length; i += 2) {
    const key = melody[i], duration = melody[i + 1]
    if (key) {
      add(solo, key, start, duration + (solo === 'harp' ? 3 : .21), duration <= 1 ? .26 : .37, .1)
      if (climax && duration >= 3) add('horn', key - 12, start, duration + .4, .18, -.25)
      if (era >= 4 && duration >= 4 && !closing) add('celesta', key + 12, start, 6, .082, -.44)
    }
    start += duration
  }

  const pattern = quiet ? [0,-1,-1,2,-1,-1,3,-1] : closing ? [0,1,2,3,4,-1,-1,-1] :
    stride ? [0,1,2,3,1,4,3,2] : bar % 2 ? [0,-1,2,4,-1,3,2,-1] : [0,1,2,-1,3,-1,4,3]
  if (!(phrase === coda && closing)) pattern.forEach((p, i) => {
    if (p < 0) return
    const pluck = (stride || era >= 1) && i % 2 && !quiet ? 'lute' : 'harp'
    add(pluck, pitches[p] + (p === 0 ? 12 : 0), i, 5, i ? .147 : .205, pluck === 'harp' ? -.52 : .42)
  })
  if (era === 5 && bar % 2 === 0) add('celesta', color + 12, 4.5, 6, .085, .54)
  if (!quiet && era < 5 && (stride || climax || bar % 2 === 0)) {
    add('drum', 58, 0, 4, .205)
    if (stride || era >= 3) {
      add('drum', 64, 5, 3, .11, -.18)
      for (const i of [1,3,5,7]) add('brush', i === 3 ? 57 : 62, i, 1, .043, .48)
    }
  }
  if (closing && !quiet) add('cymbal', 60, 4, 9, .063, -.21)
  // A cello answer follows the long vocal tones. On the final climb,
  // short bows and a low drum reinforce the flute without doubling it.
  if (!closing && (solo === 'choir' || phrase === still) && bar % 2 === 1) {
    add('strings', viola, 2.5, 2.8, .16, .28)
    add('strings', tenor, 5, 3.2, .21, .22)
  }
  if (phrase === returnHome || phrase === crossing && solo === 'strings') {
    add('timpani', bass, 0, 5, .2, -.06)
    if (!closing) {
      add('spiccato', tenor, 1.5, 1.1, .21, .35)
      add('spiccato', viola, 3, 1.1, .16, -.43)
      add('spiccato', tenor, 5.5, 1.1, .2, .35)
      add('spiccato', violin, 7, 1.1, .15, -.43)
    }
  }
  return finish()
}

// The lead, harp and low strings share the same beat grid with the optional
// harmony and pulse. Decide once per measure, including while a bank loads.
export function tidesLevel(note:Note,settled:boolean) {
  if(settled) return 1
  // The recurring solo line sits at +0.1 throughout the written suite.
  if(['drum','brush','timpani','spiccato','cymbal'].includes(note.voice)) return 0
  if(note.voice==='strings' && note.pan!==.1) return note.key<48?.76:.29
  if((note.voice==='choir'||note.voice==='horn') && note.pan!==.1) return .58
  return 1
}
