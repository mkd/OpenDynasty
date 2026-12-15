// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'

// Digests of the publishers' English texts, retrieved 2026-12-15.
// Run from a checkout or an extracted Node, container or Worker source ZIP.
test('the release contains both complete license texts and creative credits', () => {
  const sources = {
    'AGPL-3.0-only.txt': '0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0',
    'CC-BY-SA-4.0.txt': '28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5',
  }
  for (const [file, digest] of Object.entries(sources)) {
    const bytes = readFileSync(new URL('../LICENSES/' + file, import.meta.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, file)
  }
  for (const file of ['LICENSE.md', 'docs/art.md', 'docs/audio.md']) {
    assert.ok(readFileSync(new URL('../' + file, import.meta.url)).length, file)
  }
})
