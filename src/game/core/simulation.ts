import { CELLS, bags, barricades, cellAt, cellX, cellZ, depots, neighbors, potholes } from './map'
import {
  COMBO_WINDOW, COUNTDOWN, DIRECT_INTERVAL, DIRECT_REACH, REPAIR_REFUND, RESPAWN_DELAY, SHIELD_TIME, SPAWN_SHIELD, STEP, TRAIL_COST,
  crews, tools, type ClassicOptions, type Phase, type Standing,
} from './classic'
import { ClassicRival } from './rival'
import { difficultyKeys, type Difficulty } from './rivalProfiles'
import { Sandbox, type SandboxOptions, type SandboxTool, type WorkshopEvent } from './sandbox'
import { Chaos, drive, powers, wavePosition, WAVE_HALF_WIDTH, WAVE_WARNING, type PowerId } from './powers'
import { Territory } from './territory'

export { STEP } from './classic'

const SPRAY_INTERVAL = .085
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
  power?: number | PowerId
  workshop?: { tool: SandboxTool; turn: number; use: boolean; target?: { x: number; z: number }; undo: boolean }
}

export const idle: Command = { moveX: 0, moveZ: 0, aimX: 0, aimZ: -1, spray: false, dash: false }

export interface Worker {
  id: number
  x: number
  z: number
  prevX: number
  prevZ: number
  y: number
  prevY: number
  vy: number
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
  dashHit: number
  sprayCooldown: number
  nextDirect: number
  home: number
  path: number[]
  respawnAt: number
  shieldUntil: number
  captured: number
  cuts: number
  xp: number
  tier: number
  combo: number
  comboUntil: number
  bestCombo: number
  reachedAt: number
  chaos: Chaos
  radius: number
  destroyed: number
  dangerUntil: number
}

export interface GameEvent {
  kind: 'paint' | 'repair' | 'refill' | 'dash' | 'empty' | 'capture' | 'cut' | 'respawn'
    | 'power' | 'power-end' | 'power-step' | 'upgrade' | 'pickup' | 'break' | 'rebuild' | 'countdown' | 'start' | 'finish' | WorkshopEvent
  x: number
  z: number
  team: number
  value?: number
  other?: number
  power?: PowerId
}

const worker = (id: number, x: number, z: number, random: () => number): Worker => ({
  id, x, z, prevX: x, prevZ: z, aimX: 0, aimZ: id === 1 ? -1 : 1,
  y: 0, prevY: 0, vy: 0,
  moving: false, spraying: false, supply: tools[0].capacity, repairs: 0,
  dash: 0, dashTime: 0, dashX: 0, dashZ: 0, dashHit: -1, sprayCooldown: 0, nextDirect: 0,
  home: cellAt(x, z), path: [], respawnAt: 0, shieldUntil: 0, captured: 0, cuts: 0,
  xp: 0, tier: 0, combo: 0, comboUntil: 0, bestCombo: 0, reachedAt: 0, chaos: new Chaos(random), radius: BODY_RADIUS, destroyed: 0, dangerUntil: 0,
})

const finite = (n: number) => Number.isFinite(n) ? n : 0

export class Simulation {
  readonly territory: Territory
  readonly damage = new Uint8Array(CELLS)
  readonly props = new Uint8Array(CELLS)
  private readonly rebuilt = new Uint8Array(CELLS)
  readonly bagReady = new Float32Array(CELLS)
  readonly workers: Worker[]
  readonly events: GameEvent[] = []
  readonly classic: boolean
  readonly difficulty: Difficulty
  readonly sandbox?: Sandbox
  phase: Phase
  time = 0
  private ticks = 0
  private readonly duration: number
  private readonly rivals: ClassicRival[]
  private readonly previousCounts: Uint16Array
  private nextDecision = 0
  private nextEmpty = 0
  private target = -1
  private randomState: number
  private powerSeed: number
  private lastPlayerBotCut = -Infinity
  private playerRecovery = SPAWN_SHIELD

  constructor(seed = 93103, options?: ClassicOptions, workshop?: SandboxOptions) {
    const bots = options ? Math.round(Math.min(crews.length - 1, Math.max(0, finite(options.bots))))
      : workshop ? 3 : 1
    this.classic = !!options
    const difficulty = options?.difficulty
    this.difficulty = difficulty && difficultyKeys.includes(difficulty) ? difficulty : 'standard'
    this.phase = options ? 'countdown' : workshop ? 'sandbox' : 'practice'
    this.duration = options ? Math.round(Math.min(300, Math.max(1, finite(options.seconds))) / STEP) : 0
    this.territory = new Territory(bots + 1)
    this.previousCounts = new Uint16Array(bots + 2)
    this.randomState = seed >>> 0
    this.powerSeed = (seed ^ 0x6b18b1d) >>> 0
    this.workers = crews.slice(0, bots + 1).map(({ x, z }, i) => worker(i + 1, x + .5, z + .5, this.powerRandom))
    if (workshop) {
      this.sandbox = new Sandbox(workshop, this.blocked, () => this.random())
      this.workers.splice(1)
      this.configureWorkshop(workshop)
    }
    this.rivals = options ? this.workers.slice(1).map(actor => new ClassicRival(actor.id, () => this.random(), this.difficulty, bots === 1)) : []
    for (const [x, z] of potholes) this.damage[cellAt(x, z)] = 1
    if (options) for (const [x, z] of barricades) this.props[cellAt(x, z)] = 1
    for (const actor of this.sandbox ? [] : this.workers) {
      for (const cell of [actor.home, ...neighbors[actor.home]]) {
        this.territory.claim(cell, actor.id, 0, options ? SPAWN_SHIELD : PROTECTION, -1)
      }
      actor.shieldUntil = options ? SPAWN_SHIELD : 0
    }
  }

  get owner() { return this.territory.owner }
  get blocked() { return this.territory.blocked }
  get counts() { return this.territory.counts }
  get claimable() { return this.territory.claimable }
  get changedAt() { return this.territory.changedAt }
  get dirty() { return this.territory.dirty }
  get countdown() { return this.phase === 'countdown' ? Math.ceil(COUNTDOWN - this.ticks * STEP) : 0 }
  get remaining() { return Math.max(0, (this.duration - (this.phase === 'countdown' ? 0 : this.ticks)) * STEP) }

  configureWorkshop(options: SandboxOptions) {
    if (!this.sandbox) return
    this.sandbox.configure(options)
    const visitors = new Map(this.workers.slice(1).map(actor => [actor.id, actor]))
    this.workers.splice(1)
    for (const [id, x, z, enabled] of [[2, 10.5, 12.5, options.rival], [3, 5.5, 20.5, options.locals],
      [4, 24.5, 20.5, options.locals]] as const) {
      if (!enabled) continue
      const spawn = this.sandbox.walkable(x, z, 0, BODY_RADIUS) ? [x, z] : [this.workers[0].x, this.workers[0].z]
      this.workers.push(visitors.get(id) ?? worker(id, spawn[0], spawn[1], this.powerRandom))
    }
  }

  step(command: Command) {
    this.events.length = 0
    if (this.phase === 'results') return
    if (this.phase === 'countdown') {
      const before = this.countdown
      this.ticks++
      if (this.ticks >= COUNTDOWN / STEP) {
        this.ticks = 0
        this.phase = 'playing'
        this.emit('start', this.workers[0])
      } else if (this.countdown !== before) {
        this.emit('countdown', this.workers[0], undefined, undefined, this.countdown)
      }
      return
    }
    this.time = ++this.ticks * STEP
    this.previousCounts.set(this.counts)
    this.territory.expirePressure(this.time)
    this.updateWorker(this.workers[0], command, PLAYER_SPEED)
    for (let i = 1; i < this.workers.length; i++) {
      const actor = this.workers[i]
      if (this.classic) {
        const rival = this.rivals[actor.id - 2]
        const command = actor.respawnAt ? idle : rival.command(this, actor)
        this.updateWorker(actor, command, rival.speed)
      } else if (this.sandbox) this.updateWorkshopVisitor(actor)
      else this.updateWorker(actor, this.aiCommand(), 3.15)
    }
    this.sandbox?.step()
    for (const actor of this.workers) {
      if (this.counts[actor.id] !== this.previousCounts[actor.id]) actor.reachedAt = this.ticks
      if (this.classic && !this.counts[actor.id] && !actor.respawnAt) this.knockOut(actor)
    }
    if (this.classic && this.ticks >= this.duration) {
      this.phase = 'results'
      for (const actor of this.workers) {
        this.endPower(actor)
        this.territory.clearTrail(actor.path)
        actor.moving = actor.spraying = false
      }
      this.emit('finish', this.workers[0])
    }
  }

  percent(team: number) {
    return 100 * this.counts[team] / this.claimable
  }

  standings(): Standing[] {
    return this.workers.map(({ id, repairs, reachedAt }) => ({
      id, repairs, reachedAt, cells: this.counts[id], percent: this.percent(id), rank: 0,
      personality: this.rivals[id - 2]?.profile.name,
    })).sort((a, b) => b.cells - a.cells || b.repairs - a.repairs || a.reachedAt - b.reachedAt || a.id - b.id)
      .map((entry, i) => ({ ...entry, rank: i + 1 }))
  }

  private random() {
    this.randomState = (Math.imul(1664525, this.randomState) + 1013904223) >>> 0
    return this.randomState / 4294967296
  }

  private readonly powerRandom = () => {
    this.powerSeed = (Math.imul(1664525, this.powerSeed) + 1013904223) >>> 0
    return this.powerSeed / 4294967296
  }

  walkable(x: number, z: number, radius = BODY_RADIUS) {
    return this.passable(cellAt(x - radius, z - radius)) && this.passable(cellAt(x + radius, z - radius))
      && this.passable(cellAt(x - radius, z + radius)) && this.passable(cellAt(x + radius, z + radius))
  }

  passable(cell: number) {
    return this.blocked[cell] === 0 && this.props[cell] !== 1
      && (!this.sandbox || Number.isFinite(this.sandbox.surface(cellX(cell), cellZ(cell))))
  }

  private updateWorker(actor: Worker, command: Command, speed: number) {
    if (actor.respawnAt) {
      if (this.time >= actor.respawnAt) this.respawn(actor)
      return
    }
    if (actor.comboUntil <= this.time) actor.combo = 0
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
    actor.chaos.tick()
    if (actor.chaos.active && this.time >= actor.chaos.active.ends) this.endPower(actor)
    if (command.power !== undefined && (this.classic || this.sandbox)) {
      const id = typeof command.power === 'number' ? actor.chaos.offer[command.power] : command.power
      if (id && (id !== 'giant' || this.fits(actor, .69)) && (id !== 'loader' || this.fits(actor, .48))
        && actor.chaos.start(id, this.time, actor.x, actor.z, actor.aimX, actor.aimZ, !!this.sandbox)) {
        actor.dashTime = 0
        this.events.push({ kind: 'power', team: actor.id, x: actor.x, z: actor.z, power: id })
      }
    }
    const power = actor.chaos.active
    const giant = power?.id === 'giant'
    const mounted = power?.id === 'loader'
    actor.radius = giant ? .69 : mounted ? .48 : BODY_RADIUS
    actor.prevX = actor.x
    actor.prevZ = actor.z
    actor.prevY = actor.y
    actor.dash = Math.max(0, actor.dash - STEP)
    actor.dashTime = Math.max(0, actor.dashTime - STEP)
    if (command.dash && !giant && !mounted && actor.dash === 0) {
      actor.dash = 1.45
      actor.dashTime = .18
      actor.dashHit = -1
      actor.dashX = magnitude > .1 ? mx / magnitude : actor.aimX
      actor.dashZ = magnitude > .1 ? mz / magnitude : actor.aimZ
      this.emit('dash', actor)
    }
    const burst = actor.dashTime > 0
    const vehicle = mounted ? drive(power, moveX, moveZ, command.dash || power.action > this.time) : undefined
    if (mounted && command.dash) power.action = this.time + .45
    const dx = vehicle?.x ?? (burst ? actor.dashX * 14 : moveX * speed * (giant ? .68 : 1))
    const dz = vehicle?.z ?? (burst ? actor.dashZ * 14 : moveZ * speed * (giant ? .68 : 1))
    const x = actor.x + dx * STEP
    const z = actor.z + dz * STEP
    if (burst && this.classic) this.breakProp(actor, cellAt(x + actor.dashX * BODY_RADIUS, z + actor.dashZ * BODY_RADIUS))
    const sandbox = this.sandbox
    const impact = (kind: WorkshopEvent, x: number, z: number) => this.emit(kind, actor, x, z)
    if (sandbox && burst && actor.id === 1) {
      const cell = cellAt(x + actor.dashX * BODY_RADIUS, z + actor.dashZ * BODY_RADIUS)
      if (cell !== actor.dashHit && sandbox.pieces[cell]?.kind === 'wall' && actor.y < 1.8) {
        sandbox.hit(cell, this.workers, impact)
        actor.dashHit = cell
      }
    }
    if (power && ((giant && magnitude > .1) || mounted && (command.spray || power.speed > 2.6)) && this.time >= power.next) {
      power.next = this.time + (giant ? .36 : .28)
      this.heavyImpact(actor, x, z, dx, dz, command.spray)
    }
    if (power?.id === 'wave') this.updateWave(actor, power)
    const canMove = (x: number, z: number) => sandbox
      ? sandbox.walkable(x, z, actor.y, actor.radius)
        && (actor.y >= .65 || sandbox.contact(x, z, burst ? actor.dashX : moveX, burst ? actor.dashZ : moveZ, (burst || giant || mounted) && actor.id === 1, impact))
      : this.walkable(x, z, actor.radius)
    const start = cellAt(actor.x, actor.z)
    if (canMove(x, actor.z)) actor.x = x
    const middle = cellAt(actor.x, actor.z)
    if (this.classic && middle !== start) this.cross(actor, middle, start)
    if (actor.respawnAt) return
    if (canMove(actor.x, z)) actor.z = z
    const end = cellAt(actor.x, actor.z)
    if (this.classic && end !== middle) this.cross(actor, end, middle)
    if (actor.respawnAt) return
    actor.moving = Math.abs(actor.x - actor.prevX) + Math.abs(actor.z - actor.prevZ) > .001
    if (sandbox) {
      const surface = sandbox.surface(actor.x, actor.z)
      actor.y = Math.max(surface, actor.y + actor.vy * STEP)
      actor.vy = actor.y === surface ? 0 : actor.vy - sandbox.options.gravity * STEP
      if (actor.id !== 1) return
      if (sandbox.options.unlimited) actor.supply = tools[actor.tier].capacity
    }

    const atDepot = depots.some(depot => Math.hypot(depot.x - actor.x, depot.z - actor.z) < 1.15)
    const capacity = tools[actor.tier].capacity
    if (this.classic) {
      for (const [bx, bz] of bags) {
        const bag = cellAt(bx, bz)
        if (end !== bag || this.bagReady[bag] > this.time || actor.supply > capacity - 12) continue
        actor.supply = Math.min(capacity, actor.supply + 26)
        this.bagReady[bag] = this.time + 15
        this.emit('pickup', actor)
      }
    }
    if (atDepot && actor.supply < capacity) {
      const before = actor.supply
      actor.supply = Math.min(capacity, before + 50 * STEP)
      if (Math.floor(before / 20) !== Math.floor(actor.supply / 20)) this.emit('refill', actor)
    }
    actor.sprayCooldown = Math.max(0, actor.sprayCooldown - STEP)
    if (sandbox) {
      const edit = command.workshop
      actor.spraying = !!edit && edit.tool === 'grout' && command.spray && actor.supply >= 1
      if (!edit) return
      if (edit.undo) sandbox.undo(actor, this.workers, impact)
      const target = sandbox.resolveTarget(actor, this.workers, edit.tool, edit.turn, edit.target?.x, edit.target?.z)
      sandbox.target = target
      if (edit.tool !== 'grout') {
        if (edit.use) sandbox.action(actor, this.workers, edit.tool, target, impact)
      } else if ((command.spray || edit.use) && actor.supply >= 1 && actor.sprayCooldown === 0) {
        actor.sprayCooldown = .18
        if (target.valid) sandbox.action(actor, this.workers, edit.tool, target, impact)
        else this.spray(actor)
      }
      return
    }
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
    const giant = actor.chaos.active?.id === 'giant'
    const loader = actor.chaos.active?.id === 'loader'
    const tool = tools[actor.tier]
    const brush = tool.brush + (giant ? .65 : loader ? .35 : 0)
    const range = tool.range + (giant ? 1.35 : 0)
    let reach: number = range
    for (let d = .5; d <= range; d += .25) {
      const hit = cellAt(actor.x + actor.aimX * d, actor.z + actor.aimZ * d)
      if (!this.passable(hit)) {
        reach = d - .25
        break
      }
    }
    for (let z = Math.floor(actor.z - reach - 1); z <= actor.z + reach + 1; z++) {
      for (let x = Math.floor(actor.x - reach - 1); x <= actor.x + reach + 1; x++) {
        const cell = cellAt(x, z)
        if (this.blocked[cell] !== 0 || actor.supply < 1) continue
        const dx = x + .5 - actor.x
        const dz = z + .5 - actor.z
        const along = dx * actor.aimX + dz * actor.aimZ
        const across = Math.abs(dx * actor.aimZ - dz * actor.aimX)
        if (along < -.18 || along > reach || across > brush || !this.clearLine(actor.x, actor.z, x + .5, z + .5)) continue
        if (this.sandbox) {
          if (this.damage[cell]) {
            if (!this.sandbox.options.unlimited) actor.supply--
            this.repair(actor, cell)
          }
          continue
        }
        if (this.classic) {
          if (this.cutTrail(actor, cell)) {
            actor.supply--
            continue
          }
          if (this.props[cell] === 2 && actor.supply >= 3 && !this.occupied(cell)) {
            actor.supply -= 3
            this.props[cell] = 1
            this.dirty.add(cell)
            if (!this.rebuilt[cell]) {
              this.rebuilt[cell] = 1
              this.repair(actor, cell, 'rebuild')
            } else this.emit('rebuild', actor, x + .5, z + .5)
            continue
          }
          if (this.damage[cell]) {
            actor.supply--
            this.repair(actor, cell)
            continue
          }
          if (this.time < actor.nextDirect || along > DIRECT_REACH + (giant ? 1 : loader ? .4 : 0) || actor.path.length || this.owner[cellAt(actor.x, actor.z)] !== actor.id
            || this.territory.trail[cell] || !neighbors[cell].some(next => this.owner[next] === actor.id)) continue
        }
        if (this.owner[cell] === actor.id || this.time < this.territory.protectedUntil[cell]) continue
        if (this.classic) actor.nextDirect = this.time + DIRECT_INTERVAL
        if (this.classic && this.owner[cell] && !this.territory.pressureTile(cell, actor.id, this.time)) {
          actor.supply--
          continue
        }
        actor.supply--
        this.claim(actor, cell)
      }
    }
  }

  clearLine(x: number, z: number, tx: number, tz: number) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) * 4)
    for (let i = 1; i < steps; i++) {
      if (!this.passable(cellAt(x + (tx - x) * i / steps, z + (tz - z) * i / steps))) return false
    }
    return true
  }

  private cross(actor: Worker, cell: number, from: number) {
    this.cutTrail(actor, cell)
    const { trail } = this.territory
    if (this.owner[cell] === actor.id) {
      this.territory.clearPressure(cell)
      if (actor.path.length) this.capture(actor, cell)
      return
    }
    if (actor.id === 1 && this.workers.some(other => other.id !== actor.id && !other.respawnAt
      && Math.hypot(other.x - actor.x, other.z - actor.z) < 2.7)) actor.dangerUntil = this.time + 3
    if (trail[cell] === actor.id || !actor.path.length && this.owner[from] !== actor.id) return
    if (trail[cell] || actor.supply < TRAIL_COST) {
      if (actor.path.length) this.knockOut(actor)
      return
    }
    actor.supply -= TRAIL_COST
    this.territory.markTrail(cell, actor.id)
    actor.path.push(cell)
  }

  private capture(actor: Worker, end: number) {
    const cells = this.territory.closeLoop(actor.id, actor.path)
    this.territory.clearTrail(actor.path)
    let earned = 0
    let contested = 0
    const exposed = cells.size
    const behind = this.counts.some((count, id) => id !== 0 && id !== actor.id && count > this.counts[actor.id] + 6)
    for (const cell of cells) {
      const other = this.territory.trail[cell]
      if (other && !this.cutTrail(actor, cell)) continue
      const delay = Math.min(.52, Math.hypot(cellX(cell) - cellX(end), cellZ(cell) - cellZ(end)) * .034)
      const rivalTurf = this.owner[cell] !== 0 && this.owner[cell] !== actor.id
      if (this.claim(actor, cell, delay)) {
        earned++
        if (rivalTurf) contested++
      }
    }
    if (!earned) return
    if (earned >= 4) {
      actor.combo++
      actor.comboUntil = this.time + COMBO_WINDOW
      actor.bestCombo = Math.max(actor.combo, actor.bestCombo)
      this.gainXp(actor, Math.ceil(earned / 2) + Math.min(3, actor.combo - 1) * 2)
    }
    if (earned >= 4) actor.chaos.gain(Math.min(25, 4 + earned * 1.35 + contested * 1.2
      + (behind ? 4 : 0) + (actor.dangerUntil > this.time ? 5 : 0) + Math.min(5, exposed - 4)), this.time, undefined, actor.combo)
    this.emit('capture', actor, undefined, undefined, earned)
  }

  private claim(actor: Worker, cell: number, delay = 0) {
    if (!this.territory.claim(cell, actor.id, this.time, this.classic ? SHIELD_TIME : PROTECTION, delay)) return false
    actor.captured++
    if (this.damage[cell]) this.repair(actor, cell)
    else if (!delay) this.emit('paint', actor, cellX(cell), cellZ(cell))
    return true
  }

  private repair(actor: Worker, cell: number, kind: 'repair' | 'rebuild' = 'repair') {
    this.damage[cell] = 0
    this.dirty.add(cell)
    actor.repairs++
    if (this.classic) actor.chaos.gain(kind === 'rebuild' ? 9 : 10, this.time, 'repair:' + cell, actor.combo)
    actor.supply = Math.min(tools[actor.tier].capacity, actor.supply + REPAIR_REFUND)
    if (this.classic) this.gainXp(actor, 8)
    this.emit(kind, actor, cellX(cell), cellZ(cell))
  }

  private gainXp(actor: Worker, xp: number) {
    actor.xp += xp
    while (actor.tier + 1 < tools.length && actor.xp >= tools[actor.tier + 1].xp) {
      const capacity = tools[actor.tier++].capacity
      actor.supply += tools[actor.tier].capacity - capacity
      this.emit('upgrade', actor, undefined, undefined, actor.tier)
    }
  }

  private cutTrail(actor: Worker, cell: number) {
    const team = this.territory.trail[cell]
    if (!team || team === actor.id) return false
    const victim = this.workers[team - 1]
    if (victim.respawnAt || this.time < victim.shieldUntil) return false
    actor.cuts++
    actor.chaos.gain(this.counts[team] > this.counts[actor.id] ? 23 : 17, this.time, 'cut:' + team, actor.combo)
    this.knockOut(victim, actor.id)
    this.gainXp(actor, 5)
    return true
  }

  private knockOut(actor: Worker, attacker = 0) {
    if (actor.id === 1) {
      this.playerRecovery = this.difficulty === 'rookie' ? 3.6 : SPAWN_SHIELD
      if (attacker > 1) {
        if (this.time - this.lastPlayerBotCut < 10) this.playerRecovery = 5.2
        this.lastPlayerBotCut = this.time
      }
    }
    this.territory.clearTrail(actor.path)
    this.endPower(actor)
    actor.respawnAt = (this.ticks + Math.round(RESPAWN_DELAY / STEP)) * STEP
    actor.supply = Math.max(24, actor.supply * .7)
    actor.spraying = actor.moving = false
    actor.dashTime = actor.dash = actor.combo = 0
    this.emit('cut', actor, undefined, undefined, undefined, attacker)
  }

  private respawn(actor: Worker) {
    let closest = -1
    let best = Infinity
    for (let cell = 0; cell < CELLS; cell++) {
      if (!this.passable(cell) || this.territory.trail[cell]) continue
      const priority = this.owner[cell] === actor.id ? 0 : this.owner[cell] ? 1000 : 100
      let danger = 0
      if (actor.id === 1) {
        for (const rival of this.workers) {
          if (rival === actor || rival.respawnAt) continue
          const separation = Math.hypot(cellX(cell) - rival.x, cellZ(cell) - rival.z)
          danger = Math.max(danger, Math.max(0, 6 - separation) * 4)
        }
      }
      const distance = priority + danger + Math.abs(cellX(cell) - cellX(actor.home)) + Math.abs(cellZ(cell) - cellZ(actor.home))
      if (distance < best) {
        best = distance
        closest = cell
      }
    }
    if (closest < 0) return
    this.territory.claim(closest, actor.id, this.time, SHIELD_TIME)
    actor.prevX = actor.x = cellX(closest)
    actor.prevZ = actor.z = cellZ(closest)
    actor.respawnAt = 0
    actor.shieldUntil = this.time + (actor.id === 1 ? this.playerRecovery : SPAWN_SHIELD)
    this.emit('respawn', actor)
  }

  private occupied(cell: number) {
    return this.workers.some(actor => !actor.respawnAt && Math.abs(actor.x - cellX(cell)) < .84 && Math.abs(actor.z - cellZ(cell)) < .84)
  }

  private breakProp(actor: Worker, cell: number) {
    if (this.props[cell] !== 1) return
    this.props[cell] = 2
    actor.destroyed++
    this.dirty.add(cell)
    this.emit('break', actor, cellX(cell), cellZ(cell))
  }

  private fits(actor: Worker, radius: number) {
    return this.sandbox ? this.sandbox.walkable(actor.x, actor.z, actor.y, radius) : this.walkable(actor.x, actor.z, radius)
  }

  private endPower(actor: Worker) {
    const power = actor.chaos.active
    if (!power) return
    actor.chaos.stop(this.time)
    actor.radius = BODY_RADIUS
    this.events.push({ kind: 'power-end', team: actor.id, x: actor.x, z: actor.z, power: power.id })
  }

  private heavyImpact(actor: Worker, x: number, z: number, dx: number, dz: number, spray: boolean) {
    const speed = Math.hypot(dx, dz)
    const forwardX = speed > .2 ? dx / speed : actor.aimX
    const forwardZ = speed > .2 ? dz / speed : actor.aimZ
    const reach = actor.radius + (spray ? .49 : .23)
    for (const offset of [-.38, 0, .38]) {
      this.powerImpact(actor, cellAt(x + forwardX * reach - forwardZ * offset, z + forwardZ * reach + forwardX * offset))
    }
    this.events.push({kind: 'power-step', team: actor.id, x, z, power: actor.chaos.active?.id})
  }

  private powerImpact(actor: Worker, cell: number) {
    if (cell < 0) return
    if (this.sandbox) {
      this.sandbox.hit(cell, this.workers, (kind, x, z) => this.emit(kind, actor, x, z))
      this.sandbox.contact(cellX(cell), cellZ(cell), actor.aimX, actor.aimZ, true, (kind, x, z) => this.emit(kind, actor, x, z))
    } else this.breakProp(actor, cell)
  }

  private updateWave(actor: Worker, power: NonNullable<Chaos['active']>) {
    if (this.time < power.started + WAVE_WARNING) return
    for (let z = Math.floor(power.z - 10); z <= power.z + 10; z++) {
      for (let x = Math.floor(power.x - 10); x <= power.x + 10; x++) {
        const cell = cellAt(x, z)
        if (this.blocked[cell] !== 0) continue
        const { along, across, front } = wavePosition(power, this.time, x + .5, z + .5)
        if (along < .3 || along > powers.wave.radius || across > WAVE_HALF_WIDTH || along > front || along < front - .7
          || power.hit.has(cell) || this.time < this.territory.protectedUntil[cell]) continue
        power.hit.add(cell)
        this.powerImpact(actor, cell)
        if (power.affected >= 23) continue
        if (this.sandbox) {
          if (this.damage[cell]) { this.repair(actor, cell); power.affected++ }
          continue
        }
        if (this.workers.some(other => other.id !== actor.id && !other.respawnAt && Math.hypot(other.x - x - .5, other.z - z - .5) < .8)) continue
        if (this.territory.trail[cell] && !this.cutTrail(actor, cell)) continue
        if (this.claim(actor, cell, .08)) power.affected++
      }
    }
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

  private updateWorkshopVisitor(actor: Worker) {
    const player = this.workers[0]
    if (this.sandbox?.options.rival && actor.id === 2) {
      const distance = Math.hypot(player.x - actor.x, player.z - actor.z)
      const command = this.steer(actor, player.x, player.z, false, .78)
      this.updateWorker(actor, command, 2.75)
      if (distance < 1.15 && player.y < .35 && actor.dash === 0 && !player.dashTime) {
        actor.dash = 3.7
        player.dashX = (player.x - actor.x) / Math.max(.1, distance)
        player.dashZ = (player.z - actor.z) / Math.max(.1, distance)
        player.dashTime = .12
        this.emit('shove', player)
      }
      return
    }
    const turn = this.time * .62 + actor.id * 2
    this.updateWorker(actor, this.steer(actor, cellX(actor.home) + Math.cos(turn) * 2.2,
      cellZ(actor.home) + Math.sin(turn) * 1.6, false, .4), 1.85)
  }

  steer(actor: Worker, x: number, z: number, spray: boolean, stop: number): Command {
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
    return { moveX: moving ? dx : 0, moveZ: moving ? dz : 0, aimX, aimZ, spray: spray && distance < tools[actor.tier].range, dash: false }
  }

  private emit(kind: GameEvent['kind'], actor: Worker, x = actor.x, z = actor.z, value?: number, other?: number) {
    this.events.push({ kind, x, z, team: actor.id, value, other })
  }
}
