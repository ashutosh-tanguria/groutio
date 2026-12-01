import { channels, defaultPresentation, type Presentation } from '../game/presentation'
import { graphicsPresets, graphicsQuality } from '../game/render/quality'
import { useEffect, useState } from 'react'
import { challenges, challengeSpec, type ChallengeResult } from '../game/core/challenges'
import { powers } from '../game/core/powers'
import { achievementNames } from '../game/profile'
import type { Score } from '../game/session'

export type Hub = 'challenges' | 'daily' | 'cosmetics' | 'stats' | 'settings'
export function PresentationControls({ value, update }: { value: Presentation; update: (settings: Presentation) => void }) {
  return <><fieldset className="presentation-settings">
    <legend>Presentation</legend>
    <label>Graphics <select value={value.graphics} onChange={event => update({ ...value, graphics: graphicsQuality(event.target.value) })}>
      {Object.entries(graphicsPresets).map(([key, preset]) => <option key={key} value={key}>{preset.title}</option>)}
    </select></label>
    {channels.map(([key, label]) => <label key={key}>{label} <input type="range" min="0" max="1" step=".05" value={value[key]}
      onChange={event => update({ ...value, [key]: Number(event.target.value) })} /></label>)}
    <label><input type="checkbox" checked={value.reduced} onChange={event => update({ ...value, reduced: event.target.checked })} /> Reduced motion</label>
    <label><input type="checkbox" checked={value.coaching} onChange={event => update({ ...value, coaching: event.target.checked })} /> Classic play tips</label>
    <label><input type="checkbox" checked={value.aura} onChange={event => update({ ...value, aura: event.target.checked })} /> Aura captions</label>
    <label><input type="checkbox" checked={value.highlights} onChange={event => update({ ...value, highlights: event.target.checked })} /> Highlight suggestions</label>
    <label><input type="checkbox" checked={value.shake} onChange={event => update({ ...value, shake: event.target.checked })} /> Screen shake</label>
  </fieldset>
    <details className="mobile-settings">
      <summary>Touch controls</summary>
      <fieldset className="presentation-settings" aria-label="Touch controls">
        <label>Joystick position <select value={value.touch.floating ? 'floating' : 'fixed'}
          onChange={event => update({ ...value, touch: { ...value.touch, floating: event.target.value === 'floating' } })}>
          <option value="fixed">Fixed</option><option value="floating">Floating</option>
        </select></label>
        {([
          ['stickSize', 'Joystick size', 72, 112, 4], ['sensitivity', 'Joystick sensitivity', .65, 1.6, .05],
          ['deadZone', 'Joystick dead zone', .04, .3, .01], ['aimAssist', 'Casual repair assist', 0, 1, .05],
          ['cameraSensitivity', 'Free camera sensitivity', .5, 2, .05],
        ] as const).map(([key, label, min, max, step]) => <label key={key}>{label}
          <input type="range" min={min} max={max} step={step} value={value.touch[key]}
            onChange={event => update({ ...value, touch: { ...value.touch, [key]: Number(event.target.value) } })} />
        </label>)}
        <label><input type="checkbox" checked={value.touch.leftHanded}
          onChange={event => update({ ...value, touch: { ...value.touch, leftHanded: event.target.checked } })} /> Left-handed layout</label>
        {typeof navigator.vibrate === 'function' && <label><input type="checkbox" checked={value.touch.haptics}
          onChange={event => update({ ...value, touch: { ...value.touch, haptics: event.target.checked } })} /> Haptic feedback</label>}
      </fieldset>
    </details>
    <button className="quiet-button" onClick={() => update(defaultPresentation())}>Reset settings to defaults</button>
  </>
}

export function ChallengeHud({ result, finish }: { result: ChallengeResult; finish: () => void }) {
  const task = challengeSpec(result.id)
  const progress = result.id === 'turf' ? `${result.progress.toFixed(1)} / 99%`
    : result.id === 'rivals' ? `Rank ${result.progress || '—'} / top 8`
    : `${Math.min(task.target, Math.floor(result.progress))} / ${task.target}`
  return <section className="challenge-hud" aria-label="Challenge progress">
    <strong>{task.name}</strong>
    <span className="challenge-time">{task.seconds ? `${Math.ceil(result.seconds)}s` : `${Math.floor(result.elapsed)}s`}</span>
    <div>{progress}{result.health !== undefined ? ` · ${Math.ceil(result.health)}% integrity` : ''}</div>
    <p>{task.objective}</p>
    {result.id === 'survival' && result.elapsed >= 45 && <button onClick={finish}>Bank this run</button>}
  </section>
}

export function EarnedAchievements({ score }: { score: Score }) {
  return score.earned?.length ? <p className="record-note">
    <span aria-hidden="true">✦ </span>{score.earned.map(id => achievementNames[id][0]).join(' · ')}
  </p> : null
}

export function resultTitle(score: Score) {
  const winner = score.standings[0]?.id === 1
  if (winner && score.bestCombo >= 4) return 'Grout Bhagwan'
  if (winner) return 'Certified Thekedaar'
  if (score.repairs >= 3) return 'Unexpected Civil Engineer'
  if (score.captured >= 20) return 'Generational Fumble'
  return 'Engineering Failed Successfully'
}

function resultData(score: Score, name: string) {
  const player = score.standings.find(entry => entry.id === 1)
  const challenge = score.challenge
  return {
    name, mode: score.casual === 'brainrot' ? 'Brainrot' : score.casual === 'asmr' ? 'Grout ASMR' : challenge ? `${challenge.day ? 'Daily · ' : ''}${challenges[challenge.id].name}` : 'Classic',
    score: score.brainrot?.points ?? challenge?.score ?? player?.cells ?? 0, rank: challenge && challenge.id !== 'rivals' ? undefined : player?.rank,
    territory: player?.percent, combo: score.bestCombo, repairs: score.repairs, destroyed: score.destroyed ?? 0,
    powers: (score.powersUsed ?? []).map(id => powers[id].name), record: score.record,
    metrics: score.casual === 'asmr' ? [['PROJECTS RESTORED', String(score.restoration?.complete ?? 0)],
      ['GROUT STROKES', String(score.restoration?.strokes ?? 0)]] : score.brainrot
      ? [['CHAOS POINTS', String(score.brainrot.points)], ['ACTION TYPES', String(score.brainrot.variety)],
        ['PROJECTS RESTORED', String(score.restoration?.complete ?? 0)], ['STRUCTURES BROKEN', String(score.destroyed ?? 0)]]
      : undefined,
    caption: score.casual === 'asmr' ? 'Sukoon restored.' : score.casual === 'brainrot' ? 'Ghar banane aaya tha…'
      : challenge?.status === 'failed' ? 'Engineering Failed Successfully' : resultTitle(score),
  } satisfies Parameters<typeof import('../game/resultCard').resultImage>[0]
}

export function ShareResults({ score, name }: { score: Score; name: string }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [portrait, setPortrait] = useState<File>()
  const [imageURL, setImageURL] = useState('')
  const [showLink, setShowLink] = useState(false)
  const gameLink = new URL(import.meta.env.BASE_URL, document.baseURI).href

  useEffect(() => {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return
    let active = true
    void import('../game/resultCard').then(({ resultImage }) => resultImage(resultData(score, name), true))
      .then(file => { if (active && navigator.canShare({ files: [file] })) setPortrait(file) })
      .catch(() => {})
    return () => { active = false }
  }, [score, name])
  useEffect(() => () => { if (imageURL) URL.revokeObjectURL(imageURL) }, [imageURL])

  async function download(isPortrait: boolean) {
    setBusy(true)
    setStatus('')
    try {
      const { downloadCard, resultImage } = await import('../game/resultCard')
      const file = isPortrait && portrait ? portrait : await resultImage(resultData(score, name), isPortrait)
      setImageURL(URL.createObjectURL(file))
      downloadCard(file)
      setStatus('Image ready')
    } catch {
      setStatus('Could not create the image. Try again.')
    } finally { setBusy(false) }
  }

  async function shareImage() {
    if (!portrait) return
    try {
      await navigator.share({ files: [portrait], title: 'GROUT.IO' })
      setStatus('Image shared')
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setImageURL(URL.createObjectURL(portrait))
      setStatus('Sharing is unavailable here. Open the image to save it, or use the PNG buttons.')
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(gameLink)
      setStatus('Game link copied')
    } catch {
      setShowLink(true)
      setStatus('Select and copy the game link.')
    }
  }

  return <div className="share-actions">
    <button disabled={busy} onClick={() => void download(false)}>Square PNG</button>
    <button disabled={busy} onClick={() => void download(true)}>Portrait PNG</button>
    {portrait && <button onClick={() => void shareImage()}>Share image</button>}
    <button onClick={() => void copyLink()}>Copy game link</button>
    {imageURL && <a href={imageURL} target="_blank" rel="noopener noreferrer">Open image</a>}
    {showLink && <input aria-label="Game link" value={gameLink} readOnly onFocus={event => event.currentTarget.select()} />}
    {status && <span role="status">{status}</span>}
  </div>
}

export function ChallengeResults({ score, name, retry, menu }: { score: Score; name: string; retry: () => void; menu: () => void }) {
  const result = score.challenge!
  const cleared = result.status === 'cleared'
  return <>
    <div className="result-rank">{cleared ? 'Challenge cleared' : 'Challenge failed'}</div>
    <h2 id="result-title">{challenges[result.id].name}</h2>
    <p>{challenges[result.id].objective}</p>
    <dl className="result-stats"><div><dt>Score</dt><dd>{result.score}</dd></div>
      <div><dt>Time</dt><dd>{result.elapsed.toFixed(1)}s</dd></div>
      <div><dt>Repairs</dt><dd>{score.repairs}</dd></div><div><dt>Structures broken</dt><dd>{score.destroyed ?? 0}</dd></div></dl>
    {score.record && <p className="record-note">{score.record}</p>}
    <EarnedAchievements score={score} />
    <ShareResults name={name} score={score} />
    <div className="result-actions"><button className="action" autoFocus onClick={retry}>Retry <span aria-hidden="true">↻</span></button>
      <button className="quiet-button" onClick={menu}>Main menu</button></div>
  </>
}
