import { expect, test } from 'vitest'
import { messages } from '../../src/i18n/messages'
import type { MessageKey } from '../../src/i18n'
import { locales, preferredLanguage, textFor } from '../../src/i18n'
import { decodePresentation } from '../../src/game/presentation'
import { encodeBackup, decodeBackup } from '../../src/game/saveBackup'
import { freshProfile } from '../../src/game/profile'
import { powers } from '../../src/game/core/powers'
import { worldEvents } from '../../src/game/core/worldEvents'
import { challenges } from '../../src/game/core/challenges'
import { restorationTypes } from '../../src/game/core/restoration'
import { achievementNames, cosmetics } from '../../src/game/profile'

test('all translations retain interpolation fields and gameplay descriptors resolve', () => {
  const fields = (s: string) => s.match(/\{\w+\}/g)?.sort() ?? []
  for (const [key, variants] of Object.entries(messages)) for (const copy of variants) {
    expect(copy.trim(), key).not.toBe('')
    expect(fields(copy), key).toEqual(fields(key))
  }
  const descriptors = [...Object.values(powers), ...Object.values(challenges), ...Object.values(restorationTypes),
    ...Object.values(cosmetics), ...Object.values(worldEvents)]
  for (const spec of descriptors) for (const field of ['name', 'objective', 'line', 'hint'] as const) {
    if (field in spec) expect(messages).toHaveProperty(Reflect.get(spec, field))
  }
  for (const pair of Object.values(achievementNames)) for (const key of pair) expect(Object.hasOwn(messages, key)).toBe(true)
})

test('resolves browser preferences, malformed and legacy settings and round-trips independent languages', () => {
  expect(preferredLanguage(['fr', 'hi-IN'])).toBe('hi')
  expect(preferredLanguage(['en-US', 'hi'])).toBe('en')
  expect(preferredLanguage(['hi-Latn-IN'])).toBe('hi-Latn')
  expect(preferredLanguage(['de'])).toBe('en')
  expect(decodePresentation({ language: '__proto__', subtitles: 42 }).language).toBe('en')
  expect(decodePresentation({})).toMatchObject({ subtitles: 'auto', voicePack: null })
  expect(textFor('__proto__').locale).toBe('en')
  expect(textFor('hi').t('missing' as MessageKey)).toBe('missing')
  const presentation = decodePresentation({ language: 'hi', subtitles: 'hi-Latn' })
  expect(decodeBackup(encodeBackup({ profile: freshProfile(), presentation })).presentation).toEqual(presentation)
  for (const locale of locales) {
    const copy = textFor(locale).t('from {name}', { name: 'नूर $&' })
    expect(copy).toContain('नूर $&')
    expect(textFor(locale).t('{count} pts', { count: 123456 })).toContain(new Intl.NumberFormat(locale).format(123456))
  }
})
