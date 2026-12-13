// SPDX-License-Identifier: AGPL-3.0-only
// "Tides of Time" and sound designs © OpenDynasty contributors, CC BY-SA 4.0.
import { hz, record, sampleKey, sampleRate, variation, type Voice } from './instruments.ts'
import { scoreBar, type Note } from './music.ts'
import { FieldPlayer, locationMix, type Mix } from './ambience.ts'
import type { View } from './types.ts'

export type Cue = 'move' | 'found' | 'research' | 'turn' | 'select' | 'build' | 'victory' |
  'battle' | 'defend' | 'capture' | 'join'

// The convolver runs at the output device's rate. Its first reflections arrive
// separately at each ear. High frequencies decay faster than the hall's body.
function hall(ctx: AudioContext) {
  const size = Math.floor(ctx.sampleRate * 3.2)
  const buffer = ctx.createBuffer(2, size, ctx.sampleRate)
  const rand = variation(391)
  for (let ear = 0; ear < 2; ear++) {
    const data = buffer.getChannelData(ear)
    let low = 0
    for (let i = Math.floor(ctx.sampleRate * .046); i < size; i++) {
      const t = i / ctx.sampleRate
      const noise = rand() * 2 - 1
      low += .24 * (noise - low)
      data[i] = (low + noise * .31 * Math.exp(-2.2 * t)) * Math.exp(-2 * t)
    }
    for (const delay of [.023, .034, .047, .061]) {
      data[Math.floor(ctx.sampleRate * (delay + rand() * .004))] += (rand() - .5) * 11
    }
  }
  return buffer
}

type Recording = { buffer: AudioBuffer; root: number; loop: boolean }
class Ensemble {
  readonly ctx: AudioContext
  readonly music: GainNode
  readonly effects: GainNode
  readonly field: FieldPlayer
  private readonly master: GainNode
  private readonly recordings = new Map<string, Recording>()
  private readonly rand = variation(702)

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -11
    compressor.knee.value = 7
    compressor.ratio.value = 5
    compressor.attack.value = .005
    compressor.release.value = .28
    compressor.connect(this.master)
    const mix = ctx.createGain()
    mix.connect(compressor)
    const room = ctx.createConvolver()
    room.buffer = hall(ctx)
    const wet = ctx.createGain()
    wet.gain.value = .72
    mix.connect(room).connect(wet).connect(compressor)
    this.music = ctx.createGain()
    this.effects = ctx.createGain()
    this.music.connect(mix)
    this.effects.connect(mix)
    this.field = new FieldPlayer(ctx, compressor)
  }

  fade(on: boolean) {
    this.master.gain.setTargetAtTime(on ? .88 : 0, this.ctx.currentTime, on ? .05 : .012)
  }

  private instrument(voice: Voice, key: number) {
    const pitch = sampleKey(voice, key)
    const id = voice + pitch
    let recording = this.recordings.get(id)
    if (!recording) {
      const { data, root, loop } = record(voice, pitch)
      const buffer = this.ctx.createBuffer(1, data.length, sampleRate)
      buffer.getChannelData(0).set(data)
      recording = { buffer, root, loop }
      this.recordings.set(id, recording)
    }
    return recording
  }

  sound(bus: GainNode, {voice, key, at, length, level, pan}: Note) {
    const {buffer, root, loop} = this.instrument(voice, key)
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    const speed = hz(key) / root
    source.playbackRate.value = speed
    const balance = this.ctx.createStereoPanner()
    balance.pan.value = pan
    const env = this.ctx.createGain()
    env.connect(balance).connect(bus)
    // Late sample generation on a slow device should never cut off a new note.
    at = Math.max(at, this.ctx.currentTime + .004)
    const end = at + (loop ? length : Math.min(length, buffer.duration / speed))
    env.gain.setValueAtTime(0, at)
    if (loop) {
      const wind = voice === 'flute'
      const attack = Math.min(length * .28,
        wind ? .08 : voice === 'horn' ? .19 : voice === 'choir' ? .64 : .43)
      const release = Math.min(length * .23, wind ? .18 : .5)
      // The sound opens as bow pressure or the soloist's air column builds.
      // Keep high harmonics out of the way as the next note begins.
      const tone = this.ctx.createBiquadFilter()
      tone.type = 'lowpass'
      tone.Q.value = -3
      const brightness = Math.max(2.5 * hz(key), 1270 + level * 6500)
      tone.frequency.setValueAtTime(brightness * .48, at)
      tone.frequency.linearRampToValueAtTime(brightness, at + attack)
      tone.frequency.linearRampToValueAtTime(brightness * .72, end)
      source.connect(tone).connect(env)
      env.gain.linearRampToValueAtTime(level * .82, at + attack)
      env.gain.linearRampToValueAtTime(level, at + length * .56)
      env.gain.linearRampToValueAtTime(level * .78, end - release)
      env.gain.linearRampToValueAtTime(0, end)
      source.detune.setValueAtTime(wind ? -17 : -4, at)
      source.detune.linearRampToValueAtTime(1, at + attack)
      if (wind) {
        const halfPeriod = .091 + this.rand() * .018
        for (let i = 1; at + attack + i * halfPeriod < end; i++)
          source.detune.linearRampToValueAtTime(i % 2 ? 8 : -8, at + attack + i * halfPeriod)
      }
      source.detune.linearRampToValueAtTime(-4, end)
    } else {
      source.connect(env)
      env.gain.linearRampToValueAtTime(level, at + .003)
      env.gain.setValueAtTime(level, end - Math.min(.38, (end - at) * .3))
      env.gain.linearRampToValueAtTime(0, end)
    }
    source.start(at, loop ? this.rand() * buffer.duration : 0)
    source.stop(end + .01)
  }

  cue(cue: Cue, era: number, wait: number) {
    const now = this.ctx.currentTime + .024 + wait
    const note = (voice: Voice, key: number, delay: number, length: number, level: number, pan = 0) =>
      this.sound(this.effects, {voice, key, at: now + delay, length, level, pan})
    const cascade = (pitches: number[], interval: number, duration: number) =>
      pitches.forEach((pitch, i) => note(era >= 4 ? 'celesta' : 'harp', pitch, i * interval, duration, .28, (i - 2) * .1))
    switch (cue) {
      case 'select': note('lute', 74, 0, .23, .16); break
      case 'move':
        note('brush', 43, 0, .15, .12, -.19)
        note('brush', 47, .116, .14, .1, .19)
        break
      case 'turn': cascade([57, 64, 69], .095, .94); break
      case 'join': cascade([62, 69, 76], .124, 1.45); break
      case 'found':
        note('drum', 62, 0, 1.2, .28)
        note('horn', 50, 0, 1.75, .24, .33)
        cascade([50, 57, 62, 65, 69], .105, 2)
        break
      case 'research': {
        const chimes = [74, 81, 88, 86]
        chimes.forEach((pitch, i) => note('celesta', pitch, i * .12, 1.65, .21, .15))
        break
      }
      case 'build':
        note('drum', 75, 0, .22, .21)
        note('brush', 55, 0, .08, .15, -.11)
        note('lute', 62, .11, .49, .27)
        break
      case 'battle':
        this.field.play(this.effects, 'clash', now, .56, .96, -.31)
        this.field.play(this.effects, 'impact', now + .129, .58, era < 3 ? 1.17 : .91, .12)
        this.field.play(this.effects, 'clash', now + .254, .32, .76, .35)
        note('drum', 55, .4, .94, .31, .16)
        break
      case 'defend':
        this.field.play(this.effects, 'alarm', now, .29, .84, -.21)
        this.field.play(this.effects, 'impact', now + .282, .6, .93, .26)
        this.field.play(this.effects, 'clash', now + .391, .33, .78, -.19)
        note('horn', 45, .29, 1.31, .26)
        break
      case 'capture':
        this.field.play(this.effects, 'impact', now, .56, 1.04, .13)
        this.field.play(this.effects, 'clash', now + .056, .45, .88, -.16)
        note('horn', 50, .14, 1.4, .25, -.27)
        note('horn', 57, .41, 1.38, .22, .21)
        note('celesta', 74, .57, 1.71, .19)
        break
      case 'victory':
        note('strings', 38, 0, 4.8, .33)
        note('choir', 57, .1, 4, .29, .42)
        note('horn', 62, .45, 3.9, .34, -.22)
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
  private bar = 0
  private barStart = 0
  private pending?: ReturnType<typeof scoreBar>
  private era = 0
  private musicVolume = .75
  private effectsVolume = .8
  private ambienceVolume = .62
  private location?: Mix
  private combatUntil = 0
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
        this.ensemble.music.gain.value = this.musicVolume
        this.ensemble.effects.gain.value = this.effectsVolume
        this.ensemble.field.volume.gain.value = this.ambienceVolume
        document.addEventListener('visibilitychange', this.sync)
      } catch {
        void ctx?.close().catch(() => {})
        return
      }
    }
    this.enabled = on
    this.sync()
  }

  setMusicVolume(level: number) {
    if (!Number.isFinite(level)) return
    this.musicVolume = Math.max(0, Math.min(1, level))
    const band = this.ensemble
    if (band) band.music.gain.setTargetAtTime(this.musicVolume, band.ctx.currentTime, .02)
  }

  setEffectsVolume(level: number) {
    if (!Number.isFinite(level)) return
    this.effectsVolume = Math.max(0, Math.min(1, level))
    const band = this.ensemble
    if (band) band.effects.gain.setTargetAtTime(this.effectsVolume, band.ctx.currentTime, .02)
  }

  setAmbienceVolume(level: number) {
    if (!Number.isFinite(level)) return
    this.ambienceVolume = Math.max(0, Math.min(1, level))
    const band = this.ensemble
    if (band) band.field.volume.gain.setTargetAtTime(this.ambienceVolume, band.ctx.currentTime, .02)
  }

  setLocation(view?: View, tile?: number) {
    if (view) this.setEra(view.self.era)
    this.location = view && tile !== undefined ? locationMix(view, tile) : undefined
  }

  setEra(era: number) {
    if (Number.isFinite(era)) this.era = Math.max(0, Math.min(5, Math.floor(era)))
  }

  play(cue: Cue) {
    const band = this.ensemble
    if (!band || !this.enabled || !this.effectsVolume || document.hidden) return
    const now = band.ctx.currentTime
    const combat = cue === 'battle' || cue === 'defend' || cue === 'capture'
    const cooldown = cue === 'select' ? .065 : cue === 'move' ? .12 : combat ? .48 : .27
    if (now - (this.lastCue.get(cue) ?? -1) < cooldown) return
    this.lastCue.set(cue, now)
    if (combat) this.combatUntil = now + (cue === 'capture' ? .94 : .69)
    const delay = cue === 'turn' || cue === 'research' ? Math.max(0, this.combatUntil - now) : 0
    band.cue(cue, this.era, delay)
  }

  private schedule = () => {
    const band = this.ensemble
    if (!band || !this.enabled || document.hidden) return
    if (this.ambienceVolume) band.field.schedule(this.location)
    if (!this.musicVolume) return
    const now = band.ctx.currentTime
    // Keep a short lookahead. On stalls, shift the rest of the bar as a unit
    // to preserve its rhythm without firing overdue notes in a burst.
    while (true) {
      const measure = this.pending ??= scoreBar(this.bar, this.era)
      const note = measure.notes[0]
      const at = this.barStart + note.at
      if (at >= now + .65) return
      if (at < now + .008) this.barStart += now + .11 - at
      band.sound(band.music, { ...note, at: this.barStart + note.at })
      measure.notes.shift()
      if (!measure.notes.length) {
        this.barStart += measure.length
        this.bar++
        this.pending = undefined
      }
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
      this.timer = window.setInterval(this.schedule, 120)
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
