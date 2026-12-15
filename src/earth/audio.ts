// SPDX-License-Identifier: AGPL-3.0-only
// Score and sound designs © OpenDynasty contributors, CC BY-SA 4.0.
import { hz, record, sampleKey, sampleRate, variation, type Voice } from './instruments.ts'
import { bars, scoreBar, currentTrack, soundtracks, type Note, type Soundtrack } from './music.ts'
import { keyboardNote, orchestralNote } from './samples.ts'
import { campaignBar, CampaignScore } from './arrangement.ts'
import { FieldPlayer, MapListener } from './ambience.ts'
import { movementSound, type MovementSound } from './movementfx.ts'
import { isMilestone, motifs, type Milestone } from './milestones.ts'
import { describeUpdate, sceneNotes, echoTheme, phraseNotes, type Phrase, type Details } from './cuebook.ts'
import type { accents, landmarks } from './foley.ts'
import { ageIndex } from './ages.ts'
import type { News, Unit, View } from './types.ts'

export type Audition = {ambient:true,sample:keyof typeof landmarks} |
  {ambient:false,sample:keyof typeof accents} | {ambient:false,phrase:Phrase,beat:number}
export type Preview = Milestone | Audition | 'launch' | 'city' | 'research' | 'nature' | 'shore' | 'march' | 'recruit' | 'trade' | 'battle'
export type Cue = Milestone | 'launch' | 'city' | 'move' | 'found' | 'research' | 'turn' | 'select' | 'build' | 'victory' |
  'battle' | 'defend' | 'capture' | 'join' | 'recruit' | 'trade'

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
  private section: GainNode
  private readonly headroom: GainNode
  readonly effects: GainNode
  readonly field: FieldPlayer
  private finalBus?:GainNode
  private lastPreview?: { at: number, bus: GainNode }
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
    this.section = ctx.createGain()
    this.section.connect(this.music)
    this.effects = ctx.createGain()
    this.headroom = ctx.createGain()
    this.music.connect(this.headroom).connect(mix)
    this.effects.connect(mix)
    this.field = new FieldPlayer(ctx, compressor)
  }

  fade(on: boolean) {
    this.master.gain.setTargetAtTime(on ? .88 : 0, this.ctx.currentTime, on ? .05 : .012)
  }

  // Fade all scheduled notes in the old piece together. Every source has a
  // finite stop time. The music fader and the map mix remain independent.
  changeTrack() {
    const now = this.ctx.currentTime
    this.section.gain.setTargetAtTime(0, now, .11)
    this.section = this.ctx.createGain()
    this.section.gain.value = 0
    this.section.connect(this.music)
    this.section.gain.setTargetAtTime(1, now, .1)
  }

  perform(note:Note,orchestra?:AudioBuffer,keys?:AudioBuffer,bus=this.section) {
    const sustained=orchestra && orchestralNote(note.voice,note.key)
    const struck=keys && keyboardNote(note.voice,note.key)
    const take=sustained??struck
    const bank=sustained?orchestra:keys
    if(!bank||!take) return this.sound(bus,note)
    const source=this.ctx.createBufferSource(), gain=this.ctx.createGain()
    const balance=this.ctx.createStereoPanner()
    source.buffer=bank
    source.playbackRate.value=take.speed
    balance.pan.value=note.pan*.78
    source.connect(gain).connect(balance).connect(bus)
    const at=Math.max(this.ctx.currentTime+.004,note.at)
    const slot=sustained?5:struck!.length
    const duration=Math.min((slot-.055)/take.speed,note.length)
    const pluck=['harp','piano','spiccato','timpani'].includes(note.voice)
    const attack=pluck?.004:Math.min(note.voice==='strings'?.29:.085,duration*.3)
    const level=note.level*(pluck?1.13:note.voice==='strings'?1.1:.95)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(level,at+attack)
    gain.gain.setValueAtTime(level,at+duration-Math.min(.28,duration*.25))
    gain.gain.linearRampToValueAtTime(0,at+duration)
    source.start(at,take.offset)
    source.stop(at+duration)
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

  private sound(bus: GainNode, {voice, key, at, length, level, pan}: Note) {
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

  private lowerScore(now:number,level:number,hold:number) {
    const fader=this.headroom.gain
    fader.cancelScheduledValues(now)
    fader.setTargetAtTime(level,now,.018)
    fader.setTargetAtTime(1,now+hold,.24)
  }

  leaveWorld() {
    // A long victory phrase must not ring into a different campaign.
    const now=this.ctx.currentTime
    this.finalBus?.gain.setTargetAtTime(0,now,.045)
    this.finalBus=undefined
    this.headroom.gain.cancelScheduledValues(now)
    this.headroom.gain.setTargetAtTime(1,now,.12)
  }

  // The settings panel can audition a sound without consuming gameplay
  // cooldowns or changing the listener's selected tile.
  preview(which: Preview, era: number, current?:Details) {
    const now = this.ctx.currentTime
    if (this.lastPreview) {
      if (now - this.lastPreview.at < .22) return false
      this.lastPreview.bus.gain.setTargetAtTime(0, now, .012)
    }
    const bus = this.ctx.createGain()
    this.lastPreview = {at: now, bus}
    if (typeof which==='object') {
      bus.connect(which.ambient?this.field.volume:this.effects)
      if('sample' in which) {
        this.field.play(bus,which.sample,now+.03,which.ambient?.28:.34,1,-.22,.19)
      } else {
        const banks=this.field.banks
        void banks.request('keys')
        void banks.request('tides')
        for(const note of phraseNotes(which.phrase,which.beat,.22))
          this.perform({...note,at:now+.03+note.at},banks.get('tides'),banks.get('keys'),bus)
      }
    } else if (which === 'nature' || which === 'shore') {
      bus.connect(this.field.volume)
      this.field.play(bus, which==='shore'?'surf':'leaves', now + .01, .12, 1.13, -.42, .15, false, true)
      this.field.play(bus, which==='shore'?'gulls':'birds', now + .09, .146, 1, .32, .21)
      bus.gain.setTargetAtTime(0, now + 1.75, .12)
    } else {
      bus.connect(this.effects)
      if (which === 'march')
        this.cue('move', era, 0, {name:'march', level:.49, speed:1, pan:.29}, bus)
      else if(which==='research'||which==='city'||which==='launch')
        this.cue(which,era,0,undefined,bus,{civ:current?.civ??'finland',age:current?.age??7,
          tech:current?.tech??'flight',mars:true})
      else this.cue(which, era, 0, undefined, bus)
    }
    return true
  }

  cue(cue: Cue, era: number, wait: number, motion?: MovementSound, bus = this.effects,
      details?:Details,position?:{pan:number,gain:number}) {
    const now = this.ctx.currentTime + .024 + wait
    if(cue==='defend'||cue==='battle'||cue==='capture'||cue==='loss') {
      // Lower music by 4 dB without changing the saved music fader.
      this.lowerScore(now,.631,.84)
    }
    if(position && (position.pan || position.gain!==1)) {
      const room=this.ctx.createGain(),pan=this.ctx.createStereoPanner()
      room.gain.value=position.gain
      pan.pan.value=position.pan
      room.connect(pan).connect(bus)
      bus=room
    }

    // One foreground phrase per confirmed update. A missing detail, e.g.
    // on an old save without event ids, falls through to the generic cue.
    const notes=details && sceneNotes(cue,details)
    if(notes && details) {
      const banks=this.field.banks
      void banks.request('keys')
      void banks.request('tides')
      if(cue==='victory') {
        this.finalBus?.gain.setTargetAtTime(0,now,.03)
        const finale=this.ctx.createGain()
        this.finalBus=finale
        finale.connect(bus)
        bus=finale
        this.lowerScore(now,.252,details.mars?7.34:5.48)
      }
      if(cue==='launch'||cue==='victory'&&details.mars)
        this.field.play(bus,'ignition',now,.33,1,-.38,.29)
      if(cue==='found') this.field.play(bus,'found',now,.38,1,-.16)
      if(cue==='recruit') this.perform({voice:'drum',key:62,at:now,length:.48,level:.176,pan:0},
        undefined,undefined,bus)
      for(const note of notes)
        this.perform({...note,at:now+note.at},banks.get('tides'),banks.get('keys'),bus)
      return
    }
    if(isMilestone(cue)) {
      const banks=this.field.banks
      void banks.request('keys')
      void banks.request('tides')
      for(const [voice,key,delay,length,level,pan] of motifs[cue]) {
        this.perform({voice,key,at:now+delay,length,level,pan},banks.get('tides'),banks.get('keys'),bus)
      }
      return
    }
    const note = (voice: Voice, key: number, delay: number, length: number, level: number, pan = 0) =>
      this.sound(bus, {voice, key, at: now + delay, length, level, pan})
    const cascade = (pitches: number[], interval: number, duration: number) =>
      pitches.forEach((pitch, i) => note(era >= 4 ? 'celesta' : 'harp', pitch, i * interval, duration, .28, (i - 2) * .1))
    switch (cue) {
      case 'select': note('lute', 74, 0, .23, .16); break
      case 'move': {
        const { name, level, speed, pan } = motion ?? { name:'steps', level:.36, speed:1, pan:.22 }
        const center=motion?.center??0
        const reach=pan*(1-Math.abs(center))
        this.field.play(bus,name,now,level,speed*(.953+this.rand()*.094),center-reach,center+reach,motion?.stone)
        if(motion?.accent && motion.center!==undefined) {
          this.field.play(bus,motion.accent,now+.03,.43*level,.97+.06*this.rand(),center-.7*reach,center+reach)
        }
        break
      }
      case 'recruit':
        // A short call and answer, distinct from the soft end-turn arpeggio.
        note('drum', 62, 0, .48, .22)
        note('horn', 57, .012, .22, .21, -.16)
        note('horn', 62, .2, .75, .23, .15)
        note('horn', 50, .22, .61, .13, -.23)
        note(era >= 4 ? 'celesta' : 'harp', 74, .235, 1.06, .18, .27)
        break
      case 'turn': cascade([57, 64, 69], .095, .94); break
      case 'join': cascade([62, 69, 76], .124, 1.45); break
      case 'trade':
        this.field.play(bus,'trade',now,.32,1,.21)
        note('lute',62,.015,.47,.23,-.15)
        note('harp',69,.128,.81,.19,.16)
        note('harp',76,.243,1.14,.18,.3)
        break
      case 'found':
        this.field.play(bus,'found',now,.41,1,-.16)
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
        this.field.play(bus, 'clash', now, .56, .96, -.31)
        this.field.play(bus, 'impact', now + .129, .58, era < 3 ? 1.17 : .91, .12)
        this.field.play(bus, 'clash', now + .254, .32, .76, .35)
        note('drum', 55, .4, .94, .31, .16)
        break
      case 'defend':
        this.field.play(bus, 'alarm', now, .29, .84, -.21)
        this.field.play(bus, 'impact', now + .282, .6, .93, .26)
        this.field.play(bus, 'clash', now + .391, .33, .78, -.19)
        note('horn', 45, .29, 1.31, .26)
        break
      case 'capture':
        this.field.play(bus, 'impact', now, .56, 1.04, .13)
        this.field.play(bus, 'clash', now + .056, .45, .88, -.16)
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
  private soundtrack: Soundtrack = 'auto'
  private frontier = false
  private arrangement = new CampaignScore()
  private orchestra?:AudioBuffer
  private keys?:AudioBuffer
  private firstBar = 0
  private era = 0
  private musicVolume = .75
  private effectsVolume = .8
  private ambienceVolume = .4
  readonly listener = new MapListener()
  private combatUntil = 0
  private researchUntil = 0
  private details?:Details
  private lastCue = new Map<Cue, number>()

  // Allocate the audio context from a user gesture.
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

  // Browsers may interrupt playback while the tab is away, or accept a
  // touch release but not a touch press as the initial playback gesture.
  resume() {
    const ctx = this.ensemble?.ctx
    if (!ctx || !this.enabled || document.hidden || ctx.state === 'running' || ctx.state === 'closed') return
    void ctx.resume().catch(() => {})
  }

  setMusicVolume(level: number) {
    if (!Number.isFinite(level)) return
    this.musicVolume = Math.max(0, Math.min(1, level))
    const band = this.ensemble
    if (band) band.music.gain.setTargetAtTime(this.musicVolume, band.ctx.currentTime, .02)
  }

  setSoundtrack(value: Soundtrack) {
    if (this.soundtrack === value) return
    this.soundtrack = value
    this.restartTrack()
  }

  setFrontier(on:boolean) {
    if(on===this.frontier) return
    this.frontier=on
    if(this.soundtrack==='auto') this.restartTrack()
  }

  private restartTrack() {
    this.bar = this.frontier && this.soundtrack==='auto' ? bars : 0
    this.pending = undefined
    this.firstBar = this.bar
    this.ensemble?.changeTrack()
    this.barStart = (this.ensemble?.ctx.currentTime ?? 0) + .08
    this.schedule()
  }

  mood() { return this.arrangement.mood }

  readySamples() { return this.ensemble?.field.banks.ready() ?? [] }

  nowPlaying() {
    // The scheduler can finish queuing a measure before its final chord dies.
    const now = this.ensemble?.ctx.currentTime ?? 0
    const audible = this.bar > this.firstBar && now < this.barStart ? this.bar - 1 : this.bar
    return soundtracks[currentTrack(audible, this.soundtrack)]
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
    else {
      this.details=undefined
      this.lastCue.clear()
      this.combatUntil=this.researchUntil=0
      this.arrangement = new CampaignScore()
      this.ensemble?.leaveWorld()
      this.ensemble?.field.schedule(undefined)
    }
    this.listener.setLocation(view,tile)
  }

  prepare(v:View,before:View|null|undefined,fresh:News[]) {
    this.details=describeUpdate(v,before,fresh)
    // The map redraw follows the sound. Use the same fresh projection now
    // so the listener never uses the previous visibility for a new event.
    this.listener.setLocation(v)
  }

  city(view:View,id:number) {
    const town=view.cities.find(c=>c.id===id && c.owner===view.me)
    if(!town || !this.ensemble || !this.enabled || document.hidden) return
    const now=this.ensemble.ctx.currentTime
    if(now-(this.lastCue.get('found')??-10)<1.9) return
    this.trigger('city',undefined,{civ:view.self.civ,age:ageIndex(view.self),where:{city:town.tile}})
  }

  setEra(era: number) {
    if (Number.isFinite(era)) this.era = Math.max(0, Math.min(5, Math.floor(era)))
  }

  move(unit: Pick<Unit,'kind'|'tile'>, to: number) {
    if (to === unit.tile) return
    const motion=movementSound(unit,to)
    const {pan,gain}=this.listener.perspective(to)
    this.trigger('move',this.listener.active ? {...motion,center:pan,level:motion.level*gain} : motion)
  }

  canPreview(which: Preview) {
    const ambient=typeof which==='object'?which.ambient:which==='nature'||which==='shore'
    return !!this.ensemble && this.enabled && !document.hidden &&
      (ambient?this.ambienceVolume:this.effectsVolume)>0
  }

  preview(which: Preview) {
    if(!this.canPreview(which)) return false
    return this.ensemble!.preview(which,this.era,this.details)
  }

  play(cue: Cue, response?:'tension'|'resolution') {
    // Standalone previews bypass this path. Muting effects preserves the
    // score's response to confirmed events.
    const band=this.ensemble
    if(band && this.enabled && !document.hidden) {
      if(response) this.arrangement.signal(band.ctx.currentTime,response)
      else if(['defend','battle','loss'].includes(cue)) this.arrangement.signal(band.ctx.currentTime,'tension')
      else if(['capture','victory','era','arrival','trade','found'].includes(cue))
        this.arrangement.signal(band.ctx.currentTime,'resolution')
    }
    this.trigger(cue)
  }

  private trigger(cue: Cue, motion?: MovementSound, details=this.details) {
    const band = this.ensemble
    if (!band || !this.enabled || !this.effectsVolume || document.hidden) return
    const now = band.ctx.currentTime
    const combat = cue === 'battle' || cue === 'defend' || cue === 'capture' || cue === 'loss'
    const cooldown = cue === 'city' ? .74 : cue === 'select' ? .065 : cue === 'move' ? .21 : combat ? .48 : .27
    if (now - (this.lastCue.get(cue) ?? -1) < cooldown) return
    this.lastCue.set(cue, now)
    if (combat) this.combatUntil = now + (cue === 'capture' ? .94 : .69)
    const after = cue === 'recruit' ? Math.max(this.combatUntil, this.researchUntil) :
      cue === 'turn' || cue === 'research' ? this.combatUntil : 0
    const delay = Math.max(0, after - now)
    if (cue === 'research') this.researchUntil = now + delay + .79
    if(cue!=='select') band.field.makeRoom(delay+(cue==='victory'?7:combat?2:cue==='move'?.85:1.55))
    const position=this.listener.perspective(details?.where?.[cue])
    band.cue(cue,this.era,delay,motion,band.effects,details,position)
  }

  private schedule = () => {
    const band = this.ensemble
    if (!band || !this.enabled || document.hidden) return
    const location=this.listener.mix()
    band.field.schedule(this.ambienceVolume ? location : undefined,this.listener.bearings,this.musicVolume)
    if (this.effectsVolume && this.listener.active) void band.field.banks.request('foley')
    if (!this.musicVolume) return
    const now = band.ctx.currentTime
    // Keep a short lookahead. On stalls, shift the rest of the bar as a unit
    // to preserve its rhythm without firing overdue notes in a burst.
    while (true) {
      if (!this.pending) {
        const banks=band.field.banks
        void banks.request('tides')
        void banks.request('keys')
        // Only commit the instrumentation once the measure enters lookahead.
        if(this.barStart>=now+.65) return
        this.orchestra=banks.get('tides')
        this.keys=banks.get('keys')
        const settled=!this.listener.active || (location?.market??0)>.02
        const change=this.arrangement.measure(Math.max(now,this.barStart),settled)
        this.pending=campaignBar(this.bar,this.era,this.soundtrack,change)
        if(this.details && change.to!=='tension') echoTheme(this.bar,this.pending,this.details)
      }
      const measure = this.pending
      const note = measure.notes[0]
      const at = this.barStart + note.at
      if (at >= now + .65) return
      if (at < now + .008) this.barStart += now + .11 - at
      if(note.level>0) band.perform({ ...note, at: this.barStart + note.at }, this.orchestra, this.keys)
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
      this.resume()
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
    this.orchestra=this.keys=undefined
    band.field.banks.dispose()
    band.fade(false)
    window.setTimeout(() => { void band.ctx.close().catch(() => {}) }, 100)
  }
}
