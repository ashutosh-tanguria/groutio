import { GameAudio } from './audio'
import { DEFAULT_CLASSIC, tools, type ClassicOptions, type Phase, type Standing } from './core/classic'
import { FixedClock } from './core/clock'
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
}

const messages = {
  repair: 'Pothole? Kahan pothole? +7 grout',
  rebuild: 'Jugaad complete! Barricade back.',
  pickup: 'Grout ki delivery!',
  empty: 'Out of grout. Find a ＋ pad.',
} as const

export class Session {
  readonly audio = new GameAudio()
  readonly controls: Controls
  mode: Mode = 'menu'
  zoom = 1
  private game = new Simulation()
  private options: ClassicOptions | null = DEFAULT_CLASSIC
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
    this.controls = new Controls(this.scene.canvas, () => this.mode === 'game')
  }

  async load() {
    await this.scene.load()
  }

  run() {
    this.report()
    this.frame = requestAnimationFrame(this.tick)
  }

  activate(mode: Mode, restart = false, options?: ClassicOptions | null) {
    const previous = this.mode
    this.mode = mode
    this.controls.reset()
    this.clock.reset()
    this.last = performance.now()
    if (mode === 'game') this.audio.unlock()
    if (restart) {
      if (options !== undefined) this.options = options
      this.game = new Simulation(this.options && mode === 'game' ? this.seed++ : 93103,
        mode === 'game' ? this.options ?? undefined : undefined)
      this.alpha = 0
      if (previous === 'paused' || previous === 'results') this.scene.resetCamera()
      this.report()
      if (mode === 'game') this.audio.play(this.game.classic ? 'countdown' : 'start')
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    this.scene.dispose()
    this.audio.dispose()
  }

  private report() {
    const actor = this.game.workers[0]
    this.score({
      phase: this.game.phase, standings: this.game.standings(), remaining: this.game.remaining, countdown: this.game.countdown,
      supply: actor.supply, repairs: actor.repairs, dash: actor.dash, exposed: actor.path.length > 0,
      respawn: actor.respawnAt ? Math.max(0, actor.respawnAt - this.game.time) : 0,
      shield: actor.shieldUntil > this.game.time, xp: actor.xp, tier: actor.tier, combo: actor.combo,
      captured: actor.captured, cuts: actor.cuts, bestCombo: actor.bestCombo,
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
      if (event.team !== 1) continue
      this.audio.play(event.kind)
      if (event.kind in messages) {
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
        this.game.step(this.controls.command(this.scene, this.game.workers[0]))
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
      this.motion ? 0 : this.mode === 'menu' ? now / 1000 : this.game.time, this.mode, this.zoom)
    this.frame = requestAnimationFrame(this.tick)
  }
}
