import { createContext, useContext } from 'react'
import { locales, textFor, type Locale } from '../i18n'
import type { Presentation } from '../game/presentation'

export const LanguageContext = createContext<Locale>('en')
export const useText = () => textFor(useContext(LanguageContext))
const names = { en: 'English', hi: 'हिन्दी', 'hi-Latn': 'Hinglish' }

export function LanguagePicker({ settings, update, subtitles = false }: {
  settings: Presentation; update: (settings: Presentation) => void; subtitles?: boolean
}) {
  const { t } = textFor(settings.language)
  return <label className="language-picker">{t(subtitles ? 'Subtitle language' : 'Language')}
    <select value={subtitles ? settings.subtitles : settings.language} onChange={event => {
      const value = event.target.value as Locale | 'auto'
      if (subtitles) update({ ...settings, subtitles: value })
      else if (value !== 'auto') update({ ...settings, language: value })
    }}>
      {subtitles && <option value="auto">{t('Same as interface')}</option>}
      {locales.map(locale => <option key={locale} value={locale} lang={locale}>{names[locale]}</option>)}
    </select>
  </label>
}
