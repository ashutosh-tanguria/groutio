import { describe, expect, it } from 'vitest'
import { Chaos, powerIds, powers } from '../../src/game/core/powers'
import { idle, Simulation, STEP } from '../../src/game/core/simulation'
import { DEFAULT_SANDBOX } from '../../src/game/core/sandbox'
import { cellAt } from '../../src/game/core/map'

function advance(game: Simulation, seconds: number, command = idle) {
  for (let i = 0; i < seconds / STEP; i++) game.step(command)
}

describe('Chaos and signature powers', () => {
  it('caps scoring bursts and rejects repeated actions and stacking', () => {
    const chaos = new Chaos(() => .1)
    expect(chaos.gain(80, 0, 'repair')).toBe(35)
    expect(chaos.gain(10, 1, 'repair')).toBe(0)
    for (let i = 1; i < 32 * 60; i++) {
      chaos.tick()
      if (i % 120 === 0) chaos.gain(18, i * STEP)
    }
    expect(chaos.meter).toBe(100)
    expect(new Set(chaos.offer).size).toBe(3)
    const id = chaos.offer[0]
    expect(chaos.start(id, 32, 2, 2, 1, 0, false)).toBe(true)
    expect(chaos.start(id, 32, 2, 2, 1, 0, true)).toBe(false)
    expect(chaos.gain(20, 33)).toBe(0)
    chaos.stop(40)
    expect(chaos.start(id, 41, 2, 2, 1, 0, true)).toBe(false)
  })

  for (const id of powerIds) it(`${id} activates, expires and clears its collision state`, () => {
    const game = new Simulation(7, undefined, DEFAULT_SANDBOX)
    const player = game.workers[0]
    game.step({ ...idle, power: id })
    expect(player.chaos.active?.id).toBe(id)
    expect(player.chaos.used.has(id)).toBe(true)
    advance(game, powers[id].seconds + .1)
    expect(player.chaos.active).toBeUndefined()
    expect(player.radius).toBe(.31)
    expect(player.chaos.cooldownUntil).toBeGreaterThan(game.time)
  })

  it('rejects growth where an enlarged worker would intersect a wall', () => {
    const game = new Simulation(7, { seconds: 90, bots: 0 })
    advance(game, 3)
    const actor = game.workers[0]
    actor.x = 2.4
    actor.chaos.offer = ['giant']
    game.step({ ...idle, power: 0 })
    expect(actor.chaos.active).toBeUndefined()
    expect(actor.chaos.offer).toEqual(['giant'])
    actor.x = 3.5
    game.step({ ...idle, power: 0 })
    expect(actor.radius).toBe(.69)
  })

  it('telegraphs then converts a bounded directional strip, respecting protection', () => {
    const game = new Simulation(7, { seconds: 90, bots: 1 })
    advance(game, 4)
    const actor = game.workers[0]
    const protectedCell = cellAt(actor.x + 4, actor.z)
    game.territory.claim(protectedCell, 2, game.time, 20)
    actor.chaos.offer = ['wave']
    const before = actor.captured
    game.step({ ...idle, aimX: 1, aimZ: 0, power: 0 })
    advance(game, .6)
    expect(actor.captured).toBe(before)
    advance(game, 1.65)
    expect(actor.captured - before).toBeGreaterThan(4)
    expect(actor.captured - before).toBeLessThanOrEqual(23)
    expect(game.owner[protectedCell]).toBe(2)
    expect(game.owner[cellAt(actor.x - 3, actor.z)]).toBe(0)
  })

  it('accelerates and brakes a loader without leaving a mount after expiry', () => {
    const game = new Simulation(7, undefined, DEFAULT_SANDBOX)
    const actor = game.workers[0]
    const forward = { ...idle, aimX: 1, aimZ: 0, moveX: 1 }
    game.step({ ...forward, power: 'loader' })
    expect(actor.chaos.active?.speed).toBeLessThan(.2)
    advance(game, .45, forward)
    expect(actor.chaos.active?.speed).toBeGreaterThan(2)
    game.step({ ...forward, dash: true })
    advance(game, .35, forward)
    expect(actor.chaos.active?.speed).toBe(0)
  })
})

it('drives the loader through a supported workshop wall with bounded debris', () => {
  const game = new Simulation(7, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, workshop: { tool: 'wall', turn: 0, use: true, undo: false, target: { x: 10.5, z: 15.5 } } })
  expect(game.sandbox?.built).toBe(1)
  game.step({ ...idle, power: 'loader' })
  advance(game, 3, { ...idle, moveZ: -1 })
  expect(game.sandbox?.broken).toBe(1)
  expect(game.workers[0].destroyed).toBe(1)
  expect(game.sandbox!.debris.length).toBeLessThanOrEqual(72)
})

it.each(powerIds)('activates, expires and observes cooldown for %s in the workshop', id => {
  const game = new Simulation(2, undefined, DEFAULT_SANDBOX)
  const player = game.workers[0]
  const command = { ...idle, power: id }
  const radius = player.radius
  game.step(command)
  expect(game.events).toContainEqual(expect.objectContaining({ kind: 'power', power: id }))
  game.step({ ...idle, power: id === 'giant' ? 'wave' : 'giant' })
  expect(player.chaos.active?.id).toBe(id)
  advance(game, powers[id].seconds - .1)
  expect(player.chaos.active?.id).toBe(id)
  advance(game, .2)
  expect(player.chaos.active).toBeUndefined()
  expect(player.radius).toBe(radius)
  game.step(command)
  expect(player.chaos.activations[id]).toBe(1)
})
