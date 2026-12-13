// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, income, options, restore, save, start } from '../src/game/engine.ts'
import { rivalOrder } from '../src/game/rival.ts'
import { scenarios, sites, type Command, type Game, type Mode } from '../src/game/rules.ts'

const end = { type: 'end' } as const

function found(site = 0, mode: Mode = 'winter') {
  return act(start(731, mode), { type: 'found', site })
}

function roundTrip(game: Game) {
  const data = JSON.parse(JSON.stringify(save(game)))
  assert.deepEqual(data, { version: 1, mode: game.mode, seed: game.seed, commands: game.commands })
  const resumed = restore(data)
  assert.deepEqual(resumed, game)
  return resumed
}

test('only the two capital sites are legal openings, each leaving two orders', () => {
  const initial = start(731)
  const before = structuredClone(initial)
  assert.throws(() => act(initial, end))
  assert.throws(() => act(initial, { type: 'found', site: 2 }))
  for (const site of [0, 1]) {
    const game = act(initial, { type: 'found', site })
    assert.equal(game.cities[site]?.owner, 0)
    assert.equal(game.cities[1 - site]?.owner, 1)
    assert.equal(game.nations[0].orders, 2)
    assert.throws(() => act(game, { type: 'found', site: 1 - site }))
    assert.throws(() => act(game, { type: 'priority', site: 1 - site, choice: 'lore' }))
    assert.throws(() => act(game, { type: 'ship' }))
    assert.throws(() => act(game, { type: 'tower' }))
  }
  assert.deepEqual(initial, before)
})

test('scouting reveals a site once and free priority changes still work after two orders', () => {
  let game = found()
  const scouts = options(game).filter(o => o.command.type === 'explore' && !o.reason)
  assert.ok(scouts.length >= 3)
  for (const { command } of scouts.slice(0, 2)) {
    assert.ok(command.type === 'explore')
    assert.throws(() => act(game, { type: 'settle', site: command.site }))
    game = act(game, command)
    assert.ok(game.nations[0].known.includes(command.site))
    assert.throws(() => act(game, command))
  }
  assert.equal(game.nations[0].orders, 0)
  assert.throws(() => act(game, scouts[2].command))
  const previous = structuredClone(game)
  const choice = game.cities[0]?.priority === 'lore' ? 'grain' : 'lore'
  const changed = act(game, { type: 'priority', site: 0, choice })
  assert.deepEqual(game, previous)
  assert.equal(changed.nations[0].orders, 0)
  assert.ok(income(changed)[choice] > income(game)[choice])
  const next = act(changed, end)
  assert.equal(next.nations[0].orders, 2)
  assert.equal(next.cities[0]?.priority, choice)
  assert.doesNotThrow(() => act(next, scouts[2].command))
})

test('interleaved priority changes preserve only final choices and replay the identical chronicle', () => {
  const scouted = act(found(), { type: 'explore', site: 3 })
  const settled = act(scouted, { type: 'settle', site: 3 })
  let game = settled
  for (const choice of ['wood', 'coin', 'lore'] as const) {
    for (const site of [0, 3]) game = act(game, { type: 'priority', site, choice })
  }
  game = act(game, { type: 'priority', site: 0, choice: settled.cities[0]!.priority })
  const expected = act(settled, { type: 'priority', site: 3, choice: 'lore' })
  assert.deepEqual(roundTrip(game), expected)
  assert.deepEqual(act(game, end), act(expected, end))
})

test('reloading in the middle of an order sequence never runs an extra rival turn', () => {
  for (const mode of ['winter', 'crown'] as const) {
    for (const site of [0, 1]) {
      let game = found(site, mode)
      const commands: Command[] = [{ type: 'road' }, end, { type: 'ship' }, end]
      for (const command of commands) {
        const resumed = roundTrip(game)
        const previous = structuredClone(game)
        const next = act(game, command)
        assert.deepEqual(game, previous)
        assert.deepEqual(act(resumed, command), next)
        assert.deepEqual(next.commands, [...previous.commands, command])
        game = next
        if (command.type === 'ship') {
          assert.ok(game.nations[0].sent > 0)
          assert.equal(game.nations[0].orders, 1)
          assert.throws(() => act(game, command))
        }
      }
      roundTrip(game)
    }
  }
})

test('save imports validate the header and every command including the last one', () => {
  const valid = save(found())
  for (const invalid of [
    null, {}, { ...valid, version: 2 }, { ...valid, mode: 'other' },
    { ...valid, seed: 1.5 }, { ...valid, commands: 'end' },
  ]) assert.throws(() => restore(invalid))
  for (const invalid of [
    null, { type: 'win' }, { type: 'explore', site: '4' }, { type: 'explore', site: sites.length },
    { type: 'priority', site: 0, choice: 'guard' }, { type: 'build', site: 1, choice: 'mill' },
    { type: 'learn', choice: 'banking' }, { type: 'ship' }, { type: 'road', free: true },
  ]) assert.throws(() => restore({ ...valid, commands: [...valid.commands, invalid] }))
})

test('a rival village in the fog does not change player options until scouted', () => {
  const game = found(0, 'crown')
  const scout = options(game).find(o => o.command.type === 'explore')?.command
  assert.ok(scout?.type === 'explore')
  const occupied = structuredClone(game)
  occupied.cities[scout.site] = structuredClone(game.cities[1])
  assert.deepEqual(options(occupied), options(game))
  assert.throws(() => act(occupied, { type: 'attack', site: scout.site }))
  const revealed = act(occupied, scout)
  assert.ok(options(revealed).some(o => o.command.type === 'attack' && o.command.site === scout.site))
})

test('the rival cannot react to a settlement it has not yet scouted', () => {
  const empty = act(found(0, 'crown'), { type: 'explore', site: 3 })
  const settled = act(empty, { type: 'settle', site: 3 })
  assert.ok(!settled.nations[1].known.includes(3))
  assert.ok(rivalOrder(empty))
  assert.deepEqual(rivalOrder(settled), rivalOrder(empty))
})

test('the public chronicle omits rival settlements outside known territory, including on reload', () => {
  let game = found(0, 'crown')
  while (!game.result && game.turn < scenarios.crown.turns) game = act(game, end)
  const hidden = sites.filter((_, i) => game.cities[i]?.owner === 1 && !game.nations[0].known.includes(i))
  assert.ok(hidden.length > 0, 'the rival must have settled at least one hidden site in this run')
  const resumed = roundTrip(game)
  for (const site of hidden) {
    assert.ok(!resumed.log.some(entry => entry.text.includes(site.name)), site.name)
  }
})

test('the council awards a trade win only after resolving the rival turn', () => {
  for (const mode of ['winter', 'crown'] as const) {
    const game = act(found(0, mode), { type: 'road' })
    game.nations[0].sent = scenarios[mode].target - 1
    const shipped = act(game, { type: 'ship' })
    assert.equal(shipped.result, null)
    const final = act(shipped, end)
    assert.equal(final.result?.winner, 0)
  }
})

test('a campaign below target still ends on the final turn', () => {
  for (const mode of ['winter', 'crown'] as const) {
    // Isolate the deadline from early rival victories in normal play.
    const game = found(1, mode)
    game.turn = scenarios[mode].turns
    const final = act(game, end)
    assert.ok(final.nations.every(n => n.sent < scenarios[mode].target))
    assert.ok(final.result)
  }
})

test('idle campaigns end by their scenario deadline, and a finished save cannot advance', () => {
  for (const mode of ['winter', 'crown'] as const) {
    let game = found(0, mode)
    const limit = scenarios[mode].turns
    for (let turn = 1; turn <= limit && !game.result; turn++) {
      assert.equal(game.turn, turn)
      game = act(game, end)
    }
    assert.ok(game.result)
    assert.equal(game.result.winner, 1)
    assert.deepEqual(options(game), [])
    const resumed = roundTrip(game)
    assert.throws(() => act(resumed, end))
    assert.throws(() => restore({ ...save(resumed), commands: [...resumed.commands, end] }))
  }
})
