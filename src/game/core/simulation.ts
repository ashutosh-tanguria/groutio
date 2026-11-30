import { CELLS, WIDTH, cellAt, cellX, cellZ, createTerrain, depots, potholes } from './map'

export const STEP = 1 / 60
export const RANGE = 5.4
const CAPACITY = 100
const SPRAY_INTERVAL = .085
const BRUSH = .83
const PROTECTION = .28
const PLAYER_SPEED = 5.2
const BODY_RADIUS = .31

export interface Command {
  moveX: number
  moveZ: number
  aimX: number
  aimZ: number
  spray: boolean
  dash: boolean
}

export const idle: Command = { moveX: 0, moveZ: 0, aimX: 0, aimZ: -1, spray: false, dash: false }

export interface Worker {
  id: 1 | 2
  x: number
  z: number
  prevX: number
  prevZ: number
  aimX: number
  aimZ: number
  moving: boolean
  spraying: boolean
  supply: number
  repairs: number
  dash: number
  dashTime: number
  dashX: number
  dashZ: number
  sprayCooldown: number
}

export interface GameEvent {
  kind: 'paint' | 'repair' | 'refill' | 'dash' | 'empty'
  x: number
  z: number
  team: number
}

const worker = (id: 1 | 2, x: number, z: number): Worker => ({
  id, x, z, prevX: x, prevZ: z, aimX: 0, aimZ: id === 1 ? -1 : 1,
  moving: false, spraying: false, supply: CAPACITY, repairs: 0,
  dash: 0, dashTime: 0, dashX: 0, dashZ: 0, sprayCooldown: 0,
})

const finite = (n: number) => Number.isFinite(n) ? n : 0

export class Simulation {
  readonly blocked = createTerrain()
  readonly owner = new Uint8Array(CELLS)
  readonly damage = new Uint8Array(CELLS)
  readonly changedAt = new Float32Array(CELLS)
  readonly counts = new Uint16Array(3)
  readonly claimable = CELLS - this.blocked.reduce((sum, value) => sum + value, 0)
  readonly workers = [worker(1, 10.5, 17.5), worker(2, 19.5, 7.5)] as const
  readonly dirty = new Set<number>()
  readonly events: GameEvent[] = []
  time = 0
  private nextDecision = 0
  private nextEmpty = 0
  private target = -1
  private randomState: number

  constructor(seed = 93103) {
    this.randomState = seed >>> 0
    this.changedAt.fill(-1)
    this.counts[0] = this.claimable
    for (const [x, z] of potholes) this.damage[cellAt(x, z)] = 1
    for (const actor of this.workers) {
      const center = cellAt(actor.x, actor.z)
      for (const offset of [-WIDTH, -1, 0, 1, WIDTH]) this.setOwner(center + offset, actor.id)
    }
  }

  step(command: Command) {
    this.time += STEP
    this.events.length = 0
    this.updateWorker(this.workers[0], command, PLAYER_SPEED)
    this.updateWorker(this.workers[1], this.aiCommand(), 3.15)
  }

  percent(team: number) {
    return 100 * this.counts[team] / this.claimable
  }

  private random() {
    this.randomState = (Math.imul(1664525, this.randomState) + 1013904223) >>> 0
    return this.randomState / 4294967296
  }

  private setOwner(cell: number, team: number) {
    this.counts[this.owner[cell]]--
    this.owner[cell] = team
    this.counts[team]++
    this.changedAt[cell] = this.time
    this.dirty.add(cell)
  }

  private walkable(x: number, z: number, radius = BODY_RADIUS) {
    return [-radius, radius].every(dx => [-radius, radius].every(dz =>
      this.blocked[cellAt(x + dx, z + dz)] === 0))
  }

  private updateWorker(actor: Worker, command: Command, speed: number) {
    const mx = finite(command.moveX)
    const mz = finite(command.moveZ)
    const magnitude = Math.hypot(mx, mz)
    const moveX = mx / Math.max(1, magnitude)
    const moveZ = mz / Math.max(1, magnitude)
    const ax = finite(command.aimX)
    const az = finite(command.aimZ)
    const aimLength = Math.hypot(ax, az)
    if (aimLength > .001) {
      actor.aimX = ax / aimLength
      actor.aimZ = az / aimLength
    }
    actor.prevX = actor.x
    actor.prevZ = actor.z
    actor.dash = Math.max(0, actor.dash - STEP)
    actor.dashTime = Math.max(0, actor.dashTime - STEP)
    if (command.dash && actor.dash === 0) {
      actor.dash = 1.45
      actor.dashTime = .18
      actor.dashX = magnitude > .1 ? mx / magnitude : actor.aimX
      actor.dashZ = magnitude > .1 ? mz / magnitude : actor.aimZ
      this.emit('dash', actor)
    }
    const burst = actor.dashTime > 0
    const dx = burst ? actor.dashX * 14 : moveX * speed
    const dz = burst ? actor.dashZ * 14 : moveZ * speed
    if (this.walkable(actor.x + dx * STEP, actor.z)) actor.x += dx * STEP
    if (this.walkable(actor.x, actor.z + dz * STEP)) actor.z += dz * STEP
    actor.moving = Math.abs(actor.x - actor.prevX) + Math.abs(actor.z - actor.prevZ) > .001

    const atDepot = depots.some(depot => Math.hypot(depot.x - actor.x, depot.z - actor.z) < 1.15)
    if (atDepot && actor.supply < CAPACITY) {
      const before = actor.supply
      actor.supply = Math.min(CAPACITY, before + 50 * STEP)
      if (Math.floor(before / 20) !== Math.floor(actor.supply / 20)) this.emit('refill', actor)
    }
    actor.sprayCooldown = Math.max(0, actor.sprayCooldown - STEP)
    actor.spraying = command.spray && actor.supply >= 1
    if (!command.spray || actor.sprayCooldown > 0) return
    actor.sprayCooldown = SPRAY_INTERVAL
    if (actor.spraying) this.spray(actor)
    else if (actor.id === 1 && this.time >= this.nextEmpty) {
      this.nextEmpty = this.time + .65
      this.emit('empty', actor)
    }
  }

  private spray(actor: Worker) {
    let reach = RANGE
    for (let d = .5; d <= RANGE; d += .25) {
      if (!this.walkable(actor.x + actor.aimX * d, actor.z + actor.aimZ * d, .04)) {
        reach = d - .25
        break
      }
    }
    for (let z = Math.floor(actor.z - reach - 1); z <= actor.z + reach + 1; z++) {
      for (let x = Math.floor(actor.x - reach - 1); x <= actor.x + reach + 1; x++) {
        const cell = cellAt(x, z)
        if (this.blocked[cell] !== 0 || this.owner[cell] === actor.id || actor.supply < 1) continue
        const dx = x + .5 - actor.x
        const dz = z + .5 - actor.z
        const along = dx * actor.aimX + dz * actor.aimZ
        const across = Math.abs(dx * actor.aimZ - dz * actor.aimX)
        if (along < -.18 || along > reach || across > BRUSH || !this.clearLine(actor.x, actor.z, x + .5, z + .5)) continue
        if (this.owner[cell] && this.time - this.changedAt[cell] < PROTECTION) continue
        const repair = this.damage[cell] !== 0
        actor.supply--
        this.setOwner(cell, actor.id)
        if (repair) {
          this.damage[cell] = 0
          actor.repairs++
          actor.supply = Math.min(CAPACITY, actor.supply + 7)
        }
        this.emit(repair ? 'repair' : 'paint', actor, x + .5, z + .5)
      }
    }
  }

  private clearLine(x: number, z: number, tx: number, tz: number) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) * 4)
    for (let i = 1; i < steps; i++) {
      if (this.blocked[cellAt(x + (tx - x) * i / steps, z + (tz - z) * i / steps)] !== 0) return false
    }
    return true
  }

  private aiCommand(): Command {
    const bot = this.workers[1]
    const refill = bot.supply < 28 || this.target === -2 && bot.supply < 95
    if (refill) {
      this.target = -2
      const depot = depots[1]
      return this.steer(bot, depot.x, depot.z, false, .3)
    }
    if (this.target < 0 || this.time >= this.nextDecision) {
      this.nextDecision = this.time + 1.1
      let best = -Infinity
      for (let i = 0; i < CELLS; i++) {
        if (this.blocked[i] || this.owner[i] === bot.id) continue
        const x = cellX(i)
        const z = cellZ(i)
        const distance = Math.hypot(x - bot.x, z - bot.z)
        if (!this.clearLine(bot.x, bot.z, x, z)) continue
        const value = this.random() * 2.5 - distance * .42 + this.damage[i] * 2 + (this.owner[i] === 1 ? .8 : 0)
        if (value > best) {
          best = value
          this.target = i
        }
      }
    }
    return this.target < 0 ? idle : this.steer(bot, cellX(this.target), cellZ(this.target), true, 1.9)
  }

  private steer(actor: Worker, x: number, z: number, spray: boolean, stop: number): Command {
    let dx = x - actor.x
    let dz = z - actor.z
    const distance = Math.hypot(dx, dz)
    const moving = distance > stop
    const aimX = dx
    const aimZ = dz
    if (moving && !this.walkable(actor.x + dx / distance * .55, actor.z + dz / distance * .55)) {
      const turn = Math.atan2(dz, dx)
      for (const offset of [Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI * .75, -Math.PI * .75, Math.PI]) {
        const sx = Math.cos(turn + offset)
        const sz = Math.sin(turn + offset)
        if (this.walkable(actor.x + sx * .65, actor.z + sz * .65)) {
          dx = sx
          dz = sz
          break
        }
      }
    }
    return { moveX: moving ? dx : 0, moveZ: moving ? dz : 0, aimX, aimZ, spray: spray && distance < RANGE, dash: false }
  }

  private emit(kind: GameEvent['kind'], actor: Worker, x = actor.x, z = actor.z) {
    this.events.push({ kind, x, z, team: actor.id })
  }
}
