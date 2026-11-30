import { expect, test } from 'vitest'
import { Restoration } from '../../src/game/core/restoration'
import { Simulation } from '../../src/game/core/simulation'
import { decodeTouch, stickMagnitude, touchDefaults } from '../../src/game/input/touchSettings'

test('validates touch preferences and preserves a configurable neutral position', () => {
  expect(decodeTouch({ sensitivity: 99, deadZone: NaN, leftHanded: 'yes', stickSize: 1 }))
    .toEqual({ ...touchDefaults, sensitivity: 1.6, stickSize: 72 })
  expect(stickMagnitude(.08, touchDefaults)).toBe(0)
  expect(stickMagnitude(.7, { ...touchDefaults, sensitivity: 1.6 })).toBe(1)
})

test('casual assist tolerates modest aim error and preserves precise explicit aim and obstruction', () => {
  const projects = new Restoration('asmr')
  const site = projects.featured
  const actor = { ...new Simulation().workers[0], x: site.x + 1, z: site.z + 2.5, aimX: 0, aimZ: -1 }
  expect(projects.spray(actor, 1, undefined, () => true)).toBeUndefined()
  expect(projects.spray(actor, 1, undefined, () => false, 1)).toBeUndefined()
  expect(projects.spray(actor, 1, site, () => true, 1)).toBeUndefined()
  expect(projects.spray(actor, 1, undefined, () => true, 1)).toBe(site)
})
