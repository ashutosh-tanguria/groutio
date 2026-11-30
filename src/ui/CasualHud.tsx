import { groutColors, restorationTypes, type GroutColor } from '../game/core/restoration'
import type { Score, Session } from '../game/session'
import { ShareResults } from './PhaseFour'

export function CasualClock({ score }: { score: Score }) {
  if (!score.brainrot) return null
  const seconds = Math.ceil(score.remaining)
  return <div className="casual-clock">
    <strong role="timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</strong>
    <span data-testid="chaos-score">{score.brainrot.points} pts</span>
  </div>
}

export function RestorationHud({ score, session, show, toggle }: { score: Score; session: Session; show: boolean; toggle: () => void }) {
  const project = score.restoration!
  const featured = restorationTypes[project.featured]
  const complete = project.complete === project.total
  return <aside className="restoration-hud" aria-label="Restoration tools">
    {show && <>
      <strong>{complete ? 'All projects restored' : featured.name}</strong>
      <progress aria-label="ASMR project progress" max={featured.hits} value={project.hits} />
      <small>{project.complete} / {project.total} projects · <span className="desktop-input">Aim and hold F or click</span>
        <span className="touch-input">Aim and hold Spray</span></small>
    </>}
    <div className="grout-palette" role="group" aria-label="Grout color">
      {(Object.entries(groutColors) as [GroutColor, typeof groutColors[GroutColor]][]).map(([key, { name, tint }]) =>
        <button key={key} aria-pressed={project.color === key} aria-label={name} title={name}
          onClick={() => session.controls.requestRestoration({ color: key })}>
          <i style={{ backgroundColor: '#' + tint.toString(16).padStart(6, '0') }} />
        </button>)}
    </div>
    <div className="restoration-actions">
      {show && !complete && <button onClick={() => session.controls.requestRestoration({ next: true })}>Next project</button>}
      <button onClick={toggle}>{show ? 'Hide progress' : 'Show progress'}</button>
      <button onClick={() => session.controls.requestRestoration({ finish: true })}>Finish session</button>
    </div>
  </aside>
}

export function CasualResults({ score, name, replay, menu }: { score: Score; name: string; replay: () => void; menu: () => void }) {
  const chaos = score.brainrot
  const restored = score.restoration?.complete ?? 0
  const title = chaos ? chaos.points >= 180 ? 'Grout Bhagwan' : chaos.points >= 55 ? 'Certified Jugaadu' : 'Chai Break Intern'
    : restored ? 'Sukoon restored.' : 'A quiet chai break.'
  return <>
    <div className="result-rank">{chaos ? 'Brainrot · session complete' : 'Grout ASMR'}</div>
    <h2 id="result-title">{title}</h2>
    <dl className="result-stats">
      {chaos && <><div><dt>Chaos points</dt><dd>{chaos.points}</dd></div>
        <div><dt>Action types</dt><dd>{chaos.variety}</dd></div>
        <div><dt>Structures broken</dt><dd>{score.destroyed ?? 0}</dd></div></>}
      <div><dt>Projects restored</dt><dd>{restored}</dd></div>
      {!chaos && <div><dt>Grout strokes</dt><dd>{score.restoration?.strokes ?? 0}</dd></div>}
    </dl>
    {score.record && <p className="record-note">{score.record}</p>}
    <ShareResults name={name} score={score} />
    <div className="result-actions">
      <button className="action" autoFocus onClick={replay}>{chaos ? 'Play again' : 'Restore again'} <span aria-hidden="true">↻</span></button>
      <button className="quiet-button" onClick={menu}>Main menu</button>
    </div>
  </>
}
