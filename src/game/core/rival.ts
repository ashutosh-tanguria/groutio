import { CELLS, bags, cellAt, cellX, cellZ, depots, neighbors, potholes } from './map'
import { tools, TRAIL_COST } from './classic'
import { difficulties, rivalProfile, type Difficulty } from './rivalProfiles'
import type { Command, Simulation, Worker } from './simulation'

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
const depotCells = depots.map(({ x, z }) => cellAt(x, z))
const bagCells = bags.map(([x, z]) => cellAt(x, z))
const repairCells = potholes.map(([x, z]) => cellAt(x, z))
const distance = (a: number, b: number) => Math.abs(cellX(a) - cellX(b)) + Math.abs(cellZ(a) - cellZ(b))

const riskOffsets = Array.from({ length: 81 }, (_, index) => {
  const x = index % 9 - 4
  const z = Math.floor(index / 9) - 4
  return { x, z, risk: 5 - Math.abs(x) - Math.abs(z) }
}).filter(({ risk }) => risk > 0)

type Intent = 'expand' | 'recover' | 'refill' | 'intercept' | 'defend'
type Attack = { aim: number; intercept: number }

export class ClassicRival {
  readonly speed: number
  readonly profile: ReturnType<typeof rivalProfile>
  private readonly settings: (typeof difficulties)[Difficulty]
  private readonly cameFrom = new Int16Array(CELLS)
  private readonly distance = new Int16Array(CELLS)
  private readonly queue = new Int16Array(CELLS)
  private readonly danger = new Uint8Array(CELLS)
  private power?: number
  private escape?: number
  private route: number[] = []
  private aim = -1
  private thinkAt: number
  private expiresAt = 0
  private blockedFor = 0
  private shield = -1
  private task: Intent = 'expand'

  constructor(id: number, private readonly random: () => number, difficulty: Difficulty = 'standard', solo = false) {
    this.speed = 3.85 + (id % 4) * .26
    this.profile = rivalProfile(id, difficulty, solo)
    this.settings = difficulties[difficulty]
    this.thinkAt = .045 * (id - 2)
  }

  get intent() { return this.task }

  command(game: Simulation, actor: Worker): Command {
    if (this.shield !== actor.shieldUntil) {
      this.shield = actor.shieldUntil
      this.route.length = 0
      this.aim = -1
      this.task = 'expand'
    }
    if (game.time >= this.thinkAt) this.plan(game, actor)
    let target = this.route[0]
    if (target !== undefined && Math.hypot(cellX(target) - actor.x, cellZ(target) - actor.z) < .11) {
      this.route.shift()
      target = this.route[0]
    }
    const dx = target === undefined ? 0 : cellX(target) - actor.x
    const dz = target === undefined ? 0 : cellZ(target) - actor.z
    const length = Math.max(.11, Math.hypot(dx, dz))
    const aimX = this.aim < 0 ? dx : cellX(this.aim) - actor.x
    const aimZ = this.aim < 0 ? dz : cellZ(this.aim) - actor.z
    const power = this.power
    this.power = undefined
    const escape = this.escape
    if (escape !== undefined) {
      const evasion = game.steer(actor, cellX(escape), cellZ(escape), false, .12)
      return { ...evasion, dash: this.settings.tactics && actor.dash === 0 && Math.hypot(evasion.moveX, evasion.moveZ) > .3 }
    }
    return { power, lift: actor.chaos.active?.id === 'rocket' && (game.time - actor.chaos.active.started) % 2.4 < .9, moveX: dx / length, moveZ: dz / length, aimX, aimZ, spray: this.aim >= 0 && actor.supply > 4, dash: false }
  }

  private plan(game: Simulation, actor: Worker) {
    const cadence = this.settings.reaction + this.random() * .14
    this.thinkAt = game.time + cadence
    this.blockedFor = this.route.length && !actor.moving ? this.blockedFor + cadence : 0
    const current = cellAt(actor.x, actor.z)
    const home = game.owner[current] === actor.id
    this.escape = undefined
    if (game.botPowers && this.settings.tactics && game.powerThreat(actor, actor.x, actor.z)) {
      const safe = neighbors[current]?.find(cell => game.passable(cell) && !game.powerThreat(actor, cellX(cell), cellZ(cell)))
      if (safe !== undefined) this.escape = safe
    }
    if (game.botPowers && game.time > 12 && game.remaining > 5 && actor.shieldUntil <= game.time && !actor.path.length && actor.chaos.offer.length) {
      const preferred = this.profile.refill >= 30 ? ['magnet', 'trowel', 'void']
        : this.profile.defend >= 3 ? ['rain', 'reverse', 'clone'] : ['wave', 'buffalo', 'giant', 'loader']
      const index = actor.chaos.offer.findIndex(id => preferred.includes(id))
      this.power = index < 0 ? Math.floor(this.random() * actor.chaos.offer.length) : index
    }
    const encounter = game.world.encounter
    const resource = encounter?.drops.find(drop => !drop.collected) ?? encounter?.target
    if (this.settings.tactics && !actor.path.length && resource && actor.supply < 75) {
      const cell = cellAt(resource.x, resource.z)
      if (game.passable(cell)) {
        this.search(game, actor, current, 7, true)
        if (this.distance[cell] >= 0) {
          this.aim = encounter?.target === resource ? cell : -1
          this.setRoute(game, 'refill', this.routeTo(cell))
          return
        }
      }
    }
    this.scanDanger(game, actor)
    const { aim, intercept } = this.attack(game, actor, current, home)
    this.aim = aim >= 0 ? aim : this.repair(game, actor, home)
    const threat = actor.path.reduce((risk, cell) => Math.max(risk, this.danger[cell]), 0)
    const riskLimit = this.profile.risk * this.settings.risk
    const urgent = actor.path.length > 0 && (actor.path.length >= riskLimit || actor.supply < 10
      || (game.remaining < 6 && actor.path.length / this.speed + 1 >= game.remaining)
      || (threat >= 4 && actor.path.length >= riskLimit * .55))
    if (urgent || actor.path.length && (this.task === 'recover' || this.blockedFor > .5 || !this.route.length)) {
      if (this.task !== 'recover' || !this.route.length || this.blockedFor > .5 || game.time >= this.expiresAt) {
        this.setRoute(game, 'recover', this.returnHome(game, actor, current))
      }
      return
    }
    const capacity = tools[actor.tier].capacity
    if (game.remaining > 4 && (this.task === 'refill' && actor.supply < capacity * .82
      || !actor.path.length && actor.supply < this.profile.refill)) {
      if (this.task !== 'refill' || this.blockedFor > .5 || game.time >= this.expiresAt || !this.route.length) {
        this.setRoute(game, 'refill', this.refill(game, actor, current))
      }
      return
    }
    if (!actor.path.length && intercept >= 0 && current !== intercept) {
      this.search(game, actor, current, 6)
      if (this.distance[intercept] >= 0) {
        this.setRoute(game, 'intercept', this.routeTo(intercept))
        return
      }
    }
    if (home && this.profile.defend >= 3 && this.settings.tactics) {
      const contested = neighbors[current].find(cell => game.owner[cell] === actor.id && game.territory.pressure[cell])
      if (contested !== undefined) {
        this.setRoute(game, 'defend', [contested])
        return
      }
    }
    if (this.route.length && this.task !== 'refill' && this.blockedFor <= .5
      && game.time < this.expiresAt && game.passable(this.route[0])) return
    this.setRoute(game, 'expand', this.expand(game, actor, current))
  }

  private setRoute(game: Simulation, task: Intent, route: number[]) {
    this.task = task
    this.route = route
    this.blockedFor = 0
    this.expiresAt = game.time + (task === 'expand' ? 6 : task === 'refill' ? 4 : 1.4)
  }

  private scanDanger(game: Simulation, actor: Worker) {
    this.danger.fill(0)
    for (const opponent of game.workers) {
      if (opponent === actor || opponent.respawnAt) continue
      const x = Math.floor(opponent.x)
      const z = Math.floor(opponent.z)
      for (const offset of riskOffsets) {
        const cell = cellAt(x + offset.x, z + offset.z)
        if (cell >= 0 && offset.risk > this.danger[cell]) this.danger[cell] = offset.risk
      }
    }
  }

  private attack(game: Simulation, actor: Worker, current: number, home: boolean): Attack {
    let shotValue = 0
    let interceptValue = 0
    let aim = -1
    let intercept = -1
    const range = tools[actor.tier].range - (home ? .1 : .9) - (this.settings.tactics ? 0 : 1.35)
    for (const opponent of game.workers) {
      if (opponent === actor || opponent.shieldUntil > game.time || opponent.respawnAt || !opponent.path.length) continue
      const prey = cellAt(opponent.x, opponent.z)
      const lead = this.settings.tactics ? Math.min(2, Math.max(0, game.counts[opponent.id] - game.counts[actor.id]) / 18) : 0
      for (const cell of opponent.path) {
        const defending = game.owner[cell] === actor.id
        const aggression = this.profile.attack + (defending ? this.profile.defend : 0)
        if (!aggression || game.territory.trail[cell] !== opponent.id) continue
        const length = Math.hypot(cellX(cell) - actor.x, cellZ(cell) - actor.z)
        const value = aggression + lead + 1.9 - length * .68
        if (value > shotValue && length <= range && game.clearLine(actor.x, actor.z, cellX(cell), cellZ(cell))) {
          shotValue = value
          aim = cell
        }
        if (!this.settings.tactics || aggression < 4 || actor.path.length || actor.supply < 15 || length > 6.8 || length < 2) continue
        const cutValue = value + Math.min(2, distance(cell, prey) * .33) - this.danger[cell] * .55
        if (cutValue > interceptValue && distance(current, cell) <= 6) {
          interceptValue = cutValue
          intercept = cell
        }
      }
    }
    return { aim, intercept }
  }

  private repair(game: Simulation, actor: Worker, home: boolean) {
    if (!home || !this.profile.repair) return -1
    let best = Math.min(tools[actor.tier].range - .25, 2.4 + this.profile.repair * .65)
    let target = -1
    for (const cell of repairCells) {
      if (!game.damage[cell]) continue
      const length = Math.hypot(cellX(cell) - actor.x, cellZ(cell) - actor.z)
      if (length >= best || !game.clearLine(actor.x, actor.z, cellX(cell), cellZ(cell))) continue
      best = length
      target = cell
    }
    return target
  }

  private returnHome(game: Simulation, actor: Worker, start: number) {
    if (this.settings.tactics) {
      const horizon = Math.min(16, Math.floor(actor.supply / TRAIL_COST), Math.floor(game.remaining * this.speed))
      this.search(game, actor, start, horizon, true)
      const safe = this.bestHome(game, actor)
      if (safe >= 0) return this.routeTo(safe)
    }
    this.search(game, actor, start, 30)
    const target = this.bestHome(game, actor)
    return target < 0 ? [] : this.routeTo(target)
  }

  private bestHome(game: Simulation, actor: Worker) {
    let best = Infinity
    let target = -1
    for (let cell = 0; cell < CELLS; cell++) {
      if (game.owner[cell] !== actor.id || this.distance[cell] < 0) continue
      const value = this.distance[cell] + this.danger[cell] * 1.3 + (game.territory.pressure[cell] ? 2 : 0)
      if (value >= best) continue
      target = cell
      best = value
    }
    return target
  }

  private refill(game: Simulation, actor: Worker, start: number) {
    this.search(game, actor, start, 40)
    let target = -1
    let best = Infinity
    const consider = (cell: number, delay: number) => {
      if (this.distance[cell] < 0) return
      const value = this.distance[cell] + this.danger[cell] + delay
      if (value >= best) return
      target = cell
      best = value
    }
    for (const cell of depotCells) consider(cell, 2)
    for (const cell of bagCells) if (game.bagReady[cell] <= game.time) consider(cell, 0)
    return target < 0 ? this.expand(game, actor, start) : this.routeTo(target)
  }

  private expand(game: Simulation, actor: Worker, start: number) {
    this.search(game, actor, start, this.settings.horizon + 8)
    const maxPath = Math.min(Math.floor(this.profile.risk * this.settings.risk), Math.floor((actor.supply - 8) / TRAIL_COST))
    const depthCap = Math.min(6, Math.floor(maxPath / 2))
    let best = -Infinity
    let route: number[] = []
    let safeEdge = -1
    let edgePath: number[] = []
    let edgeValue = -Infinity
    for (let cell = 0; cell < CELLS; cell++) {
      if (game.owner[cell] !== actor.id || this.distance[cell] < 0 || this.distance[cell] > this.settings.horizon) continue
      for (const [dx, dz] of directions) {
        const next = cellAt(cellX(cell) + dx, cellZ(cell) + dz)
        if (!game.passable(next) || game.owner[next] === actor.id || game.territory.trail[next]) continue
        const easy = -this.distance[cell] - this.danger[next] * .65 + this.random() * .7
        if (easy > edgeValue) {
          edgeValue = easy
          safeEdge = next
          edgePath = this.routeTo(cell).concat(next, cell)
        }
        const depth = Math.max(1, 1 + Math.floor(this.random() * depthCap))
        for (const side of [-1, 1]) {
          const width = 1 + Math.floor(this.random() * Math.min(5, depthCap))
          const excursion = this.excursion(game, actor, cell, dx, dz, depth, width * side, maxPath)
          if (!excursion.length) continue
          let risk = 0
          let fresh = 0
          for (const tile of excursion) {
            risk += this.danger[tile]
            fresh += game.owner[tile] === 0 ? 1 : 0
          }
          if (game.remaining < 8 && (this.distance[cell] + excursion.length) / this.speed > game.remaining - .2) continue
          const value = (excursion.length - 1) * this.profile.grow * .58 + fresh * .31
            - this.distance[cell] * .72 - risk / Math.max(6, maxPath) / this.settings.risk + this.random() * this.settings.noise
          if (value <= best) continue
          best = value
          route = this.routeTo(cell).concat(excursion)
        }
      }
    }
    if (route.length) return route
    if (safeEdge >= 0 && maxPath > 0 && game.remaining > 1) return edgePath
    return this.returnHome(game, actor, start)
  }

  private excursion(game: Simulation, actor: Worker, start: number, dx: number, dz: number, depth: number, width: number, budget: number) {
    let x = cellX(start)
    let z = cellZ(start)
    const path: number[] = []
    const side = Math.sign(width)
    for (const [vx, vz, count] of [[dx, dz, depth], [-dz * side, dx * side, Math.abs(width)], [-dx, -dz, depth + 2]]) {
      for (let step = 0; step < count; step++) {
        x += vx
        z += vz
        const cell = cellAt(x, z)
        if (!game.passable(cell) || game.territory.trail[cell]) return []
        path.push(cell)
        if (game.owner[cell] === actor.id) return path.length >= 4 ? path : []
        if (path.length >= budget) return []
      }
    }
    return []
  }

  private search(game: Simulation, actor: Worker, start: number, limit: number, avoidThreats = false) {
    this.distance.fill(-1)
    if (start < 0) return
    let tail = 1
    this.queue[0] = start
    this.distance[start] = 0
    this.cameFrom[start] = -1
    for (let head = 0; head < tail; head++) {
      const cell = this.queue[head]
      if (this.distance[cell] >= limit) continue
      for (const next of neighbors[cell]) {
        if (!game.passable(next) || this.distance[next] >= 0 || avoidThreats && this.danger[next] >= 4) continue
        const trail = game.territory.trail[next]
        if (trail && trail !== actor.id && game.workers[trail - 1].shieldUntil > game.time) continue
        this.distance[next] = this.distance[cell] + 1
        this.cameFrom[next] = cell
        this.queue[tail++] = next
      }
    }
  }

  private routeTo(cell: number) {
    const route: number[] = []
    for (let step = cell; this.cameFrom[step] >= 0; step = this.cameFrom[step]) route.push(step)
    return route.reverse()
  }
}
