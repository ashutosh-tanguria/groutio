import { expect, it } from 'vitest'
import { composition } from '../../src/game/media/reel'
import { checkCapacity, mediaLimit } from '../../src/game/media/library'

it('fits, crops and tracks a recorded subject within each output frame', () => {
  expect(composition(540, 960, 960, 540, { crop: 'fit', x: .5, y: .5 }))
    .toMatchObject({ x: 0, y: 328.125, w: 540, h: 303.75 })
  expect(composition(720, 720, 960, 480, { crop: 'center', x: .5, y: .5 }))
    .toEqual({ x: -360, y: 0, w: 1440, h: 720 })
  expect(composition(720, 720, 960, 480, { crop: 'player', x: .5, y: .5 }, { x: .9, y: .5 }).x).toBe(-720)
  expect(composition(960, 540, 540, 960, { crop: 'adjust', x: .5, y: 0 }).y).toBe(0)
})

it('bounds local media by clip count and total bytes', () => {
  expect(() => checkCapacity(mediaLimit.count, 0, 1)).toThrow('full')
  expect(() => checkCapacity(0, mediaLimit.bytes, 1)).toThrow('full')
  expect(() => checkCapacity(0, 0, 0)).toThrow('empty')
  expect(() => checkCapacity(0, 0, 1)).not.toThrow()
})
