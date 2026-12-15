// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readStrain, metre, passageTitles, type Passage } from '../src/earth/passages.ts'
import { soundLibrary } from '../src/earth/sound-panel.ts'
import { Soundscape, type Cue } from '../src/earth/audio.ts'
import { hz, record, sampleKey, type Voice } from '../src/earth/instruments.ts'
import { bars, playlist, currentTrack, isSoundtrack, scoreBar, type Soundtrack } from '../src/earth/music.ts'
import type { View } from '../src/earth/types.ts'

const tracks = playlist
test('all scores rotate at complete cadences and wrap when pinned', () => {
  assert.ok(isSoundtrack('auto'))
  assert.equal(playlist.length,14)
  assert.deepEqual(playlist.slice(0,3),['crowns','tides','stars'])
  for (const invalid of ['constructor', '__proto__', 'toString', 'other', 0, null])
    assert.equal(isSoundtrack(invalid), false)
  for (const [i, id] of tracks.entries()) {
    assert.ok(isSoundtrack(id))
    const offset = i * bars
    assert.equal(currentTrack(offset, 'auto'), id)
    assert.equal(currentTrack(offset + bars - 1, 'auto'), id)
    assert.deepEqual(scoreBar(offset, 0, 'auto'), scoreBar(0, 0, id))
    assert.deepEqual(scoreBar(offset + bars, 0, id), scoreBar(0, 0, id))
  }
  assert.equal(currentTrack(tracks.length * bars, 'auto'), tracks[0])
  assert.deepEqual(scoreBar(0, 0), scoreBar(0, 0, 'tides'))
})

test('all 84 arrangements play through a full suite in audio-clock order', () => {
  const expected: Partial<Record<Exclude<Soundtrack, 'auto'>, Voice[]>> = {
    crowns: ['timpani', 'spiccato', 'horn', 'choir'],
    tides: ['harp', 'lute', 'flute', 'strings', 'horn'],
    stars: ['piano', 'glass', 'choir'],
  }
  for (const id of tracks) {
    const versions = new Set<string>()
    for (let era = 0; era < 6; era++) {
      const voices = new Set<Voice>()
      let seconds = 0
      for (let bar = 0; bar < bars; bar++) {
        const { notes, length } = scoreBar(bar, era, id)
        assert.ok(length > 2 && length < 4.5)
        assert.ok(notes.length > 0 && notes.length <= 32)
        seconds += length
        let previous = 0
        for (const note of notes) {
          assert.ok(note.at >= previous && note.at < length)
          assert.ok(note.length > 0 && note.length <= length * 1.25)
          assert.ok(note.level > 0 && note.level < 1 && Math.abs(note.pan) <= 1)
          assert.ok(Number.isInteger(note.key) && note.key >= 30 && note.key <= 96)
          voices.add(note.voice)
          previous = note.at
        }
      }
      const parts:Voice[] = expected[id] ?? ['strings','horn','piano','flute','cymbal',
        era < 2 ? 'drum' : 'spiccato', era < 5 ? 'timpani' : 'glass']
      for (const instrument of parts) assert.ok(voices.has(instrument), id+' '+era+' '+instrument)
      if (id === 'tides') {
        assert.equal(voices.has('celesta'), era >= 4)
        assert.equal(voices.has('drum'), era < 5)
        assert.ok(seconds >= 300 && seconds <= 330)
      }
      versions.add(seconds + '/' + [...voices].sort().join())
    }
    assert.equal(versions.size, 6)
  }
})

test('the eleven Passages scores include 66 different strains with complete measures',()=>{
  const strains=new Set<string>()
  for(const id of Object.keys(passageTitles) as Passage[]) {
    const local=new Set<string>()
    for(let section=0;section<12;section++) {
      const phrase=readStrain(id,section)
      assert.equal(phrase.length,8)
      for(const {keys,line,melody} of phrase) {
        assert.equal(keys.length,5)
        assert.match(line,/^[1-7CDEFGABcdefgab_][1-7CDEFGABcdefgab_-]*$/)
        assert.ok(line.length<=metre(id))
        for(const n of melody) assert.ok(n.at+n.duration<=metre(id))
      }
      const fingerprint=phrase.map(({line})=>line).join(' ')
      local.add(fingerprint)
      strains.add(fingerprint)
    }
    assert.equal(local.size,6,id)
  }
  assert.equal(strains.size,66)
})

test('one continuous rotation lasts between 60 and 90 minutes even at the fastest tempo',t=>{
  for(let era=0;era<6;era++) {
    let seconds=0
    for(let i=0;i<bars*playlist.length;i++) seconds+=scoreBar(i,era,'auto').length
    t.diagnostic('Era '+era+' · '+(seconds/60).toFixed(2)+' minutes')
    assert.ok(seconds>=3600 && seconds<=5400)
  }
})

test('instruments yield tuned, finite and reproducible samples without game randomness', () => {
  assert.equal(hz(69), 440)
  const voices: Voice[] = ['strings', 'horn', 'choir', 'flute', 'harp', 'lute', 'celesta', 'cymbal', 'brush', 'drum',
    'timpani', 'piano', 'glass', 'spiccato']
  for (const voice of voices) {
    const key = sampleKey(voice, 64)
    const { data, root, loop } = record(voice, key)
    assert.ok(Math.abs(root - hz(key)) < .25)
    assert.equal(loop, ['strings', 'horn', 'choir', 'flute'].includes(voice))
    let energy = 0
    for (const sample of data) {
      assert.ok(Math.abs(sample) < 1)
      energy += sample * sample
    }
    assert.ok(energy / data.length > .001 && energy / data.length < .1)
    assert.deepEqual(record(voice, key).data, data)
  }
})

test('audio is opt-in with independent faders, previews, cue throttling, pause and disposal', t => {
  let created = 0, closed = 0, suspended = 0, now = 0
  let state = 'suspended', resumed = 0
  let schedule = () => {}
  const starts: number[] = []
  const faders = new Map<number, object>()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  class Parameter {
    value = 0
    cancelScheduledValues(at: number) { assert.ok(at >= now) }
    setValueAtTime(value: number) { assert.ok(Number.isFinite(value)) }
    linearRampToValueAtTime(value: number) { assert.ok(Number.isFinite(value)) }
    setTargetAtTime(value: number) { faders.set(value, this) }
  }
  const node = { connect: (to: object) => to }
  class Context {
    sampleRate = 44100
    get state() { return state }
    get currentTime() { return now }
    constructor() { created++ }
    createGain() { return { ...node, gain: new Parameter() } }
    createDynamicsCompressor() { return { ...node, threshold:{}, knee:{}, ratio:{}, attack:{}, release:{} } }
    createStereoPanner() { return { ...node, pan:new Parameter() } }
    createBiquadFilter() { return { ...node, Q:{}, frequency:new Parameter() } }
    createConvolver() { return { ...node } }
    createBuffer(_: number, size: number, rate: number) {
      return { duration: size / rate, getChannelData: () => new Float32Array(size) }
    }
    createBufferSource() {
      return { ...node, playbackRate:{}, detune:new Parameter(),
        start: (at: number) => starts.push(at), stop: (at: number) => assert.ok(at > starts.at(-1)!) }
    }
    async suspend() { suspended++; state='suspended' }
    async resume() { resumed++; state='running' }
    async close() { closed++ }
  }
  const win = {
    setInterval(f: () => void) { schedule = f },
    setTimeout(f: () => void) { f() },
    clearInterval() {},
    clearTimeout() {},
  }
  Object.assign(globalThis, { document:doc, window:win, AudioContext:Context })
  t.after(() => {
    for (const key of ['window','document','AudioContext']) Reflect.deleteProperty(globalThis, key)
  })
  const sound = new Soundscape()
  assert.equal(sound.nowPlaying(), 'Crown of the Sun')
  sound.setSoundtrack('stars')
  assert.equal(sound.nowPlaying(), 'Atlas of Stars')
  sound.setMusicVolume(-1)
  sound.setEffectsVolume(0)
  sound.setEra(100)
  sound.play('found')
  assert.equal(sound.preview('nature'),false)
  assert.equal(created, 0)
  sound.setEnabled(true)
  sound.resume()
  assert.equal(resumed,1)
  state='interrupted'
  sound.resume()
  assert.equal(resumed,2)
  sound.play('join')
  assert.equal(created, 1)
  assert.equal(starts.length, 0)
  sound.setMusicVolume(.45)
  sound.setEffectsVolume(.55)
  sound.setAmbienceVolume(.65)
  assert.ok(faders.has(.45) && faders.has(.55))
  assert.ok(faders.has(.65))
  assert.equal(new Set([.45,.55,.65].map(x=>faders.get(x))).size,3)
  schedule()
  assert.ok(starts.length > 0)
  starts.length = 0
  sound.setSoundtrack('tides')
  assert.equal(sound.nowPlaying(), 'Tides of Time')
  assert.ok(starts.length > 0 && starts.every(at => at >= now && at < now + .65))
  starts.length = 0
  sound.setSoundtrack('crowns')
  assert.equal(sound.nowPlaying(), 'Crown of the Sun')
  assert.ok(starts.length > 0 && starts.every(at => at >= now && at < now + .65))
  const n = starts.length
  sound.play('select')
  sound.play('select')
  assert.equal(starts.length, n + 1)
  now = 42
  starts.length = 0
  schedule()
  assert.ok(starts.length > 0 && starts.length < 15 && starts.every(at => at >= now))
  const cues: Cue[] = ['join','trade','select','found','move','build','turn','research','victory','battle','capture','complete','diplomacy','era','arrival','loss']
  for (const cue of cues) {
    const count = starts.length
    sound.play(cue)
    assert.ok(starts.length > count)
  }
  // An incoming battle at turn rollover gets its own space before the
  // turn or discovery chime. Repeated commands in a burst are throttled.
  now++
  starts.length = 0
  sound.play('defend')
  assert.ok(faders.has(.631),'combat lowers the music by 4 dB')
  assert.notEqual(faders.get(.631),faders.get(.45),'combat does not overwrite the user fader')
  const defense=starts.length
  assert.ok(defense>=3 && starts[0]<now+.1)
  sound.play('defend')
  assert.equal(starts.length,defense)
  sound.play('turn')
  sound.play('research')
  assert.ok(starts.length>defense && starts.slice(defense).every(at=>at>now+.6))
  const research = starts.length
  sound.play('recruit')
  assert.ok(starts.length > research && starts.slice(research).every(at => at > now + 1.2))
  now+=2
  starts.length = 0
  sound.move({kind:'warrior',tile:5000},5000)
  assert.equal(starts.length,0)
  sound.move({kind:'warrior',tile:5000},5001)
  sound.move({kind:'warrior',tile:5000},5001)
  assert.equal(starts.length,1)
  // Preview buttons follow their faders and ignore double clicks. Auditioning
  // a cue never blocks an actual game event on the same clock tick.
  now++
  starts.length = 0
  sound.setAmbienceVolume(0)
  assert.equal(sound.preview('nature'),false)
  assert.equal(sound.preview('march'),true)
  assert.equal(sound.preview('march'),false)
  assert.equal(starts.length,1)
  now++
  assert.equal(sound.preview('recruit'),true)
  const fanfare=starts.length-1
  assert.ok(fanfare>1)
  sound.play('recruit')
  assert.equal(starts.length,1+2*fanfare)
  now++
  sound.setAmbienceVolume(.65)
  // Environment playback has no dependency on either of the other faders.
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
  starts.length=0
  assert.equal(sound.preview('march'),false)
  assert.equal(sound.preview('recruit'),false)
  assert.equal(sound.preview('nature'),true)
  assert.equal(starts.length,2)
  const tile=11000
  sound.setLocation({visible:[tile],explored:[tile],self:{era:3},cities:[]} as unknown as View,tile)
  starts.length = 0
  schedule()
  assert.ok(starts.length>0)
  const outdoors=starts.length
  sound.play('battle')
  schedule()
  assert.equal(starts.length,outdoors)
  sound.setLocation()
  now+=40
  schedule()
  assert.equal(starts.length,outdoors)
  sound.setMusicVolume(.45)
  sound.setEffectsVolume(.55)
  starts.length = 0
  now++
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  sound.play('turn')
  assert.equal(sound.preview('nature'),false)
  sound.resume()
  assert.equal(resumed,2)
  schedule()
  assert.equal(starts.length, 0)
  assert.equal(suspended, 1)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(resumed,3)
  now+=40
  const site={civ:'finland',era:5,techs:['flight','mars'],news:[],projects:['orbit','reactor','habitat']}
  const v={me:0,turn:40,self:site,explored:[tile],visible:[tile],units:[],cities:[
    {owner:0,id:1,population:5,tile,buildings:[],building:'colony'}
  ],winner:null} as unknown as View
  sound.prepare(v,undefined,[])
  starts.length=0
  sound.city(v,1)
  assert.ok(starts.length>=4)
  starts.length=0
  sound.city(v,1)
  sound.city(v,7)
  assert.equal(starts.length,0,'rapid city opens and unknown towns remain silent')
  for(const name of ['city','launch','research'] as const) {
    now++
    starts.length=0
    assert.ok(sound.preview(name))
    assert.ok(starts.length>=4 && starts.every(at=>at>=now))
  }
  assert.ok(!faders.has(.252),'launch preview leaves the music volume alone')
  const library=soundLibrary()
  for(const group of library) {
    now++
    starts.length=0
    assert.ok(sound.preview(group.clips[0].sound))
    assert.ok(starts.length)
  }
  sound.setEffectsVolume(0)
  assert.ok(sound.canPreview(library[0].clips[0].sound))
  assert.ok(!sound.canPreview(library[1].clips[0].sound))
  sound.setEffectsVolume(.55)
  now+=10
  starts.length=0
  sound.move({kind:'warrior',tile:tile-1},tile)
  assert.equal(starts.length,2,'a moving formation has both family and material sounds')
  starts.length=0
  sound.prepare({...v,winner:0,self:{...v.self,projects:[...site.projects,'colony']}},v,[])
  sound.play('victory')
  assert.ok(faders.has(.252),'a Mars victory clears space for the launch and landing')
  assert.ok(starts.length>=20 && starts.every(at=>at>=now && at<now+9))
  sound.setLocation()
  sound.setEnabled(false)
  sound.resume()
  assert.equal(resumed,3)
  assert.equal(suspended, 2)
  sound.dispose()
  sound.setEnabled(true)
  assert.equal(created, 1)
  assert.equal(closed, 1)
})
