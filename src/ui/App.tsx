import { textFor } from '../i18n'
import { LanguageContext, LanguagePicker, useText } from './Language'
import { GraphicsError } from '../game/render/webgl'
import { SaveBackupControls } from './SaveBackupControls'
import { loadPresentation, savePresentation, type Presentation } from '../game/presentation'
import { usePwa } from '../game/pwa/usePwa'
import { PwaControls } from './PwaControls'
import type { TouchSettings } from '../game/input/touchSettings'
import { CasualClock, CasualResults, RestorationHud } from './CasualHud'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Session, GameOptions, Mode, Score } from '../game/session'
import { DEFAULT_CLASSIC, RIVAL_COUNTS, ROUND_LENGTHS, tools, type ClassicOptions } from '../game/core/classic'
import { DEFAULT_SANDBOX, type CameraView, type SandboxOptions, type SandboxTool } from '../game/core/sandbox'
import { Entrants, MatchLadder, MatchResults, MatchTimer } from './MatchHud'
import { difficulties, difficultyKeys, type Difficulty } from '../game/core/rivalProfiles'
import { secrets } from '../game/core/secrets'
import { challenges, challengeSpec } from '../game/core/challenges'
import { clearRecentRuns, parseInvitation, rememberRun, targetLabel, type Invitation, type InvitationResult } from '../game/invitation'
import { FriendInvite, InviteActions } from './InviteActions'
import { dailyKey, discover, freshProfile, readProfile, recordRun, writeProfile, type Profile } from '../game/profile'
import { ChallengeHud, ChallengeResults, PresentationControls, type Hub } from './PhaseFour'
import { WorldHud } from './WorldHud'
import { ChaosHud } from './ChaosHud'
import { WorkshopHud, WorkshopSettings } from './WorkshopHud'

import type { Clip } from '../game/media/recorder'
import type { Moment } from '../game/feedback'

const CapturePanel = lazy(() => import('./CapturePanel'))
const MediaGallery = lazy(() => import('./MediaGallery'))

type HubComponent = typeof import('./HubPanel').default

function Icon({ name }: { name: 'pause' | 'sound' | 'muted' | 'arrow' | 'pin' | 'bolt' | 'spray' }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'pause' && <path d="M9 5v14m6-14v14" />}
    {(name === 'sound' || name === 'muted') && <path d="M3 9h4l5-4v14l-5-4H3z" />}
    {name === 'sound' && <path d="M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12" />}
    {name === 'muted' && <path d="m16 10 5 5m0-5-5 5" />}
    {name === 'arrow' && <path d="M3 12h17m-6-6 6 6-6 6" />}
    {name === 'pin' && <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2" /></>}
    {name === 'bolt' && <path d="m13 2-8 12h6l-1 8 9-12h-6z" />}
    {name === 'spray' && <path d="m5 20 2-8 6 2-2 7zM7 12l2-3 5 1 1 4-2 1m3-7 4-3m-3 6h5m-8-5 1-4" />}
  </svg>
}

const initial: Score = {
  phase: 'practice', standings: [], remaining: 0, countdown: 0, supply: 100, repairs: 0, dash: 0,
  exposed: false, respawn: 0, shield: false, xp: 0, tier: 0, combo: 0, captured: 0, cuts: 0, bestCombo: 0,
}

function TouchControls({ session, dash, workshop, rocket, calm, settings }: { session: Session; dash: number; workshop?: SandboxTool; rocket: boolean; calm: boolean; settings: TouchSettings }) {
  const { t, label: local } = useText()
  const stick = useRef<number | null>(null)
  const spray = useRef<number | null>(null)
  const lift = useRef<number | null>(null)
  const [pad, setPad] = useState({ x: 0, y: 0 })
  const origin = useRef({ x: 0, y: 0 })
  const [thumb, setThumb] = useState({ x: 0, y: 0 })
  const { controls } = session
  useEffect(() => {
    const reset = () => {
      stick.current = spray.current = lift.current = null
      controls.reset()
      setThumb({ x: 0, y: 0 })
      setPad({ x: 0, y: 0 })
    }
    window.addEventListener('resize', reset)
    window.addEventListener('blur', reset)
    document.addEventListener('fullscreenchange', reset)
    return () => {
      window.removeEventListener('resize', reset)
      window.removeEventListener('blur', reset)
      document.removeEventListener('fullscreenchange', reset)
    }
  }, [controls])
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (stick.current !== event.pointerId) return
    const x = event.clientX - origin.current.x
    const y = event.clientY - origin.current.y
    const radius = Math.max(settings.stickSize * .44, Math.hypot(x, y))
    session.controls.stick.set(x / radius, y / radius)
    setThumb({ x: x / radius * settings.stickSize * .34, y: y / radius * settings.stickSize * .34 })
  }
  const endMove = (event: PointerEvent<HTMLDivElement>) => {
    if (stick.current !== event.pointerId) return
    stick.current = null
    setPad({ x: 0, y: 0 })
    session.controls.stick.set(0, 0)
    setThumb({ x: 0, y: 0 })
  }
  const endSpray = (event: PointerEvent<HTMLButtonElement>) => {
    if (spray.current !== event.pointerId) return
    spray.current = null
    session.controls.touchSpray = false
  }
  const endLift = (event: PointerEvent<HTMLButtonElement>) => {
    if (lift.current !== event.pointerId) return
    lift.current = null
    controls.touchLift = false
  }
  return <div className={`touch-controls${settings.leftHanded ? ' left-handed' : ''}${settings.floating ? ' floating-stick' : ''}`}>
    <div className="joystick" role="group" aria-label={t("Move and aim")}
      onPointerDown={event => {
        if (stick.current !== null) return
        const rect = event.currentTarget.getBoundingClientRect()
        const x = event.clientX - rect.left - rect.width / 2
        const y = event.clientY - rect.top - rect.height / 2
        origin.current = settings.floating ? { x: event.clientX, y: event.clientY }
          : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        if (settings.floating) setPad({ x, y })
        stick.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }}
      onPointerMove={move} onPointerUp={endMove} onPointerCancel={endMove} onLostPointerCapture={endMove}>
      <div className="stick-face" style={{ translate: `${pad.x}px ${pad.y}px` }}>
      <span className="joystick-thumb" style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }} />
      <span className="touch-label">{t("MOVE / AIM")}</span>
      </div>
    </div>
    <div className="touch-actions">
      {!calm && <button className="touch-dash" aria-label={local(rocket ? 'Hold to climb' : 'Dash')} disabled={!rocket && dash > 0}
        onPointerDown={event => {
          if (rocket) {
            if (lift.current !== null) return
            lift.current = event.pointerId
            event.currentTarget.setPointerCapture(event.pointerId)
            session.controls.touchLift = true
          } else session.controls.requestDash()
        }}
        onPointerUp={endLift} onPointerCancel={endLift} onLostPointerCapture={endLift}
        onClick={event => { if (!rocket && event.detail === 0) session.controls.requestDash() }}><Icon name="bolt" /></button>}
      <button className="touch-spray" aria-label={local(workshop && workshop !== 'grout' ? 'Use workshop tool' : 'Hold to spray')}
        onPointerDown={event => {
          if (spray.current !== null) return
          spray.current = event.pointerId
          event.currentTarget.setPointerCapture(event.pointerId)
          session.controls.touchSpray = true
          if (workshop) session.controls.useWorkshop()
        }}
        onPointerUp={endSpray} onPointerCancel={endSpray} onLostPointerCapture={endSpray}>
        <Icon name="spray" /> {local(workshop && workshop !== 'grout' ? 'USE' : 'SPRAY')}
      </button>
    </div>
  </div>
}

export function App() {
  const host = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const resultDialog = useRef<HTMLDialogElement>(null)
  const recoveryDialog = useRef<HTMLDialogElement>(null)
  const session = useRef<Session | null>(null)
  const notification = useRef(0)
  const auraTimer = useRef(0)
  const highlightTimer = useRef(0)
  const [suggestion, setSuggestion] = useState<Moment>()
  const [draftClip, setDraftClip] = useState<Clip>()
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [playingInvite, setPlayingInvite] = useState<Invitation>()
  const recentMatch = useRef('')
  const [shareMenu, setShareMenu] = useState(false)
  const [shareMode, setShareMode] = useState<'game' | 'brainrot' | 'classic' | 'sandbox' | 'asmr'>('game')
  const [captureOpen, setCaptureOpen] = useState(false)
  const [captureLoaded, setCaptureLoaded] = useState(false)
  const focusAfterAction = useRef(false)
  const playButton = useRef<HTMLButtonElement>(null)
  const [graphicsError, setGraphicsError] = useState('')
  const [graphicsLost, setGraphicsLost] = useState(false)
  const [loadedModels, setLoadedModels] = useState(0)
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading')
  const pwa = usePwa(load === 'ready')
  const [incoming, setIncoming] = useState<InvitationResult>(() => {
    const share = parseInvitation(location.search)
    const legacy = new URLSearchParams(location.search).get('play')
    return share ?? (!pwa.installed && (legacy === 'brainrot' || legacy === 'asmr') ? { invitation: { mode: legacy } } : undefined)
  })
  const [mode, setMode] = useState<Mode>('menu')
  const [options, setOptions] = useState<ClassicOptions>(DEFAULT_CLASSIC)
  const [workshopOptions, setWorkshopOptions] = useState<SandboxOptions>(DEFAULT_SANDBOX)
  const [workshopTool, setWorkshopTool] = useState<SandboxTool>('grout')
  const [workshopView, setWorkshopView] = useState<CameraView>('isometric')
  const [confirmReset, setConfirmReset] = useState(false)
  const [score, setScore] = useState(initial)
  const [notice, setNotice] = useState('')
  const [aura, setAura] = useState('')
  const [showProject, setShowProject] = useState(true)
  const [hub, setHub] = useState<Hub>()
  const [HubPanel, setHubPanel] = useState<HubComponent>()
  const [hubError, setHubError] = useState(false)
  useEffect(() => {
    if (!hub || HubPanel) return
    let active = true
    setHubError(false)
    void import('./HubPanel').then(module => {
      if (active) setHubPanel(() => module.default)
    }).catch(() => { if (active) setHubError(true) })
    return () => { active = false }
  }, [hub, HubPanel])
  const [storageFailed, setStorageFailed] = useState(false)
  const [profile, setProfile] = useState(readProfile)
  const profileRef = useRef(profile)
  const updateProfile = useCallback((next: Profile, replace = false) => {
    profileRef.current = next
    setProfile(next)
    if (!writeProfile(next, replace)) setStorageFailed(true)
  }, [])
  const [presentation, setPresentation] = useState(loadPresentation)
  const { t, label: local } = textFor(presentation.language)
  useEffect(() => {
    document.documentElement.lang = presentation.language
    document.title = 'GROUT.IO — ' + t('Grout Bhar Denge!')
  }, [presentation.language, t])
  const presentationRef = useRef(presentation)
  const changeSettings = useCallback((settings: Presentation) => {
    presentationRef.current = settings
    setPresentation(settings)
    if (!savePresentation(settings)) setStorageFailed(true)
  }, [])
  const [attempt, setAttempt] = useState(0)
  const activeMode = useRef<Mode>('menu')
  const shortcut = useRef(new URLSearchParams(location.search).get('play'))

  const change = useCallback((next: Mode, reset = false, config?: GameOptions) => {
    activeMode.current = next
    session.current?.activate(next, reset, config)
    if (next !== 'paused') focusAfterAction.current = true
    setMode(next)
    if (next !== 'game' || reset) setCaptureOpen(false)
    if (reset || next === 'menu') {
      setSuggestion(undefined)
      setDraftClip(undefined)
      setNotice('')
      setAura('')
      setShowProject(true)
    }
    if (reset) {
      setHub(undefined)
      setShareMenu(false)
      if (next === 'menu' || config !== undefined) setPlayingInvite(undefined)
    }
    setConfirmReset(false)
    if (config !== undefined) {
      setWorkshopTool(config && 'challenge' in config ? challengeSpec(config.challenge).tools?.[0] ?? 'grout' : 'grout')
      setWorkshopView('isometric')
    }
  }, [])

  useEffect(() => {
    let current: Session | undefined
    let active = true
    const announce = (message: string) => {
      setNotice(message)
      window.clearTimeout(notification.current)
      notification.current = window.setTimeout(() => setNotice(''), 2200)
    }
    const start = async () => {
      const { Session } = await import('../game/session')
      if (!active) return
      current = new Session(host.current!, setScore, announce, () => {
        activeMode.current = 'results'
        setNotice('')
        setMode('results')
      }, run => {
        const previous = profileRef.current
        const updated = recordRun(previous, run)
        const earned = updated.profile.achievements.filter(id => !previous.achievements.includes(id))
        updateProfile(updated.profile)
        return { record: updated.record, earned }
      }, id => {
        const next = discover(profileRef.current, id)
        if (next !== profileRef.current) updateProfile(next)
      }, () => changeSettings({ ...presentationRef.current, coaching: false }), line => {
        window.clearTimeout(auraTimer.current)
        setAura(line)
        auraTimer.current = window.setTimeout(() => setAura(''), 1650)
      }, healthy => {
        setGraphicsLost(!healthy)
        if (!healthy && activeMode.current === 'game') change('paused')
      }, moment => {
        window.clearTimeout(highlightTimer.current)
        setSuggestion(moment)
        highlightTimer.current = window.setTimeout(() => setSuggestion(undefined), 4200)
      })
      session.current = current
      current.configurePresentation(presentationRef.current, profileRef.current.equipped)
      await current.load(count => { if (active) setLoadedModels(count) })
      if (!active) return
      current.run()
      setLoad('ready')
    }
    void start().catch(error => {
      if (!active) return
      if (error instanceof GraphicsError) setGraphicsError(error.message)
      setLoad('error')
    })
    return () => {
      active = false
      window.clearTimeout(notification.current)
      window.clearTimeout(auraTimer.current)
      window.clearTimeout(highlightTimer.current)
      current?.dispose()
      if (session.current === current) session.current = null
    }
  }, [attempt, change, changeSettings, updateProfile])

  useEffect(() => {
    session.current?.configurePresentation(presentation, profile.equipped)
  }, [presentation, profile.equipped, attempt])

  useEffect(() => {
    if (load !== 'ready' || incoming) return
    const play = shortcut.current
    shortcut.current = null
    if (play === 'brainrot' || play === 'asmr') {
      const url = new URL(location.href)
      url.searchParams.delete('play')
      history.replaceState(history.state, '', url)
      change('game', true, { casual: play })
    }
  }, [change, incoming, load])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog.media-gallery[open]') || recoveryDialog.current?.open || event.key !== 'Escape' || event.repeat || !['game', 'paused'].includes(activeMode.current)) return
      event.preventDefault()
      change(activeMode.current === 'paused' ? 'game' : 'paused')
    }
    const hide = () => { if (activeMode.current === 'game') change('paused') }
    const visibility = () => { if (document.hidden) hide() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', hide)
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', hide)
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [change])

  useEffect(() => {
    const modal = dialog.current
    if (mode !== 'paused') modal?.close()
    if (mode !== 'results') resultDialog.current?.close()
    if (mode === 'paused') modal?.showModal()
    else if (mode === 'results') {
      resultDialog.current?.showModal()
      resultDialog.current?.querySelector<HTMLButtonElement>('.action')?.focus()
    } else if (focusAfterAction.current) {
      if (mode === 'menu') playButton.current?.focus()
      else host.current?.focus()
      focusAfterAction.current = false
    }
  }, [mode])

  useEffect(() => {
    if (graphicsLost) recoveryDialog.current?.showModal()
    else recoveryDialog.current?.close()
  }, [graphicsLost])

  function retryLoad(low = false) {
    if (low) changeSettings({ ...presentationRef.current, graphics: 'low' })
    if (graphicsLost) change('menu', true)
    setGraphicsLost(false)
    setGraphicsError('')
    setLoadedModels(0)
    setLoad('loading')
    setAttempt(value => value + 1)
  }

  const { muted, zoom } = presentation
  function toggleSound() {
    const next = !muted
    if (session.current) {
      session.current.audio.muted = next
      if (!next) session.current.audio.unlock()
    }
    changeSettings({ ...presentation, muted: next })
  }

  function changeZoom(value: number) {
    changeSettings({ ...presentation, zoom: value })
  }

  function dismissInvite() {
    setIncoming(undefined)
    shortcut.current = null
    const url = new URL(location.href)
    url.search = ''
    history.replaceState(history.state, '', url)
  }

  function playInvite(invitation: Invitation) {
    const config: GameOptions = invitation.mode === 'brainrot' ? { casual: 'brainrot', seed: invitation.seed }
      : invitation.mode === 'asmr' ? { casual: 'asmr' } : invitation.mode === 'classic' ? invitation.classic
      : invitation.mode === 'challenge' || invitation.mode === 'daily' ? invitation.challenge : workshopOptions
    dismissInvite()
    change('game', true, config)
    setPlayingInvite(invitation)
  }

  const completed = mode === 'results' ? session.current?.resultInvitation : undefined
  const match = mode === 'results' ? session.current?.recordingInfo.match : undefined
  useEffect(() => {
    if (!match || recentMatch.current === match || completed?.target === undefined) return
    recentMatch.current = match
    rememberRun({ mode: completed.mode, score: completed.target, target: playingInvite?.target, at: Date.now() })
  }, [completed, match, playingInvite])

  const workshop = score.workshop
  const casual = score.casual
  const challenge = score.challenge
  const challengeTools = challenge ? challengeSpec(challenge.id).tools : undefined
  const editTools = casual ? undefined : workshop
  const classic = score.phase !== 'practice' && !workshop
  const tool = tools[score.tier]
  const nextTool = tools[score.tier + 1]
  const progress = nextTool ? (score.xp - tool.xp) / (nextTool.xp - tool.xp) : 1
  return <LanguageContext.Provider value={presentation.language}><main className={`game-shell state-${mode} ${classic ? 'classic' : workshop ? 'sandbox' : 'practice'}${casual ? ' ' + casual : ''}${challenge ? ' challenge-game' : ''}${presentation.reduced ? ' reduce-motion' : ''}`} style={{ '--stick-size': `${presentation.touch.stickSize}px` } as CSSProperties} onPointerDownCapture={() => {
    if (mode === 'game') session.current?.audio.unlock()
  }} onClickCapture={event => {
    if (mode === 'menu' && event.target instanceof Element && event.target.closest('button, summary')) {
      session.current?.audio.unlock()
      session.current?.audio.play('ui')
    }
  }}>
    <div className="arena" ref={host} tabIndex={-1} data-active-powers={score.activePowers} />
    {load === 'error' ? <section className="error-panel" role="alert">
      <h1>{t("Couldn’t load Grout Nagar")}</h1>
      <p>{local(graphicsError || 'The arena files could not load. Check your connection and try again.')}</p>
      {graphicsError && <p>{t("Try hardware acceleration or open this link in a browser with WebGL 2.")}</p>}
      <button className="action" onClick={() => retryLoad()}>{t("Try again")} <Icon name="arrow" /></button>
      <button className="quiet-button" onClick={() => location.reload()}>{t("Reload page")}</button>
    </section> : mode === 'menu' && hub ? HubPanel ? <HubPanel key={hub} hub={hub} session={session.current} profile={profile}
      back={() => { setHub(undefined); requestAnimationFrame(() => playButton.current?.focus()) }}
      start={config => change('game', true, config)} setProfile={updateProfile} clear={() => { clearRecentRuns(); updateProfile(freshProfile(), true) }}
      presentation={presentation} changeSettings={changeSettings} appTools={hub === 'settings' ? <>
        <PwaControls app={pwa} />
        {storageFailed && <p role="status">{t("Some changes stayed in this session. Browser storage may be unavailable, unreadable or from a newer version.")}</p>}
        <SaveBackupControls current={{ profile, presentation }} apply={backup => {
          profileRef.current = backup.profile
          presentationRef.current = backup.presentation
          setProfile(backup.profile)
          setPresentation(backup.presentation)
        }} />
      </> : undefined} /> : <div className="hub-loading" role="status">
        {local(hubError ? 'Couldn’t load this menu. Reopen the page to try again.' : 'Loading…')}
        <button className="quiet-button" onClick={() => setHub(undefined)}>{t("Back")}</button>
      </div> : mode === 'menu' ? <>
      <section className="menu">
        <div className="menu-main">
          <div className="menu-mark"><img src={import.meta.env.BASE_URL + 'favicon.svg'} width="49" height="49" alt="" /><span>{t("GROUT NAGAR")}</span><LanguagePicker settings={presentation} update={changeSettings} /></div>
          <h1>GROUT<span>.IO</span></h1>
          <div className="tagline">{t("Grout Bhar Denge!")}</div>

          {incoming && 'invitation' in incoming ? <section className="shared-entry" aria-label={t("Shared game")}>
            {(() => {
              const invite = incoming.invitation
              const task = invite.mode === 'daily' || invite.mode === 'challenge' ? challenges[invite.challenge.challenge] : undefined
              const title = task?.name ?? (invite.mode === 'brainrot' ? 'Brainrot' : invite.mode === 'asmr' ? 'Grout ASMR'
                : invite.mode === 'classic' ? 'Classic' : 'Sandbox')
              return <>
                <h2>{local(invite.mode === 'daily' ? 'Daily · ' : '')}{local(title)}</h2>
                {invite.caption && <p>{invite.caption}</p>}
                {task && <p>{local(task.objective)}</p>}
                {invite.mode === 'classic' && <p>{local(invite.classic.seconds)}{t("s ·")} {local(invite.classic.bots)} {t("AI rivals ·")} {local(difficulties[invite.classic.difficulty ?? 'standard'].label)}</p>}
                {invite.mode === 'daily' && <p>{invite.challenge.day} UTC</p>}
                {invite.target !== undefined && <p>{t("Shared target")}{invite.name && ' ' + t('from {name}', { name: invite.name })} <strong>{local(targetLabel(invite.mode, invite.target))}</strong> <small>{t("Self-reported")}</small></p>}
                <button ref={playButton} className="action play" disabled={load !== 'ready'} onClick={() => playInvite(invite)}>
                  {local(load === 'ready' ? 'Play shared game' : 'Loading the arena')} <Icon name="arrow" />
                </button>
              </>
            })()}
            <button className="quiet-button" onClick={dismissInvite}>{t("Main menu")}</button>
          </section> : <>
          {incoming && 'error' in incoming && <p role="status" className="invite-error">{local(incoming.error)}</p>}
          <button ref={playButton} className="action play" disabled={load !== 'ready'} onClick={() => change('game', true, { casual: 'brainrot' })}>
            {local(load === 'ready' ? 'Play Brainrot' : 'Loading the arena')} <Icon name="arrow" />
          </button>
          {load === 'loading' && <div className="loading-arena" role="status">
            {local(loadedModels ? 'Mistri is on the way…' : 'Grout taiyaar ho raha hai…')}
            <progress aria-label={t("Arena models loaded")} max={2} value={loadedModels} />
          </div>}
          <div className="side-modes primary-modes">
            <button className="quiet-button" disabled={load !== 'ready'} onClick={() => change('game', true, options)}>{t("Play Classic")}</button>
            <button className="quiet-button asmr-entry" disabled={load !== 'ready'} onClick={() => change('game', true, { casual: 'asmr' })}>{t("Grout ASMR")}</button>
          </div>
          <details className="match-config"><summary>{t("Classic settings")}</summary><div className="round-options">
            <label>{t("Round")} <select aria-label={t("Round")} value={options.seconds} onChange={event => setOptions({ ...options, seconds: Number(event.target.value) })}>
              {ROUND_LENGTHS.map(seconds => <option key={seconds} value={seconds}>{seconds < 180 ? t('{count}s', { count: seconds }) : t('{count} min', { count: seconds / 60 })}</option>)}
            </select></label>
            <label>{t("Bots")} <select aria-label={t("Bots")} value={options.bots} onChange={event => setOptions({ ...options, bots: Number(event.target.value) })}>
              {RIVAL_COUNTS.map(count => <option key={count} value={count}>{local(count)}</option>)}
            </select></label>
            <label>{t("Difficulty")} <select aria-label={t("Difficulty")} value={options.difficulty ?? 'standard'}
              onChange={event => setOptions({ ...options, difficulty: event.target.value as Difficulty })}>
              {difficultyKeys.map(key => <option key={key} value={key}>{local(difficulties[key].label)}</option>)}
            </select></label>
          </div></details>
          <div className="side-modes">
            <button className="quiet-button" disabled={load !== 'ready'} onClick={() => change('game', true, null)}>{t("Practice")}</button>
            <button className="quiet-button sandbox-entry" disabled={load !== 'ready'} onClick={() => change('game', true, workshopOptions)}>{t("Sandbox")}</button>
          </div>
          <nav className="extra-modes" aria-label={t("More ways to play")}>
            <button disabled={load !== 'ready'} onClick={() => setHub('challenges')}>{t("Challenges")}</button>
            <button disabled={load !== 'ready'} onClick={() => setHub('daily')}>{t("Daily Challenge")}</button>
            <button disabled={load !== 'ready'} onClick={() => setHub('cosmetics')}>{t("Wardrobe")}</button>
            <button onClick={() => setHub('stats')}>{t("Records")}</button>
            <button onClick={() => setGalleryOpen(true)}>{t("Clips")}</button>
            <button aria-expanded={shareMenu} onClick={() => setShareMenu(value => !value)}>{t("Share")}</button>
            <button onClick={() => setHub('settings')}>{t("Settings")}</button>
            {(pwa.canInstall || pwa.waiting) && <button onClick={() => setHub('settings')}>{local(pwa.waiting ? 'Update ready' : 'Install')}</button>}
          </nav>
          {shareMenu && <div className="menu-share">
            <label>{t("Link to")} <select value={shareMode} onChange={event => setShareMode(event.target.value as typeof shareMode)}>
              <option value="game">GROUT.IO</option><option value="brainrot">{t("Brainrot")}</option><option value="classic">{t("Classic")}</option>
              <option value="asmr">{t("Grout ASMR")}</option><option value="sandbox">{t("Sandbox")}</option>
            </select></label>
            <InviteActions key={shareMode} invitation={shareMode === 'game' ? undefined
              : shareMode === 'classic' ? { mode: shareMode, classic: options } : { mode: shareMode }}>{t("Copy link")}</InviteActions>
          </div>}
          </>}
        </div>

      </section>
    </> : mode !== 'results' && <>
      <header className="hud">
        <div className="hud-brand">GROUT<span>.IO</span><small>{t("GROUT NAGAR")}</small></div>
        {casual === 'brainrot' ? <CasualClock score={score} /> : casual === 'asmr' ? null : challenge ? <ChallengeHud result={challenge} finish={() => session.current?.controls.requestFinish()} /> : classic ? <MatchTimer score={score} /> : !workshop && <div className="scoreboard" aria-label={t("Territory scoreboard")}>
          <Entrants entries={[...score.standings].sort((a, b) => a.id - b.id)} />
        </div>}
        <div className="hud-actions">
          <button className="icon-button capture-toggle" aria-label={t("Recording controls")} title={t("Recording controls")} onClick={() => {
            setCaptureLoaded(true)
            setCaptureOpen(value => !value)
          }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="3.5" fill="currentColor" /></svg></button>
          <button className="icon-button sound-toggle" aria-label={local(muted ? 'Unmute sound' : 'Mute sound')} onClick={toggleSound}><Icon name={muted ? 'muted' : 'sound'} /></button>
          <button className="icon-button" aria-label={t("Pause")} onClick={() => change('paused')}><Icon name="pause" /></button>
        </div>
        {classic && !challenge && <MatchLadder entries={score.standings} />}
      </header>
      {editTools && <WorkshopHud score={editTools} allowed={challengeTools} tool={workshopTool} view={workshopView}
        onTool={value => { if (session.current) session.current.workshopTool = value; setWorkshopTool(value); host.current?.focus() }}
        onView={value => { if (session.current) session.current.workshopView = value; setWorkshopView(value) }}
        rotate={() => { session.current?.controls.rotateWorkshop(); host.current?.focus() }}
        undo={() => { session.current?.controls.undoWorkshop(); host.current?.focus() }} />}
      {mode === 'game' && casual === 'brainrot' && (score.remaining > 80 && !(score.brainrot?.actions ?? 0) || !!score.chaos?.offer.length && (score.brainrot?.actions ?? 0) > 0 && score.remaining > 77) && <div className="casual-tip">
        <span className="desktop-input">{t((score.brainrot?.actions ?? 0) > 0 ? 'Press 1 or click a power card to use it' : 'WASD to move · Hold F or click to spray · Space to dash')}</span>
        <span className="touch-input">{t((score.brainrot?.actions ?? 0) > 0 ? 'Tap a power card to use it' : 'Move with the stick · Hold Spray to fix things')}</span>
      </div>}
      {mode === 'game' && casual === 'asmr' && session.current && score.restoration &&
        <RestorationHud score={score} session={session.current} show={showProject} toggle={() => setShowProject(!showProject)} />}
      {!casual && <div className="bottom-hud">
        <div className="supply-panel">
          <div className="supply-top"><span><Icon name="spray" /> {t("GROUT SUPPLY")}</span><strong data-testid="supply">{workshop?.unlimited ? '∞' : <>{local(Math.floor(score.supply))}<small>/{local(tool.capacity)}</small></>}</strong></div>
          <div className={'supply-meter' + (score.supply < 25 ? ' low' : '')} role="meter" aria-label={t("Grout supply")}
            aria-valuenow={Math.floor(score.supply)} aria-valuemin={0} aria-valuemax={tool.capacity}><span style={{ width: `${score.supply / tool.capacity * 100}%` }} /></div>
          {classic && <div className="tool-tier">
            <span>{local(tool.name)}</span><span className="xp-pips" aria-label={nextTool ? t('{xp} of {total} XP', { xp: score.xp, total: nextTool.xp }) : t('Maximum tool tier')}>
              {Array.from({ length: 5 }, (_, i) => <i key={i} className={i < progress * 5 ? 'filled' : ''} />)}
            </span>
          </div>}
          <div className="supply-foot"><span><b data-testid="repairs">{local(score.repairs)}</b> {t("fixed")}</span><span>{t("Refill at")} <b>＋</b> {t("pads")}</span></div>
        </div>
        <div className="control-strip"><span><kbd>WASD</kbd> {local(workshop && workshopView === 'free' ? 'Pan' : 'Move')}</span>
          <span><kbd>F</kbd> {t("/ Click")} {local(workshop ? 'Use tool' : 'Spray')}</span><span className={score.dash > 0 ? 'cooling' : ''}><kbd>Space</kbd> {t("Dash")}</span>
          {workshop && <span><kbd>R</kbd> {t("Rotate")} <kbd>Z</kbd> {t("Undo")}</span>}</div>
      </div>}
      {mode === 'game' && classic && <>
        {score.countdown > 0 ? <div className="round-signal" role="status">
          <small>{t("ROUND STARTS IN")}</small><strong key={score.countdown}>{local(score.countdown)}</strong>
          <span>{t("Leave your color. Loop back to claim.")}</span>
        </div> : score.respawn > 0 ? <div className="round-signal respawn" role="status">
          <small>{t("BACK IN")}</small><strong>{local(score.respawn.toFixed(1))}</strong>
        </div> : <div className="round-feedback">
          {score.exposed ? <span className="trail-warning">{t("Trail exposed · get back to your color")}</span>
            : score.shield ? <span className="shield-status">{t("Spawn shield")}</span> : null}
          {score.combo > 1 && <span className="combo">×{local(score.combo)} {t("combo")}</span>}
        </div>}
      </>}
      {mode === 'game' && session.current && <WorldHud score={score} session={session.current} />}
      {mode === 'game' && score.secret && <button className="secret-action quiet-button"
        onClick={() => session.current?.controls.requestInteract()}><kbd>E</kbd> {t("Inspect")} {local(secrets[score.secret].name)}</button>}
      {mode === 'game' && score.chaos && !score.countdown && score.chaos.allowed?.length !== 0 && <ChaosHud chaos={score.chaos} sandbox={!!editTools}
        activate={power => { session.current?.controls.requestPower(power); host.current?.focus() }} />}
      <div role="status" className="toast">{notice}</div>
      {mode === 'game' && aura && presentation.aura && <div className="aura-caption" aria-live="polite">{aura}</div>}
      {mode === 'game' && score.coach && <aside className="coach-tip" aria-label={t("Play tip")}>
        <span>{local(score.coach)}</span><button onClick={() => session.current?.skipCoach()} aria-label={t("Skip play tips")}>×</button>
      </aside>}
      {mode === 'game' && session.current && <TouchControls settings={presentation.touch} session={session.current} calm={casual === 'asmr'} rocket={score.chaos?.active === 'rocket'} dash={workshop && workshopView === 'free' ? 1 : score.dash} workshop={workshop ? workshopTool : undefined} />}
    </>}
    {captureLoaded && session.current ? <Suspense fallback={null}><CapturePanel session={session.current} mode={mode}
      open={captureOpen} close={() => setCaptureOpen(false)} suggestion={suggestion} onClip={setDraftClip} /></Suspense>
      : suggestion && mode === 'game' && <div className="highlight-toast" role="status">{local(suggestion.caption)} {t("· Highlight detected")}</div>}
    <dialog ref={dialog} className="pause-menu" onCancel={event => event.preventDefault()} aria-labelledby="pause-title">
      {mode === 'paused' && <>
        <div className="location"><Icon name="pin" /> {t("GROUT NAGAR")}</div>
        <h2 id="pause-title">{t("On a chai break.")}</h2>
        <button className="action" autoFocus onClick={() => change('game')}>{t("Resume")} <Icon name="arrow" /></button>
        <label className="zoom-control">{t("Camera zoom")}
          <input type="range" min=".8" max="1.3" step=".01" value={1 / zoom} onChange={event => changeZoom(1 / Number(event.target.value))} />
        </label>
        <PresentationControls value={presentation} update={changeSettings} />
        {casual === 'asmr' && <label className="zoom-control">{t("Camera view")}
          <select value={workshopView} onChange={event => {
            const view = event.target.value as CameraView
            setWorkshopView(view)
            if (session.current) session.current.workshopView = view
          }}><option value="isometric">{t("Isometric")}</option><option value="third-person">{t("Third-person")}</option></select>
        </label>}
        {editTools && !challenge && <WorkshopSettings options={workshopOptions} change={value => {
          setWorkshopOptions(value)
          session.current?.configureWorkshop(value)
        }} />}
        <div className="pause-options">
          {editTools && !challenge ? <button onClick={() => confirmReset ? change('game', true) : setConfirmReset(true)}>
            {local(confirmReset ? 'Confirm reset' : 'Reset world')}</button> : <button onClick={() => change('game', true)}>{t("Restart")}</button>}
          <button onClick={() => setGalleryOpen(true)}>{local(draftClip ? 'Review recording' : 'Clips')}</button>
          <button onClick={() => change('menu', true)}>{t("Main menu")}</button>
          <button aria-label={local(muted ? 'Unmute sound' : 'Mute sound')} onClick={toggleSound}><Icon name={muted ? 'muted' : 'sound'} /></button>
        </div>
      </>}
    </dialog>
    <dialog ref={recoveryDialog} className="pause-menu" onCancel={event => event.preventDefault()} aria-labelledby="graphics-title">
      {graphicsLost && <>
        <h2 id="graphics-title">{t("Graphics connection lost")}</h2>
        <p>{t("Play is paused while the browser restores graphics. If it stays here, restart at Low graphics.")}</p>
        <button className="action" onClick={() => retryLoad(true)}>{t("Restart at Low graphics")}</button>
        <button className="quiet-button" onClick={() => location.reload()}>{t("Reload page")}</button>
      </>}
    </dialog>
    <dialog ref={resultDialog} className="result-menu" onCancel={event => event.preventDefault()} aria-labelledby="result-title">
      {mode === 'results' && (casual ? <CasualResults score={score} name={profile.name}
        replay={() => change('game', true)} menu={() => change('menu', true)} /> : challenge
        ? <ChallengeResults score={score} name={profile.name} best={(challenge.day ? profile.daily[dailyKey(challenge.day)] : profile.best[challenge.id])?.score} retry={() => change('game', true)} menu={() => change('menu', true)} />
        : <MatchResults score={score} name={profile.name} replay={() => change('game', true)} menu={() => change('menu', true)} />)}
      {completed && playingInvite?.target !== undefined && completed.target !== undefined && <p className="shared-result">
        {t(completed.target > playingInvite.target ? 'You beat the shared target.' : completed.target === playingInvite.target
          ? 'You matched the shared target.' : 'The shared target is still ahead.')}{' '}
        {local(targetLabel(completed.mode, completed.target))} {t("vs")} {local(targetLabel(completed.mode, playingInvite.target))} {t("(self-reported).")}
      </p>}
      {completed && <FriendInvite invitation={completed} name={profile.name} />}
      {mode === 'results' && draftClip && <button className="quiet-button" onClick={() => setGalleryOpen(true)}>{t("Review recording")}</button>}
    </dialog>
    {galleryOpen && <Suspense fallback={null}><MediaGallery draft={draftClip} close={() => setGalleryOpen(false)} /></Suspense>}
  </main></LanguageContext.Provider>
}
