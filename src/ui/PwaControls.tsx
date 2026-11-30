import { useEffect, useState } from 'react'
import type { PwaState } from '../game/pwa/usePwa'

export function PwaControls({ app }: { app: PwaState }) {
  const [instructions, setInstructions] = useState(false)
  useEffect(() => { app.refreshStatus() }, []) // Check again when settings open after potential cache eviction.
  if (app.offline === 'unsupported' && !app.canInstall && !app.installed) return null
  return <section className="device-settings" aria-label="Install and offline play">
    <h3>Install and offline play</h3>
    {app.canInstall && <button className="quiet-button" onClick={() =>
      app.manualInstall ? setInstructions(!instructions) : void app.install()}>Install game</button>}
    {instructions && app.canInstall && app.manualInstall && <p>In Safari, tap Share, then Add to Home Screen.</p>}
    {app.installed && <p>Running in installed mode.</p>}
    <p role="status">{app.offline === 'ready' ? `Ready for offline play${app.pack ? ` · ${(app.pack.bytes / 1024 / 1024).toFixed(1)} MB` : ''}`
      : app.offline === 'preparing' ? 'Preparing offline play…'
      : app.offline === 'incomplete' ? 'Offline files are incomplete. Connect to the internet and retry.' : ''}</p>
    {app.offline === 'incomplete' && <button className="quiet-button" onClick={() => void app.retry()}>Retry offline files</button>}
    {app.waiting && <button className="quiet-button" disabled={app.applying} onClick={app.update}>
      {app.applying ? 'Updating…' : 'Apply game update'}</button>}
  </section>
}
