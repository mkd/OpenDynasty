// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, options, restore, save, start } from '../src/game/engine.ts'
import { scenarios, type Building, type Command, type Mode, type Priority, type Tech } from '../src/game/rules.ts'

// Each turn, try these orders in sequence, skipping unavailable choices.
type Order = [Command['type'], (Building | Priority | Tech | number)?]

function win(mode: Mode, seed: number, capital: number, plan: Order[]) {
  let game = act(start(seed, mode), { type: 'found', site: capital })
  for (let turn = 0; turn < scenarios[mode].turns && !game.result; turn++) {
    for (const [type, target] of plan) {
      const order = options(game).find(({ command, reason }) =>
        !reason && command.type === type && (target === undefined ||
          ('choice' in command && command.choice === target) ||
          ('site' in command && command.site === target)))
      if (order) game = act(game, order.command)
    }
    if (!game.result) game = act(game, { type: 'end' })
  }
  assert.equal(game.result?.winner, 0, game.result?.reason)
  assert.deepEqual(restore(save(game)), game)
  return game
}

test('Reedhaven can win the Winter Charter by researching Navigation and shipping grain', () => {
  const game = win('winter', 731, 0, [
    ['priority', 'lore'], ['road'], ['learn', 'navigation'], ['ship'],
  ])
  assert.ok(game.nations[0].tech.includes('navigation'))
  assert.ok(game.nations[0].sent >= scenarios.winter.target)
})

test('Highgate can earn the crown through scholarship without shipping grain', () => {
  const game = win('crown', 731, 1, [
    ['priority', 'lore'], ['build', 'library'], ['build', 'market'], ['build', 'yard'],
    ['learn', 'irrigation'], ['learn', 'writing'], ['learn'], ['tower'],
  ])
  assert.equal(game.nations[0].monument, true)
  assert.equal(game.nations[0].sent, 0)
})

test('Highgate can win the crown by taking the rival capital via Stoneford', () => {
  const game = win('crown', 1, 1, [
    ['priority', 'coin'], ['train'], ['build', 'market'], ['attack'], ['explore', 3], ['buy'],
  ])
  assert.equal(game.cities[game.nations[1].capital]?.owner, 0)
  assert.equal(game.cities[3]?.founder, 1)
  assert.equal(game.cities[3]?.owner, 0)
})
