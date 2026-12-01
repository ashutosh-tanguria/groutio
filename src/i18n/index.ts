import { messages } from './messages'

export const locales = ['en', 'hi', 'hi-Latn'] as const
export type Locale = typeof locales[number]
export type MessageKey = keyof typeof messages
export const isLocale = (value: unknown): value is Locale => locales.some(locale => value === locale)

export function preferredLanguage(languages: readonly string[]): Locale {
  for (const tag of languages) {
    if (/^hi-latn(?:-|$)/i.test(tag)) return 'hi-Latn'
    if (/^hi(?:-|$)/i.test(tag)) return 'hi'
    if (/^en(?:-|$)/i.test(tag)) return 'en'
  }
  return 'en'
}

export function translator(locale: Locale) {
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  function t(key: MessageKey, params: Record<string, string | number> = {}) {
    const row: readonly [string, string, string?] | undefined = Object.hasOwn(messages, key) ? messages[key] : undefined
    const template = (locale === 'hi' ? row?.[0] : locale === 'hi-Latn' ? row?.[1] : undefined) ?? row?.[2] ?? key
    return template.replace(/\{(\w+)\}/g, (token, name: string) => {
      const value = params[name]
      return typeof value === 'number' ? numbers.format(value) : value ?? token
    })
  }
  // Simulation snapshots and saved highlights carry stable source labels.
  function label(value: string | number | undefined) {
    if (typeof value === 'number') return numbers.format(value)
    if (!value) return ''
    const key = value.trim()
    if (Object.hasOwn(messages, key)) return value.replace(key, () => t(key as MessageKey))
    const modes: Record<string, MessageKey> = { asmr: 'Grout ASMR', brainrot: 'Brainrot', daily: 'Daily', challenge: 'Challenge',
      classic: 'Classic', practice: 'Practice', sandbox: 'Sandbox', rookie: 'Rookie', standard: 'Standard', expert: 'Expert' }
    if (Object.hasOwn(modes, key)) return locale === 'en' ? value : t(modes[key])
    const metric = /^(\d+(?:\.\d+)?)(s| tiles| pts|% turf| restored)$/.exec(key)
    if (metric) {
      const units: Record<string, MessageKey> = { s: '{count}s', ' tiles': '{count} tiles', ' pts': '{count} pts', '% turf': '{count}% turf', ' restored': '{count} restored' }
      return t(units[metric[2]], { count: metric[1] })
    }
    return value
  }
  return { locale, t, label }
}

const texts = { en: translator('en'), hi: translator('hi'), 'hi-Latn': translator('hi-Latn') }
export const textFor = (locale: unknown) => texts[isLocale(locale) ? locale : 'en']
