import { describe, expect, it } from 'vitest'
import { cellAt } from '../../src/game/core/map'
import { DEFAULT_SANDBOX, MAX_DEBRIS, MAX_PROPS, type SandboxTool } from '../../src/game/core/sandbox'
import { idle, Simulation } from '../../src/game/core/simulation'

const start = (options = DEFAULT_SANDBOX) => new Simulation(17, undefined, options)
const action = (game: Simulation, tool: SandboxTool, x: number, z: number, turn = 0) => {
  game.step({ ...idle, workshop: { tool, turn, target: { x, z }, use: true, undo: false } })
}
const wait = (game: Simulation, steps = 12) => {
  for (let i = 0; i < steps; i++) game.step(idle)
}
const undo = (game: Simulation) => game.step({ ...idle, workshop: { tool: 'grout', turn: 0, use: false, undo: true } })

describe('Sandbox', () => {
  it('breaks individual house columns, opens collision and rebuilds with grout', () => {
    const game = start()
    const world = game.sandbox!
    const cell = cellAt(13, 16)
    expect(game.passable(cell)).toBe(false)
    action(game, 'wreck', 13.5, 16.5)
    expect(world.pieces[cell]?.strength).toBe(1)
    action(game, 'wreck', 13.5, 16.5)
    expect(world.broken).toBe(1)
    expect(game.passable(cell)).toBe(true)
    expect(game.passable(cellAt(13, 15))).toBe(false)
    expect(world.debris.filter(chunk => chunk.life > 0).length).toBe(13)
    action(game, 'grout', 13.5, 16.5)
    wait(game)
    action(game, 'grout', 13.5, 16.5)
    expect(world.pieces[cell]?.strength).toBe(2)
    expect(game.passable(cell)).toBe(false)
    wait(game, 130)
    expect(world.debris.every(chunk => chunk.life <= 0)).toBe(true)
  })

  it('places and removes a three-cell bridge, restores the assembly by undo, and starts fresh on reset', () => {
    const game = start({ ...DEFAULT_SANDBOX, unlimited: false })
    const world = game.sandbox!
    const player = game.workers[0]
    player.x = 17.5
    player.z = 19.5
    const drain = cellAt(19, 19)
    action(game, 'bridge', 19.5, 19.5)
    expect(world.built).toBe(0)
    action(game, 'bridge', 19.5, 19.5, 1)
    expect(world.built).toBe(1)
    expect(player.supply).toBe(85)
    expect(game.passable(drain)).toBe(true)
    player.x = 19.5
    undo(game)
    expect(world.undoDepth).toBe(1)
    expect(game.passable(drain)).toBe(true)
    player.x = 17.5
    action(game, 'wreck', 18.5, 19.5)
    expect(game.passable(drain)).toBe(false)
    expect(world.pieces[drain + 1]?.strength).toBe(0)
    action(game, 'grout', 18.5, 19.5)
    expect(game.passable(drain)).toBe(true)
    expect(player.supply).toBe(82)
    action(game, 'salvage', 20.5, 19.5)
    expect(game.passable(drain)).toBe(false)
    expect(world.pieces[drain - 1]).toBeUndefined()
    undo(game)
    expect(game.passable(drain)).toBe(true)
    undo(game)
    expect(game.passable(drain)).toBe(false)
    expect(player.supply).toBe(97)
    const reset = start(world.options)
    expect(reset.sandbox!.undoDepth).toBe(0)
    expect(reset.sandbox!.props).toHaveLength(4)
    expect(reset.workers[0].supply).toBe(100)
  })

  it('climbs a ramp, falls off a platform at the configured gravity, and keeps props and debris bounded', () => {
    const game = start()
    const world = game.sandbox!
    const player = game.workers[0]
    player.x = 10.5
    player.z = 19.5
    for (let i = 0; i < 23; i++) game.step({ ...idle, moveX: 1 })
    expect(player.y).toBeCloseTo(.65)
    game.configureWorkshop({ ...DEFAULT_SANDBOX, gravity: 24 })
    for (let i = 0; i < 31; i++) game.step({ ...idle, moveX: 1 })
    expect(player.y).toBe(0)
    expect(player.vy).toBe(0)
    player.x = 12.5
    player.z = 17.5
    action(game, 'wreck', 12.5, 16.5)
    wait(game, 80)
    expect(world.props[0].z).toBeLessThan(16.5)
    expect(world.props[1].z).toBeLessThan(15.5)
    for (let attempt = 0; attempt < 14; attempt++) {
      for (let z = 11; z <= 16; z++) for (let x = 7; x <= 13; x++) action(game, 'barrel', x + .5, z + .5)
    }
    expect(world.props.length).toBe(MAX_PROPS)
    expect(world.debris).toHaveLength(MAX_DEBRIS)
    expect(world.props.every(prop => Number.isFinite(prop.x + prop.z + prop.vx + prop.vz))).toBe(true)
  })

  it('respects finite supply and allows visitors to be toggled without discarding a build', () => {
    const game = start({ ...DEFAULT_SANDBOX, unlimited: false })
    const player = game.workers[0]
    player.supply = 5
    action(game, 'wall', 11.5, 16.5)
    expect(game.sandbox!.built).toBe(0)
    game.configureWorkshop({ ...DEFAULT_SANDBOX, locals: true, rival: true })
    expect(game.workers).toHaveLength(4)
    action(game, 'wall', 11.5, 16.5)
    expect(game.sandbox!.built).toBe(1)
    expect(player.supply).toBe(100)
    game.configureWorkshop(DEFAULT_SANDBOX)
    expect(game.workers).toHaveLength(1)
    expect(game.passable(cellAt(11, 16))).toBe(false)
  })
})
