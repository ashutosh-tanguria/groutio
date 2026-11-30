import { Vector2, Vector3 } from 'three'
import type { GameScene } from '../render/scene'
import { type Command, type Worker } from '../core/simulation'
import type { PowerId } from '../core/powers'
import type { SandboxTool } from '../core/sandbox'

import { stickMagnitude, touchDefaults } from './touchSettings'
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'Space'])

export class Controls {
  readonly stick = new Vector2()
  touchSpray = false
  touch = touchDefaults
  private readonly pressed = new Set<string>()
  private readonly pointer = new Vector2()
  private readonly movement = new Vector2()
  private readonly target = new Vector3()
  private readonly abort = new AbortController()
  private aiming = false
  private mousePointer: number | null = null
  private dash = false
  private drag?: { id: number; x: number; y: number }
  touchLift = false
  private interact = false
  private finish = false
  private worldEvent?: Command['worldEvent']
  private ride?: Command['ride']
  private restoration?: Command['restoration']
  private power?: number | PowerId
  private workshopUse = false
  private workshopUndo = false
  private workshopTurn = 0
  private workshopPoint: Vector2 | null = null

  constructor(canvas: HTMLCanvasElement, active: () => boolean, workshop: () => boolean, dragCamera: (dx: number, dy: number) => boolean) {
    const options = { signal: this.abort.signal }
    window.addEventListener('keydown', event => {
      if (active() && !event.repeat && event.code === 'KeyE' && !(event.target instanceof HTMLInputElement)) {
        this.interact = true
      }
      if (active() && !event.repeat && /^Digit[1-3]$/.test(event.code)
        && !(event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement)) {
        this.power = Number(event.code.at(-1)) - 1
      }
      if (active() && workshop() && !event.repeat && !event.altKey && !event.metaKey
        && !(event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement)) {
        if (event.code === 'KeyR') this.rotateWorkshop()
        if (event.code === 'KeyZ') { event.preventDefault(); this.undoWorkshop() }
      }
      if (!active() || !keys.has(event.code) || (event.code === 'Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) return
      if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return
      event.preventDefault()
      if (event.repeat) return
      if (event.code === 'Space') this.dash = true
      if (event.code === 'KeyF' && workshop()) this.useWorkshop()
      this.pressed.add(event.code)
    }, options)
    window.addEventListener('keyup', event => this.pressed.delete(event.code), options)
    canvas.addEventListener('pointerdown', event => {
      if (!active() || event.button !== 0) return
      if (event.pointerType === 'touch' && dragCamera(0, 0)) {
        if (!this.drag) {
          this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
          canvas.setPointerCapture(event.pointerId)
        }
        return
      }
      if (workshop()) {
        this.useWorkshop()
        this.workshopPoint = new Vector2(event.clientX, event.clientY)
      }
      if (event.pointerType === 'mouse') {
        this.pointer.set(event.clientX, event.clientY)
        this.aiming = true
        this.mousePointer = event.pointerId
        canvas.setPointerCapture(event.pointerId)
      }
    }, options)
    canvas.addEventListener('pointermove', event => {
      if (active() && this.drag?.id === event.pointerId) {
        dragCamera(this.drag.x - event.clientX, this.drag.y - event.clientY)
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
      }
      if (active() && event.pointerType === 'mouse') {
        this.pointer.set(event.clientX, event.clientY)
        this.aiming = true
      }
    }, options)
    canvas.addEventListener('pointerleave', () => { if (this.mousePointer === null) this.aiming = false }, options)
    const release = (event: PointerEvent) => {
      if (event.pointerId === this.mousePointer) this.mousePointer = null
      if (event.pointerId === this.drag?.id) this.drag = undefined
    }
    window.addEventListener('pointerup', release, options)
    window.addEventListener('pointercancel', release, options)
    canvas.addEventListener('lostpointercapture', release, options)
    window.addEventListener('blur', () => this.reset(), options)
  }

  command(scene: GameScene, player: Worker, tool?: SandboxTool): Command {
    const has = (a: string, b: string) => Number(this.pressed.has(a) || this.pressed.has(b))
    const stickLength = this.stick.length()
    const stickScale = stickLength ? stickMagnitude(stickLength, this.touch) / stickLength : 0
    const x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + this.stick.x * stickScale
    const z = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + this.stick.y * stickScale
    scene.screenDirection(x, z, this.movement)
    let ax = this.movement.x
    let az = this.movement.y
    const pointer = this.workshopPoint ?? (!this.touchSpray && !stickScale && this.aiming ? this.pointer : null)
    const point = pointer && scene.pointAt(pointer.x, pointer.y, this.target)
    if (point) {
      ax = this.target.x - player.x
      az = this.target.z - player.z
    }
    const worldEvent = this.worldEvent
    const ride = this.ride
    this.worldEvent = this.ride = undefined
    const interact = this.interact
    const finishChallenge = this.finish
    this.interact = this.finish = false
    const restoration = this.restoration
    this.restoration = undefined
    const power = this.power
    this.power = undefined
    const dash = this.dash
    this.dash = false
    const workshop = tool && {
      tool, turn: this.workshopTurn, use: this.workshopUse, undo: this.workshopUndo,
      target: point ? { x: point.x, z: point.z } : undefined,
    }
    this.workshopUse = this.workshopUndo = false
    this.workshopPoint = null
    return {
      repairAssist: this.touchSpray ? this.touch.aimAssist : undefined,
      moveX: this.movement.x, moveZ: this.movement.y, aimX: ax, aimZ: az,
      spray: this.mousePointer !== null || this.touchSpray || this.pressed.has('KeyF'), dash, workshop, restoration, power, worldEvent, ride, interact, finishChallenge, lift: this.pressed.has('Space') || this.touchLift,
    }
  }

  requestInteract() { this.interact = true }
  requestFinish() { this.finish = true }
  requestEvent(event: NonNullable<Command['worldEvent']>) { this.worldEvent = event }
  requestRide(ride: NonNullable<Command['ride']>) { this.ride = ride }

  requestRestoration(action: NonNullable<Command['restoration']>) {
    this.restoration = { ...this.restoration, ...action }
  }
  requestPower(power: number | PowerId) { this.power = power }

  requestDash() {
    this.dash = true
  }

  useWorkshop() { this.workshopUse = true }
  undoWorkshop() { this.workshopUndo = true }
  rotateWorkshop() { this.workshopTurn = (this.workshopTurn + 1) % 4 }

  reset() {
    this.power = this.worldEvent = this.ride = this.restoration = undefined
    this.touchLift = this.interact = this.finish = false
    this.drag = undefined
    this.stick.set(0, 0)
    this.pressed.clear()
    this.mousePointer = null
    this.touchSpray = this.aiming = this.dash = false
    this.workshopUse = this.workshopUndo = false
    this.workshopPoint = null
  }

  dispose() {
    this.reset()
    this.abort.abort()
  }
}
