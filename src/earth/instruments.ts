// SPDX-License-Identifier: AGPL-3.0-only
// Original instrument designs for "Tides of Time". Audio CC BY-SA 4.0.
export type Voice = 'strings' | 'horn' | 'choir' | 'flute' | 'harp' | 'lute' |
  'celesta' | 'drum' | 'brush' | 'cymbal'
export type Sample = { data: Float32Array; root: number; loop: boolean }
export const sampleRate = 32000
export const hz = (key: number) => 440 * 2 ** ((key - 69) / 12)

// This generator belongs to the audio engine, never to the simulation.
export function variation(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// All sections are built from the same small sine table. The sustained samples
// contain an exact integer number of cycles for each partial, even as the players'
// slightly different tunings beat against one another. This makes the loop seamless.
const cycle = 65536
const sine = Float32Array.from({ length: cycle }, (_, i) => Math.sin(2 * Math.PI * i / cycle))

function section(voice: 'strings' | 'horn' | 'choir' | 'flute', key: number): Sample {
  const rand = variation(1223 * key + voice.charCodeAt(0))
  const data = new Float32Array(cycle)
  const base = Math.round(hz(key) * cycle / sampleRate)
  const root = base * sampleRate / cycle
  const spread = { strings: .011, horn: .004, choir: .014, flute: .0018 }[voice]
  const players = { strings: 9, horn: 4, choir: 8, flute: 1 }[voice]
  let power = 0
  for (let h = 1; h <= 24 && h * root < 9900; h++) {
    const f = h * root
    const resonance = (centre: number, width: number) => Math.exp(-(((f - centre) / width) ** 2))
    // Broad body resonances for the bowed section, narrower vowel resonances
    // for the choir, softer high harmonics in the wind and brass sections.
    let amplitude: number
    switch (voice) {
      case 'strings':
        amplitude = (.54 + resonance(520, 265) + .43 * resonance(2500, 780)) / h ** .91
        break
      case 'horn':
        amplitude = (.75 + 2.2 * resonance(490, 255)) * Math.exp(-f / 1340) / h ** .87
        break
      case 'choir':
        amplitude = (.22 + 2.8 * resonance(650, 114) + 1.65 * resonance(1100, 110) +
          .81 * resonance(2660, 205)) / h ** 1.18
        break
      case 'flute':
        amplitude = (h % 2 ? 1 : .55) * Math.exp(-f / 2000) / h ** 1.65
        break
    }
    for (let n = 0; n < players; n++) {
      const detune = 2 * (n + .15 + rand() * .7) / players - 1
      const step = Math.round(base * h * (1 + spread * detune))
      const weight = amplitude * (.65 + rand() * .35)
      let phase = Math.floor(cycle * rand())
      for (let i = 0; i < cycle; i++) {
        data[i] += sine[phase] * weight
        phase = (phase + step) & (cycle - 1)
      }
    }
  }
  for (let i = 0; i < cycle; i++) power += data[i] * data[i]
  const scale = .185 / Math.sqrt(power / cycle)
  for (let i = 0; i < cycle; i++) data[i] *= scale

  // Wind and bow friction. Run the same noise through both filters twice so
  // the second pass starts with the filter state at the end of the loop.
  if (voice === 'flute' || voice === 'strings') {
    const noise = Float32Array.from({ length: cycle }, () => rand() * 2 - 1)
    let mid = 0, bass = 0
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cycle; i++) {
        mid += .44 * (noise[i] - mid)
        bass += .16 * (noise[i] - bass)
        if (pass) data[i] += (mid - bass) * (voice === 'flute' ? .067 : .036)
      }
    }
  }
  return { data, root, loop: true }
}

// A pluck loses high harmonics first. Slightly inharmonic overtones, an
// independently tuned second course and a brief transient give each attack weight.
function struck(voice: 'harp' | 'lute' | 'celesta', key: number): Sample {
  const root = hz(key)
  const rand = variation(7759 + key)
  const data = new Float32Array(sampleRate * (voice === 'lute' ? 2 : 4))
  const bell = voice === 'celesta'
  const ratios = bell ? [1, 2.012, 3.983, 5.401, 6.79, 10.02] :
    Array.from({ length: 14 }, (_, i) => (i + 1) * Math.sqrt(1 + .000052 * i * i))
  for (const tuning of [1, voice === 'lute' ? 1.005 : 1.0016]) {
    for (const [i, ratio] of ratios.entries()) {
      if (root * ratio > 11000) continue
      const step = root * ratio * tuning * cycle / sampleRate
      let level = bell ? [.42, .11, .13, .071, .08, .025][i] :
        .49 * Math.sin((i + 1) * (voice === 'harp' ? 1.02 : .74)) / (i + 1) ** 1.19
      const rate = (voice === 'lute' ? 3.4 : bell ? 1.3 : 1.7) + i * (bell ? .29 : .65)
      const decay = Math.exp(-rate / sampleRate)
      let phase = rand() * cycle
      for (let j = 0; j < data.length && Math.abs(level) > .0001; j++) {
        data[j] += sine[phase & (cycle - 1)] * level
        level *= decay
        phase += step
      }
    }
  }
  for (let i = 0; i < sampleRate * .04; i++)
    data[i] += (rand() - .5) * (bell ? .04 : .17) * Math.exp(-135 * i / sampleRate)
  return { data, root, loop: false }
}

function percussion(voice: 'drum' | 'brush' | 'cymbal'): Sample {
  const data = new Float32Array(Math.floor(sampleRate * (voice === 'cymbal' ? 3 : voice === 'drum' ? 2 : .42)))
  const rand = variation(981)
  let low = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate
    const noise = rand() * 2 - 1
    low += .32 * (noise - low)
    if (voice === 'drum') {
      const phase = 2 * Math.PI * 71 * (t + .009 * (1 - Math.exp(-37 * t)))
      data[i] = .68 * Math.sin(phase) * Math.exp(-4.5 * t) +
        .33 * Math.sin(1.49 * phase) * Math.exp(-7 * t) +
        .21 * Math.sin(2.04 * phase) * Math.exp(-11 * t) + low * .91 * Math.exp(-34 * t)
    } else if (voice === 'brush') data[i] = (noise - low) * Math.exp(-19 * t)
    else data[i] = (.72 * noise - low) * Math.sin(Math.PI * t / 3) ** 2
  }
  return { data, root: hz(60), loop: false }
}

// One shared set of instrument recordings per audio context. Nearby keys use
// playback-rate transposition. Percussion uses key 60 as its neutral pitch.
export function sampleKey(voice: Voice, pitch: number) {
  if (voice === 'brush' || voice === 'cymbal' || voice === 'drum') return 60
  return Math.max(38, Math.min(86, 38 + 12 * Math.round((pitch - 38) / 12)))
}

export function record(voice: Voice, key: number): Sample {
  switch (voice) {
    case 'strings': case 'choir': case 'flute': case 'horn': return section(voice, key)
    case 'harp': case 'lute': case 'celesta': return struck(voice, key)
    default: return percussion(voice)
  }
}
