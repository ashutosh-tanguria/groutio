import { useText } from './Language'
import { useEffect, useRef, useState } from 'react'
import { deleteClip, listClips, mediaLimit, renameClip, saveClip, type SavedClip } from '../game/media/library'
import { canRecord, mediaFile, type Clip } from '../game/media/recorder'
import { aspectSizes, drawReel, exportReel, type Aspect, type Crop, type ReelOptions } from '../game/media/reel'
import { downloadCard } from '../game/resultCard'

function useClipUrl(clip?: Clip) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!clip) { setUrl(''); return }
    const url = URL.createObjectURL(clip.blob)
    setUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [clip])
  return url
}

function ReelEditor({ clip, notify }: { clip: Clip; notify: (message: string) => void }) {
  const { t, label: local } = useText()
  const url = useClipUrl(clip)
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const task = useRef<AbortController | undefined>(undefined)
  const [options, setOptions] = useState<ReelOptions>({
    aspect: 'portrait', crop: clip.suggestedFraming === 'player' && clip.framing?.length ? 'player' : 'fit', x: .5, y: .5, caption: local(clip.caption), brand: true, audio: clip.audio,
  })
  const [progress, setProgress] = useState<number>()
  const [file, setFile] = useState<File>()
  const [playing, setPlaying] = useState(false)
  const [width, height] = aspectSizes[options.aspect]
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => {
    const source = video.current
    const ctx = canvas.current?.getContext('2d', { alpha: false })
    if (!source || !ctx) return
    let frame = 0
    const paint = () => drawReel(ctx, source, options, clip)
    const render = () => {
      paint()
      frame = requestAnimationFrame(render)
    }
    source.addEventListener('loadeddata', paint)
    paint()
    if (playing) render()
    return () => {
      cancelAnimationFrame(frame)
      source.removeEventListener('loadeddata', paint)
    }
  }, [clip, options, playing, url])

  function update(next: Partial<ReelOptions>) {
    setOptions(previous => ({ ...previous, ...next }))
    setFile(undefined)
  }

  async function start() {
    if (task.current) return
    video.current?.pause()
    const job = new AbortController()
    task.current = job
    setProgress(0)
    setFile(undefined)
    notify('')
    try {
      const blob = await exportReel(clip, options, setProgress, job.signal)
      setFile(mediaFile(blob, `groutio-${options.aspect}-reel`))
      notify('Reel ready to download.')
    } catch (error) {
      notify(job.signal.aborted ? 'Export cancelled.' : error instanceof Error ? error.message : 'Video export failed.')
    } finally {
      task.current = undefined
      setProgress(undefined)
    }
  }

  const sharing = !!file && typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] })
  return <div className="reel-layout">
    <div className="reel-preview">
      <video ref={video} src={url || undefined} preload="auto" playsInline muted={!options.audio}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onError={() => notify('This clip could not be played.')} />
      <canvas ref={canvas} width={width} height={height} aria-label={t("Reel export preview")} />
      <button disabled={!url || progress !== undefined} onClick={() => {
        if (playing) video.current?.pause()
        else void video.current?.play().catch(() => notify('This clip could not be played.'))
      }}>{local(playing ? 'Pause preview' : 'Play preview')}</button>
    </div>
    <div className="reel-options">
      <fieldset disabled={progress !== undefined}>
        <label>{t("Format")} <select value={options.aspect} onChange={event => update({ aspect: event.target.value as Aspect })}>
          <option value="portrait">{t("9:16 Vertical")}</option><option value="landscape">{t("16:9 Landscape")}</option><option value="square">{t("1:1 Square")}</option>
        </select></label>
        <label>{t("Framing")} <select value={options.crop} onChange={event => update({ crop: event.target.value as Crop })}>
          <option value="fit">{t("Fit full scene")}</option><option value="center">{t("Center crop")}</option>
          {!!clip.framing?.length && <option value="player">{t("Follow the recorded player")}</option>}
          <option value="adjust">{t("Manual crop")}</option>
        </select></label>
        {options.crop === 'adjust' && <>
          <label>{t("Horizontal position")} <input type="range" min="0" max="1" step=".01" value={options.x}
            onChange={event => update({ x: Number(event.target.value) })} /></label>
          <label>{t("Vertical position")} <input type="range" min="0" max="1" step=".01" value={options.y}
            onChange={event => update({ y: Number(event.target.value) })} /></label>
        </>}
        <label>{t("Caption")} <textarea value={options.caption} maxLength={120} rows={2} onChange={event => update({ caption: event.target.value })} /></label>
        <label><input type="checkbox" checked={options.brand} onChange={event => update({ brand: event.target.checked })} /> {t("GROUT.IO watermark")}</label>
        {clip.audio && <label><input type="checkbox" checked={options.audio} onChange={event => update({ audio: event.target.checked })} /> {t("Keep game audio")}</label>}
      </fieldset>
      {progress === undefined ? <button className="quiet-button" disabled={!canRecord()} onClick={() => void start()}>{t("Export reel")}</button> : <>
        <progress aria-label={t("Reel export progress")} value={progress} max={1} />
        <button onClick={() => task.current?.abort()}>{t("Cancel export")}</button>
      </>}
      {file && <>
        <button className="quiet-button" onClick={() => downloadCard(file)}>{t("Download")} {local(file.name.endsWith('.mp4') ? 'MP4' : 'WebM')}</button>
        {sharing && <button className="quiet-button" onClick={() => void navigator.share({ files: [file] }).catch(error => {
          if (error?.name !== 'AbortError') notify('File sharing failed. Download the video to share manually.')
        })}>{t("Share video")}</button>}
        {file.name.endsWith('.webm') && <small>{t("Some social apps require MP4. Download this WebM for compatible apps.")}</small>}
      </>}
      {options.caption.trim() && <button className="quiet-button" onClick={() => void (navigator.clipboard?.writeText(options.caption) ?? Promise.reject(new Error('Clipboard unavailable')))
        .then(() => notify('Caption copied.')).catch(() => notify('Select the caption to copy it manually.'))}>{t("Copy caption")}</button>}
    </div>
  </div>
}

export default function MediaGallery({ draft, close }: { draft?: Clip; close: () => void }) {
  const { t, label: local } = useText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<SavedClip[]>([])
  const [damaged, setDamaged] = useState<string[]>([])
  const [selected, setSelected] = useState<Clip | undefined>(draft)
  const [savedId, setSavedId] = useState('')
  const [renaming, setRenaming] = useState('')
  const [confirm, setConfirm] = useState('')
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const url = useClipUrl(editing ? undefined : selected)
  const bytes = rows.reduce((sum, clip) => sum + clip.blob.size, 0)
  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    return () => modal?.close()
  }, [])
  async function refresh() {
    const contents = await listClips()
    setRows(contents.clips)
    setDamaged(contents.damaged)
  }
  useEffect(() => { void refresh().catch(() => setMessage('Local gallery storage is unavailable. Downloads are still available.')) }, [])

  function show(clip?: Clip, id = '') {
    setSelected(clip)
    setSavedId(id)
    setRenaming((clip as Partial<SavedClip> | undefined)?.title ?? '')
    setConfirm('')
    setEditing(false)
    setMessage('')
  }

  async function change(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      await refresh()
      setMessage(success)
    } catch (error) {
      setMessage(error instanceof DOMException && error.name === 'QuotaExceededError' ? 'Browser storage is full. Download or delete a clip.'
        : error instanceof Error ? error.message : 'Gallery storage is unavailable.')
    } finally { setBusy(false) }
  }

  return <dialog ref={dialog} className="media-gallery" aria-labelledby="gallery-title" onCancel={event => { event.preventDefault(); close() }}>
    <header><h2 id="gallery-title">{local(editing ? 'Reel Creator' : 'Highlight gallery')}</h2><button className="quiet-button" onClick={close}>{t("Close")}</button></header>
    {editing && selected ? <>
      <button className="quiet-button" onClick={() => setEditing(false)}>{t("Back to gallery")}</button>
      <ReelEditor clip={selected} notify={setMessage} />
    </> : <>
      <p>{local(rows.length)} / {local(mediaLimit.count)} {t("clips ·")} {local((bytes / 1024 ** 2).toFixed(1))} / {local(mediaLimit.bytes / 1024 ** 2)} {t("MB. Saved in this browser.")}</p>
      <div className="gallery-list">
        {draft && draft !== selected && <button onClick={() => show(draft)}>{t("Latest recording")}</button>}
        {rows.map(row => <button key={row.id} aria-pressed={savedId === row.id} onClick={() => show(row, row.id)}>{row.title}</button>)}
        {damaged.length > 0 && <button disabled={busy} onClick={() => void change(() => Promise.all(damaged.map(deleteClip)), 'Unreadable entries removed.')}>{t("Remove unreadable entries")}</button>}
      </div>
      {!selected ? <p>{t("Record a game and save the clip here to watch it again.")}</p> : <>
        <video key={url} src={url || undefined} controls playsInline preload="metadata" onError={() => setMessage('This recording could not be played.')}/>
        <p>{local(selected.mode)} · {local(selected.seconds.toFixed(1))}{t("s ·")} {local(selected.width)} × {local(selected.height)} · {local(selected.audio ? 'Game audio' : 'Silent')}
          {selected.highlight && ' · ' + local(selected.highlight.replaceAll('-', ' '))}</p>
        {selected.match && <small>{t("Session")} {selected.match.slice(0, 8)}</small>}
        {selected.caption && <p>{local(selected.caption)}</p>}
        <div className="gallery-list">
          {!savedId && <button disabled={busy} onClick={() => void change(async () => {
            const saved = await saveClip(selected)
            show(saved, saved.id)
          }, 'Saved locally.')}>{t("Save clip locally")}</button>}
          <button onClick={() => downloadCard(mediaFile(selected.blob, `groutio-${selected.mode}`))}>{t("Download clip")}</button>
          <button disabled={!canRecord()} onClick={() => { setMessage(''); setEditing(true) }}>{t("Open Reel Creator")}</button>
          {savedId && <button disabled={busy} onClick={() => {
            if (confirm !== savedId) { setConfirm(savedId); return }
            void change(async () => { await deleteClip(savedId); show(draft) }, 'Clip deleted.')
          }}>{local(confirm === savedId ? 'Confirm delete' : 'Delete clip')}</button>}
        </div>
        {savedId && <form className="gallery-list" onSubmit={event => {
          event.preventDefault()
          void change(() => renameClip(savedId, renaming), 'Clip renamed.')
        }}>
          <label>{t("Clip name")} <input maxLength={60} value={renaming} onChange={event => setRenaming(event.target.value)} /></label>
          <button disabled={busy || !renaming.trim()}>{t("Rename")}</button>
        </form>}
      </>}
    </>}
    {message && <p role="status">{local(message)}</p>}
  </dialog>
}
