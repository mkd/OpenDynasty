// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fieldRate, fieldRecording } from '../src/earth/fieldrecordings.ts'
import { wardSVG } from '../src/earth/wards.ts'

test('the contributor command exports playable PCM and editable paths directly from the game', t => {
  const root = mkdtempSync(join(tmpdir(), 'od-contribution-'))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  const script = fileURLToPath(new URL('../docs/export-examples.mjs', import.meta.url))
  const build = (dir:string) => execFileSync(process.execPath, [script, dir], {cwd:root, stdio:'pipe'})
  build('first run')
  build('second')
  assert.throws(() => build('first run'), /EEXIST/)
  const read = (file:string) => {
    const bytes = readFileSync(join(root, 'first run', file))
    assert.deepEqual(readFileSync(join(root, 'second', file)), bytes)
    return bytes
  }
  assert.equal(read('market.svg').toString(), wardSVG('market'))
  assert.match(read('CREDITS.txt').toString(), /OpenDynasty contributors.*CC BY-SA 4\.0/s)
  const pcm = read('march.wav'), samples = fieldRecording('march', 0)
  assert.equal(pcm.toString('ascii', 0, 4), 'RIFF')
  assert.equal(pcm.readUInt32LE(4), pcm.length - 8)
  assert.equal(pcm.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(pcm.readUInt16LE(20), 1)
  assert.equal(pcm.readUInt16LE(22), 1)
  assert.equal(pcm.readUInt32LE(24), fieldRate)
  assert.equal(pcm.readUInt16LE(34), 16)
  assert.equal(pcm.toString('ascii', 36, 40), 'data')
  assert.equal(pcm.readUInt32LE(40), samples.length * 2)
  assert.equal(pcm.length, 44 + samples.length * 2)
  samples.forEach((sample, i) => assert.equal(pcm.readInt16LE(44 + i*2), Math.round(sample*32767) || 0))
})
