// SPDX-License-Identifier: AGPL-3.0-only
import { act, start } from './engine.ts'
import type { Game } from './rules.ts'

// A frame ends after the rival's last move. Never use the final campaign's sight
// to draw earlier turns. The last frame also includes any uncommitted orders.
export function frames(game:Game) {
  let state=start(game.seed,game.mode)
  const snapshots:Game[]=[]
  for (const command of game.commands) {
    state=act(state,command)
    if (command.type==='end') snapshots.push(state)
  }
  if (state.commands.at(-1)?.type!=='end') snapshots.push(state)
  return snapshots
}
