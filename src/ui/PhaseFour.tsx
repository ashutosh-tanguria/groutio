import { decodeTouch, touchDefaults, type TouchSettings } from '../game/input/touchSettings'
import { audioDefaults, type AudioMix } from '../game/audio'
import { graphicsPresets, graphicsQuality, type GraphicsQuality } from '../game/render/quality'
import { useEffect, useState } from 'react'
import { challengeIds, challenges, challengeSpec, dailyChallenge, type ChallengeId, type ChallengeOptions, type ChallengeResult } from '../game/core/challenges'
import { powers, powerIds } from '../game/core/powers'
import { secrets, secretIds } from '../game/core/secrets'
import { achievementNames, cosmeticIds, cosmetics, dailyKey, profileRank, unlocked, type CosmeticId, type Profile } from '../game/profile'
import { downloadCard, resultImage } from '../game/resultCard'
import type { Score, Session } from '../game/session'

export type Hub = 'challenges' | 'daily' | 'cosmetics' | 'stats' | 'settings'
export interface Presentation extends AudioMix {
  touch: TouchSettings
  reduced: boolean; shake: boolean; graphics: GraphicsQuality; coaching: boolean; aura: boolean
}
const channels = [
  ['volume', 'Master volume'], ['music', 'Music'], ['effects', 'Effects'], ['dialogue', 'Dialogue'], ['ambient', 'Ambient'],
] as const
const presentKey = 'grout.presentation'
export function defaultPresentation(): Presentation {
  return { touch: { ...touchDefaults }, graphics: 'auto', coaching: true, aura: true, ...audioDefaults, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, shake: true }
}

export function loadPresentation(): Presentation {
  const defaults = defaultPresentation()
  try {
    const saved = JSON.parse(localStorage.getItem(presentKey) ?? 'null')
    if (!saved) return defaults
    const mix = { ...audioDefaults }
    for (const [key] of channels) {
      const value = saved[key]
      if (typeof value === 'number' && Number.isFinite(value)) mix[key] = Math.max(0, Math.min(1, value))
    }
    return { ...mix, touch: decodeTouch(saved.touch), graphics: graphicsQuality(saved.graphics), coaching: saved.coaching !== false, aura: saved.aura !== false, reduced: typeof saved.reduced === 'boolean' ? saved.reduced : defaults.reduced,
      shake: typeof saved.shake === 'boolean' ? saved.shake : defaults.shake }
  } catch {
    return defaults
  }
}

export function savePresentation(settings: Presentation) {
  try { localStorage.setItem(presentKey, JSON.stringify(settings)) } catch { /* storage can be unavailable */ }
}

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

const headings: Record<Hub, string> = {
  challenges: 'Challenges', daily: 'Daily Challenge', cosmetics: 'Mistri wardrobe', stats: 'Mistri records', settings: 'Settings',
}

export function HubPanel({ hub, profile, session, back, start, setProfile, clear, presentation, changeSettings }: {
  hub: Hub; profile: Profile; session: Session | null; back: () => void; start: (challenge: ChallengeOptions) => void
  setProfile: (profile: Profile) => void; clear: () => void; presentation: Presentation; changeSettings: (value: Presentation) => void
}) {
  const [chosen, setChosen] = useState<ChallengeId>('turf')
  const [daily, setDaily] = useState(() => dailyChallenge())
  const [skin, setSkin] = useState<CosmeticId>(profile.equipped)
  const [orbit, setOrbit] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [name, setName] = useState(profile.name)
  useEffect(() => {
    if (hub !== 'daily') return
    const timer = window.setInterval(() => {
      const next = dailyChallenge()
      setDaily(previous => next.day === previous.day ? previous : next)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hub])
  useEffect(() => {
    if (hub !== 'cosmetics') return
    session?.previewCosmetic(skin, orbit * Math.PI / 180)
  }, [hub, session, skin, orbit])
  useEffect(() => () => { session?.previewCosmetic() }, [session])
  const selected = hub === 'daily' ? daily.challenge : chosen
  const task = challenges[selected]
  const personal = hub === 'daily' ? profile.daily[dailyKey(daily.day!)] : profile.best[chosen]
  const favorite = [...powerIds].sort((a, b) => (profile.powers[b] ?? 0) - (profile.powers[a] ?? 0))[0]
  const rank = profileRank(profile)
  return <section className={`hub hub-${hub}`} aria-labelledby="hub-title">
    <div className="hub-header"><button className="quiet-button" onClick={back}>← Back</button><h2 id="hub-title">{headings[hub]}</h2></div>
    {(hub === 'challenges' || hub === 'daily') && <>
      {hub === 'challenges' && <div className="challenge-list" aria-label="Choose a challenge">
        {challengeIds.map(id => <button key={id} aria-pressed={chosen === id} onClick={() => setChosen(id)}>
          {challenges[id].name}{profile.best[id]?.cleared && <span aria-label="Cleared"> ✓</span>}
        </button>)}
      </div>}
      <div className="task-card">
        {hub === 'daily' && <time dateTime={daily.day}>{daily.day} UTC</time>}
        <h3>{task.name}</h3>
        <p>{task.objective}</p>
        <div className="task-meta"><span>{task.difficulty}</span><span>+{task.reward} XP on first clear</span><span>{task.seconds ? `${task.seconds}s` : 'Untimed'}</span>
          {personal && <b>Best {personal.score} pts{personal.cleared ? ' ✓' : ''}</b>}</div>
        <button className="action" onClick={() => start(hub === 'daily' ? dailyChallenge() : { challenge: chosen, seed: 89173 + challengeIds.indexOf(chosen) * 193 })}>
          Start {hub === 'daily' ? 'daily' : 'challenge'} <span aria-hidden="true">→</span>
        </button>
      </div>
      {hub === 'daily' && Object.keys(profile.daily).length > 0 && <details>
        <summary>Recent daily results</summary>
        <ul className="daily-history">{Object.entries(profile.daily).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7).map(([date, best]) =>
          <li key={date}>{date.slice(2)} · {best.score} pts {best.cleared ? '✓' : ''}</li>)}</ul>
      </details>}
    </>}
    {hub === 'cosmetics' && <>
      <div className="wardrobe-list" aria-label="Cosmetic choices">{cosmeticIds.map(id => <button key={id} aria-pressed={skin === id}
        onClick={() => setSkin(id)}>
        <i style={{ backgroundColor: `#${cosmetics[id].color.toString(16).padStart(6, '0')}` }} />{cosmetics[id].name}
        <span>{profile.equipped === id ? 'Equipped' : unlocked(profile, id) ? '' : 'Locked'}</span>
      </button>)}</div>
      <div className="skin-preview">
        <h3>{cosmetics[skin].name}</h3><p>{cosmetics[skin].hint}</p>
        <label>Orbit preview <input type="range" min="-180" max="180" value={orbit}
          onChange={event => setOrbit(Number(event.target.value))} /></label>
        <button className="action" disabled={!unlocked(profile, skin) || skin === 'default' && profile.equipped === 'default'}
          onClick={() => setProfile({ ...profile, equipped: profile.equipped === skin ? 'default' : skin })}>
          {profile.equipped === skin ? skin === 'default' ? 'Equipped' : 'Unequip' : unlocked(profile, skin) ? 'Equip' : 'Locked'}
        </button>
      </div>
    </>}
    {hub === 'stats' && <>
      <div className="task-card"><h3 className="career-rank"><span aria-hidden="true">◆</span> {rank[0]}</h3><p>{profile.xp} career XP · {profile.achievements.length}/{Object.keys(achievementNames).length} achievements</p>
        <dl className="profile-stats">
          {[['Matches', profile.stats.matches], ['Wins', profile.stats.wins], ['Best turf', `${profile.stats.territory.toFixed(1)}%`],
            ['Captured tiles', profile.stats.captured], ['Potholes', profile.stats.potholeRepairs], ['Structures broken', profile.stats.destroyed],
            ['Structures placed', profile.stats.built], ['Chaos earned', Math.floor(profile.stats.chaos)], ['Boss wins', profile.stats.bosses],
            ['Challenges cleared', profile.stats.completed], ['Fastest clear', profile.stats.fastest ? `${profile.stats.fastest.toFixed(1)}s` : '—'],
            ['Best survival', `${Math.floor(profile.stats.survival)}s`], ['Favorite power', profile.powers[favorite] ? powers[favorite].name : '—'],
            ['Powers activated', Object.values(profile.powers).reduce((sum, used) => sum + used, 0)],
            ['Brainrot best', profile.casual.brainrot], ['Most projects restored', profile.casual.asmr], ['Highest combo', `×${profile.stats.combo}`], ['Biggest comeback', `${profile.stats.comeback} tiles`]].map(([label, val]) =>
            <div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}
        </dl>
      </div>
      <details><summary>Achievements</summary><ul className="records-list">{Object.entries(achievementNames).map(([id, [title, info]]) => <li key={id}>
        <b>{profile.achievements.some(value => value === id) ? '✦ ' : '◇ '}{title}</b><span>{info}</span></li>)}</ul></details>
      <details><summary>Secret clues · {profile.secrets.length}/{secretIds.length}</summary>
        <ul className="records-list">{secretIds.map(id => <li key={id}><b>{profile.secrets.includes(id) ? secrets[id].name : 'Undiscovered'}</b>
          <span>{secrets[id].hint}</span></li>)}</ul></details>
    </>}
    {hub === 'settings' && <>
      <label className="profile-name">Name on result cards <input type="text" maxLength={24} value={name}
        onChange={event => setName(event.target.value)} onBlur={() => setProfile({ ...profile, name: name.trim() || 'Mistri' })} /></label>
      <PresentationControls value={presentation} update={changeSettings} />
      <div className="clear-profile">
        {confirm && <p>Erase your saved records, achievements and cosmetics on this browser?</p>}
        <button className="quiet-button" onClick={() => { if (confirm) { clear(); setName('Mistri') }; setConfirm(!confirm) }}>
          {confirm ? 'Erase local progress' : 'Clear progress'}</button>
        {confirm && <button className="quiet-button" onClick={() => setConfirm(false)}>Cancel</button>}
      </div>
    </>}
  </section>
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

export function ShareResults({ score, name }: { score: Score; name: string }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const share = async (portrait: boolean, native = false) => {
    const player = score.standings.find(entry => entry.id === 1)
    const challenge = score.challenge
    setBusy(true)
    setStatus('')
    try {
      const file = await resultImage({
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
      }, portrait)
      if (native && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'GROUT.IO' }); return } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      downloadCard(file)
      setStatus('Image ready')
    } catch {
      setStatus('Could not create the image. Try again.')
    } finally { setBusy(false) }
  }
  return <div className="share-actions">
    <button disabled={busy} onClick={() => void share(false)}>Square PNG</button>
    <button disabled={busy} onClick={() => void share(true)}>Portrait PNG</button>
    {typeof navigator.share === 'function' && <button disabled={busy} onClick={() => void share(true, true)}>Share</button>}
    <span role="status">{status}</span>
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
