import { textFor } from '../i18n'
import { openWebGL } from './render/webgl'
import type { Presentation } from './presentation'
import { restorationTypes, type CasualMode, type CasualOptions, type GroutColor, type RestorationId } from './core/restoration'
import { locals } from './core/brainrot'
import { challengeSpec, type ChallengeOptions, type ChallengeResult } from './core/challenges'
import { secrets, type SecretId } from './core/secrets'
import type { AchievementId, CosmeticId, RunRecord } from './profile'
import { worldEvents, type WorldEventId } from './core/worldEvents'
import { powers, type PowerId } from './core/powers'
import { auraCaption, coachSteps, HighlightLog, progressCoach, SubtitleGate, type Moment } from './feedback'
import { GameAudio } from './audio'
import { DEFAULT_CLASSIC, tools, type ClassicOptions, type Phase, type Standing } from './core/classic'
import { FixedClock } from './core/clock'
import { DEFAULT_SANDBOX, type CameraView, type SandboxOptions, type SandboxTool } from './core/sandbox'
import { Simulation, type GameEvent } from './core/simulation'
import { Controls } from './input/controls'
import { GameScene } from './render/scene'
import type { Invitation } from './invitation'

export type Mode = 'menu' | 'game' | 'paused' | 'results'
export interface Score {
  phase: Phase
  highlight?: string
  restorationImages?: { before: HTMLCanvasElement; after?: HTMLCanvasElement }
  standings: Standing[]
  remaining: number
  countdown: number
  supply: number
  repairs: number
  dash: number
  exposed: boolean
  respawn: number
  shield: boolean
  xp: number
  tier: number
  combo: number
  captured: number
  cuts: number
  bestCombo: number
  challenge?: ChallengeResult
  destroyed?: number
  powersUsed?: PowerId[]
  record?: string
  earned?: AchievementId[]
  coach?: string
  secret?: SecretId
  activePowers?: number
  world?: { id: WorldEventId; warning: number; health: number; seconds: number }
  ride?: 'loader' | 'buffalo'
  chaos?: { allowed?: readonly PowerId[]; meter: number; offer: PowerId[]; active?: PowerId; remaining: number; cooldown: number }
  casual?: CasualMode
  brainrot?: { points: number; actions: number; variety: number }
  restoration?: { featured: RestorationId; hits: number; total: number; complete: number; strokes: number; color: GroutColor }
  workshop?: { unlimited: boolean; built: number; broken: number; undo: number; turn: number }
}

export type GameOptions = ClassicOptions | SandboxOptions | ChallengeOptions | CasualOptions | null
const messages = {
  repair: 'Pothole? Kahan pothole? +7 grout',
  rebuild: 'Jugaad complete! Barricade back.',
  pickup: 'Grout ki delivery!',
  empty: 'Out of grout. Find a ＋ pad.',
  build: 'Naya jugaad! Piece placed.',
  smash: 'Dhadam!',
  restore: 'Grout bhar diya! Piece repaired.',
  shove: 'Hatt, bhai!',
  salvage: 'Workshop edit updated.',
} as const

export class Session {
  readonly audio = new GameAudio()
  readonly controls: Controls
  mode: Mode = 'menu'
  private zoom = 1
  workshopTool: SandboxTool = 'grout'
  private cameraView: CameraView = 'isometric'
  get workshopView() { return this.cameraView }
  set workshopView(value: CameraView) { this.cameraView = value; this.scheduleFrame() }
  private game = new Simulation()
  private options: GameOptions = DEFAULT_CLASSIC
  private readonly scene: GameScene
  private readonly clock = new FixedClock(30)
  private frame = 0
  private ready = false
  private graphicsLost = false
  private readonly lifecycle = new AbortController()
  private alpha = 0
  private last = 0
  private lastReport = 0
  private seed = 93103
  private activeSeed = 0
  private restorationImages?: Score['restorationImages']
  get resultInvitation(): Invitation | undefined {
    const game = this.game
    const options = this.options
    if (game.phase !== 'results') return
    if (game.brainrot) return { mode: 'brainrot', seed: this.activeSeed, target: game.brainrot.points }
    if (game.casual === 'asmr') return { mode: 'asmr', target: game.restoration?.complete }
    if (options && 'challenge' in options && game.challenge) return { mode: options.day ? 'daily' : 'challenge',
      challenge: options, target: Math.round(game.challenge.result.score) }
    if (options && 'seconds' in options && game.classic) return { mode: 'classic',
      classic: { ...options, seed: this.activeSeed }, target: Math.round(game.percent(1) * 100) }
  }
  private casualSeed = Math.floor(Math.random() * 0x100000000)
  private aura = true
  private nextAura = 0
  private nextVibration = 0
  private motion = matchMedia('(prefers-reduced-motion: reduce)').matches
  private recorded = false
  private personalRecord = ''
  private earned: AchievementId[] = []
  private coaching = true
  private coachStep = 0
  private dialogue = textFor('en')
  private subtitles = new SubtitleGate()
  private match = ''
  private moments = new HighlightLog('', 'practice')
  private highlightSuggestions = true
  private nextHighlight = 0
  private capture?: { frame: (canvas: HTMLCanvasElement, now: number, point: () => { x: number; y: number }, gameTime: number) => void; finish: () => void; cancel: () => void }
  get recordingInfo() { return { match: this.match, mode: this.moments.mode } }
  attachCapture(capture: NonNullable<Session['capture']>) {
    if (this.mode !== 'game' || this.graphicsLost || this.capture) return false
    this.capture = capture
    return true
  }
  detachCapture(capture: NonNullable<Session['capture']>) {
    if (this.capture === capture) this.capture = undefined
  }

  constructor(host: HTMLElement, private readonly score: (value: Score) => void,
    private readonly notice: (text: string) => void, private readonly onFinish: () => void,
    private readonly onRecord: (record: RunRecord) => { record: string; earned: AchievementId[] },
    private readonly onDiscovery: (id: SecretId) => void, private readonly onCoachDone: () => void,
    private readonly onAura: (line: string) => void, onGraphics: (healthy: boolean) => void, private readonly onHighlight: (moment: Moment) => void) {
    this.scene = new GameScene(host, openWebGL(), this.scheduleFrame, healthy => {
      this.graphicsLost = !healthy
      this.controls.reset()
      this.clock.reset()
      this.last = 0
      if (!healthy) {
        this.capture?.finish()
        cancelAnimationFrame(this.frame)
        this.frame = 0
        this.audio.suspend()
      } else this.scheduleFrame()
      onGraphics(healthy)
    })
    this.controls = new Controls(this.scene.canvas, () => this.mode === 'game', () => !!this.game.sandbox, (x, y) => {
      if (this.workshopView !== 'free' || !this.game.sandbox) return false
      this.scene.dragCamera(x * this.controls.touch.cameraSensitivity, y * this.controls.touch.cameraSensitivity)
      return true
    })
    document.addEventListener('visibilitychange', () => {
      this.controls.reset()
      this.clock.reset()
      this.last = 0
      if (document.hidden) {
        this.capture?.finish()
        cancelAnimationFrame(this.frame)
        this.frame = 0
        this.audio.suspend()
      } else this.scheduleFrame()
    }, { signal: this.lifecycle.signal })
    window.addEventListener('pagehide', event => {
      this.capture?.finish()
      this.controls.reset()
      this.audio.suspend()
      if (!event.persisted) this.flushRecord()
    }, { signal: this.lifecycle.signal })
  }

  async load(progress: (count: number) => void) {
    await this.scene.load(progress)
  }

  run() {
    this.ready = true
    this.report()
    this.scheduleFrame()
  }

  activate(mode: Mode, restart = false, options?: GameOptions) {
    const previous = this.mode
    if (restart || mode !== 'game') this.capture?.finish()
    this.mode = mode
    this.controls.reset()
    this.clock.reset()
    this.last = performance.now()
    if (mode === 'game') this.audio.unlock()
    this.scheduleFrame()
    if (restart) {
      this.flushRecord()
      this.recorded = false
      this.personalRecord = ''
      this.earned = []
      this.coachStep = 0
      this.subtitles = new SubtitleGate()
      this.nextHighlight = 0
      this.restorationImages = undefined
      this.nextAura = this.nextVibration = 0
      if (options !== undefined) this.options = options
      const current = mode === 'game' ? this.options : null
      const casual = current && 'casual' in current ? current : undefined
      const challenge = current && 'challenge' in current ? current : undefined
      const spec = challenge && challengeSpec(challenge.challenge)
      const workshop = casual ? { ...DEFAULT_SANDBOX, unlimited: casual.casual === 'asmr' }
        : current && 'gravity' in current ? current : spec && spec.bots === undefined
        ? { ...DEFAULT_SANDBOX, unlimited: false } : undefined
      const classic = current && 'seconds' in current ? current : spec?.bots !== undefined
        ? { seconds: spec.seconds, bots: spec.bots, difficulty: spec.difficulty,
          events: challenge?.challenge === 'rivals', botPowers: challenge?.challenge === 'rivals' } : undefined
      if (options !== undefined) {
        this.workshopTool = spec?.tools?.[0] ?? 'grout'
        this.workshopView = 'isometric'
      }
      this.activeSeed = (casual ? casual.seed ?? this.casualSeed++ : challenge ? challenge.seed : classic ? classic.seed ?? this.seed++ : 93103) >>> 0
      this.game = new Simulation(this.activeSeed, classic, workshop, challenge || undefined, casual?.casual)
      this.match = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
      this.moments = new HighlightLog(this.match, casual?.casual ?? (challenge ? 'challenge' : classic ? 'classic' : workshop ? 'sandbox' : 'practice'))
      this.alpha = 0
      if (previous === 'paused' || previous === 'results') this.scene.resetCamera()
      this.report()
      if (mode === 'game') this.audio.play(this.game.classic ? 'countdown' : 'start')
    }
  }

  configureWorkshop(options: SandboxOptions) {
    if (this.game.challenge || this.game.casual) return
    this.options = options
    this.game.configureWorkshop(options)
    this.scheduleFrame()
    this.report()
  }

  configurePresentation(settings: Presentation, cosmetic: CosmeticId) {
    this.dialogue = textFor(settings.subtitles === 'auto' ? settings.language : settings.subtitles)
    this.scene.setLanguage(settings.language)
    this.controls.touch = settings.touch
    this.audio.muted = settings.muted
    this.zoom = settings.zoom
    this.motion = settings.reduced
    this.aura = settings.aura
    this.highlightSuggestions = settings.highlights
    this.scene.configure(settings.reduced, settings.shake, cosmetic, settings.graphics)
    this.audio.configure(settings)
    this.scheduleFrame()
    if (this.coaching !== settings.coaching) {
      this.coaching = settings.coaching
      if (settings.coaching) this.coachStep = 0
      this.report()
    }
  }

  skipCoach() {
    this.coaching = false
    this.onCoachDone()
    this.report()
  }

  previewCosmetic(id?: CosmeticId, orbit = 0) {
    this.scene.previewCosmetic(id, orbit)
    this.scheduleFrame()
  }

  private flushRecord() {
    const game = this.game
    if (this.recorded || !game.time) return
    this.recorded = true
    const actor = game.workers[0]
    const { record, earned } = this.onRecord({
      casual: game.casual && { mode: game.casual, score: game.brainrot?.points ?? game.restoration?.complete ?? 0 },
      mode: game.challenge ? 'challenge' : game.classic ? 'classic' : game.sandbox ? 'sandbox' : 'practice',
      finished: game.phase === 'results', rank: game.classic ? game.standings().find(entry => entry.id === 1)!.rank : 1,
      territory: game.classic ? game.percent(1) : 0, peakTerritory: game.peakTerritory,
      captured: actor.captured, repairs: actor.repairs,
      potholes: [...game.potholesFilled], destroyed: actor.destroyed, built: game.sandbox?.structuresBuilt ?? 0,
      ownBroken: game.sandbox?.ownBroken ?? 0, chaos: actor.chaos.earned, bossWins: actor.bossWins,
      combo: actor.bestCombo, powers: { ...actor.chaos.activations }, hits: [...game.powerHits],
      lead: game.peakLead, deficit: game.peakDeficit, finalComeback: game.peakDeficit >= 5 && game.leadSince > game.time - 5,
      expert: game.difficulty === 'expert', challenge: game.challenge?.result,
    })
    this.personalRecord = record
    this.earned = earned
    if (earned.length) this.audio.play('achievement')
  }

  dispose() {
    this.ready = false
    this.lifecycle.abort()
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    this.scene.dispose()
    this.capture?.cancel()
    this.audio.dispose()
  }

  private report() {
    const actor = this.game.workers[0]
    const world = this.game.sandbox
    const encounter = this.game.world.encounter
    const brainrot = this.game.brainrot
    const project = this.game.restoration
    const featured = project?.featured
    this.score({
      phase: this.game.phase, casual: this.game.casual,
      highlight: this.moments.moments.find(moment => moment.significance >= 4)?.caption,
      restorationImages: this.game.phase === 'results' ? this.restorationImages : undefined,
      brainrot: brainrot && { points: brainrot.points, actions: brainrot.actions, variety: brainrot.variety },
      restoration: project && featured && { featured: featured.id, hits: featured.strokes.length,
        total: project.sites.length, complete: project.complete, strokes: project.strokes, color: project.color },
      challenge: this.game.challenge && { ...this.game.challenge.result },
      destroyed: actor.destroyed, powersUsed: [...actor.chaos.used], record: this.personalRecord, earned: this.earned,
      coach: this.coaching && this.game.classic && !this.game.challenge && this.game.phase === 'playing' ? coachSteps[this.coachStep] : undefined,
      secret: this.game.nearSecret, standings: world ? [] : this.game.standings(), remaining: this.game.remaining, countdown: this.game.countdown,
      supply: actor.supply, repairs: actor.repairs, dash: actor.dash, exposed: actor.path.length > 0,
      respawn: actor.respawnAt ? Math.max(0, actor.respawnAt - this.game.time) : 0,
      shield: actor.shieldUntil > this.game.time, xp: actor.xp, tier: actor.tier, combo: actor.combo,
      captured: actor.captured, cuts: actor.cuts, bestCombo: actor.bestCombo,
      world: encounter && { id: encounter.id, warning: Math.max(0, encounter.starts - this.game.time), health: encounter.health,
        seconds: Math.max(0, encounter.ends - this.game.time) },
      ride: this.game.parkedRide?.id, activePowers: this.game.workers.filter(worker => worker.chaos.active).length,
      chaos: (this.game.classic || world) && this.game.casual !== 'asmr' ? { allowed: this.game.challenge?.spec.powers, meter: actor.chaos.meter, offer: actor.chaos.offer,
        active: actor.chaos.active?.id, remaining: Math.max(0, (actor.chaos.active?.ends ?? 0) - this.game.time),
        cooldown: Math.max(0, actor.chaos.cooldownUntil - this.game.time) } : undefined,
      workshop: world && { unlimited: world.options.unlimited, built: world.built, broken: world.broken,
        undo: world.undoDepth, turn: world.target?.turn ?? 0 },
    })
  }

  private feedback(events: GameEvent[]) {
    if (events.length) {
      const moment = this.moments.add(this.game, events, this.game.sandbox ? this.workshopView : 'isometric')
      if (moment && this.highlightSuggestions && this.game.time >= this.nextHighlight && this.game.casual !== 'asmr') {
        this.nextHighlight = this.game.time + 8
        this.onHighlight(moment)
      }
    }
    let message = ''
    let priority = 0
    let aura = ''
    const announce = (text: string, weight: number) => {
      if (weight < priority) return
      message = this.dialogue.label(text)
      priority = weight
    }
    for (const event of events) {
      this.scene.onEvent(event)
      if (event.kind === 'cut' && event.other === 1) {
        this.audio.play('hit')
        announce('Arre wah! Rival trail cut.', 3)
      }
      if (event.kind === 'world-impact' && event.world === 'baraat') this.audio.play('festival')
      if (event.kind === 'world' && event.world === 'stampede') this.audio.play('buffalo')
      if (event.kind === 'power-step' && event.power === 'loader' && event.team === 1) this.audio.play('engine')
      if (event.kind === 'power-step' && event.power === 'buffalo' && event.team === 1) this.audio.play('buffalo')
      if (event.team !== 1) continue
      if (this.aura && this.game.casual !== 'asmr' && this.game.time >= this.nextAura) {
        aura ||= auraCaption(this.game, event)
      }
      const loss = event.kind === 'finish' && !this.game.casual && (this.game.challenge
        ? this.game.challenge.result.status === 'failed' : this.game.standings()[0]?.id !== 1)
      if (this.controls.touch.haptics && this.game.time >= this.nextVibration && typeof navigator.vibrate === 'function') {
        const strength = event.kind === 'finish' && !loss ? 55 : event.kind === 'power' || event.kind === 'smash'
          || event.kind === 'break' || event.kind === 'capture' && (event.value ?? 0) >= 10 ? 30
          : event.kind === 'repair' || event.kind === 'transform' ? 12 : 0
        if (strength) {
          navigator.vibrate(strength)
          this.nextVibration = this.game.time + .25
        }
      }
      this.audio.play(loss ? 'loss' : event.kind, (event.x - this.game.workers[0].x) / 8)
      if (event.kind === 'secret' && event.secret) {
        this.onDiscovery(event.secret)
        announce(this.dialogue.t('Discovered · {name}', { name: this.dialogue.label(secrets[event.secret].name) }), 7)
      } else if (event.kind === 'transform' && event.restoration && this.game.casual !== 'asmr') {
        announce(restorationTypes[event.restoration].line, 6)
      } else if (event.kind === 'reaction' && event.local) {
        const local = locals[event.local]
        announce(`${this.dialogue.label(local.name)} · ${this.dialogue.label(event.value ? local.cheers : local.panic)}`, 7)
      } else if (event.kind === 'world' && event.world) {
        announce(worldEvents[event.world].line, 6)
      } else if (event.kind === 'world-action' && event.world) {
        announce(event.world === 'boss' ? 'Thekedaar on chai break!' : 'Jugaad successful!', 6)
      } else if (event.kind === 'power' && event.power) {
        announce(this.dialogue.t('{name} · THEKEDAAR MODE!', { name: this.dialogue.label(powers[event.power].name) }), 5)
      } else if (event.kind === 'power-end' && event.power) {
        announce(this.dialogue.t('{name} ended', { name: this.dialogue.label(powers[event.power].name) }), 5)
      } else if (event.kind in messages) {
        announce(messages[event.kind as keyof typeof messages], 1)
      } else if (event.kind === 'cut') {
        announce(event.other ? 'Arre yaar! Your trail got cut.' : 'Arre yaar! Trail lost.', 4)
      } else if (event.kind === 'capture') {
        const count = event.value ?? 0
        const line = count >= 25 ? 'Poora mohalla!' : count >= 10 ? 'Kya closing hai!' : 'Loop sealed!'
        announce(this.dialogue.t('{line} +{count} turf', { line: this.dialogue.label(line), count }), 3)
      } else if (event.kind === 'upgrade') {
        announce(this.dialogue.t('{name} unlocked!', { name: this.dialogue.label(tools[event.value ?? 0].name) }), 4)
      } else if (event.kind === 'break') {
        announce('Raasta clear! Spray to rebuild.', 2)
      }
    }
    if (aura) {
      this.onAura(this.dialogue.label(aura))
      this.nextAura = this.game.time + 5.5
    }
    if (this.subtitles.accept(message, priority, this.game.time)) {
      this.notice(message)
      if (priority >= 4) this.audio.play('dialogue')
    }
  }

  get highlightEvents(): readonly Moment[] { return this.moments.moments }

  private restorationImage() {
    const source = this.scene.canvas
    const thumbnail = document.createElement('canvas')
    const scale = Math.min(1, 480 / Math.max(source.width, source.height))
    thumbnail.width = Math.max(1, Math.round(source.width * scale))
    thumbnail.height = Math.max(1, Math.round(source.height * scale))
    thumbnail.getContext('2d')?.drawImage(source, 0, 0, thumbnail.width, thumbnail.height)
    return thumbnail
  }

  private readonly scheduleFrame = () => {
    if (this.ready && !this.frame && !document.hidden && !this.graphicsLost) this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const elapsed = this.last ? Math.max(0, (now - this.last) / 1000) : 1 / 60
    const delta = Math.min(elapsed, .085)
    this.last = now
    if (this.mode === 'game') {
      this.alpha = this.clock.advance(elapsed, () => {
        if (this.game.phase === 'results') return
        const command = this.controls.command(this.scene, this.game.workers[0], this.game.sandbox ? this.workshopTool : undefined)
        if (this.game.sandbox && this.workshopView === 'free') {
          this.scene.pan(command.moveX, command.moveZ)
          command.moveX = command.moveZ = 0
          command.dash = false
        }
        this.game.step(command)
        this.feedback(this.game.events)
        if (this.coaching && this.game.classic && !this.game.challenge && this.game.phase === 'playing') {
          this.coachStep = progressCoach(this.game, this.coachStep)
          if (this.coachStep === coachSteps.length) this.skipCoach()
        }
      })
      if (this.game.phase === 'results') {
        if (this.restorationImages && this.game.restoration?.complete) {
          this.scene.render(this.game, 1, delta, elapsed, this.motion ? 0 : this.game.time, 'game', this.zoom, this.workshopView)
          this.restorationImages.after = this.restorationImage()
        }
        this.flushRecord()
        this.activate('results')
        this.alpha = 1
        this.report()
        this.onFinish()
      } else if (now - this.lastReport > 90) {
        this.lastReport = now
        this.report()
      }
    }
    this.audio.tick(this.mode === 'game' ? this.game.casual ?? (this.game.classic ? 'classic' : 'sandbox') : undefined)
    if (this.mode === 'game' && this.game.casual !== 'asmr' && this.game.workers[0].spraying) this.audio.play('spray')
    this.scene.render(this.game, this.alpha, delta, elapsed,
      this.motion ? 0 : this.mode === 'menu' ? now / 1000 : this.game.time, this.mode, this.zoom,
      this.game.sandbox ? this.workshopView : 'isometric')
    if (this.mode === 'game' && this.game.casual === 'asmr' && !this.restorationImages) {
      this.restorationImages = { before: this.restorationImage() }
    }
    if (this.mode === 'game') this.capture?.frame(this.scene.canvas, now, () => this.scene.screenPoint(this.game.workers[0]), this.game.time)
    if (this.mode !== 'paused') this.scheduleFrame()
  }
}
