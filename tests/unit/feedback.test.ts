import { expect, it } from 'vitest'
import { Simulation, idle } from '../../src/game/core/simulation'
import { highlight, progressCoach, SubtitleGate } from '../../src/game/feedback'

it('lets urgent subtitles interrupt while throttling low-priority or repeated lines', () => {
  const gate = new SubtitleGate()
  expect(gate.accept('Pothole fixed', 1, 0)).toBe(true)
  expect(gate.accept('Pothole fixed', 1, .4)).toBe(false)
  expect(gate.accept('Trail lost', 4, .5)).toBe(true)
  expect(gate.accept('Collecting grout', 1, .55)).toBe(false)
  expect(gate.accept('Trail lost', 5, .6)).toBe(false)
  expect(gate.accept('Pothole fixed', 1, 3)).toBe(true)
})

it('advances coaching on real movement and records contextual player setbacks', () => {
  const game = new Simulation()
  expect(progressCoach(game, 0)).toBe(0)
  game.step({ ...idle, moveX: 1 })
  expect(progressCoach(game, 0)).toBe(1)
  expect(highlight(game, { kind: 'cut', team: 1, other: 2, x: 10, z: 20 }))
    .toMatchObject({ spotlight: 'player-trail-lost', seconds: game.time })
  expect(highlight(game, { kind: 'cut', team: 2, other: 1, x: 10, z: 20 })?.spotlight).toBe('trail-cut')
  expect(highlight(game, { kind: 'paint', team: 1, x: 10, z: 20 })).toBeUndefined()
})
