import { useText } from './Language'
import { useEffect, useState, type ReactNode } from 'react'
import { challengeIds, challenges, dailyChallenge, type ChallengeId, type ChallengeOptions } from '../game/core/challenges'
import { powers, powerIds } from '../game/core/powers'
import { secrets, secretIds } from '../game/core/secrets'
import { achievementNames, cosmeticIds, cosmetics, dailyKey, profileRank, unlocked, type CosmeticId, type Profile } from '../game/profile'
import type { Session } from '../game/session'
import { PresentationControls, type Hub } from './PhaseFour'
import type { Presentation } from '../game/presentation'
import { recentRuns, targetLabel } from '../game/invitation'
import { InviteActions } from './InviteActions'

const headings: Record<Hub, string> = {
  challenges: 'Challenges', daily: 'Daily Challenge', cosmetics: 'Mistri wardrobe', stats: 'Mistri records', settings: 'Settings',
}

export default function HubPanel({ hub, profile, session, back, start, setProfile, clear, presentation, changeSettings, appTools }: {
  hub: Hub; profile: Profile; session: Session | null; back: () => void; start: (challenge: ChallengeOptions) => void
  setProfile: (profile: Profile) => void; clear: () => void; presentation: Presentation; changeSettings: (value: Presentation) => void; appTools?: ReactNode
}) {
  const { t, label: local, locale } = useText()
  const [chosen, setChosen] = useState<ChallengeId>('turf')
  const [daily, setDaily] = useState(() => dailyChallenge())
  const [skin, setSkin] = useState<CosmeticId>(profile.equipped)
  const [orbit, setOrbit] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [name, setName] = useState(profile.name)
  useEffect(() => { setName(profile.name) }, [profile.name])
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
  const recent = hub === 'stats' ? recentRuns() : []
  return <section className={`hub hub-${hub}`} aria-labelledby="hub-title">
    <div className="hub-header"><button className="quiet-button" onClick={back}><span aria-hidden="true">←</span> {t("Back")}</button><h2 id="hub-title">{local(headings[hub])}</h2></div>
    {(hub === 'challenges' || hub === 'daily') && <>
      {hub === 'challenges' && <div className="challenge-list" aria-label={t("Choose a challenge")}>
        {challengeIds.map(id => <button key={id} aria-pressed={chosen === id} onClick={() => setChosen(id)}>
          {local(challenges[id].name)}{profile.best[id]?.cleared && <span aria-label={t("Cleared")}> ✓</span>}
        </button>)}
      </div>}
      <div className="task-card">
        {hub === 'daily' && <time dateTime={daily.day}>{daily.day} UTC</time>}
        <h3>{local(task.name)}</h3>
        <p>{local(task.objective)}</p>
        <div className="task-meta"><span>{local(task.difficulty)}</span><span>+{local(task.reward)} {t("XP on first clear")}</span><span>{local(task.seconds ? `${task.seconds}s` : 'Untimed')}</span>
          {personal && <b>{t("Best")} {local(personal.score)} {t("pts")}{local(personal.cleared ? ' ✓' : '')}</b>}</div>
        <button className="action" onClick={() => start(hub === 'daily' ? dailyChallenge() : { challenge: chosen, seed: 89173 + challengeIds.indexOf(chosen) * 193 })}>
          {t(hub === 'daily' ? 'Start daily' : 'Start challenge')} <span aria-hidden="true">→</span>
        </button>
        <InviteActions key={selected + (daily.day ?? '')} invitation={hub === 'daily' ? { mode: 'daily', challenge: daily }
          : { mode: 'challenge', challenge: { challenge: chosen, seed: 89173 + challengeIds.indexOf(chosen) * 193 } }}>{t("Copy challenge link")}</InviteActions>
      </div>
      {hub === 'daily' && Object.keys(profile.daily).length > 0 && <details>
        <summary>{t("Recent daily results")}</summary>
        <ul className="daily-history">{Object.entries(profile.daily).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7).map(([date, best]) =>
          <li key={date}>{date.slice(2)} · {local(best.score)} {t("pts")} {local(best.cleared ? '✓' : '')}</li>)}</ul>
      </details>}
    </>}
    {hub === 'cosmetics' && <>
      <div className="wardrobe-list" aria-label={t("Cosmetic choices")}>{cosmeticIds.map(id => <button key={id} aria-pressed={skin === id}
        onClick={() => setSkin(id)}>
        <i style={{ backgroundColor: `#${cosmetics[id].color.toString(16).padStart(6, '0')}` }} />{local(cosmetics[id].name)}
        <span>{local(profile.equipped === id ? 'Equipped' : unlocked(profile, id) ? '' : 'Locked')}</span>
      </button>)}</div>
      <div className="skin-preview">
        <h3>{local(cosmetics[skin].name)}</h3><p>{local(cosmetics[skin].hint)}</p>
        <label>{t("Orbit preview")} <input type="range" min="-180" max="180" value={orbit}
          onChange={event => setOrbit(Number(event.target.value))} /></label>
        <button className="action" disabled={!unlocked(profile, skin) || skin === 'default' && profile.equipped === 'default'}
          onClick={() => setProfile({ ...profile, equipped: profile.equipped === skin ? 'default' : skin })}>
          {local(profile.equipped === skin ? skin === 'default' ? 'Equipped' : 'Unequip' : unlocked(profile, skin) ? 'Equip' : 'Locked')}
        </button>
      </div>
    </>}
    {hub === 'stats' && <>
      <div className="task-card"><h3 className="career-rank"><span aria-hidden="true">◆</span> {local(rank[0])}</h3><p>{local(profile.xp)} {t("career XP ·")} {local(profile.achievements.length)}/{local(Object.keys(achievementNames).length)} {t("achievements")}</p>
        <dl className="profile-stats">
          {[['Matches', profile.stats.matches], ['Wins', profile.stats.wins], ['Best turf', `${profile.stats.territory.toFixed(1)}%`],
            ['Captured tiles', profile.stats.captured], ['Potholes', profile.stats.potholeRepairs], ['Structures broken', profile.stats.destroyed],
            ['Structures placed', profile.stats.built], ['Chaos earned', Math.floor(profile.stats.chaos)], ['Boss wins', profile.stats.bosses],
            ['Challenges cleared', profile.stats.completed], ['Fastest clear', profile.stats.fastest ? `${profile.stats.fastest.toFixed(1)}s` : '—'],
            ['Best survival', `${Math.floor(profile.stats.survival)}s`], ['Favorite power', profile.powers[favorite] ? powers[favorite].name : '—'],
            ['Powers activated', Object.values(profile.powers).reduce((sum, used) => sum + used, 0)],
            ['Brainrot best', profile.casual.brainrot], ['Most projects restored', profile.casual.asmr], ['Highest combo', `×${profile.stats.combo}`], ['Biggest comeback', `${profile.stats.comeback} tiles`]].map(([label, val]) =>
            <div key={label}><dt>{local(label)}</dt><dd>{local(val)}</dd></div>)}
        </dl>
      </div>
      {!!recent.length && <details><summary>{t("Recent local results")}</summary>
        <ul className="records-list">{recent.map((run, index) => <li key={index}>
          <b>{local(run.mode)} · {local(targetLabel(run.mode, run.score))}</b>
          <span>{new Date(run.at).toLocaleDateString(locale)}{run.target !== undefined && ' · ' + t('Shared target {target} (self-reported)', { target: local(targetLabel(run.mode, run.target)) })}</span>
        </li>)}</ul>
      </details>}
      <details><summary>{t("Achievements")}</summary><ul className="records-list">{Object.entries(achievementNames).map(([id, [title, info]]) => <li key={id}>
        <b>{profile.achievements.some(value => value === id) ? '✦ ' : '◇ '}{local(title)}</b><span>{local(info)}</span></li>)}</ul></details>
      <details><summary>{t("Secret clues ·")} {local(profile.secrets.length)}/{local(secretIds.length)}</summary>
        <ul className="records-list">{secretIds.map(id => <li key={id}><b>{local(profile.secrets.includes(id) ? secrets[id].name : 'Undiscovered')}</b>
          <span>{local(secrets[id].hint)}</span></li>)}</ul></details>
    </>}
    {hub === 'settings' && <>
      <label className="profile-name">{t("Name on result cards")} <input type="text" maxLength={24} value={name}
        onChange={event => setName(event.target.value)} onBlur={() => setProfile({ ...profile, name: name.trim() || 'Mistri' })} /></label>
      <PresentationControls value={presentation} update={changeSettings} />
      {appTools}
      <div className="clear-profile">
        {confirm && <p>{t("Erase your saved records, achievements and cosmetics on this browser?")}</p>}
        <button className="quiet-button" onClick={() => { if (confirm) { clear(); setName('Mistri') }; setConfirm(!confirm) }}>
          {local(confirm ? 'Erase local progress' : 'Clear progress')}</button>
        {confirm && <button className="quiet-button" onClick={() => setConfirm(false)}>{t("Cancel")}</button>}
      </div>
    </>}
  </section>
}

