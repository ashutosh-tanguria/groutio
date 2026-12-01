import { useText } from './Language'
import { useRef, useState } from 'react'
import { decodeBackup, encodeBackup, MAX_BACKUP_BYTES, storeBackup, type Backup } from '../game/saveBackup'

export function SaveBackupControls({ current, apply }: { current: Backup; apply: (save: Backup) => void }) {
  const { t, label: local } = useText()
  const [pending, setPending] = useState<Backup>()
  const [status, setStatus] = useState('')
  const file = useRef<HTMLInputElement>(null)
  return <section className="device-settings" aria-label={t("Save backup")}>
    <h3>{t("Save backup")}</h3>
    <button className="quiet-button" onClick={() => {
      const link = document.createElement('a')
      const url = URL.createObjectURL(new Blob([encodeBackup(current)], { type: 'application/json' }))
      link.href = url
      link.download = 'grout-save.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }}>{t("Export save")}</button>
    <button className="quiet-button" onClick={() => file.current?.click()}>{t("Import save")}</button>
    <input ref={file} type="file" hidden accept=".json,application/json" onChange={async event => {
      const selected = event.target.files?.[0]
      event.target.value = ''
      if (!selected) return
      setPending(undefined)
      setStatus('')
      try {
        if (selected.size > MAX_BACKUP_BYTES) throw new Error('Backup is too large')
        setPending(decodeBackup(await selected.text()))
      } catch { setStatus('This file is not a supported GROUT.IO backup.') }
    }} />
    {pending && <>
      <p>{t("Replace progress and settings on this browser with {name}’s backup?", { name: pending.profile.name })}</p>
      <button className="quiet-button" onClick={() => {
        try {
          storeBackup(pending)
          apply(pending)
          setPending(undefined)
          setStatus('Save restored.')
        } catch { setStatus('Could not restore the save. Check that local storage is available.') }
      }}>{t("Replace local save")}</button>
      <button className="quiet-button" onClick={() => setPending(undefined)}>{t("Cancel import")}</button>
    </>}
    {status && <p role="status">{local(status)}</p>}
  </section>
}
