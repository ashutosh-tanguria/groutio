import { describe, expect, it } from 'vitest'
import { challengeIds, challenges, challengeSpec, dailyChallenge, type ChallengeId } from '../../src/game/core/challenges'
import { ClassicRival } from '../../src/game/core/rival'
import { cellAt } from '../../src/game/core/map'
import { DEFAULT_SANDBOX, type SandboxTool } from '../../src/game/core/sandbox'
import { Simulation, idle, STEP, type Command } from '../../src/game/core/simulation'

function start(id: ChallengeId) {
  const spec = challengeSpec(id)
  const game = new Simulation(45, spec.bots === undefined ? undefined : {
    bots: spec.bots, seconds: spec.seconds, difficulty: spec.difficulty, events: false, botPowers: false,
  }, spec.bots === undefined ? { ...DEFAULT_SANDBOX, unlimited: false } : undefined, { challenge: id, seed: 45 })
  if (game.classic) advance(game, 3)
  return game
}

function advance(game: Simulation, seconds: number, command = idle) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) game.step(command)
}

function go(game: Simulation, x: number, z: number) {
  const actor = game.workers[0]
  for (let tick = 0; tick < 300 && game.phase !== 'results'; tick++) {
    const dx = x - actor.x
    const dz = z - actor.z
    if (Math.hypot(dx, dz) < .045) break
    game.step({ ...idle, moveX: dx * 7, moveZ: dz * 7, aimX: dx, aimZ: dz })
  }
  if (game.phase !== 'results') expect(Math.hypot(actor.x - x, actor.z - z)).toBeLessThan(.7)
}

function edit(game: Simulation, tool: SandboxTool, x: number, z: number, turn = 0) {
  game.step({ ...idle, workshop: { tool, turn, use: true, undo: false, target: { x, z } } })
}

describe('Challenge runs', () => {
  it.each(challengeIds)('sets rules and resolves the %s timer or an ended survival run', id => {
    const game = start(id)
    const spec = challenges[id]
    expect(game.challenge?.id).toBe(id)
    expect(game.challenge?.result.status).toBe('running')
    expect(game.workers[0].supply).toBe(challengeSpec(id).supply ?? 100)
    if (id === 'survival') game.step({ ...idle, finishChallenge: true })
    else advance(game, spec.seconds + STEP)
    expect(game.phase).toBe('results')
    expect(game.challenge?.result.status).toBe('failed')
    const score = game.challenge?.result.score
    advance(game, 5)
    expect(game.challenge?.result.score).toBe(score)
  })

  it('can get to 99% through two regular trail closures', () => {
    const game = start('turf')
    expect(game.percent(1)).toBeLessThan(80)
    for (const [x, z] of [[17.5, 17.5], [17.5, 20.5], [13.5, 20.5], [16.5, 17.5],
      [17.5, 17.5], [17.5, 14.5], [13.5, 14.5]]) go(game, x, z)
    expect(game.challenge?.result.status).toBe('cleared')
    expect(game.percent(1)).toBe(100)
  })

  it('lets One Drop repair its first pothole from home with starting supply', () => {
    const game = start('drop')
    const player = game.workers[0]
    advance(game, .45, { ...idle, aimX: 1, aimZ: 0, spray: true })
    expect(player.repairs).toBeGreaterThan(0)
    expect(player.supply).toBeGreaterThan(7)
    expect(player.chaos.allowed).toEqual(['nano', 'magnet', 'trowel'])
    for (const [x, z] of [[15.5, 17.5], [15.5, 20.5], [10.5, 20.5], [10.5, 17.5]]) {
      if (game.phase === 'results') break
      go(game, x, z)
    }
    expect(game.challenge?.result.status).toBe('cleared')
  })

  it('clears the boss challenge with ordinary timed spray hits', () => {
    const game = start('boss')
    const command = { ...idle, aimX: 1, aimZ: 0, spray: true,
      workshop: { tool: 'grout' as const, turn: 0, use: false, undo: false } }
    advance(game, 12, command)
    expect(game.challenge?.result).toMatchObject({ status: 'cleared', progress: 8 })
    expect(game.workers[0].bossWins).toBe(1)
  })

  it('clears rising grout using the starter ramp and deck', () => {
    const game = start('floor')
    go(game, 10.5, 19.5)
    go(game, 12.5, 19.5)
    expect(game.workers[0].y).toBeCloseTo(.65)
    advance(game, 36)
    expect(game.challenge?.result).toMatchObject({ status: 'cleared', health: 100 })
  })

  it('crosses a player-built bridge and climbs to the raised parkour marker', () => {
    const game = start('parkour')
    edit(game, 'wall', 18.5, 18.5)
    expect(game.sandbox?.built).toBe(0)
    edit(game, 'bridge', 19.5, 18.5, 1)
    expect(game.sandbox?.built).toBe(1)
    go(game, 20.5, 18.5)
    expect(game.challenge?.result.progress).toBe(1)
    edit(game, 'ramp', 22.5, 18.5, 1)
    edit(game, 'platform', 23.5, 18.5)
    go(game, 23.5, 18.5)
    expect(game.challenge?.result.status).toBe('cleared')
  })

  it('breaks through the prison wall and reaches the exit', () => {
    const game = start('prison')
    edit(game, 'wreck', 10.5, 17.5)
    edit(game, 'wreck', 10.5, 17.5)
    expect(game.sandbox?.broken).toBe(1)
    go(game, 12.5, 17.5)
    go(game, 12.5, 18.5)
    expect(game.challenge?.result.status).toBe('cleared')
  })

  it('moves the Jugaad barrel onto its goal using bounded black hole physics', () => {
    const game = start('jugaad')
    go(game, 17.5, 20.5)
    go(game, 17.5, 19.5)
    game.step({ ...idle, power: 'void' })
    advance(game, 7)
    expect(game.challenge?.result.status).toBe('cleared')
  })

  it('clears Zero Damage by spraying six distinct potholes along open routes', () => {
    const game = start('clean')
    const repair = (aimX: number, aimZ: number) => advance(game, .35, { ...idle, aimX, aimZ, spray: true,
      workshop: { tool: 'grout', turn: 0, use: false, undo: false } })
    repair(1, 0)
    go(game, 9.5, 18.5)
    repair(0, 1)
    go(game, 5.5, 17.5)
    repair(0, -1)
    go(game, 8.5, 14.5)
    repair(0, -1)
    go(game, 10.5, 12.5)
    go(game, 12.5, 9.5)
    repair(0, -1)
    go(game, 12.5, 7.5)
    go(game, 17.5, 7.5)
    repair(0, 1)
    expect(game.challenge?.result.status).toBe('cleared')
    expect(game.sandbox?.broken).toBe(0)
  })

  it('fails Zero Damage immediately when a structure is fully destroyed', () => {
    const game = start('clean')
    edit(game, 'wreck', 13.5, 16.5)
    edit(game, 'wreck', 13.5, 16.5)
    expect(game.challenge?.result.status).toBe('failed')
  })

  it('can finish in the top eight against fifteen Expert rivals using ordinary input commands', () => {
    const game = new Simulation(45, { bots: 15, seconds: 90, difficulty: 'expert', events: true, botPowers: true },
      undefined, { challenge: 'rivals', seed: 45 })
    const driver = new ClassicRival(2, () => .37, 'expert')
    for (let i = 0; i < 94 / STEP && game.phase !== 'results'; i++) {
      const player = game.workers[0]
      game.step(game.phase === 'playing' && !player.respawnAt ? driver.command(game, player) : idle)
    }
    expect(game.challenge?.result.status).toBe('cleared')
    expect(game.challenge?.result.progress).toBeLessThanOrEqual(8)
  })

  it('clears the last stand after banking actual survival time', () => {
    const game = start('survival')
    go(game, 10.5, 19.5)
    go(game, 12.5, 19.5)
    advance(game, 45)
    expect(game.phase).toBe('sandbox')
    game.step({ ...idle, finishChallenge: true })
    expect(game.challenge?.result).toMatchObject({ status: 'cleared' })
  })

  it('clears One Minute Madness as soon as actual actions reach its score goal', () => {
    const game = start('minute')
    advance(game, .55, { ...idle, spray: true, aimX: 1, aimZ: 0 })
    for (const [x, z] of [[16.5, 17.5], [16.5, 20.5], [10.5, 20.5], [10.5, 17.5],
      [6.5, 17.5], [6.5, 20.5], [10.5, 20.5]]) {
      if (game.phase !== 'results') go(game, x, z)
    }
    expect(game.challenge?.result.status).toBe('cleared')
    expect(game.challenge?.result.elapsed).toBeLessThan(60)
  })

  it('clears Protect the Chai by keeping the cart in spray range', () => {
    const game = start('chai')
    advance(game, 42, { ...idle, spray: true, aimX: 2, aimZ: .5,
      workshop: { tool: 'grout', turn: 0, use: false, undo: false } })
    expect(game.challenge?.result.status).toBe('cleared')
  })

  it('discovers a hidden interaction once at its real location outside challenge runs', () => {
    const game = new Simulation(7, undefined, DEFAULT_SANDBOX)
    const command: Command = { ...idle, interact: true }
    game.step(command)
    expect(game.secretsFound.size).toBe(0)
    Object.assign(game.workers[0], { x: 4.5, z: 10.5 })
    game.step(command)
    expect(game.events).toContainEqual(expect.objectContaining({ kind: 'secret', secret: 'goldenTool' }))
    game.step(command)
    expect(game.events).not.toContainEqual(expect.objectContaining({ kind: 'secret' }))
    expect(game.blocked[cellAt(4.5, 10.5)]).toBe(0)
  })

  it('changes the daily seed at UTC midnight and uses a fixed version strategy', () => {
    const late = dailyChallenge(new Date('2026-11-30T23:59:59Z'))
    const shifted = dailyChallenge(new Date('2026-12-01T05:29:59+05:30'))
    const next = dailyChallenge(new Date('2026-12-01T00:00:00Z'))
    expect(late).toEqual(shifted)
    expect(late.day).toBe('2026-11-30')
    expect(next.day).toBe('2026-12-01')
    expect(next.seed).not.toBe(late.seed)
  })
})
