import { canWriteSave } from './localSave'
import { isLocale, preferredLanguage, type Locale } from '../i18n'
import { audioDefaults, type AudioMix } from './audio'
import { decodeTouch, touchDefaults, type TouchSettings } from './input/touchSettings'
import { graphicsQuality, type GraphicsQuality } from './render/quality'

export interface Presentation extends AudioMix {
  language: Locale
  subtitles: Locale | 'auto'
  voicePack: Locale | null
  touch: TouchSettings
  reduced: boolean
  shake: boolean
  graphics: GraphicsQuality
  coaching: boolean
  aura: boolean
  highlights: boolean
  muted: boolean
  zoom: number
}
export const PRESENTATION_KEY = 'grout.presentation'
export const PRESENTATION_VERSION = 1
export const channels = [
  ['volume', 'Master volume'], ['music', 'Music'], ['effects', 'Effects'], ['dialogue', 'Dialogue'], ['ambient', 'Ambient'],
] as const
export function defaultPresentation(): Presentation {
  return { language: preferredLanguage(typeof navigator === 'undefined' ? [] : navigator.languages ?? []), subtitles: 'auto', voicePack: null, touch: { ...touchDefaults }, graphics: 'auto', coaching: true, aura: true, highlights: true, ...audioDefaults, muted: false, zoom: 1,
    reduced: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, shake: true }
}
const bound = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback

export function decodePresentation(raw: unknown): Presentation {
  const defaults = defaultPresentation()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults
  const saved = raw as Record<string, unknown>
  if (saved.version !== undefined && saved.version !== PRESENTATION_VERSION) return defaults
  const mix = { ...audioDefaults }
  for (const [key] of channels) mix[key] = bound(saved[key], mix[key], 0, 1)
  return { ...mix, language: saved.language === undefined ? defaults.language : isLocale(saved.language) ? saved.language : 'en',
    subtitles: isLocale(saved.subtitles) ? saved.subtitles : 'auto', voicePack: isLocale(saved.voicePack) ? saved.voicePack : null, touch: decodeTouch(saved.touch), graphics: graphicsQuality(saved.graphics), coaching: saved.coaching !== false,
    aura: saved.aura !== false, highlights: saved.highlights !== false, reduced: typeof saved.reduced === 'boolean' ? saved.reduced : defaults.reduced, shake: saved.shake !== false,
    muted: saved.muted === true, zoom: bound(saved.zoom, 1, 1 / 1.3, 1 / .8) }
}

export function loadPresentation() {
  try { return decodePresentation(JSON.parse(localStorage.getItem(PRESENTATION_KEY) ?? 'null')) }
  catch { return defaultPresentation() }
}

export function savePresentation(settings: Presentation) {
  try {
    if (!canWriteSave(localStorage.getItem(PRESENTATION_KEY), [undefined, PRESENTATION_VERSION])) return false
    localStorage.setItem(PRESENTATION_KEY, JSON.stringify({ version: PRESENTATION_VERSION, ...settings }))
    return true
  } catch { return false }
}
