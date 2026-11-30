import { expect, test } from 'vitest'
import { AdaptiveQuality } from '../../src/game/render/quality'

test('adaptive graphics step down on sustained slow frames and recover with hysteresis', () => {
  const quality = new AdaptiveQuality(3, 3, .026)
  quality.sample(1.2)
  for (let i = 0; i < 28; i++) quality.sample(.040)
  expect(quality.tier).toBe(2)
  for (let i = 0; i < 250; i++) quality.sample(1 / 60)
  expect(quality.tier).toBe(2)
  for (let i = 0; i < 105; i++) quality.sample(1 / 60)
  expect(quality.tier).toBe(3)
})

test('the mobile profile treats stable 30 fps as within budget', () => {
  const quality = new AdaptiveQuality(2, 3, .037)
  for (let i = 0; i < 220; i++) quality.sample(1 / 30)
  expect(quality.tier).toBe(2)
})
