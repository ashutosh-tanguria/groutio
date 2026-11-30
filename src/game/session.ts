import { worldEvents, type WorldEventId } from './core/worldEvents'
import { powers, type PowerId } from './core/powers'
import { GameAudio } from './audio'
import { DEFAULT_CLASSIC, tools, type ClassicOptions, type Phase, type Standing } from './core/classic'
import { FixedClock } from './core/clock'
import { type CameraView, type SandboxOptions, type SandboxTool } from './core/sandbox'
import { Simulation, type GameEvent } from './core/simulation'
import { Controls } from './input/controls'
import { GameScene } from './render/scene'

export type Mode = 'menu' | 'game' | 'paused' | 'results'
export interface Score {
  phase: Phase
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
  world?: { id: WorldEventId; warning: number; health: number; seconds: number }
  ride?: 'loader' | 'buffalo'
  chaos?: { meter: number; offer: PowerId[]; active?: PowerId; remaining: number; cooldown: number }
  workshop?: { unlimited: boolean; built: number; broken: number; undo: number; turn: number }
}

export type GameOptions = ClassicOptions | SandboxOptions | null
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
  zoom = 1
  workshopTool: SandboxTool = 'grout'
  workshopView: CameraView = 'isometric'
  private game = new Simulation()
  private options: GameOptions = DEFAULT_CLASSIC
  private readonly scene: GameScene
  private readonly clock = new FixedClock(30)
  private frame = 0
  private alpha = 0
  private last = 0
  private lastReport = 0
  private seed = 93103
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(host: HTMLElement, private readonly score: (value: Score) => void,
    private readonly notice: (text: string) => void, private readonly onFinish: () => void) {
    this.scene = new GameScene(host)
    this.controls = new Controls(this.scene.canvas, () => this.mode === 'game', () => !!this.game.sandbox)
  }

  async load() {
    await this.scene.load()
  }

  run() {
    this.report()
    this.frame = requestAnimationFrame(this.tick)
  }

  activate(mode: Mode, restart = false, options?: GameOptions) {
    const previous = this.mode
    this.mode = mode
    this.controls.reset()
    this.clock.reset()
    this.last = performance.now()
    if (mode === 'game') this.audio.unlock()
    if (restart) {
      if (options !== undefined) this.options = options
      const current = mode === 'game' ? this.options : null
      const workshop = current && 'gravity' in current ? current : undefined
      const classic = current && 'seconds' in current ? current : undefined
      if (options !== undefined) {
        this.workshopTool = 'grout'
        this.workshopView = 'isometric'
      }
      this.game = new Simulation(classic ? this.seed++ : 93103, classic, workshop)
      this.alpha = 0
      if (previous === 'paused' || previous === 'results') this.scene.resetCamera()
      this.report()
      if (mode === 'game') this.audio.play(this.game.classic ? 'countdown' : 'start')
    }
  }

  configureWorkshop(options: SandboxOptions) {
    this.options = options
    this.game.configureWorkshop(options)
    this.report()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    this.scene.dispose()
    this.audio.dispose()
  }

  private report() {
    const actor = this.game.workers[0]
    const world = this.game.sandbox
    const encounter = this.game.world.encounter
    this.score({
      phase: this.game.phase, standings: world ? [] : this.game.standings(), remaining: this.game.remaining, countdown: this.game.countdown,
      supply: actor.supply, repairs: actor.repairs, dash: actor.dash, exposed: actor.path.length > 0,
      respawn: actor.respawnAt ? Math.max(0, actor.respawnAt - this.game.time) : 0,
      shield: actor.shieldUntil > this.game.time, xp: actor.xp, tier: actor.tier, combo: actor.combo,
      captured: actor.captured, cuts: actor.cuts, bestCombo: actor.bestCombo,
      world: encounter && { id: encounter.id, warning: Math.max(0, encounter.starts - this.game.time), health: encounter.health,
        seconds: Math.max(0, encounter.ends - this.game.time) },
      ride: this.game.parkedRide?.id,
      chaos: (this.game.classic || world) ? { meter: actor.chaos.meter, offer: actor.chaos.offer,
        active: actor.chaos.active?.id, remaining: Math.max(0, (actor.chaos.active?.ends ?? 0) - this.game.time),
        cooldown: Math.max(0, actor.chaos.cooldownUntil - this.game.time) } : undefined,
      workshop: world && { unlimited: world.options.unlimited, built: world.built, broken: world.broken,
        undo: world.undoDepth, turn: world.target?.turn ?? 0 },
    })
  }

  private feedback(events: GameEvent[]) {
    let message = ''
    let priority = 0
    const announce = (text: string, weight: number) => {
      if (weight < priority) return
      message = text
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
      this.audio.play(event.kind)
      if (event.kind === 'world' && event.world) {
        announce(worldEvents[event.world].line, 6)
      } else if (event.kind === 'world-action' && event.world) {
        announce(event.world === 'boss' ? 'Thekedaar on chai break!' : 'Jugaad successful!', 6)
      } else if (event.kind === 'power' && event.power) {
        announce(`${powers[event.power].name} · THEKEDAAR MODE!`, 5)
      } else if (event.kind === 'power-end' && event.power) {
        announce(`${powers[event.power].name} ended`, 5)
      } else if (event.kind in messages) {
        announce(messages[event.kind as keyof typeof messages], 1)
      } else if (event.kind === 'cut') {
        announce(event.other ? 'Arre yaar! Your trail got cut.' : 'Arre yaar! Trail lost.', 4)
      } else if (event.kind === 'capture') {
        const count = event.value ?? 0
        const line = count >= 25 ? 'Poora mohalla!' : count >= 10 ? 'Kya closing hai!' : 'Loop sealed!'
        announce(`${line} +${count} turf`, 3)
      } else if (event.kind === 'upgrade') {
        announce(`${tools[event.value ?? 0].name} unlocked!`, 4)
      } else if (event.kind === 'break') {
        announce('Raasta clear! Spray to rebuild.', 2)
      }
    }
    if (message) this.notice(message)
  }

  private readonly tick = (now: number) => {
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
      })
      if (this.game.phase === 'results') {
        this.activate('results')
        this.alpha = 1
        this.report()
        this.onFinish()
      } else if (now - this.lastReport > 90) {
        this.lastReport = now
        this.report()
      }
    }
    this.scene.render(this.game, this.alpha, delta, elapsed,
      this.motion ? 0 : this.mode === 'menu' ? now / 1000 : this.game.time, this.mode, this.zoom,
      this.game.sandbox ? this.workshopView : 'isometric')
    this.frame = requestAnimationFrame(this.tick)
  }
}
