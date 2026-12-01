import { useText } from './Language'
import { useEffect, useRef, useState } from 'react'
import { canRecord, GameRecorder, mediaFile, type Clip, type Quality } from '../game/media/recorder'
import { downloadCard } from '../game/resultCard'
import type { Mode, Session } from '../game/session'
import type { Moment } from '../game/feedback'

const stopped = { active: false, available: false, seconds: 0, warning: '' }

export default function CapturePanel({ session, mode, open, close, suggestion, onClip }: {
  session: Session; mode: Mode; open: boolean; close: () => void; suggestion?: Moment; onClip: (clip?: Clip) => void
}) {
  const { t, label: local } = useText()
  const [quality, setQuality] = useState<Quality>('light')
  const [rolling, setRolling] = useState(0)
  const [audio, setAudio] = useState(false)
  const [lastClip, setClip] = useState<Clip>()
  const clip = lastClip?.match === session.recordingInfo.match ? lastClip : undefined
  const [state, setState] = useState(stopped)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const savedSegment = useRef<Blob | undefined>(undefined)
  const recorder = useRef<GameRecorder | undefined>(undefined)
  useEffect(() => () => {
    const active = recorder.current
    if (!active) return
    active.cancel()
    session.detachCapture(active)
    recorder.current = undefined
  }, [session])

  function describe(clip: Clip) {
    const range = clip.gameRange
    const moment = range && session.highlightEvents.find(event => event.match === clip.match && event.significance >= 4
      && event.seconds >= range[0] && event.seconds <= range[1] + .1)
    return moment ? { ...clip, caption: moment.caption, highlight: moment.spotlight, highlightScore: moment.score,
      suggestedFraming: moment.framing } : clip
  }

  function storeDraft(clip?: Clip) {
    setClip(clip)
    onClip(clip)
  }

  function start() {
    if (recorder.current) return
    const route = audio ? session.audio.captureOutput() : undefined
    const active = new GameRecorder({ quality, rolling, audio: route?.track, ...session.recordingInfo },
      status => setState(previous => ({ ...status, warning: status.warning ?? previous.warning })), result => {
        session.detachCapture(active)
        recorder.current = undefined
        if (result && result.match === session.recordingInfo.match) storeDraft(describe(result))
      }, () => route?.release())
    if (!session.attachCapture(active)) {
      active.cancel()
      return
    }
    recorder.current = active
    storeDraft(undefined)
    setSaveMessage('')
    setState({ ...stopped, active: true, warning: audio && !route ? 'Game audio unavailable. Recording silent video.' : '' })
    close()
  }

  async function saveLatest() {
    if (saving) return
    setSaving(true)
    try {
      const latest = await recorder.current?.latest()
      if (!latest || latest.match !== session.recordingInfo.match || latest.blob === savedSegment.current) return
      const moment = describe(latest)
      storeDraft(moment)
      const { saveClip } = await import('../game/media/library')
      await saveClip(moment)
      savedSegment.current = latest.blob
      setSaveMessage('Segment saved to gallery.')
    } catch (error) {
      setSaveMessage(error instanceof Error ? `${local(error.message)} ${t('Stop capture to download the segment.')}` : 'Save failed. Stop capture to download the segment.')
    } finally { setSaving(false) }
  }

  return <>
    {state.active && mode === 'game' && <div className="capture-indicator">
      <span role="status">● {local(rolling ? 'Rolling' : 'Recording')} · {local(Math.floor(state.seconds))}{t("s")}</span>
      {state.warning && <small role="status">{local(state.warning)}</small>}
      {saveMessage && <small role="status">{local(saveMessage)}</small>}
      {rolling > 0 && state.available && <button disabled={saving} onClick={() => void saveLatest()}>{t("Save segment")}</button>}
      <button onClick={() => recorder.current?.finish()}>{t("Stop")}</button>
    </div>}
    {suggestion && mode === 'game' && <div className="highlight-toast" role="status">{local(suggestion.caption)} {t("· Highlight detected")}</div>}
    {open && mode === 'game' && <section className="capture-panel" aria-label={t("Recording controls")}>
      <div className="capture-actions"><strong>{t("Game capture")}</strong><button onClick={close} aria-label={t("Close recording controls")}>×</button></div>
      <p>{t("Capture the game canvas. Clips stay on this device until you share them.")}</p>
      {canRecord() ? <>
        <label>{t("Quality")} <select disabled={state.active} value={quality} onChange={event => setQuality(event.target.value as Quality)}>
          <option value="light">{t("Lightweight · up to 480p / 24 FPS")}</option>
          <option value="balanced">{t("Balanced · up to 720p / 30 FPS")}</option>
          <option value="high">{t("High · up to 1080p / 30 FPS")}</option>
        </select></label>
        <label>{t("Capture")} <select disabled={state.active} value={rolling} onChange={event => setRolling(Number(event.target.value))}>
          <option value={0}>{t("Manual · up to 60 seconds")}</option>
          {[10, 15, 30].map(seconds => <option key={seconds} value={seconds}>{t("Rolling ·")} {local(seconds)}{t("s segments")}</option>)}
        </select></label>
        <label><input type="checkbox" disabled={state.active} checked={audio} onChange={event => setAudio(event.target.checked)} /> {t("Include game audio")}</label>
        {rolling > 0 && <p>{t("Save the current or latest completed segment. A new segment starts after each save.")}</p>}
        {state.active ? <button onClick={() => recorder.current?.finish()}>{t("Stop recording")}</button> : <button onClick={start}>{t("Start recording")}</button>}
      </> : <p>{t("This browser doesn’t support game video recording. Highlight suggestions are available.")}</p>}
      {state.warning && <p role="status">{local(state.warning)}</p>}
      {clip && <div className="capture-actions">
        <button onClick={() => downloadCard(mediaFile(clip.blob, `groutio-${clip.mode}`))}>{t("Download clip")}</button>
        <button onClick={() => storeDraft(undefined)}>{t("Discard clip")}</button>
      </div>}
    </section>}
    {!open && mode === 'game' && !state.active && (clip || state.warning) && <div className="capture-indicator">
      {state.warning && <span role="status">{local(state.warning)}</span>}
      {clip && <button onClick={() => downloadCard(mediaFile(clip.blob, `groutio-${clip.mode}`))}>{t("Download clip")}</button>}
    </div>}
  </>
}
