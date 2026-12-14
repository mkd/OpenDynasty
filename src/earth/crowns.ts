// SPDX-License-Identifier: AGPL-3.0-only
// "Crown of the Sun" © OpenDynasty contributors, CC BY-SA 4.0.
// A processional in 12/8. The brass call first lands on the minor third.
// In the last two phrases the entire orchestra answers in D major.
import { type Voice } from './instruments.ts'
import { conduct, type Measure, voicings } from './orchestra.ts'

const call: Measure[] = [
  ['Dm', 62,5, 65,1, 69,4, 67,2], ['B6', 65,3, 62,6, 0,1, 65,2],
  ['C',  67,2, 64,1, 60,3, 67,3, 72,3], ['Dm', 69,8, 0,1, 57,2, 60,1],
  ['Gm', 62,4, 67,2, 70,3, 69,2, 67,1], ['Bb', 65,2, 62,1, 65,4, 69,2, 70,3],
  ['As', 69,3, 64,3, 62,6], ['A', 61,6, 57,3, 0,3],
]
const echo: Measure[] = [
  ['Dm', 69,2, 74,1, 77,6, 76,2, 74,1], ['Fa', 72,5, 69,1, 65,3, 69,3],
  ['Bb', 70,8, 0,1, 65,3], ['C', 67,3, 72,5, 74,1, 76,3],
  ['Dm', 77,4, 74,2, 69,5, 67,1], ['Gm', 67,3, 70,3, 74,3, 77,3],
  ['Ce', 76,3, 72,2, 67,1, 64,3, 67,3], ['F', 65,9, 0,3],
]
const climb: Measure[] = [
  ['Gm', 55,3, 62,2, 58,1, 55,3, 58,3], ['Bb', 62,6, 65,3, 69,2, 70,1],
  ['Eb', 70,3, 67,2, 63,1, 67,3, 63,3], ['Gm', 62,8, 0,1, 58,3],
  ['Dm', 57,2, 62,1, 65,3, 69,6], ['C', 72,3, 67,3, 64,2, 67,1, 72,3],
  ['Bb', 74,2, 70,1, 69,3, 65,4, 62,2], ['A', 64,6, 61,2, 64,1, 69,3],
]
const valley: Measure[] = [
  ['D9', 0,3, 64,2, 65,1, 69,6], ['Bb', 65,6, 0,2, 62,4],
  ['F',  60,8, 0,4], ['Am', 0,6, 64,4, 67,2],
  ['B6', 67,3, 62,6, 0,3], ['Gm', 58,3, 62,9],
  ['As', 64,6, 62,6], ['A', 61,3, 57,6, 0,3],
]
const vault: Measure[] = [
  ['F',  72,5, 77,1, 81,4, 79,2], ['C', 76,3, 72,6, 67,3],
  ['Dm', 69,2, 74,4, 77,2, 76,1, 74,3], ['Bb', 70,8, 69,1, 70,3],
  ['Gm', 74,3, 79,3, 82,3, 81,2, 79,1], ['Fa', 77,2, 72,1, 69,3, 72,6],
  ['B6', 74,2, 70,1, 67,2, 65,1, 62,6], ['Cs', 67,6, 72,3, 0,3],
]
const sun: Measure[] = [
  ['D',  74,5, 78,1, 81,4, 79,2], ['G', 79,3, 74,6, 71,3],
  ['Bm', 71,2, 74,1, 78,3, 74,3, 71,3], ['A', 69,8, 0,1, 69,3],
  ['D',  78,3, 81,3, 86,5, 85,1], ['G', 83,2, 81,1, 79,3, 74,6],
  ['Em', 76,3, 79,2, 78,1, 76,6], ['A', 73,6, 69,3, 0,3],
]
const ember: Measure[] = [
  ['D',  62,5, 66,1, 69,6], ['Gd', 67,3, 62,6, 0,3],
  ['Bm', 59,3, 62,3, 66,3, 69,3], ['Em', 67,8, 64,4],
  ['Ga', 62,6, 59,6], ['A', 61,3, 64,3, 57,6],
  ['D', 62,10, 0,2], ['D', 0,12],
]

type Phrase = [Measure[], Voice, number, number, 'stride' | 'air' | 'summit']
const suite: Phrase[] = [
  [call, 'horn', 78, 1, 'stride'], [echo, 'strings', 83, 1, 'stride'],
  [climb, 'horn', 87, 1.04, 'summit'], [valley, 'flute', 68, .84, 'air'],
  [echo, 'choir', 75, .91, 'air'], [vault, 'strings', 86, 1.05, 'summit'],
  [call, 'flute', 73, .94, 'air'], [climb, 'strings', 83, 1, 'stride'],
  [vault, 'choir', 87, 1, 'summit'], [call, 'horn', 86, 1.04, 'summit'],
  [sun, 'strings', 90, 1.08, 'summit'], [ember, 'horn', 66, .84, 'air'],
]

export function crownsBar(index: number, era: number) {
  const bar = index % 8, closing = bar === 7
  const [phrase, solo, bpm, forte, style] = suite[Math.floor(index / 8)]
  const [chord, ...melody] = phrase[bar]
  const [bass, tenor, viola, violin, color] = voicings[chord]
  const rest = style === 'air', summit = style === 'summit'
  const pulse = 20 / (bpm + [0,1,2,4,2,-2][era]) * (closing ? 1.095 : 1)
  const {add, finish} = conduct(5777 + index * 487, 12, pulse, forte)

  // Sustained divisi and staggered entrances leave room for the downbeat.
  add('strings', bass, 0, 12.6, .31, .06)
  if (!rest || !closing) add('strings', tenor, .06, 12.2, .19, .48)
  add('strings', viola, .14, 12.2, .17, -.51)
  if (!rest || bar % 2 === 0) add('strings', violin, .25, 12, .15, -.3)
  if (summit && solo !== 'choir') {
    add('choir', violin, .45, 11.9, .18, .38)
    add('choir', viola, .65, 11.5, .15, -.47)
  }
  let at = 0
  for (let i = 0; i < melody.length; i += 2) {
    const key = melody[i], length = melody[i + 1]
    if (key) {
      // The short notes under the choir go to the violins. On the high
      // reprise the horns sing the line an octave beneath the strings.
      const lead = solo === 'choir' && length < 3 ? 'strings' : solo
      add(lead, key, at, length + .38, length >= 3 ? .39 : .29, -.09)
      if (summit && length >= 3 && key >= 65)
        add(solo === 'horn' ? 'strings' : 'horn', key - 12, at + .07, length + .58, .24, .26)
      if (era >= 4 && length >= 6 && key <= 76) add('celesta', key + 12, at, 6, .09, .6)
    }
    at += length
  }
  if (rest) {
    if (!closing) {
      add('harp', bass + 12, 0, 7, .23, -.42)
      add('harp', viola, 2, 7, .16, -.38)
      add('harp', color, 3, 8, .13, -.34)
      add(era < 2 ? 'lute' : 'piano', violin, 8, 5, .15, .41)
    }
  } else {
    // The short bows cross the beat in pairs. Interleave stage left and
    // right sections. Each fourth bar steps back for the cadence.
    const pattern = bar % 4 === 3 ? [0,3,5,6] : summit ? [0,2,3,4,5,6,8,9,10,11] : [0,2,3,5,6,8,9,11]
    const line = [bass+12,viola,tenor,viola,tenor,violin,tenor,viola,bass+12,viola,tenor,color]
    for (const i of pattern) {
      const pitch = line[i]
      add('spiccato', pitch, i, 1.65, i % 3 === 0 ? .24 : .155, i % 3 === 0 ? .46 : -.54)
    }
    if (bar % 2 === 1 && solo !== 'horn') {
      add('horn', viola, 5, 4.5, .18, .34)
      add('horn', tenor, 9, 3.4, .18, .34)
    }
    add('timpani', bass, 0, 8, bar % 4 === 0 ? .39 : .3, -.08)
    if (!closing) {
      add('drum', 56, 6, 4, .21, .22)
      add('drum', 66, bar % 2 === 1 ? 10 : 9, 3, .15, -.31)
    }
    if (era >= 1 && era < 5 && summit)
      for (const i of [2,5,8,11]) add('brush', 59, i, 1, .048, -.45)
    if (closing || bar === 3) {
      add('cymbal', 62, 5, 11, .073, -.37)
      if (summit && phrase !== sun)
        for (const i of [9,10,10.5,11]) add('timpani', bass, i, 3, .1 + (i-9) * .052, -.1)
    }
  }
  return finish()
}
