import { useEffect, useRef, useState } from 'react'
import { canRecord, GameRecorder, mediaFile, type Clip, type Quality } from '../game/media/recorder'
import { downloadCard } from '../game/resultCard'
import type { Mode, Session } from '../game/session'
import type { Moment } from '../game/feedback'

const stopped = { active: false, available: false, seconds: 0, warning: '' }

export default function CapturePanel({ session, mode, open, close, suggestion }: {
  session: Session; mode: Mode; open: boolean; close: () => void; suggestion?: Moment
}) {
  const [quality, setQuality] = useState<Quality>('light')
  const [rolling, setRolling] = useState(0)
  const [audio, setAudio] = useState(false)
  const [clip, setClip] = useState<Clip>()
  const [state, setState] = useState(stopped)
  const [saving, setSaving] = useState(false)
  const recorder = useRef<GameRecorder | undefined>(undefined)
  useEffect(() => () => {
    const active = recorder.current
    if (!active) return
    active.cancel()
    session.detachCapture(active)
    recorder.current = undefined
  }, [session])

  function start() {
    if (recorder.current) return
    const route = audio ? session.audio.captureOutput() : undefined
    const active = new GameRecorder({ quality, rolling, audio: route?.track, ...session.recordingInfo },
      status => setState(previous => ({ ...status, warning: status.warning ?? previous.warning })), result => {
        session.detachCapture(active)
        recorder.current = undefined
        if (result) setClip(result)
      }, () => route?.release())
    if (!session.attachCapture(active)) {
      active.cancel()
      return
    }
    recorder.current = active
    setClip(undefined)
    setState({ ...stopped, active: true, warning: audio && !route ? 'Game audio unavailable. Recording silent video.' : '' })
    close()
  }

  async function saveLatest() {
    if (saving) return
    setSaving(true)
    try {
      const latest = await recorder.current?.latest()
      if (latest) {
        setClip(latest)
        downloadCard(mediaFile(latest.blob, `groutio-${latest.mode}`))
      }
    } finally { setSaving(false) }
  }

  return <>
    {state.active && mode === 'game' && <div className="capture-indicator">
      <span role="status">● {rolling ? 'Rolling' : 'Recording'} · {Math.floor(state.seconds)}s</span>
      {state.warning && <small>{state.warning}</small>}
      {rolling > 0 && state.available && <button disabled={saving} onClick={() => void saveLatest()}>Save segment</button>}
      <button onClick={() => recorder.current?.finish()}>Stop</button>
    </div>}
    {suggestion && mode === 'game' && <div className="highlight-toast" role="status">{suggestion.caption} · Highlight detected</div>}
    {open && mode === 'game' && <section className="capture-panel" aria-label="Recording controls">
      <div className="capture-actions"><strong>Game capture</strong><button onClick={close} aria-label="Close recording controls">×</button></div>
      <p>Capture the game canvas. Clips stay on this device until you share them.</p>
      {canRecord() ? <>
        <label>Quality <select disabled={state.active} value={quality} onChange={event => setQuality(event.target.value as Quality)}>
          <option value="light">Lightweight · up to 480p / 24 FPS</option>
          <option value="balanced">Balanced · up to 720p / 30 FPS</option>
          <option value="high">High · up to 1080p / 30 FPS</option>
        </select></label>
        <label>Capture <select disabled={state.active} value={rolling} onChange={event => setRolling(Number(event.target.value))}>
          <option value={0}>Manual · up to 60 seconds</option>
          {[10, 15, 30].map(seconds => <option key={seconds} value={seconds}>Rolling · {seconds}s segments</option>)}
        </select></label>
        <label><input type="checkbox" disabled={state.active} checked={audio} onChange={event => setAudio(event.target.checked)} /> Include game audio</label>
        {rolling > 0 && <p>Save the current or latest completed segment. A new segment starts after each save.</p>}
        {state.active ? <button onClick={() => recorder.current?.finish()}>Stop recording</button> : <button onClick={start}>Start recording</button>}
      </> : <p>This browser doesn’t support game video recording. Highlight suggestions are available.</p>}
      {state.warning && <p role="status">{state.warning}</p>}
      {clip && <div className="capture-actions">
        <button onClick={() => downloadCard(mediaFile(clip.blob, `groutio-${clip.mode}`))}>Download clip</button>
        <button onClick={() => setClip(undefined)}>Discard clip</button>
      </div>}
    </section>}
    {!open && mode === 'game' && !state.active && (clip || state.warning) && <div className="capture-indicator">
      {state.warning && <span role="status">{state.warning}</span>}
      {clip && <button onClick={() => downloadCard(mediaFile(clip.blob, `groutio-${clip.mode}`))}>Download clip</button>}
    </div>}
  </>
}
