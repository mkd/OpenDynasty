// SPDX-License-Identifier: AGPL-3.0-only
// Original voicings and performance for OpenDynasty, CC BY-SA 4.0.
import { variation, type Voice } from './instruments.ts'

export interface Note {
  voice: Voice
  key: number
  at: number
  length: number
  level: number
  pan: number
}

// Bass, tenor, viola, violin and a color tone for the harp. Keep the inner
// voices near one another as the harmony changes beneath them.
export const voicings = {
  Dm: [38, 50, 57, 65, 69], D9: [38, 53, 57, 64, 69],
  Bb: [34, 50, 58, 65, 69], B6: [34, 50, 55, 62, 65],
  F:  [41, 48, 57, 65, 72], Fa: [33, 48, 57, 65, 72],
  C:  [36, 48, 55, 64, 67], Cs: [36, 48, 55, 62, 67],
  Ce: [40, 48, 55, 64, 72], Gm: [43, 50, 58, 62, 67],
  Am: [33, 52, 57, 60, 67], A:  [33, 52, 57, 61, 69],
  Eb: [39, 51, 58, 67, 70], G:  [43, 50, 59, 67, 74],
  D:  [38, 50, 57, 66, 74], As: [33, 52, 57, 62, 69],
  Bm: [35, 50, 59, 66, 74], Ga: [33, 50, 59, 67, 74],
  Em: [40, 52, 59, 67, 71], F9: [41, 48, 57, 64, 67],
  C9: [36, 52, 55, 62, 72], G6: [43, 50, 59, 64, 69],
  Gd: [38, 50, 59, 67, 74], D7: [38, 53, 57, 60, 65],
  Ba: [34, 53, 57, 62, 65], Fd: [38, 48, 57, 65, 72],
}

// Eight measures per phrase. Each measure spells out pairs of MIDI pitch
// (0 for a breath) and duration in pulses. Each score chooses its own meter.
export type Measure = [keyof typeof voicings, ...number[]]

// Translate the written score into the audio clock. A small, deterministic
// spread between attacks makes chords breathe without changing the bar length.
export function conduct(seed: number, pulses: number, seconds: number, forte: number) {
  const rand = variation(seed)
  const notes: Note[] = []
  function add(voice: Voice, key: number, start: number, length: number, level: number, pan = 0) {
    notes.push({voice, key, at: start * seconds + rand() * .018, length: length * seconds,
      level: level * forte * (.92 + .12 * rand()), pan})
  }
  function finish() {
    return {length: pulses * seconds, notes: notes.sort((a,b) => a.at - b.at)}
  }
  return {add, finish}
}
