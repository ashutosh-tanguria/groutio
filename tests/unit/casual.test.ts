import { expect, it } from 'vitest'
import { BRAINROT_SECONDS } from '../../src/game/core/brainrot'
import { DEFAULT_SANDBOX } from '../../src/game/core/sandbox'
import { Simulation, idle, STEP, type Command } from '../../src/game/core/simulation'
import { restorationTypes } from '../../src/game/core/restoration'
import { auraCaption, highlight } from '../../src/game/feedback'
import { decodeProfile, freshProfile, recordRun, type RunRecord } from '../../src/game/profile'

const grout = { tool: 'grout', turn: 0, use: false, undo: false } as const
const spray = { ...idle, spray: true, workshop: grout }
const advances = (game: Simulation, seconds: number, command: Command = idle) => {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) game.step(command)
}
const start = (seed: number, mode: 'brainrot' | 'asmr') =>
  new Simulation(seed, undefined, { ...DEFAULT_SANDBOX, unlimited: mode === 'asmr' }, undefined, mode)

it('runs a seeded 90-second Brainrot schedule and clears its only encounter and its active power', () => {
  const trace = (seed: number) => {
    const game = start(seed, 'brainrot')
    const events: string[] = []
    for (let i = 0; i < BRAINROT_SECONDS / STEP; i++) {
      game.step({ ...spray, power: 0 })
      for (const event of game.events) {
        if (event.kind === 'world' || event.kind === 'power') events.push(`${event.world ?? event.power}:${game.time}`)
      }
      expect((game.world.encounter?.bodies.length ?? 0)).toBeLessThanOrEqual(6)
    }
    expect(game.phase).toBe('results')
    expect(game.remaining).toBe(0)
    expect(game.world.encounter).toBeUndefined()
    expect(game.workers[0].chaos.active).toBeUndefined()
    expect(game.workers[0].chaos.offer).toEqual([])
    expect(game.brainrot?.points).toBeGreaterThan(50)
    advances(game, 2)
    expect(game.time).toBe(BRAINROT_SECONDS)
    return events
  }
  const one = trace(76)
  expect(one.length).toBeGreaterThan(4)
  expect(one).toEqual(trace(76))
  expect(one).not.toEqual(trace(193))
})

it('repairs the heart by aiming and grants points, an NPC reaction and a highlight only once', () => {
  const game = start(67, 'brainrot')
  const heart = game.restoration!.sites[0]
  advances(game, .45, { ...spray, aimX: -1, aimZ: 0 })
  expect(heart.strokes).toHaveLength(0)
  const actions: string[] = []
  for (let i = 0; i < 50; i++) {
    game.step(spray)
    for (const event of game.events) {
      if (event.kind === 'transform') {
        expect(auraCaption(game, event)).toBe('CERTIFIED MISTRI')
        expect(highlight(game, event)).toMatchObject({ spotlight: 'object-transformation', restoration: 'heart', mode: 'brainrot' })
      }
      actions.push(event.kind)
    }
  }
  expect(heart.strokes).toHaveLength(restorationTypes.heart.hits)
  expect(actions.filter(kind => kind === 'transform')).toHaveLength(1)
  expect(actions).toContain('reaction')
  expect(game.brainrot?.points).toBe(50)
  expect(game.brainrot?.variety).toBe(1)
})

it('keeps ASMR untimed and isolated from encounters, power commands and workshop edits', () => {
  const game = start(11, 'asmr')
  expect(game.workers).toHaveLength(1)
  const mosaic = game.restoration!.sites[0]
  advances(game, .48, { ...spray, restoration: { color: 'rose' }, power: 'wave', worldEvent: 'stampede' })
  const first = mosaic.strokes.length
  expect(first).toBeGreaterThan(0)
  expect(first).toBeLessThan(restorationTypes.mosaic.hits)
  expect(mosaic.strokes).toEqual(Array(first).fill('rose'))
  advances(game, 2, { ...spray, restoration: { color: 'indigo' } })
  expect(mosaic.finishedAt).toBeGreaterThan(0)
  expect(mosaic.strokes.slice(first)).toEqual(Array(restorationTypes.mosaic.hits - first).fill('indigo'))
  expect(game.restoration?.complete).toBe(1)
  expect(game.restoration?.featured.id).toBe('wall')
  advances(game, 120, idle)
  expect(game.phase).toBe('sandbox')
  expect(game.world.encounter).toBeUndefined()
  expect(game.workers[0].chaos.active).toBeUndefined()
  expect(game.sandbox?.pieces.filter(Boolean)).toHaveLength(0)
  game.step({ ...idle, restoration: { finish: true } })
  expect(game.phase).toBe('results')
  expect(start(11, 'asmr').restoration?.complete).toBe(0)
})

it('rejects out-of-range repair and respects the actual workshop wall between spray and the target', () => {
  const game = start(11, 'asmr')
  const exhibit = game.restoration!.sites[0]
  const player = game.workers[0]
  advances(game, 2, { ...spray, workshop: { ...grout, target: { x: 17, z: 17 } } })
  expect(exhibit.strokes).toHaveLength(0)
  game.sandbox!.coursePiece(16 * 30 + 10, 'wall')
  advances(game, 2, spray)
  expect(exhibit.strokes).toHaveLength(0)
  expect(player.repairs).toBe(0)
})

it('stores casual records separately without awarding Classic progression', () => {
  const previous = freshProfile()
  const result = recordRun(previous, { finished: true, casual: { mode: 'brainrot', score: 97 } } as RunRecord)
  expect(result.record).toBe('New Brainrot best')
  expect(result.profile.stats).toEqual(previous.stats)
  expect(result.profile.xp).toBe(0)
  expect(decodeProfile(JSON.stringify(result.profile)).casual.brainrot).toBe(97)
  expect(decodeProfile(JSON.stringify({ version: 2 })).casual.asmr).toBe(0)
})

it('restores all six ASMR projects with their individual hit targets', () => {
  const game = start(11, 'asmr')
  const restoration = game.restoration!
  const actor = game.workers[0]
  expect(restoration.sites.map(site => site.id)).toEqual(['mosaic', 'wall', 'pothole', 'chai', 'heart', 'moon'])
  for (const site of restoration.sites) {
    actor.x = site.x
    actor.z = site.z + 1
    actor.aimX = 0
    actor.aimZ = -1
    const target = { x: site.x, z: site.z }
    for (let hit = 0; hit < restorationTypes[site.id].hits; hit++) {
      expect(restoration.spray(actor, 1, target, () => true)).toBe(site)
    }
    expect(restoration.spray(actor, 2, target, () => true)).toBeUndefined()
  }
  expect(restoration.complete).toBe(6)
})
