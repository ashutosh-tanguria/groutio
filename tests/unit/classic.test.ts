import { describe, expect, it } from 'vitest'
import { COMBO_WINDOW, RESPAWN_DELAY, SPAWN_SHIELD, STEP } from '../../src/game/core/classic'
import { CELLS, cellAt, cellX, cellZ } from '../../src/game/core/map'
import { Simulation, idle, type Command } from '../../src/game/core/simulation'
import { Territory } from '../../src/game/core/territory'

const advance = (game: Simulation, seconds: number, command = idle) => {
  for (let tick = 0; tick < Math.round(seconds / STEP); tick++) game.step(command)
}

function play(bots = 0, seconds = 30, seed = 93103) {
  const game = new Simulation(seed, { bots, seconds })
  advance(game, 3)
  return game
}

function moveTo(game: Simulation, x: number, z: number) {
  const player = game.workers[0]
  for (let step = 0; Math.hypot(x - player.x, z - player.z) > .09 && step < 100; step++) {
    const dx = x - player.x
    const dz = z - player.z
    const length = Math.hypot(dx, dz)
    game.step({ ...idle, moveX: dx / length, moveZ: dz / length })
  }
  expect(player.x).toBeCloseTo(x, 0)
  expect(player.z).toBeCloseTo(z, 0)
}

const line = (terrain: Territory, x: number, z: number, dx: number, dz: number, length: number, id = 1) => {
  for (let i = 0; i < length; i++) terrain.claim(cellAt(x + dx * i, z + dz * i), id, 0)
}

describe('Classic territory', () => {
  it('claims the trail plus newly enclosed enemy and neutral land, excluding an older island', () => {
    const turf = new Territory(2)
    line(turf, 9, 12, 1, 0, 5)
    line(turf, 18, 15, 1, 0, 3)
    line(turf, 18, 17, 1, 0, 3)
    line(turf, 18, 16, 0, 0, 1)
    line(turf, 20, 16, 0, 0, 1)
    const existing = cellAt(19, 16)
    const stolen = cellAt(11, 14)
    turf.claim(stolen, 2, 0)
    const path = [[9, 13], [9, 14], [9, 15], [10, 15], [11, 15], [12, 15], [13, 15], [13, 14], [13, 13]]
      .map(([x, z]) => cellAt(x, z))
    path.forEach(cell => turf.markTrail(cell, 1))
    const claim = turf.closeLoop(1, path)
    expect(claim.size).toBe(15)
    expect(claim.has(stolen)).toBe(true)
    expect(claim.has(existing)).toBe(false)
    expect(turf.owner[stolen]).toBe(2)
    expect(turf.owner[existing]).toBe(0)
  })

  it('leaves land open under diagonal gaps, disconnected banks and exterior walls', () => {
    const turf = new Territory(1)
    line(turf, 2, 12, 1, 0, 2)
    line(turf, 2, 15, 1, 0, 2)
    const path = [cellAt(3, 13), cellAt(3, 14)]
    path.forEach(cell => turf.markTrail(cell, 1))
    expect([...turf.closeLoop(1, path)]).toEqual(path)
    // Same component can enclose an island, but island tiles themselves never score.
    line(turf, 2, 5, 1, 0, 8)
    const around = [
      ...Array.from({ length: 5 }, (_, i) => cellAt(2, 6 + i)),
      ...Array.from({ length: 7 }, (_, i) => cellAt(3 + i, 10)),
      ...Array.from({ length: 4 }, (_, i) => cellAt(9, 9 - i)),
    ]
    around.forEach(cell => turf.markTrail(cell, 1))
    const enclosed = turf.closeLoop(1, around)
    expect(enclosed.has(cellAt(8, 7))).toBe(true)
    expect(enclosed.has(cellAt(4, 7))).toBe(false)
  })

  it('connects movement trails, awards supply and upgrade progress, and expires the combo', () => {
    const game = play()
    const actor = game.workers[0]
    moveTo(game, 14.5, 17.5)
    moveTo(game, 14.5, 20.5)
    moveTo(game, 10.5, 20.5)
    expect(game.counts[1]).toBe(5)
    expect(actor.path.length).toBeGreaterThan(8)
    expect(game.territory.trail[cellAt(13, 17)]).toBe(1)
    moveTo(game, 10.5, 17.5)
    expect(actor.path).toHaveLength(0)
    expect(game.territory.trail.some(Boolean)).toBe(false)
    expect(game.counts[1]).toBeGreaterThan(18)
    expect(actor.captured).toBe(game.counts[1] - 5)
    expect(actor.repairs).toBe(1)
    expect(actor.xp).toBeGreaterThanOrEqual(15)
    expect(actor.combo).toBe(1)
    moveTo(game, 14.5, 20.5)
    moveTo(game, 17.5, 20.5)
    moveTo(game, 17.5, 17.5)
    moveTo(game, 14.5, 17.5)
    expect(actor.combo).toBe(2)
    expect(actor.tier).toBeGreaterThan(0)
    expect(actor.supply).toBeGreaterThanOrEqual(80)
    advance(game, COMBO_WINDOW + STEP)
    expect(actor.combo).toBe(0)
    expect(actor.bestCombo).toBe(2)
  })

  it('uses fresh pressure to take rival land and lets defenders clear it by crossing', () => {
    const game = play(1)
    const [actor, defender] = game.workers
    defender.respawnAt = 99
    const tile = cellAt(12, 17)
    game.damage[tile] = 0
    game.territory.claim(tile, 2, game.time, .1)
    const spray = { ...idle, spray: true, aimX: 1, aimZ: 0 }
    game.step(spray)
    expect(game.territory.pressure[tile]).toBe(0)
    advance(game, .12, spray)
    expect(game.territory.pressure[tile]).toBe(1)
    expect(game.owner[tile]).toBe(2)
    advance(game, .9)
    expect(game.territory.pressure[tile]).toBe(0)
    advance(game, .10, spray)
    expect(game.territory.pressure[tile]).toBe(1)
    advance(game, .30, spray)
    expect(game.owner[tile]).toBe(1)
    expect(game.territory.pressure[tile]).toBe(0)
    expect(game.counts[2]).toBe(5)
    game.territory.pressureTile(cellAt(11, 17), 2, game.time)
    moveTo(game, 11.5, 17.5)
    expect(game.territory.pressure[cellAt(11, 17)]).toBe(0)
    expect(actor.path).toHaveLength(0)
  })

  it('lets spray cut an exposed rival, clears its entire trail, preserves turf and respawns with a shield', () => {
    const game = play(1)
    const [attacker, victim] = game.workers
    const coords = [[13, 17], [13, 18], [13, 19]]
    const home = game.counts[2]
    for (const [x, z] of coords) {
      const cell = cellAt(x, z)
      victim.path.push(cell)
      game.territory.markTrail(cell, 2)
    }
    victim.shieldUntil = 100
    const spray = { ...idle, spray: true, aimX: 1, aimZ: 0 }
    game.step(spray)
    expect(victim.path).toHaveLength(3)
    victim.shieldUntil = 0
    victim.supply = 60
    advance(game, .10, spray)
    expect(victim.path).toHaveLength(0)
    expect(attacker.cuts).toBe(1)
    expect(victim.supply).toBe(42)
    expect(game.territory.trail.includes(2)).toBe(false)
    expect(game.counts[2]).toBe(home)
    expect(victim.respawnAt).toBeGreaterThan(game.time)
    advance(game, RESPAWN_DELAY)
    expect(victim.respawnAt).toBe(0)
    expect(victim.shieldUntil - game.time).toBeCloseTo(SPAWN_SHIELD, 1)
    expect(game.owner[cellAt(victim.x, victim.z)]).toBe(2)
  })

  it('cuts trails on foot and drops an unaffordable exposed trail without awarding the rival', () => {
    const game = play(1)
    const [player, rival] = game.workers
    const rivalTrail = cellAt(11, 17)
    rival.shieldUntil = 0
    rival.path.push(rivalTrail)
    game.territory.markTrail(rivalTrail, 2)
    moveTo(game, 11.5, 17.5)
    expect(rival.respawnAt).toBeGreaterThan(game.time)
    moveTo(game, 12.5, 17.5)
    player.supply = .1
    advance(game, .25, { ...idle, moveX: 1 })
    expect(player.respawnAt).toBeGreaterThan(game.time)
    expect(player.path).toHaveLength(0)
    expect(player.supply).toBe(24)
    expect(rival.cuts).toBe(0)
  })

  it('breaks barricade collision on dash and restores it for one repair reward per barricade', () => {
    const game = play()
    const player = game.workers[0]
    const tile = cellAt(7, 15)
    Object.assign(player, { x: 7.5, z: 16.7 })
    advance(game, .16, { ...idle, moveZ: -1, dash: true })
    expect(game.props[tile]).toBe(2)
    expect(game.passable(tile)).toBe(true)
    Object.assign(player, { x: 7.5, z: 18.2 })
    game.step({ ...idle, aimX: 0, aimZ: -1, spray: true })
    expect(game.props[tile]).toBe(1)
    expect(game.passable(tile)).toBe(false)
    expect(player.repairs).toBe(1)
    advance(game, 1.5)
    player.z = 16.7
    advance(game, .16, { ...idle, moveZ: -1, dash: true })
    player.z = 18.2
    game.step({ ...idle, aimX: 0, aimZ: -1, spray: true })
    expect(game.props[tile]).toBe(1)
    expect(player.repairs).toBe(1)
  })
})

describe('Classic rounds', () => {
  it('holds still during countdown, finishes once, holds final score and resets from a fresh round', () => {
    const game = new Simulation(17, { seconds: 1, bots: 0 })
    const input: Command = { ...idle, moveX: 1, dash: true, spray: true }
    advance(game, 2, input)
    expect(game.countdown).toBe(1)
    expect(game.remaining).toBe(1)
    expect(game.workers[0].x).toBe(10.5)
    expect(game.time).toBe(0)
    advance(game, 1, input)
    expect(game.phase).toBe('playing')
    expect(game.events.map(event => event.kind)).toEqual(['start'])
    advance(game, 1, input)
    expect(game.phase).toBe('results')
    expect(game.remaining).toBe(0)
    expect(game.events.filter(event => event.kind === 'finish')).toHaveLength(1)
    const final = game.standings()
    advance(game, 2, input)
    expect(game.standings()).toEqual(final)
    expect(game.time).toBe(1)
    expect(game.events).toHaveLength(0)
    expect(game.territory.trail.some(Boolean)).toBe(false)
    expect(new Simulation(17, { seconds: 1, bots: 0 }).phase).toBe('countdown')
  })

  it('ranks by exact tiles, repairs, time achieved and then crew order', () => {
    const game = play(3)
    const [you, bunty, guddu, pinky] = game.workers
    for (const actor of game.workers) actor.respawnAt = 99
    game.territory.claim(cellAt(13, 19), 4, game.time)
    game.step(idle)
    bunty.repairs = guddu.repairs = 1
    bunty.reachedAt = 40
    guddu.reachedAt = 30
    expect(game.standings().map(entry => entry.id)).toEqual([pinky.id, guddu.id, bunty.id, you.id])
    expect(game.standings()[0]).toMatchObject({ rank: 1, cells: 6, percent: 600 / game.claimable })
    guddu.reachedAt = 40
    expect(game.standings().map(entry => entry.id)).toEqual([pinky.id, bunty.id, guddu.id, you.id])
  })

  it.each([17, 90210])('runs a deterministic full-size match with active rivals and conserved ownership on seed %i', seed => {
    const games = [play(15, 90, seed), play(15, 90, seed)]
    for (const game of games) advance(game, 90)
    const [a, b] = games
    expect(a.phase).toBe('results')
    expect(a.workers).toEqual(b.workers)
    expect(a.owner).toEqual(b.owner)
    expect(a.workers.filter(actor => actor.captured > 10).length).toBeGreaterThan(6)
    expect(a.workers.some(actor => actor.cuts > 0)).toBe(true)
    for (let id = 0; id < a.counts.length; id++) {
      let cells = 0
      for (let cell = 0; cell < CELLS; cell++) {
        if (!a.blocked[cell] && a.owner[cell] === id) cells++
      }
      expect(a.counts[id]).toBe(cells)
    }
    expect(a.counts.reduce((sum, value) => sum + value, 0)).toBe(a.claimable)
    expect(a.workers.every(actor => actor.supply >= 0 && Number.isFinite(cellX(cellAt(actor.x, actor.z)))
      && Number.isFinite(cellZ(cellAt(actor.x, actor.z))) && a.passable(cellAt(actor.x, actor.z)))).toBe(true)
  })
})
