// SPDX-License-Identifier: AGPL-3.0-only
// "Atlas of Stars" © OpenDynasty contributors, CC BY-SA 4.0.
// A nocturne in three. The first half drifts between F Lydian and
// A minor. At the midpoint the piano groups the same pulse into two.
import { type Voice } from './instruments.ts'
import { conduct, type Measure, voicings } from './orchestra.ts'

const orbit: Measure[] = [
  ['F9', 76,2, 72,1, 69,3], ['G6', 71,3, 0,1, 67,2],
  ['Am', 69,3, 72,2, 76,1], ['C9', 74,5, 0,1],
  ['F9', 72,1, 71,1, 69,2, 65,2], ['G', 67,4, 71,2],
  ['D9', 69,2, 65,1, 64,3], ['D7', 62,4, 0,2],
]
const night: Measure[] = [
  ['Am', 0,2, 64,1, 69,3], ['Ce', 67,2, 64,2, 60,2],
  ['D9', 62,5, 64,1], ['Fa', 65,4, 0,2],
  ['C9', 62,1, 64,1, 67,2, 72,2], ['Em', 71,4, 67,2],
  ['G6', 64,3, 62,3], ['Am', 60,3, 0,3],
]
const rise: Measure[] = [
  ['C9', 72,2, 74,1, 76,2, 79,1], ['G6', 81,4, 79,2],
  ['F9', 76,3, 72,3], ['Em', 71,4, 67,2],
  ['Am', 69,1, 72,1, 76,3, 79,1], ['Gd', 79,2, 74,2, 71,2],
  ['Fd', 72,3, 69,3], ['Cs', 67,5, 0,1],
]
const drift: Measure[] = [
  ['D9', 0,6], ['Ba', 69,2, 65,4],
  ['D7', 0,3, 60,1, 62,2], ['Gm', 58,4, 0,2],
  ['Fa', 57,2, 60,2, 65,2], ['B6', 62,5, 0,1],
  ['Cs', 0,3, 67,1, 62,2], ['Ce', 64,4, 0,2],
]
const light: Measure[] = [
  ['F9', 77,2, 81,1, 84,3], ['G6', 83,2, 79,1, 76,3],
  ['Am', 76,1, 79,1, 81,4], ['Ce', 79,3, 76,3],
  ['D9', 74,2, 77,2, 81,2], ['Ba', 77,3, 74,3],
  ['Cs', 72,1, 74,2, 67,3], ['C', 64,4, 0,2],
]
const land: Measure[] = [
  ['F',  69,2, 65,1, 60,3], ['C9', 62,4, 64,2],
  ['D7', 65,2, 69,4], ['Ba', 65,3, 62,3],
  ['Gm', 58,3, 62,3], ['Cs', 60,2, 62,1, 64,3],
  ['F',  65,5, 0,1], ['F9', 0,6],
]
type Phrase = [Measure[], Voice, number, number]
const suite: Phrase[] = [
  [orbit, 'piano', 63, 1], [night, 'flute', 66, .94], [rise, 'glass', 68, 1.04],
  [orbit, 'strings', 69, 1], [drift, 'glass', 60, .75], [night, 'piano', 66, .97],
  [rise, 'choir', 72, 1.07], [light, 'glass', 75, 1.08], [drift, 'flute', 62, .83],
  [orbit, 'choir', 65, 1], [light, 'strings', 70, 1.08], [land, 'piano', 58, .85],
]

export function starsBar(index: number, era: number) {
  const part = Math.floor(index / 8), bar = index % 8
  const [phrase, solo, bpm, forte] = suite[part]
  const [chord, ...melody] = phrase[bar]
  const [bass, tenor, viola, violin, color] = voicings[chord]
  const bright = phrase === rise || phrase === light
  const still = phrase === drift || phrase === land
  const pulse = 30 / (bpm + [0,-1,1,2,3,-3][era]) * (bar === 7 ? 1.13 : 1)
  const {add, finish} = conduct(3001 + index * 213, 6, pulse, forte)

  // A low piano and soft string swells. Give the mallets space in the
  // thinner passages. At the peak, let the bass move a beat ahead.
  add('piano', bass + (still ? 12 : 0), 0, 7.3, .33, .05)
  add('strings', bass, .15, 6.7, .27, .16)
  if (!still) add('strings', tenor, .24, 6.45, .16, .48)
  add('strings', viola, .38, 6.2, .18, -.4)
  if (bright && solo !== 'choir') add('choir', violin, .4, 5.9, .18, -.26)
  if (bright && bar !== 7) {
    const next = voicings[phrase[bar + 1][0]]
    add('strings', next[1], 4, 2.9, .18, .32)
  }

  let at = 0
  for (let i = 0; i < melody.length; i += 2) {
    const key = melody[i], length = melody[i+1]
    if (key) {
      const bell = solo === 'glass' || solo === 'piano'
      add(solo, key, at, length + (bell ? 2 : .3), (length === 1 ? .3 : .41) * (solo === 'glass' ? .74 : 1), -.11)
      if (key >= 71 && bright && length >= 2)
        add(solo === 'strings' ? 'flute' : 'strings', key - 12, at + .07, length + .48, .18, .26)
    }
    at += length
  }
  if (bar !== 7) {
    const left = solo === 'piano' ? 'harp' : 'piano'
    if (part >= 5 && part <= 7) {
      // The left and right hands trade the last pair of notes in each group.
      for (const [i,key] of [[1,tenor],[2,viola],[3,color],[4,violin],[5,viola]])
        add(i % 2 ? left : 'harp', key, i, 3.7, i === 3 ? .18 : .135, i % 2 ? .4 : -.51)
    } else {
      add(left, violin, 2, 4.8, .18, .44)
      if (!still) add('harp', color, 4, 3.9, .13, -.48)
    }
    if (!still && solo !== 'glass' && bar % 2 === 0)
      add(era < 4 ? 'glass' : 'celesta', color + 12, 3, 4.5, .108, .58)
    if (era >= 2 && !still && bar % 2 === 1) add('glass', violin, 4.5, 3, .109, -.6)
  } else if (bright) add('cymbal', 65, .5, 6.5, .046, .42)
  return finish()
}
