import { Vector2, Vector3 } from 'three'
import type { GameScene } from '../render/scene'
import { type Command, type Worker } from '../core/simulation'

const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'Space'])

export class Controls {
  readonly stick = new Vector2()
  touchSpray = false
  private readonly pressed = new Set<string>()
  private readonly pointer = new Vector2()
  private readonly movement = new Vector2()
  private readonly target = new Vector3()
  private readonly abort = new AbortController()
  private aiming = false
  private mousePointer: number | null = null
  private dash = false

  constructor(canvas: HTMLCanvasElement, active: () => boolean) {
    const options = { signal: this.abort.signal }
    window.addEventListener('keydown', event => {
      if (!active() || !keys.has(event.code) || (event.code === 'Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) return
      event.preventDefault()
      if (event.repeat) return
      if (event.code === 'Space') this.dash = true
      this.pressed.add(event.code)
    }, options)
    window.addEventListener('keyup', event => this.pressed.delete(event.code), options)
    canvas.addEventListener('pointerdown', event => {
      if (!active() || event.button !== 0) return
      if (event.pointerType === 'mouse') {
        this.pointer.set(event.clientX, event.clientY)
        this.aiming = true
        this.mousePointer = event.pointerId
        canvas.setPointerCapture(event.pointerId)
      }
    }, options)
    canvas.addEventListener('pointermove', event => {
      if (active() && event.pointerType === 'mouse') {
        this.pointer.set(event.clientX, event.clientY)
        this.aiming = true
      }
    }, options)
    canvas.addEventListener('pointerleave', () => { if (this.mousePointer === null) this.aiming = false }, options)
    const release = (event: PointerEvent) => { if (event.pointerId === this.mousePointer) this.mousePointer = null }
    window.addEventListener('pointerup', release, options)
    window.addEventListener('pointercancel', release, options)
    canvas.addEventListener('lostpointercapture', release, options)
    window.addEventListener('blur', () => this.reset(), options)
  }

  command(scene: GameScene, player: Worker): Command {
    const has = (a: string, b: string) => Number(this.pressed.has(a) || this.pressed.has(b))
    const x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + this.stick.x
    const z = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + this.stick.y
    scene.screenDirection(x, z, this.movement)
    let ax = this.movement.x
    let az = this.movement.y
    if (!this.touchSpray && this.stick.lengthSq() === 0 && this.aiming && scene.pointAt(this.pointer.x, this.pointer.y, this.target)) {
      ax = this.target.x - player.x
      az = this.target.z - player.z
    }
    const dash = this.dash
    this.dash = false
    return {
      moveX: this.movement.x, moveZ: this.movement.y, aimX: ax, aimZ: az,
      spray: this.mousePointer !== null || this.touchSpray || this.pressed.has('KeyF'), dash,
    }
  }

  requestDash() {
    this.dash = true
  }

  reset() {
    this.stick.set(0, 0)
    this.pressed.clear()
    this.mousePointer = null
    this.touchSpray = this.aiming = this.dash = false
  }

  dispose() {
    this.reset()
    this.abort.abort()
  }
}
