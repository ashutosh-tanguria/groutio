import { CELLS, cellAt, cellX, cellZ, depots, neighbors } from './map'
import { tools } from './classic'
import type { Command, Simulation, Worker } from './simulation'

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

export class ClassicRival {
  readonly speed: number
  private readonly aggressive: boolean
  private readonly cameFrom = new Int16Array(CELLS)
  private readonly distance = new Int16Array(CELLS)
  private readonly queue = new Int16Array(CELLS)
  private route: number[] = []
  private aim = -1
  private thinkAt: number
  private expiresAt = 0
  private refilling = false

  constructor(id: number, private readonly random: () => number) {
    this.speed = 3.85 + (id % 4) * .26
    this.aggressive = id % 3 !== 0
    this.thinkAt = .04 * (id - 2)
  }

  command(game: Simulation, actor: Worker): Command {
    if (game.time >= this.thinkAt) {
      this.thinkAt = game.time + .32 + this.random() * .18
      this.aim = this.findThreat(game, actor)
      const retreat = actor.path.length >= 16 || actor.supply < 14
      if (retreat && actor.path.length) {
        this.route = this.search(game, actor, cell => game.owner[cell] === actor.id)
      } else if (!actor.path.length && (actor.supply < 24 || this.refilling)) {
        this.refilling = actor.supply < tools[actor.tier].capacity - 8
        this.route = this.refilling ? this.search(game, actor, cell => depots.some(({ x, z }) => cell === cellAt(x, z))) : []
      } else if (!this.route.length || game.time >= this.expiresAt || !game.passable(this.route[0])) {
        this.route = actor.path.length
          ? this.search(game, actor, cell => game.owner[cell] === actor.id)
          : this.expand(game, actor)
        this.expiresAt = game.time + 8
      }
    }
    let target = this.route[0]
    if (target !== undefined && Math.hypot(cellX(target) - actor.x, cellZ(target) - actor.z) < .12) {
      this.route.shift()
      target = this.route[0]
    }
    const dx = target === undefined ? 0 : cellX(target) - actor.x
    const dz = target === undefined ? 0 : cellZ(target) - actor.z
    const length = Math.max(.12, Math.hypot(dx, dz))
    const aimX = this.aim < 0 ? dx : cellX(this.aim) - actor.x
    const aimZ = this.aim < 0 ? dz : cellZ(this.aim) - actor.z
    return { moveX: dx / length, moveZ: dz / length, aimX, aimZ, spray: this.aim >= 0 && actor.supply > 4, dash: false }
  }

  private findThreat(game: Simulation, actor: Worker) {
    const { trail } = game.territory
    const range = tools[actor.tier].range
    const home = game.owner[cellAt(actor.x, actor.z)] === actor.id
    let best = Infinity
    let target = -1
    for (const opponent of game.workers) {
      if (opponent === actor || opponent.shieldUntil > game.time) continue
      for (const cell of opponent.path) {
        const distance = Math.hypot(cellX(cell) - actor.x, cellZ(cell) - actor.z)
        const defending = game.owner[cell] === actor.id
        if ((!defending && !this.aggressive) || distance > range - (home ? .1 : 1)
          || trail[cell] !== opponent.id || !game.clearLine(actor.x, actor.z, cellX(cell), cellZ(cell))) continue
        const value = distance - (defending ? 2 : 0)
        if (value >= best) continue
        best = value
        target = cell
      }
    }
    if (target >= 0 || !home) return target
    for (let cell = 0; cell < CELLS; cell++) {
      if (!game.damage[cell]) continue
      const distance = Math.hypot(cellX(cell) - actor.x, cellZ(cell) - actor.z)
      if (distance >= Math.min(best, range - .2) || !game.clearLine(actor.x, actor.z, cellX(cell), cellZ(cell))) continue
      best = distance
      target = cell
    }
    return target
  }

  private expand(game: Simulation, actor: Worker) {
    this.search(game, actor, () => false)
    let best = -Infinity
    let route: number[] = []
    for (let cell = 0; cell < CELLS; cell++) {
      if (game.owner[cell] !== actor.id || this.distance[cell] < 0) continue
      for (const [dx, dz] of directions) {
        const outside = cellAt(cellX(cell) + dx, cellZ(cell) + dz)
        if (!game.passable(outside) || game.owner[outside] === actor.id) continue
        const depth = 2 + Math.floor(this.random() * 4)
        for (const side of [-1, 1]) {
          const width = 1 + Math.floor(this.random() * 4)
          const excursion = this.excursion(game, actor, cell, dx, dz, depth, width * side)
          if (!excursion.length) continue
          const value = excursion.length * .4 - this.distance[cell] * .8 + this.random() * 4
          if (value <= best) continue
          best = value
          route = this.routeTo(cell).concat(excursion)
        }
      }
    }
    if (route.length) return route
    return this.search(game, actor, cell => game.owner[cell] !== actor.id)
  }

  private excursion(game: Simulation, actor: Worker, start: number, dx: number, dz: number, depth: number, width: number) {
    let x = cellX(start)
    let z = cellZ(start)
    const path: number[] = []
    const side = Math.sign(width)
    for (const [vx, vz, count] of [[dx, dz, depth], [-dz * side, dx * side, Math.abs(width)], [-dx, -dz, depth + 2]]) {
      for (let step = 0; step < count; step++) {
        x += vx
        z += vz
        const cell = cellAt(x, z)
        if (!game.passable(cell)) return []
        path.push(cell)
        if (game.owner[cell] === actor.id) return path.length >= 4 ? path : []
      }
    }
    return []
  }

  private search(game: Simulation, actor: Worker, goal: (cell: number) => boolean) {
    const start = cellAt(actor.x, actor.z)
    let tail = 1
    this.distance.fill(-1)
    this.queue[0] = start
    this.distance[start] = 0
    this.cameFrom[start] = -1
    for (let head = 0; head < tail; head++) {
      const cell = this.queue[head]
      if (goal(cell)) return this.routeTo(cell)
      for (const next of neighbors[cell]) {
        if (!game.passable(next) || this.distance[next] >= 0) continue
        this.distance[next] = this.distance[cell] + 1
        this.cameFrom[next] = cell
        this.queue[tail++] = next
      }
    }
    return []
  }

  private routeTo(cell: number) {
    const route: number[] = []
    for (let step = cell; this.cameFrom[step] >= 0; step = this.cameFrom[step]) route.push(step)
    return route.reverse()
  }
}
