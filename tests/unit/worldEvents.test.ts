import { expect, it } from 'vitest'
import { cellAt } from '../../src/game/core/map'
import { worldEvents, worldEventIds } from '../../src/game/core/worldEvents'
import { Simulation, idle, STEP } from '../../src/game/core/simulation'
import { DEFAULT_SANDBOX } from '../../src/game/core/sandbox'

const run = (game: Simulation, seconds: number, command = idle) => {
  for (let tick = 0; tick < Math.ceil(seconds / STEP); tick++) game.step(command)
}

it.each(worldEventIds)('telegraphs, runs and cleans up %s', id => {
  const game = new Simulation(18, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, worldEvent: id })
  expect(game.world.encounter?.initialized).toBe(false)
  expect(game.events[0]).toMatchObject({ kind: 'world', world: id })
  game.step({ ...idle, worldEvent: 'traffic' })
  expect(game.world.encounter?.id).toBe(id)
  run(game, worldEvents[id].warning)
  expect(game.world.encounter?.initialized).toBe(true)
  expect(game.world.encounter!.bodies.length).toBeLessThanOrEqual(6)
  expect(game.world.encounter!.drops.length).toBeLessThanOrEqual(5)
  run(game, worldEvents[id].seconds + .1)
  expect(game.world.encounter).toBeUndefined()
})

it('uses seeded rotation, keeps encounters bounded and gives eligible rivals powers', () => {
  const play = () => {
    const game = new Simulation(51, { seconds: 180, bots: 15, difficulty: 'expert' })
    const schedule: string[] = []
    let active = 0
    for (let tick = 0; tick < 183 / STEP; tick++) {
      game.step(idle)
      for (const event of game.events) if (event.kind === 'world') schedule.push(`${game.time}:${event.world}`)
      active = Math.max(active, game.workers.filter(actor => actor.chaos.active).length)
    }
    expect(game.world.encounter).toBeUndefined()
    expect(game.workers.some(actor => actor.id > 1 && actor.chaos.used.size > 0)).toBe(true)
    expect(active).toBeGreaterThan(1)
    expect(schedule.length).toBeGreaterThanOrEqual(3)
    return schedule
  }
  expect(play()).toEqual(play())
}, 12_000)

it('rewards the first golden repair exactly once', () => {
  const game = new Simulation(18, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, worldEvent: 'golden' })
  run(game, 1.6)
  const { x, z } = game.world.encounter!.target!
  const actor = game.workers[0]
  for (let i = 0; i < 8; i++) game.world.spray(game, Object.assign(actor, {
    aimX: (x - actor.x) / 3, aimZ: (z - actor.z) / 3,
  }))
  expect(actor.worldRepairs).toBe(1)
  expect(game.world.encounter?.target).toBeUndefined()
})

it('telegraphs a boss attack that can be dodged, and rewards a defeat once', () => {
  const game = new Simulation(18, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, worldEvent: 'boss' })
  run(game, 2.6)
  const actor = game.workers[0]
  const boss = game.world.encounter!.bodies[0]
  expect(game.world.encounter?.strike).toBeDefined()
  actor.x -= 3
  run(game, .9)
  expect(actor.bumpedUntil).toBe(0)
  for (let i = 0; i < 4; i++) {
    game.world.impact(game, actor, boss.x, boss.z)
    run(game, .4)
  }
  expect(game.world.encounter?.health).toBe(0)
  expect(actor.bossWins).toBe(1)
  game.world.impact(game, actor, boss.x, boss.z)
  expect(actor.bossWins).toBe(1)
})

it('leaves Classic counts conserved when Reverse Grout restores neutralized cells', () => {
  const game = new Simulation(18, { seconds: 60, bots: 1 })
  run(game, 6)
  const actor = game.workers[0]
  const cell = cellAt(actor.x, actor.z - 2.1)
  game.territory.claim(cell, 2, game.time)
  actor.chaos.offer = ['reverse']
  game.step({ ...idle, power: 0 })
  run(game, 1)
  expect(game.owner[cell]).toBe(0)
  run(game, 5)
  expect(game.owner[cell]).toBe(2)
  expect(game.counts.reduce((sum, value) => sum + value)).toBe(game.claimable)
})

it('pulls props inward and limits their velocity under the black hole', () => {
  const game = new Simulation(18, undefined, DEFAULT_SANDBOX)
  const actor = game.workers[0]
  const x = actor.x + 2
  game.sandbox!.props.push({ kind: 'crate', x, z: actor.z, vx: 0, vz: 0, spin: 0 })
  game.step({ ...idle, power: 'void' })
  run(game, .8)
  expect(game.sandbox!.props[0].x).toBeLessThan(x - .5)
  expect(Math.abs(game.sandbox!.props[0].vx)).toBeLessThanOrEqual(5)
})

it('runs rocket altitude control and lands after expiry', () => {
  const game = new Simulation(18, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, power: 'rocket' })
  run(game, .9, { ...idle, lift: true })
  expect(game.workers[0].y).toBeGreaterThan(2)
  run(game, 8)
  expect(game.workers[0].y).toBe(0)
})

it('allows a worker to escape a moving obstacle that has already reached them', () => {
  const game = new Simulation(2, undefined, DEFAULT_SANDBOX)
  game.step({ ...idle, worldEvent: 'traffic' })
  run(game, 2)
  const actor = game.workers[0]
  const origin = actor.x
  const [body] = game.world.encounter!.bodies
  Object.assign(body, { x: origin, z: actor.z })
  game.world.encounter!.bodies.splice(1)
  expect(game.world.blocks(actor.x, actor.z, actor.radius, game.time)).toBe(true)
  run(game, .3, { ...idle, moveX: 1 })
  expect(actor.x).toBeGreaterThan(origin + 1)
  expect(game.world.blocks(actor.x, actor.z, actor.radius, game.time)).toBe(false)
})
