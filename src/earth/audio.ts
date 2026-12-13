// SPDX-License-Identifier: AGPL-3.0-only
// "Under One Sky" and the sound designs © OpenDynasty contributors, CC BY-SA 4.0.
export type Cue = 'move' | 'found' | 'research' | 'turn' | 'select' | 'build' | 'victory' | 'battle' | 'join'

// D Dorian. Each measure holds a bass, two inner voices, and three melody entries
// on eighth notes 1, 4 and 7. Pitches are MIDI numbers, with zero denoting a rest.
const score = [
  [38, 57, 65, 62, 64, 69], [36, 55, 64, 67, 64,  0],
  [41, 57, 60, 65, 69, 72], [43, 59, 62, 71, 69,  0],
  [38, 53, 60, 69, 65, 64], [33, 55, 60, 64, 62, 60],
  [36, 52, 55, 62, 64, 67], [38, 53, 57, 62,  0,  0],
  [41, 57, 64, 69, 72, 76], [36, 55, 64, 74, 72, 67],
  [43, 59, 62, 71, 69, 67], [33, 55, 60, 64,  0,  0],
  [38, 53, 60, 65, 64, 62], [43, 55, 59, 67, 69, 71],
  [36, 55, 64, 72, 67, 64], [38, 53, 57, 62,  0,  0],
]

const eighth = [.46, .43, .41, .38, .36, .44]
const harmonics = {
  reed:   [1, .18, .07, .016, .025],
  strings:[1, .30, .11, .045, .032, .01],
  harp:   [1, .42, .17, .14, .06, .053, .02],
  glass:  [1, .03, .15, 0, .07, 0, .014],
}
type Voice = keyof typeof harmonics

// A short stereo room response and a reusable noise burst. Generate both once at
// the device's sample rate, independently of any campaign seed or game actions.
function texture(ctx: AudioContext, room: boolean) {
  const size = Math.floor(ctx.sampleRate * (room ? 1.65 : .26))
  const buffer = ctx.createBuffer(room ? 2 : 1, size, ctx.sampleRate)
  let seed = 391
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < size; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      const value = seed / 0x80000000 - 1
      if (!room) data[i] = value
      else if (i > ctx.sampleRate * .034) data[i] = value * Math.exp(-5.3 * i / size)
    }
  }
  return buffer
}

class Ensemble {
  private readonly master: GainNode
  private readonly bus: GainNode
  private readonly noise: AudioBuffer
  private readonly waves = new Map<Voice, PeriodicWave>()

  readonly ctx: AudioContext

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.bus = ctx.createGain()
    this.bus.connect(this.master)
    const room = ctx.createConvolver()
    room.buffer = texture(ctx, true)
    const wet = ctx.createGain()
    wet.gain.value = .27
    this.bus.connect(room).connect(wet).connect(this.master)
    this.noise = texture(ctx, false)
    for (const voice of Object.keys(harmonics) as Voice[]) {
      const partials = new Float32Array([0, ...harmonics[voice]])
      this.waves.set(voice, ctx.createPeriodicWave(new Float32Array(partials.length), partials))
    }
  }

  fade(on: boolean) {
    this.master.gain.setTargetAtTime(on ? .68 : 0, this.ctx.currentTime, on ? .05 : .012)
  }

  private envelope(at: number, attack: number, length: number, level: number, pan: number, sustain = false) {
    const node = this.ctx.createGain()
    const balance = this.ctx.createStereoPanner()
    balance.pan.value = pan
    node.connect(balance).connect(this.bus)
    node.gain.setValueAtTime(0, at)
    node.gain.linearRampToValueAtTime(level, at + attack)
    if (sustain) node.gain.linearRampToValueAtTime(level * .78, at + length * .53)
    node.gain.exponentialRampToValueAtTime(.00003, at + length)
    return node
  }

  private note(voice: Voice, pitch: number, at: number, length: number, level: number, pan = 0) {
    const osc = this.ctx.createOscillator()
    osc.setPeriodicWave(this.waves.get(voice)!)
    osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12)
    const sustained = voice === 'reed' || voice === 'strings'
    const attack = voice === 'strings' ? .61 : voice === 'reed' ? .11 : .007
    const env = this.envelope(at, attack, length, level, pan, sustained)
    if (sustained) {
      // A slow swell and subtle pitch settling soften the onset of the long notes.
      osc.detune.setValueAtTime(voice === 'reed' ? -10 : pan * 7, at)
      osc.detune.linearRampToValueAtTime(2, at + attack * 1.4)
      osc.detune.linearRampToValueAtTime(-3, at + length)
    }
    osc.connect(env)
    osc.start(at)
    osc.stop(at + length + .01)
  }

  private pulse(at: number, hz: number, level: number) {
    const osc = this.ctx.createOscillator()
    osc.frequency.setValueAtTime(hz * 1.85, at)
    osc.frequency.exponentialRampToValueAtTime(hz, at + .07)
    osc.connect(this.envelope(at, .004, .43, level, 0))
    osc.start(at)
    osc.stop(at + .44)
  }

  private brush(at: number, frequency: number, level: number, pan: number, length = .17) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    source.connect(filter).connect(this.envelope(at, .009, length, level, pan))
    source.start(at)
    source.stop(at + length)
  }

  step(tick: number, era: number, at: number) {
    const beat = tick % 8, measure = Math.floor(tick / 8)
    const cycle = Math.floor(measure / score.length)
    const chord = score[measure % score.length]
    const [root, middle, high] = chord
    const dt = eighth[era]
    const interlude = cycle % 2 === 1 && measure % 16 < 8
    if (beat === 0) {
      this.note('strings', root, at, dt * 13, .083, -.08)
      this.note('strings', middle, at + .06, dt * 11, .036, -.52)
      if (era >= 2) this.note('strings', high, at + .14, dt * 10, .024, .52)
      if (era === 5) this.note('glass', high + 12, at + .24, dt * 14, .019, -.6)
    }
    if (beat % 3 === 0 && !interlude) {
      const melody = chord[3 + beat / 3]
      if (melody) this.note(era >= 4 ? 'glass' : 'reed', melody, at, dt * (beat === 6 ? 3 : 5), .046, .14)
    }
    if (era >= 1 || interlude) {
      const pattern = cycle % 2 ? [0, 1, 2, 1] : [0, 2, 1, 2]
      if (beat % 2 === 0) {
        const part = pattern[beat / 2]
        this.note('harp', chord[part] + (part ? 0 : 12), at, 1.7, .037, -.35)
      }
    }
    if (era < 5 && (beat === 0 || (era >= 3 && beat === 5))) this.pulse(at, 72, beat ? .029 : .05)
    if (era >= 3 && era < 5 && beat % 2) this.brush(at, 2800, .025, .48, .09)
    if (era >= 4 && (beat === 3 || beat === 7)) {
      this.note('glass', (beat === 3 ? middle : high) + 12, at, 2.2, .015, .57)
    }
  }

  cue(cue: Cue, era: number) {
    const at = this.ctx.currentTime + .008
    const accent = era >= 4 ? 'glass' : 'harp'
    const cascade = (pitches: number[], interval: number, duration: number) =>
      pitches.forEach((pitch, i) => this.note(accent, pitch, at + i * interval, duration, .112, (i - 1) * .09))
    switch (cue) {
      case 'select': this.note('harp', 81, at, .23, .052); break
      case 'move':
        this.brush(at, 740, .14, -.19)
        this.brush(at + .116, 950, .104, .19)
        break
      case 'turn': cascade([57, 64, 69], .095, .94); break
      case 'join': cascade([62, 69, 76], .124, 1.45); break
      case 'found':
        this.pulse(at, 86, .16)
        cascade([50, 57, 62, 65, 69], .105, 2)
        break
      case 'research': {
        const chimes = [74, 81, 88, 86]
        chimes.forEach((pitch, i) => this.note('glass', pitch, at + i * .12, 1.65, .072, .15))
        break
      }
      case 'build':
        this.pulse(at, 151, .09)
        this.brush(at, 1370, .19, -.11, .075)
        this.note(accent, 62, at + .11, .49, .113)
        break
      case 'battle':
        this.pulse(at, 62, .22)
        this.brush(at, 530, .3, -.24, .24)
        this.pulse(at + .17, 91, .16)
        this.brush(at + .17, 1900, .17, .24)
        break
      case 'victory':
        this.note('strings', 38, at, 4.8, .14)
        this.note('strings', 57, at + .1, 4, .08, .42)
        cascade([50, 57, 62, 64, 69, 74], .18, 2.9)
        break
    }
  }
}

export class Soundscape {
  private ensemble?: Ensemble
  private enabled = false
  private disposed = false
  private timer?: number
  private pauseTimer?: number
  private tick = 0
  private nextTime = 0
  private era = 0
  private lastCue = new Map<Cue, number>()

  // Only allocate the audio context from the sound button's user gesture.
  setEnabled(on: boolean) {
    if (this.disposed || typeof document === 'undefined') return
    if (on && !this.ensemble) {
      if (typeof AudioContext === 'undefined') return
      let ctx: AudioContext | undefined
      try {
        ctx = new AudioContext()
        this.ensemble = new Ensemble(ctx)
        document.addEventListener('visibilitychange', this.sync)
      } catch {
        void ctx?.close().catch(() => {})
        return
      }
    }
    this.enabled = on
    this.sync()
  }

  setEra(era: number) {
    if (Number.isFinite(era)) this.era = Math.max(0, Math.min(5, Math.floor(era)))
  }

  play(cue: Cue) {
    const band = this.ensemble
    if (!band || !this.enabled || document.hidden) return
    const now = band.ctx.currentTime
    const cooldown = cue === 'select' ? .065 : cue === 'move' ? .12 : .27
    if (now - (this.lastCue.get(cue) ?? -1) < cooldown) return
    this.lastCue.set(cue, now)
    band.cue(cue, this.era)
  }

  private schedule = () => {
    const band = this.ensemble
    if (!band || !this.enabled || document.hidden) return
    const now = band.ctx.currentTime
    // Skip over a main-thread stall instead of firing overdue notes in a burst.
    if (this.nextTime < now) this.nextTime = now + .04
    while (this.nextTime < now + .22) {
      band.step(this.tick++, this.era, this.nextTime)
      this.nextTime += eighth[this.era]
    }
  }

  private sync = () => {
    const band = this.ensemble
    if (!band) return
    window.clearInterval(this.timer)
    window.clearTimeout(this.pauseTimer)
    if (this.enabled && !document.hidden) {
      void band.ctx.resume().catch(() => {})
      band.fade(true)
      this.schedule()
      this.timer = window.setInterval(this.schedule, 85)
    } else {
      band.fade(false)
      this.pauseTimer = window.setTimeout(() => { void band.ctx.suspend().catch(() => {}) }, 100)
    }
  }

  dispose() {
    this.disposed = true
    if (!this.ensemble) return
    document.removeEventListener('visibilitychange', this.sync)
    window.clearInterval(this.timer)
    window.clearTimeout(this.pauseTimer)
    const band = this.ensemble
    this.ensemble = undefined
    band.fade(false)
    window.setTimeout(() => { void band.ctx.close().catch(() => {}) }, 100)
  }
}
