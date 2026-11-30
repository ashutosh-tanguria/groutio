import { expect, test } from 'vitest'
import { decodeBackup, encodeBackup, storeBackup } from '../../src/game/saveBackup'
import { freshProfile, PROFILE_KEY } from '../../src/game/profile'
import { decodePresentation, defaultPresentation, PRESENTATION_KEY } from '../../src/game/presentation'

test('round-trips Phase 6 preferences and migrates a Phase 5 save', () => {
  const presentation = decodePresentation({ volume: .4, touch: { leftHanded: true } })
  const backup = { profile: { ...freshProfile(), xp: 110, equipped: 'engineer' as const }, presentation }
  expect(decodeBackup(encodeBackup(backup))).toEqual(backup)

  const legacy = { ...backup.profile, version: 1, points: 250 }
  expect(decodeBackup(JSON.stringify({ format: 'grout-save', version: 1, profile: legacy, presentation: { music: .2 } })))
    .toMatchObject({ profile: { version: 2, xp: 250, equipped: 'engineer' }, presentation: { music: .2, touch: { leftHanded: false } } })
})

test('rejects malformed imports and restores the previous profile if the second write fails', () => {
  expect(() => decodeBackup('{}')).toThrow()
  expect(() => decodeBackup(' '.repeat(131073))).toThrow()
  const values = new Map([[PROFILE_KEY, 'previous']])
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (key === PRESENTATION_KEY) throw new Error('quota')
      values.set(key, value)
    },
    removeItem: key => { values.delete(key) },
  } as Storage
  expect(() => storeBackup({ profile: freshProfile(), presentation: defaultPresentation() }, storage)).toThrow('quota')
  expect(values.get(PROFILE_KEY)).toBe('previous')
})
