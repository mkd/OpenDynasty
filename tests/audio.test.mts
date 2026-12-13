// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape, type Cue } from '../src/earth/audio.ts'
import { hz, record, sampleKey, type Voice } from '../src/earth/instruments.ts'
import { bars, scoreBar } from '../src/earth/music.ts'
import type { View } from '../src/earth/types.ts'

test('all six arrangements play through a full suite in audio-clock order', () => {
  const versions = new Set<number>()
  for (let era = 0; era <= 5; era++) {
    let seconds = 0
    const voices = new Set<Voice>()
    for (let bar = 0; bar < bars; bar++) {
      const {notes, length} = scoreBar(bar, era)
      assert.ok(notes.length > 0)
      let previous = 0
      for (const note of notes) {
        assert.ok(note.at >= previous && note.at < length)
        assert.ok(note.length > 0 && note.length <= length * 1.25)
        assert.ok(note.level > 0 && note.level < 1 && Math.abs(note.pan) <= 1)
        assert.ok(Number.isInteger(note.key) && note.key >= 30 && note.key <= 96)
        voices.add(note.voice)
        previous = note.at
      }
      seconds += length
    }
    assert.ok(voices.has('strings') && voices.has('horn') && voices.has('flute'))
    assert.equal(voices.has('celesta'), era >= 4)
    assert.equal(voices.has('drum'), era < 5)
    assert.ok(seconds >= 300 && seconds <= 330)
    versions.add(seconds)
    assert.equal(scoreBar(bars, era).length, scoreBar(0, era).length)
  }
  assert.equal(versions.size, 6)
})

test('instruments yield tuned, finite and reproducible samples without game randomness', () => {
  assert.equal(hz(69), 440)
  const voices: Voice[] = ['strings', 'horn', 'choir', 'flute', 'harp', 'lute', 'celesta', 'cymbal', 'brush', 'drum']
  for (const voice of voices) {
    const key = sampleKey(voice, 64)
    const { data, root, loop } = record(voice, key)
    assert.ok(Math.abs(root - hz(key)) < .25)
    assert.equal(loop, ['strings', 'horn', 'choir', 'flute'].includes(voice))
    let energy = 0
    for (const sample of data) energy += sample * sample
    assert.ok(energy / data.length > .001 && energy / data.length < .1)
    assert.deepEqual(record(voice, key).data, data)
  }
})

test('audio is opt-in with independent faders, cue throttling, pause and disposal', t => {
  let created = 0, closed = 0, suspended = 0, now = 0
  let schedule = () => {}
  const starts: number[] = []
  const faders = new Map<number, object>()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  class Parameter {
    value = 0
    setValueAtTime(value: number) { assert.ok(Number.isFinite(value)) }
    linearRampToValueAtTime(value: number) { assert.ok(Number.isFinite(value)) }
    setTargetAtTime(value: number) { faders.set(value, this) }
  }
  const node = { connect: (to: object) => to }
  class Context {
    sampleRate = 44100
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
    async suspend() { suspended++ }
    async resume() {}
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
  sound.setMusicVolume(-1)
  sound.setEffectsVolume(0)
  sound.setEra(100)
  sound.play('found')
  assert.equal(created, 0)
  sound.setEnabled(true)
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
  const n = starts.length
  sound.play('select')
  sound.play('select')
  assert.equal(starts.length, n + 1)
  now = 42
  starts.length = 0
  schedule()
  assert.ok(starts.length > 0 && starts.length < 15 && starts.every(at => at >= now))
  const cues: Cue[] = ['join','select','found','move','build','turn','research','victory','battle','capture']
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
  const defense=starts.length
  assert.ok(defense>=3 && starts[0]<now+.1)
  sound.play('defend')
  assert.equal(starts.length,defense)
  sound.play('turn')
  sound.play('research')
  assert.ok(starts.length>defense && starts.slice(defense).every(at=>at>now+.6))
  // Environment playback has no dependency on either of the other faders.
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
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
  schedule()
  assert.equal(starts.length, 0)
  assert.equal(suspended, 1)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  sound.setEnabled(false)
  assert.equal(suspended, 2)
  sound.dispose()
  sound.setEnabled(true)
  assert.equal(created, 1)
  assert.equal(closed, 1)
})
