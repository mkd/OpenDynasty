// SPDX-License-Identifier: AGPL-3.0-only
// Original instrument designs for OpenDynasty. Audio CC BY-SA 4.0.
export type Voice = 'strings' | 'horn' | 'choir' | 'flute' | 'harp' | 'lute' |
  'celesta' | 'spiccato' | 'piano' | 'glass' | 'timpani' | 'drum' | 'brush' | 'cymbal'
export type Sample = { data: Float32Array; root: number; loop: boolean }
export const sampleRate = 48000
export const hz = (key: number) => 440 * 2 ** ((key - 69) / 12)

// This generator belongs to the audio engine, never to the simulation.
export function variation(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Render a short recording once per register. Each player reads an entire
// waveform at a slightly different speed. All the harmonics of a bow or a
// voice then share its tuning, breath and vibrato. Integer cycle counts keep
// both the tone and its modulation continuous at the loop point.
const cycle = 65536
const sine = Float32Array.from({ length: cycle }, (_, i) => Math.sin(2 * Math.PI * i / cycle))
type Section = 'strings' | 'horn' | 'choir' | 'flute'
const instruments = {
  // Player count, tuning spread, vibrato depth and target RMS.
  strings: [8, .009, .0054, .174], horn: [4, .004, .0014, .188],
  choir: [8, .011, .005, .17], flute: [1, 0, .0006, .18],
}

function section(voice: Section, key: number, short = false): Sample {
  const rand = variation(1223 * key + voice.charCodeAt(0))
  const span = cycle * 2
  const data = new Float32Array(short ? Math.floor(.63 * sampleRate) : span)
  const base = Math.round(hz(key) * span / sampleRate)
  const root = base * sampleRate / span
  const [players, spread, vibrato, level] = instruments[voice]
  const size = 2048
  const wave = new Float32Array(size)
  for (let h = 1; h <= 42 && h * root < 12800; h++) {
    const f = h * root
    const resonance = (centre: number, width: number) => Math.exp(-(((f - centre) / width) ** 2))
    let amplitude: number
    switch (voice) {
      case 'strings':
        amplitude = (.56 + .5 * resonance(285, 96) + resonance(510, 210) +
          .32 * resonance(1360, 360) + .57 * resonance(2570, 775)) / h ** (short ? .78 : .98)
        break
      case 'horn':
        amplitude = (.72 + 2.4 * resonance(470, 240) + .72 * resonance(1170, 325)) *
          Math.exp(-f / 1780) / h ** .91
        break
      case 'choir':
        amplitude = (.24 + 2.6 * resonance(660, 130) + 1.65 * resonance(1100, 120) +
          .81 * resonance(2660, 205)) / h ** 1.18
        break
      case 'flute':
        amplitude = (h % 2 ? 1 : .55) * Math.exp(-f / 2000) / h ** 1.65
        break
    }
    const offset = Math.floor(rand() * cycle)
    for (let i = 0; i < size; i++) wave[i] += amplitude * sine[(offset + i * h * (cycle / size)) & (cycle - 1)]
  }
  for (let n = 0; n < players; n++) {
    const step = (base + Math.round(base * spread * ((2 * n + 1) / players - 1))) * size / span
    const phase = rand() * size
    const speed = 12 + Math.floor(6 * rand())
    const offset = Math.floor(rand() * cycle)
    const depth = base * vibrato * size / (speed * 2 * Math.PI)
    for (let i = 0; i < data.length; i++) {
      const sway = sine[(offset + (i * speed >> 1)) & (cycle - 1)]
      const note = phase + step * i + depth * sway + size
      const k = Math.floor(note), a = wave[k & (size - 1)], b = wave[(k + 1) & (size - 1)]
      data[i] += a + (note - k) * (b - a)
    }
  }
  let power = 0
  for (let i = 0; i < data.length; i++) power += data[i] * data[i]
  const scale = level / Math.sqrt(power / data.length)
  for (let i = 0; i < data.length; i++) data[i] *= scale
  // Air and friction. Two passes run the noise through the same filter so
  // the second pass starts with the state at the end of the loop.
  if (voice === 'flute' || voice === 'strings') {
    const noise = new Float32Array(data.length)
    for (let i = 0; i < data.length; i++) noise[i] = rand() * 2 - 1
    let mid = 0, bass = 0
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < data.length; i++) {
        mid += .32 * (noise[i] - mid)
        bass += .11 * (noise[i] - bass)
        if (pass) data[i] += (mid - bass) * (voice === 'flute' ? .079 : short ? .13 : .041)
      }
    }
  }
  // The short bow begins with friction and falls away as it leaves the string.
  if (short) for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate
    data[i] *= (1 - Math.exp(-115 * t)) * Math.exp(-8 * t) * 1.7
  }
  return { data, root, loop: !short }
}

// A pluck loses high harmonics first. Slightly inharmonic overtones, an
// independently tuned second course and a brief transient give each attack weight.
function struck(voice: 'harp' | 'lute' | 'celesta' | 'piano' | 'glass', key: number): Sample {
  const root = hz(key)
  const rand = variation(7759 + key)
  const data = new Float32Array(sampleRate * (voice === 'lute' ? 2 : 4))
  const bell = voice === 'celesta'
  const piano = voice === 'piano', glass = voice === 'glass'
  const ratios = glass ? [1, 2.001, 3.005, 4.007, 6.998, 8.016] : bell ? [1, 2.012, 3.983, 5.401, 6.79, 10.02] :
    Array.from({ length: 14 }, (_, i) => (i + 1) * Math.sqrt(1 + (piano ? .00019 : .000052) * i * i))
  for (const tuning of [1, voice === 'lute' ? 1.005 : piano ? 1.001 : 1.0016]) {
    for (const [i, ratio] of ratios.entries()) {
      if (root * ratio > 11000) continue
      const step = root * ratio * tuning * cycle / sampleRate
      let level = glass ? [.37,.092,.084,.048,.014,.006][i] :
        piano ? .48 * Math.sin((i + 1) * .46) / (i + 1) ** 1.05 :
        bell ? [.42, .11, .13, .071, .08, .025][i] :
        .49 * Math.sin((i + 1) * (voice === 'harp' ? 1.02 : .74)) / (i + 1) ** 1.19
      const rate = glass ? .85 + .24 * i : piano ? .93 + .48 * i :
        (voice === 'lute' ? 3.4 : bell ? 1.3 : 1.7) + i * (bell ? .29 : .65)
      const decay = Math.exp(-rate / sampleRate)
      let phase = rand() * cycle
      for (let j = 0; j < data.length && Math.abs(level) > .0001; j++) {
        data[j] += sine[phase & (cycle - 1)] * level
        level *= decay
        phase += step
      }
    }
  }
  if (glass) {
    for (let i = 0; i < data.length; i++) data[i] *= 1 - Math.exp(-16 * i / sampleRate)
  } else for (let i = 0; i < sampleRate * .04; i++)
    data[i] += (rand() - .5) * (bell ? .04 : piano ? .065 : .17) * Math.exp(-135 * i / sampleRate)
  return { data, root, loop: false }
}

// A kettle drum has a distinct pitch and a beating pair near the fifth.
// Its head settles rapidly after the mallet strike. The noisy impact is
// filtered separately, so a low note still has a clear point of attack.
function timpani(key: number): Sample {
  const data = new Float32Array(Math.floor(sampleRate * 2.4))
  const root = hz(key), rand = variation(5049)
  let low = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate
    const phase = root * cycle * (t + .004 * (1 - Math.exp(-43 * t)))
    const mode = (ratio: number) => sine[(phase * ratio) & (cycle - 1)]
    low += .24 * (rand() * 2 - 1 - low)
    data[i] = .45 * mode(1) * Math.exp(-2.2 * t) +
      (.23 * mode(1.495) + .17 * mode(1.516)) * Math.exp(-2.7 * t) +
      (.13 * mode(1.993) + .105 * mode(2.455)) * Math.exp(-4.3 * t) +
      (.1 * mode(3.54) + .09 * mode(5.18) + .55 * low) * Math.exp(-32 * t)
  }
  return {data, root, loop:false}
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
  if (voice === 'timpani') return 38
  if (voice === 'brush' || voice === 'cymbal' || voice === 'drum') return 60
  return Math.max(38, Math.min(86, 38 + 12 * Math.round((pitch - 38) / 12)))
}

function synthesize(voice: Voice, key: number): Sample {
  switch (voice) {
    case 'strings': case 'choir': case 'flute': case 'horn': return section(voice, key)
    case 'spiccato': return section('strings', key, true)
    case 'timpani': return timpani(key)
    case 'piano': case 'glass': case 'harp': case 'lute': case 'celesta': return struck(voice, key)
    default: return percussion(voice)
  }
}

export function record(voice: Voice, key: number): Sample {
  const sample = synthesize(voice, key), data = sample.data
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  if (peak > .95) {
    const gain = .95 / peak
    for (let i = 0; i < data.length; i++) data[i] *= gain
  }
  return sample
}
