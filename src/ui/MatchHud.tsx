import { useState } from 'react'
import { EarnedAchievements, resultTitle, ShareResults } from './PhaseFour'
import { crews, type Standing } from '../game/core/classic'
import type { Score } from '../game/session'

const tint = (id: number) => '#' + crews[id - 1].color.toString(16).padStart(6, '0')

export function Entrants({ entries }: { entries: Standing[] }) {
  return entries.map(({ id, rank, percent, personality }) => <div key={id} className={`entrant ${id === 1 ? 'you' : 'rival'}`}>
    <span className="ladder-rank">{rank}</span><i style={{ backgroundColor: tint(id) }} />
    <span title={personality === 'Foreman' ? crews[id - 1].name : personality}>
      {personality === 'Foreman' ? 'Foreman' : crews[id - 1].name} {id !== 1 && <small>{personality === 'Foreman' ? 'BOT' : personality ?? 'BOT'}</small>}
    </span>
    <strong data-testid={id === 1 ? 'your-territory' : id === 2 ? 'bot-territory' : undefined}>{percent.toFixed(1)}<small>%</small></strong>
  </div>)
}

export function MatchTimer({ score }: { score: Score }) {
  const seconds = Math.ceil(score.remaining)
  return <div className="match-clock">
    <div role="timer" className={seconds <= 10 ? 'timer urgent' : 'timer'}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</div>
    <div className="turf-bar" aria-hidden="true">
      {[...score.standings].sort((a, b) => a.id - b.id).map(entry => <i key={entry.id}
        style={{ width: entry.percent + '%', backgroundColor: tint(entry.id) }} />)}
    </div>
  </div>
}

export function MatchLadder({ entries }: { entries: Standing[] }) {
  const [expanded, setExpanded] = useState(false)
  const leading = entries.slice(0, 3)
  const player = entries.find(entry => entry.id === 1)
  if (player && player.rank > leading.length) leading.push(player)
  return <div className={`scoreboard match-ladder live-ladder${expanded ? ' expanded' : ''}`} aria-label="Live leaderboard">
    <button className="standings-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Hide standings' : player ? `Rank #${player.rank} · Standings` : 'Standings'}
    </button>
    <Entrants entries={leading} />
  </div>
}

export function MatchResults({ score, name, replay, menu }: { score: Score; name: string; replay: () => void; menu: () => void }) {
  const player = score.standings.find(entry => entry.id === 1)!
  const first = player.rank === 1
  return <>
    <div className="result-rank">{first ? 'Winner' : `Rank #${player.rank} / ${score.standings.length}`}</div>
    <h2 id="result-title">{resultTitle(score)}</h2>
    <dl className="result-stats">
      <div><dt>Final turf</dt><dd>{player.percent.toFixed(1)}%</dd></div>
      <div><dt>Tiles captured</dt><dd>{score.captured}</dd></div>
      <div><dt>Repairs</dt><dd>{score.repairs}</dd></div>
      <div><dt>Score</dt><dd>{player.cells}</dd></div>
      {!!score.destroyed && <div><dt>Structures broken</dt><dd>{score.destroyed}</dd></div>}
    </dl>
    {(score.bestCombo > 1 || score.cuts > 0) && <p className="result-extra">
      {score.bestCombo > 1 && <span>Best combo <b>×{score.bestCombo}</b></span>}
      {score.cuts > 0 && <span>Trails cut <b>{score.cuts}</b></span>}
    </p>}
    <details className="final-ladder">
      <summary>Final standings</summary>
      <div className="scoreboard match-ladder"><Entrants entries={score.standings} /></div>
    </details>
    {score.record && <p className="record-note">{score.record}</p>}
    <EarnedAchievements score={score} />
    <ShareResults name={name} score={score} />
    <div className="result-actions">
      <button className="action" autoFocus onClick={replay}>Play again <span aria-hidden="true">↻</span></button>
      <button className="quiet-button" onClick={menu}>Main menu</button>
    </div>
  </>
}
