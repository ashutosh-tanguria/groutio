import { GameAudio } from './audio'
import { FixedClock } from './core/clock'
import { Simulation } from './core/simulation'
import { Controls } from './input/controls'
import { GameScene } from './render/scene'

export type Mode = 'menu' | 'game' | 'paused'
export interface Score {
  you: number; rival: number; supply: number; repairs: number; dash: number
}

export class Session {
  readonly audio = new GameAudio()
  readonly controls: Controls
  mode: Mode = 'menu'
  zoom = 1
  private game = new Simulation()
  private readonly scene: GameScene
  private readonly clock = new FixedClock()
  private frame = 0
  private alpha = 0
  private last = 0
  private lastReport = 0
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(host: HTMLElement, private readonly score: (value: Score) => void, private readonly notice: (text: string) => void) {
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

  activate(mode: Mode, restart = false) {
    this.mode = mode
    this.controls.reset()
    this.clock.reset()
    if (restart) {
      this.game = new Simulation()
      this.alpha = 0
      this.scene.resetCamera()
      this.report()
    }
    if (mode === 'game') this.audio.unlock()
    if (restart && mode === 'game') this.audio.play('start')
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    this.scene.dispose()
    this.audio.dispose()
  }

  private report() {
    this.score({
      you: this.game.percent(1), rival: this.game.percent(2),
      supply: this.game.workers[0].supply, repairs: this.game.workers[0].repairs,
      dash: this.game.workers[0].dash,
    })
  }

  private readonly tick = (now: number) => {
    const delta = this.last ? Math.min((now - this.last) / 1000, .085) : 1 / 60
    this.last = now
    if (this.mode === 'game') {
      this.alpha = this.clock.advance(delta, () => {
        this.game.step(this.controls.command(this.scene, this.game.workers[0]))
        for (const event of this.game.events) {
          this.scene.onEvent(event)
          if (event.team !== 1) continue
          this.audio.play(event.kind)
          if (event.kind === 'repair') this.notice('Pothole fixed! +7 grout')
          if (event.kind === 'empty') this.notice('Out of grout. Find a + refill pad.')
        }
      })
      if (now - this.lastReport > 100) {
        this.lastReport = now
        this.report()
      }
    }
    this.scene.render(this.game, this.alpha, delta,
      this.motion ? 0 : this.mode === 'menu' ? now / 1000 : this.game.time, this.mode, this.zoom)
    this.frame = requestAnimationFrame(this.tick)
  }
}
