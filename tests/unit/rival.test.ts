import { expect, it } from 'vitest'
import { RESPAWN_DELAY, SPAWN_SHIELD, STEP } from '../../src/game/core/classic'
import { cellAt } from '../../src/game/core/map'
import { ClassicRival } from '../../src/game/core/rival'
import { difficultyKeys, type Difficulty } from '../../src/game/core/rivalProfiles'
import { Simulation, idle, type Worker } from '../../src/game/core/simulation'

const advance = (game: Simulation, seconds: number) => {
  for (let tick = 0; tick < Math.round(seconds / STEP); tick++) game.step(idle)
}
const play = (difficulty: Difficulty = 'standard', bots = 1, seed = 31, seconds = 60) => {
  const game = new Simulation(seed, { bots, seconds, difficulty })
  advance(game, 3)
  return game
}

const trail = (game: Simulation, worker: Worker, x: number, z: number) => {
  const cell = cellAt(x, z)
  worker.path.push(cell)
  game.territory.markTrail(cell, worker.id)
}

it('assigns distinct rival personalities and uses the same supply, speed and tool rules across difficulty', () => {
  const game = play('standard', 9)
  expect(new Set(game.standings().filter(entry => entry.id > 1).map(entry => entry.personality)).size).toBe(8)
  const [rookie, standard, expert] = difficultyKeys.map(key => play(key))
  expect(expert.standings().find(entry => entry.id === 2)?.personality).toBe('Foreman')
  expect([rookie, standard, expert].map(session => session.workers[1].supply)).toEqual([100, 100, 100])
  expect(new Set(difficultyKeys.map(key => new ClassicRival(2, () => .5, key, true).speed)).size).toBe(1)
})

it('lets tactical rivals line up longer trail cuts while Rookie rivals pass them up', () => {
  const game = play()
  const [player, actor] = game.workers
  game.damage.fill(0)
  Object.assign(actor, { x: 12.5, z: 18.5, shieldUntil: 0 })
  Object.assign(player, { x: 18.5, z: 18.5, shieldUntil: 0 })
  game.territory.claim(cellAt(actor.x, actor.z), actor.id, game.time)
  trail(game, player, 17.5, 18.5)
  expect(new ClassicRival(2, () => .5, 'expert', true).command(game, actor)).toMatchObject({ aimX: 5, spray: true })
  expect(new ClassicRival(2, () => .5, 'rookie').command(game, actor).spray).toBe(false)
  player.shieldUntil = 9
  expect(new ClassicRival(2, () => .5, 'expert', true).command(game, actor).spray).toBe(false)
})

it('prefers a nearby ready bag and routes an exposed rival toward safer owned turf', () => {
  const game = play('standard', 3)
  advance(game, .2)
  const [player, actor] = game.workers
  Object.assign(actor, { x: 6.5, z: 17.5, supply: 20 })
  const supplier = new ClassicRival(5, () => .5)
  expect(supplier.command(game, actor)).toMatchObject({ moveX: -1, moveZ: 0 })
  expect(supplier.intent).toBe('refill')

  Object.assign(actor, { x: 14.5, z: 18.5, supply: 9 })
  Object.assign(player, { x: 12.5, z: 18.5 })
  game.territory.claim(cellAt(13, 18), actor.id, game.time)
  game.territory.claim(cellAt(14, 21), actor.id, game.time)
  trail(game, actor, 14.5, 18.5)
  const attacker = new ClassicRival(2, () => .5, 'expert', true)
  expect(attacker.command(game, actor).moveZ).toBe(1)
  expect(attacker.intent).toBe('recover')
})

it('chooses a safer player respawn, protects the exit and extends grace after a second bot cut', () => {
  const game = play('rookie')
  const [player, bot] = game.workers
  const safe = cellAt(9.5, 22.5)
  expect(game.territory.claim(safe, player.id, game.time)).toBe(true)
  const tickNearBot = () => {
    Object.assign(bot, { x: 10.5, z: 17.5 })
    game.step(idle)
  }
  const exposeNearBot = () => {
    Object.assign(bot, { x: 10.5, z: 17.5 })
    trail(game, player, 10.5, 16.5)
  }
  player.shieldUntil = 0
  exposeNearBot()
  advance(game, .3)
  expect(bot.cuts).toBe(1)
  for (let frame = 0; frame < RESPAWN_DELAY / STEP; frame++) tickNearBot()
  expect(cellAt(player.x, player.z)).toBe(safe)
  expect(player.shieldUntil - game.time).toBeGreaterThan(SPAWN_SHIELD)
  exposeNearBot()
  advance(game, 1)
  expect(bot.cuts).toBe(1)
  for (let frame = 0; frame < 4 / STEP && bot.cuts === 1; frame++) tickNearBot()
  expect(bot.cuts).toBe(2)
  advance(game, RESPAWN_DELAY)
  expect(player.shieldUntil - game.time).toBeCloseTo(5.2)
})

it('gives a crew an owned restart tile after its last turf is taken', () => {
  const game = play()
  for (let cell = 0; cell < game.owner.length; cell++) if (game.owner[cell] === 1) game.territory.claim(cell, 2, game.time)
  game.step(idle)
  expect(game.workers[0].respawnAt).toBeGreaterThan(game.time)
  advance(game, RESPAWN_DELAY)
  expect(game.counts[1]).toBeGreaterThan(0)
  expect(game.owner[cellAt(game.workers[0].x, game.workers[0].z)]).toBe(1)
})

it('finishes seeded 15-bot matches at every difficulty with valid resources and active territory competition', () => {
  for (const difficulty of difficultyKeys) for (const seed of [17, 90210]) {
    const game = play(difficulty, 15, seed, 90)
    const started = performance.now()
    let cuts = 0
    for (let frame = 0; frame < 90 / STEP; frame++) {
      game.step(idle)
      cuts += game.events.filter(event => event.kind === 'cut' && event.other).length
    }
    expect(game.phase).toBe('results')
    expect(game.counts.reduce((sum, tiles) => sum + tiles, 0)).toBe(game.claimable)
    expect(game.workers.every(actor => Number.isFinite(actor.supply) && actor.supply >= 0 && actor.supply <= 140)).toBe(true)
    expect(game.workers.filter(actor => actor.captured > 10).length).toBeGreaterThan(6)
    if (process.env.GROUT_BALANCE) console.info(difficulty, seed, {
      winner: game.standings()[0].cells, turf: game.claimable - game.counts[0], cuts,
      player: game.counts[1], runtimeMs: Math.round(performance.now() - started),
    })
  }
}, 10_000)

it('runs repeatable player loops against five rivals without repeated instant knockouts', () => {
  const legs = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
  const totals = { rookie: 0, standard: 0, expert: 0 }
  for (const difficulty of difficultyKeys) for (const seed of [17, 90210]) {
    const game = play(difficulty, 5, seed)
    const player = game.workers[0]
    let previousCut = -Infinity
    let cuts = 0
    let captures = 0
    for (let tick = 0; tick < 60 / STEP; tick++) {
      const leg = Math.floor((tick % 420) / 44)
      const [moveX, moveZ] = legs[leg] ?? [0, 0]
      game.step({ ...idle, moveX, moveZ, aimX: moveX, aimZ: moveZ, spray: leg === 4 })
      for (const event of game.events) {
        if (event.team !== player.id) continue
        if (event.kind === 'capture') captures += event.value ?? 0
        if (event.kind !== 'cut' || !event.other) continue
        expect(game.time - previousCut).toBeGreaterThanOrEqual(RESPAWN_DELAY + SPAWN_SHIELD - STEP)
        previousCut = game.time
        cuts++
      }
    }
    expect(game.phase).toBe('results')
    if (difficulty !== 'expert') expect(captures).toBeGreaterThan(0)
    totals[difficulty] += cuts
    if (process.env.GROUT_BALANCE) console.info(difficulty, seed, { captures, cuts, rank: game.standings().find(entry => entry.id === 1)?.rank })
  }
  expect(totals.expert).toBeGreaterThan(totals.standard)
  expect(totals.standard).toBeGreaterThan(totals.rookie)
})
