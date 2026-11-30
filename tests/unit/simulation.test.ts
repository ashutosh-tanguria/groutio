import { describe, expect, it } from 'vitest'
import { cellAt, cellX, cellZ, CELLS, depots } from '../../src/game/core/map'
import { FixedClock } from '../../src/game/core/clock'
import { Simulation, STEP, idle } from '../../src/game/core/simulation'

describe('Grout Nagar rules', () => {
  it('round-trips cells and rejects invalid coordinates', () => {
    for (let cell = 0; cell < CELLS; cell++) expect(cellAt(cellX(cell), cellZ(cell))).toBe(cell)
    expect(cellAt(-.001, 3)).toBe(-1)
    expect(cellAt(30, 3)).toBe(-1)
    expect(cellAt(NaN, 5)).toBe(-1)
  })

  it('claims and repairs on the same step, refunds grout once and preserves score totals', () => {
    const game = new Simulation()
    const hole = cellAt(12.5, 17.5)
    game.workers[0].supply = 50
    game.step({ ...idle, spray: true, aimX: 1, aimZ: 0 })
    expect(game.damage[hole]).toBe(0)
    expect(game.owner[hole]).toBe(1)
    expect(game.workers[0].repairs).toBe(1)
    expect(game.workers[0].supply).toBeGreaterThan(50)
    const score = game.counts[1]
    for (let i = 0; i < 12; i++) game.step({ ...idle, spray: true, aimX: 1, aimZ: 0 })
    expect(game.counts[1]).toBe(score)
    expect(game.workers[0].repairs).toBe(1)
    for (let team = 0; team <= 2; team++) {
      expect(game.counts[team]).toBe(game.owner.filter((owner, cell) => owner === team && !game.blocked[cell]).length)
    }
  })

  it('handles empty supply and refills to capacity without overflow', () => {
    const game = new Simulation()
    const worker = game.workers[0]
    worker.supply = .5
    game.step({ ...idle, spray: true })
    expect(worker.supply).toBe(.5)
    expect(worker.spraying).toBe(false)
    Object.assign(worker, depots[0])
    for (let i = 0; i < 160; i++) game.step(idle)
    expect(worker.supply).toBe(100)
  })

  it('slides along a solid island and blocks spray through it', () => {
    const game = new Simulation()
    const worker = game.workers[0]
    Object.assign(worker, { x: 14.5, z: 12 })
    for (let i = 0; i < 80; i++) game.step({ ...idle, spray: true, moveZ: -1 })
    expect(worker.z).toBeGreaterThanOrEqual(11.31)
    expect(worker.z).toBeLessThan(11.4)
    expect(game.owner[cellAt(14, 8)]).not.toBe(1)
    game.step({ ...idle, moveX: 1, moveZ: -1 })
    expect(worker.x).toBeGreaterThan(14.5)
  })

  it('enforces dash cooldown while preserving normal movement', () => {
    const game = new Simulation()
    game.step({ ...idle, moveX: 1, dash: true })
    const worker = game.workers[0]
    expect(worker.x - 10.5).toBeCloseTo(14 * STEP)
    expect(game.events.some(event => event.kind === 'dash')).toBe(true)
    for (let i = 0; i < 15; i++) game.step(idle)
    game.step({ ...idle, moveX: 1, dash: true })
    expect(worker.x - worker.prevX).toBeCloseTo(5.2 * STEP)
    expect(game.events.some(event => event.kind === 'dash')).toBe(false)
  })

  it('lets both teams reclaim opposing tiles after the protection window', () => {
    const game = new Simulation()
    Object.assign(game.workers[0], { x: 16.5, z: 7.5 })
    const target = cellAt(19.5, 7.5)
    const spray = { ...idle, spray: true, aimX: 1, aimZ: 0 }
    game.step(spray)
    expect(game.owner[target]).toBe(2)
    for (let i = 0; i < 24; i++) game.step(spray)
    expect(game.owner[target]).toBe(1)
  })

  it('runs a reproducible active rival and resets to the original state', () => {
    const a = new Simulation(17)
    const b = new Simulation(17)
    const original = a.owner.slice()
    for (let i = 0; i < 1800; i++) { a.step(idle); b.step(idle) }
    expect(a.owner).toEqual(b.owner)
    expect(a.workers).toEqual(b.workers)
    expect(a.counts[2]).toBeGreaterThan(25)
    expect(a.workers[1].repairs).toBeGreaterThan(0)
    expect(new Simulation(17).owner).toEqual(original)
  })

  it('caps catch-up steps and discards partial ticks on reset', () => {
    const clock = new FixedClock()
    let steps = 0
    const update = () => { steps++ }
    clock.advance(5, update)
    expect(steps).toBe(5)
    clock.advance(STEP * .75, update)
    clock.reset()
    clock.advance(STEP * .75, update)
    expect(steps).toBe(5)
  })
})
