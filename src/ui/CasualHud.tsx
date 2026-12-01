import { useText } from './Language'
import { groutColors, restorationTypes, type GroutColor } from '../game/core/restoration'
import type { Score, Session } from '../game/session'
import { casualResultTitle, ShareResults } from './PhaseFour'

export function CasualClock({ score }: { score: Score }) {
  const { t, label: local } = useText()
  if (!score.brainrot) return null
  const seconds = Math.ceil(score.remaining)
  return <div className="casual-clock">
    <strong role="timer">{local(Math.floor(seconds / 60))}:{local(String(seconds % 60).padStart(2, '0'))}</strong>
    <span data-testid="chaos-score">{local(score.brainrot.points)} {t("pts")}</span>
  </div>
}

export function RestorationHud({ score, session, show, toggle }: { score: Score; session: Session; show: boolean; toggle: () => void }) {
  const { t, label: local } = useText()
  const project = score.restoration!
  const featured = restorationTypes[project.featured]
  const complete = project.complete === project.total
  return <aside className="restoration-hud" aria-label={t("Restoration tools")}>
    {show && <>
      <strong>{local(complete ? 'All projects restored' : featured.name)}</strong>
      <progress aria-label={t("ASMR project progress")} max={featured.hits} value={project.hits} />
      <small>{local(project.complete)} / {local(project.total)} {t("projects ·")} <span className="desktop-input">{t("Aim and hold F or click")}</span>
        <span className="touch-input">{t("Aim and hold Spray")}</span></small>
    </>}
    <div className="grout-palette" role="group" aria-label={t("Grout color")}>
      {(Object.entries(groutColors) as [GroutColor, typeof groutColors[GroutColor]][]).map(([key, { name, tint }]) =>
        <button key={key} aria-pressed={project.color === key} aria-label={local(name)} title={local(name)}
          onClick={() => session.controls.requestRestoration({ color: key })}>
          <i style={{ backgroundColor: '#' + tint.toString(16).padStart(6, '0') }} />
        </button>)}
    </div>
    <div className="restoration-actions">
      {show && !complete && <button onClick={() => session.controls.requestRestoration({ next: true })}>{t("Next project")}</button>}
      <button onClick={toggle}>{local(show ? 'Hide progress' : 'Show progress')}</button>
      <button onClick={() => session.controls.requestRestoration({ finish: true })}>{t("Finish session")}</button>
    </div>
  </aside>
}

export function CasualResults({ score, name, replay, menu }: { score: Score; name: string; replay: () => void; menu: () => void }) {
  const { t, label: local } = useText()
  const chaos = score.brainrot
  const restored = score.restoration?.complete ?? 0
  const title = casualResultTitle(score)
  return <>
    <div className="result-rank">{local(chaos ? 'Brainrot · session complete' : 'Grout ASMR')}</div>
    <h2 id="result-title">{local(title)}</h2>
    <dl className="result-stats">
      {chaos && <><div><dt>{t("Chaos points")}</dt><dd>{local(chaos.points)}</dd></div>
        <div><dt>{t("Action types")}</dt><dd>{local(chaos.variety)}</dd></div>
        <div><dt>{t("Structures broken")}</dt><dd>{local(score.destroyed ?? 0)}</dd></div></>}
      <div><dt>{t("Projects restored")}</dt><dd>{local(restored)}</dd></div>
      {!chaos && <div><dt>{t("Grout strokes")}</dt><dd>{local(score.restoration?.strokes ?? 0)}</dd></div>}
    </dl>
    {score.record && <p className="record-note">{local(score.record)}</p>}
    <ShareResults name={name} score={score} />
    <div className="result-actions">
      <button className="action" autoFocus onClick={replay}>{local(chaos ? 'Play again' : 'Restore again')} <span aria-hidden="true">↻</span></button>
      <button className="quiet-button" onClick={menu}>{t("Main menu")}</button>
    </div>
  </>
}
