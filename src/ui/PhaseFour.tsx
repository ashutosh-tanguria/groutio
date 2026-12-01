import { LanguagePicker, useText } from './Language'
import { channels, defaultPresentation, type Presentation } from '../game/presentation'
import { graphicsPresets, graphicsQuality } from '../game/render/quality'
import { useEffect, useState } from 'react'
import { challenges, challengeSpec, type ChallengeResult } from '../game/core/challenges'
import { powers } from '../game/core/powers'
import { restorationTypes } from '../game/core/restoration'
import { achievementNames } from '../game/profile'
import type { Score } from '../game/session'

export type Hub = 'challenges' | 'daily' | 'cosmetics' | 'stats' | 'settings'
export function PresentationControls({ value, update }: { value: Presentation; update: (settings: Presentation) => void }) {
  const { t, label: local } = useText()
  return <><fieldset className="presentation-settings">
    <legend>{t("Presentation")}</legend>
    <LanguagePicker settings={value} update={update} /><LanguagePicker settings={value} update={update} subtitles />
    <label>{t("Graphics")} <select value={value.graphics} onChange={event => update({ ...value, graphics: graphicsQuality(event.target.value) })}>
      {Object.entries(graphicsPresets).map(([key, preset]) => <option key={key} value={key}>{local(preset.title)}</option>)}
    </select></label>
    {channels.map(([key, label]) => <label key={key}>{local(label)} <input type="range" min="0" max="1" step=".05" value={value[key]}
      onChange={event => update({ ...value, [key]: Number(event.target.value) })} /></label>)}
    <label><input type="checkbox" checked={value.reduced} onChange={event => update({ ...value, reduced: event.target.checked })} /> {t("Reduced motion")}</label>
    <label><input type="checkbox" checked={value.coaching} onChange={event => update({ ...value, coaching: event.target.checked })} /> {t("Classic play tips")}</label>
    <label><input type="checkbox" checked={value.aura} onChange={event => update({ ...value, aura: event.target.checked })} /> {t("Aura captions")}</label>
    <label><input type="checkbox" checked={value.highlights} onChange={event => update({ ...value, highlights: event.target.checked })} /> {t("Highlight suggestions")}</label>
    <label><input type="checkbox" checked={value.shake} onChange={event => update({ ...value, shake: event.target.checked })} /> {t("Screen shake")}</label>
  </fieldset>
    <details className="mobile-settings">
      <summary>{t("Touch controls")}</summary>
      <fieldset className="presentation-settings" aria-label={t("Touch controls")}>
        <label>{t("Joystick position")} <select value={value.touch.floating ? 'floating' : 'fixed'}
          onChange={event => update({ ...value, touch: { ...value.touch, floating: event.target.value === 'floating' } })}>
          <option value="fixed">{t("Fixed")}</option><option value="floating">{t("Floating")}</option>
        </select></label>
        {([
          ['stickSize', 'Joystick size', 72, 112, 4], ['sensitivity', 'Joystick sensitivity', .65, 1.6, .05],
          ['deadZone', 'Joystick dead zone', .04, .3, .01], ['aimAssist', 'Casual repair assist', 0, 1, .05],
          ['cameraSensitivity', 'Free camera sensitivity', .5, 2, .05],
        ] as const).map(([key, label, min, max, step]) => <label key={key}>{local(label)}
          <input type="range" min={min} max={max} step={step} value={value.touch[key]}
            onChange={event => update({ ...value, touch: { ...value.touch, [key]: Number(event.target.value) } })} />
        </label>)}
        <label><input type="checkbox" checked={value.touch.leftHanded}
          onChange={event => update({ ...value, touch: { ...value.touch, leftHanded: event.target.checked } })} /> {t("Left-handed layout")}</label>
        {typeof navigator.vibrate === 'function' && <label><input type="checkbox" checked={value.touch.haptics}
          onChange={event => update({ ...value, touch: { ...value.touch, haptics: event.target.checked } })} /> {t("Haptic feedback")}</label>}
      </fieldset>
    </details>
    <button className="quiet-button" onClick={() => update(defaultPresentation())}>{t("Reset settings to defaults")}</button>
  </>
}

export function ChallengeHud({ result, finish }: { result: ChallengeResult; finish: () => void }) {
  const { t, label: local } = useText()
  const task = challengeSpec(result.id)
  const progress = result.id === 'turf' ? `${result.progress.toFixed(1)} / 99%`
    : result.id === 'rivals' ? t('Rank {rank} / top 8', { rank: result.progress || '—' })
    : `${Math.min(task.target, Math.floor(result.progress))} / ${task.target}`
  return <section className="challenge-hud" aria-label={t("Challenge progress")}>
    <strong>{local(task.name)}</strong>
    <span className="challenge-time">{local(task.seconds ? `${Math.ceil(result.seconds)}s` : `${Math.floor(result.elapsed)}s`)}</span>
    <div>{local(progress)}{local(result.health !== undefined ? ' · ' + t('{count}% integrity', { count: Math.ceil(result.health) }) : '')}</div>
    <p>{local(task.objective)}</p>
    {result.id === 'survival' && result.elapsed >= 45 && <button onClick={finish}>{t("Bank this run")}</button>}
  </section>
}

export function EarnedAchievements({ score }: { score: Score }) {
  const { label } = useText()
  return score.earned?.length ? <p className="record-note">
    <span aria-hidden="true">✦ </span>{score.earned.map(id => label(achievementNames[id][0])).join(' · ')}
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

export function casualResultTitle(score: Score) {
  const points = score.brainrot?.points
  if (points !== undefined) return points >= 180 ? 'Grout Bhagwan' : points >= 55 ? 'Certified Jugaadu' : 'Chai Break Intern'
  return score.restoration?.complete ? 'Sukoon restored.' : 'A quiet chai break.'
}

function resultData(score: Score, name: string, best?: number) {
  const player = score.standings.find(entry => entry.id === 1)
  const task = score.challenge
  const asmr = score.casual === 'asmr' && score.restoration
  const theme = score.brainrot ? 'brainrot' : asmr ? 'asmr' : task ? 'challenge' : 'classic'
  const metrics: [string, string][] = score.brainrot ? [
    ['CHAOS POINTS', String(score.brainrot.points)], ['ACTION TYPES', String(score.brainrot.variety)],
    ['POWER TYPES USED', String(score.powersUsed?.length ?? 0)], ['STRUCTURES BROKEN', String(score.destroyed ?? 0)],
    ['PROJECTS RESTORED', String(score.restoration?.complete ?? 0)],
  ] : asmr ? [
    ['PROJECTS RESTORED', `${asmr.complete} / ${asmr.total}`], ['COMPLETION', `${Math.round(asmr.complete * 100 / asmr.total)}%`],
    ['GROUT STROKES', String(asmr.strokes)],
  ] : task ? [
    ['SCORE', String(task.score)], [task.status === 'cleared' ? 'CLEAR TIME' : 'TIME PLAYED', `${task.elapsed.toFixed(1)}s`],
    ...(best === undefined ? [] : [['PERSONAL BEST', String(best)] as [string, string]]),
    ['REPAIRS', String(score.repairs)],
  ] : [
    ['TURF', `${(player?.percent ?? 0).toFixed(2)}%`], ['RANK', `#${player?.rank ?? 1}`], ['TILES CAPTURED', String(score.captured)],
    ['BEST COMBO', `×${score.bestCombo}`], ['REPAIRS', String(score.repairs)], ['FINAL TILES', String(player?.cells ?? 0)],
  ]
  return {
    name, theme, mode: score.brainrot ? 'Brainrot' : asmr ? 'Grout ASMR' : task ? `${task.day ? 'Daily · ' : ''}${challenges[task.id].name}` : 'Classic',
    outcome: score.casual ? casualResultTitle(score) : task ? task.status === 'cleared' ? 'Challenge cleared' : 'Challenge failed'
      : player?.rank === 1 ? 'Winner' : 'Round complete',
    powers: (score.powersUsed ?? []).map(id => powers[id].name), record: score.record,
    metrics, images: score.restorationImages?.after ? score.restorationImages : undefined,
    caption: score.highlight ?? (asmr ? restorationTypes[asmr.featured].name : score.casual ? casualResultTitle(score)
      : task?.status === 'failed' ? 'Engineering Failed Successfully' : resultTitle(score)),
  } satisfies Parameters<typeof import('../game/resultCard').resultImage>[0]
}

export function ShareResults({ score, name, best }: { score: Score; name: string; best?: number }) {
  const { t, label: local } = useText()
  const { locale } = useText()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [portrait, setPortrait] = useState<File>()
  const [imageURL, setImageURL] = useState('')
  const [showLink, setShowLink] = useState(false)
  const gameLink = new URL(import.meta.env.BASE_URL, document.baseURI).href

  useEffect(() => {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return
    let active = true
    void import('../game/resultCard').then(({ resultImage }) => resultImage(resultData(score, name, best), true, locale))
      .then(file => { if (active && navigator.canShare({ files: [file] })) setPortrait(file) })
      .catch(() => {})
    return () => { active = false }
  }, [score, name, best, locale])
  useEffect(() => () => { if (imageURL) URL.revokeObjectURL(imageURL) }, [imageURL])

  async function download(isPortrait: boolean) {
    setBusy(true)
    setStatus('')
    try {
      const { downloadCard, resultImage } = await import('../game/resultCard')
      const file = isPortrait && portrait ? portrait : await resultImage(resultData(score, name, best), isPortrait, locale)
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
    <button disabled={busy} onClick={() => void download(false)}>{t("Square PNG")}</button>
    <button disabled={busy} onClick={() => void download(true)}>{t("Portrait PNG")}</button>
    {portrait && <button onClick={() => void shareImage()}>{t("Share image")}</button>}
    <button onClick={() => void copyLink()}>{t("Copy game link")}</button>
    {imageURL && <a href={imageURL} target="_blank" rel="noopener noreferrer">{t("Open image")}</a>}
    {showLink && <input aria-label={t("Game link")} value={gameLink} readOnly onFocus={event => event.currentTarget.select()} />}
    {status && <span role="status">{local(status)}</span>}
  </div>
}

export function ChallengeResults({ score, name, best, retry, menu }: { score: Score; name: string; best?: number; retry: () => void; menu: () => void }) {
  const { t, label: local } = useText()
  const result = score.challenge!
  const cleared = result.status === 'cleared'
  return <>
    <div className="result-rank">{local(cleared ? 'Challenge cleared' : 'Challenge failed')}</div>
    <h2 id="result-title">{local(challenges[result.id].name)}</h2>
    <p>{local(challenges[result.id].objective)}</p>
    <dl className="result-stats"><div><dt>{t("Score")}</dt><dd>{local(result.score)}</dd></div>
      <div><dt>{t("Time")}</dt><dd>{local(result.elapsed.toFixed(1))}{t("s")}</dd></div>
      <div><dt>{t("Repairs")}</dt><dd>{local(score.repairs)}</dd></div><div><dt>{t("Structures broken")}</dt><dd>{local(score.destroyed ?? 0)}</dd></div></dl>
    {score.record && <p className="record-note">{local(score.record)}</p>}
    <EarnedAchievements score={score} />
    <ShareResults name={name} score={score} best={best} />
    <div className="result-actions"><button className="action" autoFocus onClick={retry}>{t("Retry")} <span aria-hidden="true">↻</span></button>
      <button className="quiet-button" onClick={menu}>{t("Main menu")}</button></div>
  </>
}
