import { STEP } from './classic'
import { bags, barricades, cellAt, cellX, cellZ } from './map'
import type { Simulation, Worker } from './simulation'

export const worldEvents = {
  golden: { name: 'Golden Pothole', line: 'Sone ka gaddha! Pehle kaun bharega?', seconds: 16, warning: 1.5, weight: 3, color: 0xffd331 },
  khudai: { name: 'JCB Ki Khudai', line: 'Site pe free ka inspection!', seconds: 13, warning: 1.8, weight: 3, color: 0xffa843 },
  stampede: { name: 'Bhains Stampede', line: 'Bhains ne sab bigaad diya!', seconds: 11, warning: 2.2, weight: 2, color: 0x9d83c5 },
  drops: { name: 'Grout Ki Baarish', line: 'Delivery upar se aa rahi hai!', seconds: 13, warning: 1.3, weight: 3, color: 0x48d5c1 },
  traffic: { name: 'Traffic Jam', line: 'Meter chalu, auto band.', seconds: 14, warning: 1.9, weight: 3, color: 0xeda245 },
  quake: { name: 'Earthquake', line: 'Engineering failed successfully!', seconds: 7, warning: 2.2, weight: 2, color: 0xdd935e },
  baraat: { name: 'Shaadi Baraat', line: 'Shaadi mein grout kaun bharta hai?', seconds: 13, warning: 1.9, weight: 2, color: 0xec65b7 },
  mafia: { name: 'Mistri Mafia', line: 'Yeh toh personal ho gaya!', seconds: 12, warning: 2.2, weight: 1, color: 0xc170ed },
  boss: { name: 'Angry Thekedaar', line: 'Thekedaar ki chai thandi ho gayi!', seconds: 28, warning: 2.5, weight: 1, color: 0xfc6d58 },
  finale: { name: 'Final-Minute Madness', line: 'Aakhri mauka, mistri!', seconds: 14, warning: 1.5, weight: 0, color: 0xffba54 },
} as const

export type WorldEventId = keyof typeof worldEvents
export const worldEventIds = Object.keys(worldEvents) as WorldEventId[]
type BodyKind = 'worker' | 'auto' | 'buffalo' | 'dj' | 'boss' | 'loader'
export interface EventBody {
  kind: BodyKind
  x: number
  z: number
  radius: number
  vx: number
  vz: number
  downUntil: number
}
export interface EventDrop { x: number; z: number; collected: boolean }
export interface WorldEncounter {
  id: WorldEventId
  x: number
  z: number
  starts: number
  ends: number
  bodies: EventBody[]
  drops: EventDrop[]
  target?: { x: number; z: number; hits: number }
  strike?: { x: number; z: number; at: number }
  health: number
  next: number
  initialized: boolean
  impacted: boolean
}

const frameSites = [{ x: 14.5, z: 17.5 }, { x: 19.5, z: 12.5 }, { x: 8.5, z: 14.5 }]
const body = (kind: BodyKind, x: number, z: number, radius: number): EventBody =>
  ({ kind, x, z, radius, vx: 0, vz: 0, downUntil: 0 })

export class WorldDirector {
  encounter?: WorldEncounter
  private next = 19
  private previous?: WorldEventId
  private finale = false
  private readonly cooldowns = new Map<WorldEventId, number>()

  constructor(private readonly random: () => number, private readonly automatic: boolean) {}

  start(game: Simulation, id: WorldEventId, near?: Worker) {
    if (this.encounter) return false
    const config = worldEvents[id]
    const spot = near ? this.nearby(game, near) : frameSites[Math.floor(this.random() * frameSites.length)]
    const starts = game.time + config.warning
    this.encounter = { id, ...spot, starts, ends: starts + config.seconds, bodies: [], drops: [],
      health: id === 'boss' ? 8 : 0, next: starts, initialized: false, impacted: false }
    this.previous = id
    this.cooldowns.set(id, starts + config.seconds + 30)
    game.worldSignal('world', id, spot.x, spot.z)
    return true
  }

  clear() { this.encounter = undefined }

  tick(game: Simulation) {
    const event = this.encounter
    if (!event) {
      if (!this.automatic || game.time < this.next || game.remaining < 14) return
      if (!this.finale && game.remaining <= 51 && game.remaining > 23) {
        this.finale = this.start(game, 'finale')
        return
      }
      if (game.remaining < 22) return
      const choices = worldEventIds.flatMap(id => id !== this.previous && game.time >= (this.cooldowns.get(id) ?? 0)
        && (game.difficulty !== 'rookie' || id !== 'boss' && id !== 'mafia')
        ? Array<WorldEventId>(worldEvents[id].weight).fill(id) : [])
      if (choices.length) this.start(game, choices[Math.floor(this.random() * choices.length)])
      return
    }
    if (game.time >= event.ends) {
      this.clear()
      this.next = game.time + 12 + this.random() * 10
      return
    }
    if (game.time < event.starts) return
    if (!event.initialized) this.introduce(game, event)
    for (const drop of event.drops) {
      if (drop.collected) continue
      const collector = game.workers.find(actor => !actor.respawnAt && actor.y < .6
        && Math.hypot(actor.x - drop.x, actor.z - drop.z) < .72)
      if (!collector || !game.worldSupply(collector, 24)) continue
      drop.collected = true
    }
    this.moveBodies(game, event)

    if (event.strike && game.time >= event.strike.at) {
      const { x, z } = event.strike
      event.strike = undefined
      for (const actor of game.workers) {
        if (actor.y < .8 && Math.hypot(actor.x - x, actor.z - z) < 1.55) game.worldHit(actor, x, z, 21)
      }
      game.worldSignal('world-impact', event.id, x, z)
    }

    if (game.time < event.next) return
    event.next = game.time + (event.id === 'boss' ? 2.8 : 1.05)
    if (event.id === 'quake') {
      const target = [...barricades].find(([x, z]) => game.props[cellAt(x, z)] === 1)
      const current = game.sandbox?.pieces.findIndex(piece => piece?.kind === 'wall' && piece.strength > 0) ?? -1
      const cell = game.sandbox ? current : target ? cellAt(target[0], target[1]) : -1
      if (cell >= 0) {
        game.worldBreak(cell)
        game.worldSignal('world-impact', event.id, cellX(cell), cellZ(cell))
      }
    }
    if (event.id === 'boss' && event.health) {
      const boss = event.bodies[0]
      const target = this.closest(game, boss)
      if (target) event.strike = { x: target.x, z: target.z, at: game.time + .85 }
    }
    if (event.id === 'mafia') {
      for (const rival of event.bodies) {
        const target = this.closest(game, rival)
        if (!target || Math.hypot(rival.x - target.x, rival.z - target.z) > 2.1) continue
        game.worldContest(target, rival.x, rival.z)
      }
    }
  }

  spray(game: Simulation, actor: Worker) {
    const e = this.encounter
    if (!e?.initialized || game.time >= e.ends) return
    const hit = (x: number, z: number) => {
      const dx = x - actor.x
      const dz = z - actor.z
      const ahead = dx * actor.aimX + dz * actor.aimZ
      return ahead > -.2 && ahead < 4.6 && Math.abs(dx * actor.aimZ - dz * actor.aimX) < .97
        && game.clearLine(actor.x, actor.z, x, z)
    }
    if (e.target?.hits && actor.supply >= 2 && hit(e.target.x, e.target.z)) {
      actor.supply -= 2
      if (--e.target.hits <= 0) {
        game.worldRepair(actor, e.target.x, e.target.z, e.id)
        e.target = undefined
      }
    }
    if (e.id === 'boss' && e.health && actor.supply >= 2 && game.time >= (e.bodies[0].downUntil || 0) && hit(e.bodies[0].x, e.bodies[0].z)) {
      actor.supply -= 2
      this.damageBoss(game, actor, 1)
    }
  }

  impact(game: Simulation, actor: Worker, x: number, z: number) {
    const e = this.encounter
    if (!e?.initialized) return
    for (const member of e.bodies) {
      if (member.downUntil > game.time || Math.hypot(x - member.x, z - member.z) > member.radius + .75) continue
      if (member.kind === 'boss') this.damageBoss(game, actor, 2)
      else {
        member.vx = actor.aimX * 4.2
        member.vz = actor.aimZ * 4.2
        member.downUntil = game.time + .65
        if (!e.impacted && (e.id === 'baraat' || e.id === 'stampede')) {
          e.impacted = true
          actor.chaos.gain(14, game.time, e.id)
          game.worldSignal('world-action', e.id, x, z, actor.id)
        }
      }
    }
  }

  overlap(x: number, z: number, radius: number, time: number) {
    const event = this.encounter
    if (!event) return 0
    let depth = 0
    for (const body of event.bodies) {
      if (body.downUntil > time || body.kind === 'boss' || body.kind === 'worker' && event.id !== 'khudai' && event.id !== 'baraat') continue
      depth = Math.max(depth, body.radius + radius - Math.hypot(body.x - x, body.z - z))
    }
    return depth
  }

  blocks(x: number, z: number, radius: number, time: number) {
    return this.overlap(x, z, radius, time) > 0
  }

  danger(x: number, z: number, time: number) {
    const event = this.encounter
    return !!event && (this.blocks(x, z, .55, time) || !!event.strike && Math.hypot(x - event.strike.x, z - event.strike.z) < 1.8)
  }

  private damageBoss(game: Simulation, actor: Worker, damage: number) {
    const e = this.encounter!
    const boss = e.bodies[0]
    if (!e.health || boss.downUntil > game.time) return
    e.health = Math.max(0, e.health - damage)
    boss.downUntil = game.time + .36
    game.worldSignal('world-impact', 'boss', boss.x, boss.z, actor.id)
    if (e.health) return
    e.strike = undefined
    e.ends = Math.min(e.ends, game.time + 1.15)
    game.worldSupply(actor, 45)
    actor.chaos.gain(30, game.time, 'boss')
    game.worldSignal('world-action', 'boss', boss.x, boss.z, actor.id)
  }

  private moveBodies(game: Simulation, e: WorldEncounter) {
    for (const member of e.bodies) {
      if (member.vx || member.vz) {
        const x = member.x + member.vx * STEP
        const z = member.z + member.vz * STEP
        if (game.walkable(x, z)) { member.x = x; member.z = z }
        member.vx *= .93
        member.vz *= .93
        if (Math.hypot(member.vx, member.vz) < .03) member.vx = member.vz = 0
      }
      if (member.downUntil > game.time) continue
      if (member.kind === 'buffalo' || e.id === 'baraat') {
        member.x += (member.kind === 'buffalo' ? 1.98 : 1.28) * STEP
        if (member.x > 27.2) { member.x = 27.2; member.downUntil = e.ends }
        if (member.kind === 'buffalo' && game.brainrot && member.downUntil <= game.time) {
          game.sandbox?.contact(member.x, member.z, 1, 0, true, (kind, x, z) =>
            game.events.push({ kind, world: 'stampede', x, z, team: 0 }), member.radius)
        }
        if (member.kind === 'buffalo') for (const actor of game.workers) {
          if (actor.y < .55 && Math.hypot(actor.x - member.x, actor.z - member.z) < .88) game.worldHit(actor, member.x, member.z, 12)
        }
      }
      if ((e.id === 'mafia' || member.kind === 'boss' && e.health && !e.strike)) {
        const target = this.closest(game, member)
        if (!target) continue
        const dx = target.x - member.x
        const dz = target.z - member.z
        const stride = (member.kind === 'boss' ? 1.75 : 2.65) * STEP / Math.max(1, Math.hypot(dx, dz))
        if (Math.hypot(dx, dz) < 1.48) continue
        const x = member.x + dx * stride
        const z = member.z + dz * stride
        if (game.walkable(x, member.z, .24)) member.x = x
        if (game.walkable(member.x, z, .24)) member.z = z
      }
    }
  }

  private closest(game: Simulation, p: { x: number; z: number }) {
    let best = Infinity
    let target: Worker | undefined
    for (const actor of game.workers) {
      const distance = Math.hypot(actor.x - p.x, actor.z - p.z)
      if (!actor.respawnAt && actor.shieldUntil <= game.time && distance < best) {
        best = distance
        target = actor
      }
    }
    return target
  }

  private nearby(game: Simulation, actor: Worker) {
    for (const [dx, dz] of [[3, 0], [0, -3], [-3, 0], [0, 3]]) {
      const x = actor.x + dx
      const z = actor.z + dz
      if (game.walkable(x, z, .55) && (!game.brainrot || game.sandbox?.walkable(x, z, 0, .55))) return { x, z }
    }
    return frameSites[0]
  }

  private introduce(game: Simulation, e: WorldEncounter) {
    e.initialized = true
    game.worldSignal('world-impact', e.id, e.x, e.z)
    const { x, z } = e
    if (e.id === 'golden' || e.id === 'finale') e.target = { x, z, hits: e.id === 'golden' ? 3 : 2 }
    if (e.id === 'drops' || e.id === 'finale') {
      const points = [[x, z], [x + 2, z], [x - 2, z], [x, z + 3], [x, z - 3], ...bags.map(([a, b]) => [a + .5, b + .5])]
      e.drops = points.filter(([x, z]) =>
        game.walkable(x, z) && (!game.brainrot || game.sandbox?.walkable(x, z, 0, .35))).slice(0, 5).map(([x, z]) => ({ x, z, collected: false }))
    }
    if (e.id === 'boss') e.bodies.push(body('boss', x, z, .83))
    if (e.id === 'mafia') e.bodies.push(body('worker', x - 1, z, .35), body('worker', x + 1, z, .35))
    if (e.id === 'khudai') e.bodies.push(body('loader', x, z, .67), body('worker', x - 1.2, z - .6, .32), body('worker', x + 1.2, z + .6, .32))
    if (e.id === 'traffic') for (let i = 0; i < 3; i++) e.bodies.push(body('auto', x + i * 1.65 - 1.65, z, .62))
    if (e.id === 'stampede') for (let i = 0; i < 4; i++) e.bodies.push(body('buffalo', 4 + i * 1.6, 16.6 + i % 2 * 1.35, .56))
    if (e.id === 'baraat') {
      e.bodies.push(body('dj', 7.2, 18, .71))
      for (let i = 0; i < 5; i++) e.bodies.push(body('worker', 6.3 - i * .72, 17.6 + i % 2 * .9, .36))
    }
  }
}
