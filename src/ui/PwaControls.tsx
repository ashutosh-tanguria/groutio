import { useText } from './Language'
import { useEffect, useState } from 'react'
import type { PwaState } from '../game/pwa/usePwa'

export function PwaControls({ app }: { app: PwaState }) {
  const { t, label: local } = useText()
  const [instructions, setInstructions] = useState(false)
  useEffect(() => { app.refreshStatus() }, []) // Check again when settings open after potential cache eviction.
  if (app.offline === 'unsupported' && !app.canInstall && !app.installed) return null
  return <section className="device-settings" aria-label={t("Install and offline play")}>
    <h3>{t("Install and offline play")}</h3>
    {app.canInstall && <button className="quiet-button" onClick={() =>
      app.manualInstall ? setInstructions(!instructions) : void app.install()}>{t("Install game")}</button>}
    {instructions && app.canInstall && app.manualInstall && <p>{t("In Safari, tap Share, then Add to Home Screen.")}</p>}
    {app.installed && <p>{t("Running in installed mode.")}</p>}
    <p role="status">{local(app.offline === 'ready' ? `${t('Ready for offline play')}${app.pack ? ` · ${(app.pack.bytes / 1024 / 1024).toFixed(1)} MB` : ''}`
      : app.offline === 'preparing' ? 'Preparing offline play…'
      : app.offline === 'incomplete' ? 'Offline files are incomplete. Connect to the internet and retry.' : '')}</p>
    {app.offline === 'incomplete' && <button className="quiet-button" onClick={() => void app.retry()}>{t("Retry offline files")}</button>}
    {app.waiting && <button className="quiet-button" disabled={app.applying} onClick={app.update}>
      {local(app.applying ? 'Updating…' : 'Apply game update')}</button>}
  </section>
}
