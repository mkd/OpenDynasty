// SPDX-License-Identifier: AGPL-3.0-only
// Build two standalone examples straight from the creative masters. No server,
// audio device, decoder, network or installed packages are needed.
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fieldRate, fieldRecording } from '../src/earth/fieldrecordings.ts'
import { wardSVG } from '../src/earth/wards.ts'

// Mono signed 16-bit PCM, little-endian. Keep the original gain and fades.
function wave(samples, rate) {
  const size = samples.length * 2
  const out = Buffer.alloc(44 + size)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + size, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(rate, 24)
  out.writeUInt32LE(rate * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(size, 40)
  samples.forEach((value, i) => {
    if (!Number.isFinite(value) || Math.abs(value) > 1) throw new RangeError('Invalid sample at ' + i)
    out.writeInt16LE(Math.round(value * 32767), 44 + 2 * i)
  })
  return out
}

const requested = process.argv[2]
const output = requested ? resolve(requested) : mkdtempSync(join(tmpdir(), 'opendynasty-'))
if (requested) mkdirSync(output)
console.log(output)
const files = {
  'market.svg': wardSVG('market'),
  'march.wav': wave(fieldRecording('march', 0), fieldRate),
  'CREDITS.txt': [
    'OpenDynasty contributors, original market illustration and procedural march, take 0.',
    'https://github.com/mkd/OpenDynasty',
    'CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/',
    'Sources in src/earth/wards.ts, fieldrecordings.ts, instruments.ts and movementfx.ts.',
    'Exported to SVG and 16-bit mono PCM with docs/export-examples.mjs.', ''
  ].join('\n')
}
for (const [name, contents] of Object.entries(files)) {
  writeFileSync(join(output, name), contents, { flag: 'wx' })
  console.log(createHash('sha256').update(contents).digest('hex'), name)
}
