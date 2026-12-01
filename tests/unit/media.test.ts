import { expect, it } from 'vitest'
import { recordingMime } from '../../src/game/media/recorder'
import { HighlightLog } from '../../src/game/feedback'
import { Simulation } from '../../src/game/core/simulation'

it('selects the first supported MIME with compatible audio or degrades cleanly', () => {
  expect(recordingMime(true, type => type.includes('vp8'))).toBe('video/webm;codecs=vp8,opus')
  expect(recordingMime(false, type => type.includes('avc1'))).toBe('video/mp4;codecs=avc1.42001f')
  expect(recordingMime(true, () => false)).toBeUndefined()
})

it('groups destruction, suppresses repeated highlights, and ranks significant captures higher', () => {
  const game = new Simulation()
  const highlights = new HighlightLog('test', 'brainrot')
  const impact = { kind: 'break', team: 1, x: 10, z: 9 } as const
  expect(highlights.add(game, [impact, impact], 'isometric')).toBeUndefined()
  expect(highlights.add(game, [impact], 'isometric')).toMatchObject({ grouped: 3, significance: 5 })
  game.time = 1
  const capture = { ...impact, kind: 'capture', value: 25 } as const
  expect(highlights.add(game, [capture], 'isometric')).toMatchObject({ match: 'test', significance: 7 })
  expect(highlights.add(game, [capture], 'isometric')).toBeUndefined()
  expect(highlights.moments.map(moment => moment.kind)).toEqual(['capture', 'break'])
})
