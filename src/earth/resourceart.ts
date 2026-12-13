// SPDX-License-Identifier: AGPL-3.0-only
import { artPath,resourceIndex } from './atlas.ts'
import type { ResourceId } from './resources.ts'

export function resourceArt(id:ResourceId):string {
  const i=resourceIndex(id)
  return `<span style="background:url('${artPath('resources')}') ${i%3*50}% ${Math.floor(i/3)*50}% / 300% 300% no-repeat"></span>`
}
