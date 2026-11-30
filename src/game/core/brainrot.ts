import { STEP } from './classic'
import { cellAt } from './map'
import { restorationTypes } from './restoration'
import { worldEventIds, worldEvents, type WorldEventId } from './worldEvents'
import type { PowerId } from './powers'
import type { GameEvent, Simulation, Worker } from './simulation'

export const BRAINROT_SECONDS = 90
const opening: readonly WorldEventId[] = ['baraat', 'stampede', 'golden', 'drops']
const toys: readonly PowerId[] = ['wave', 'giant', 'loader', 'rocket', 'buffalo', 'void', 'clone', 'trowel', 'nano']
const pairings: Partial<Record<WorldEventId, readonly PowerId[]>> = {
  baraat: ['giant', 'loader', 'buffalo', 'wave'],
  stampede: ['buffalo', 'rocket', 'giant'],
  golden: ['trowel', 'clone', 'wave'],
  traffic: ['nano', 'loader', 'rocket'],
  quake: ['loader', 'giant', 'trowel'],
  boss: ['loader', 'rocket', 'giant'],
}

export const locals = {
  2: { name: 'Thekedaar', cheers: 'Bill double kar dena.', panic: 'Was that load-bearing?' },
  3: { name: 'Chaiwala', cheers: 'Ab chai meri taraf se.', panic: 'Chai sambhalo, bhai!' },
  4: { name: 'Sharma Uncle', cheers: 'Beta, society group pe bhejo.', panic: 'Society group pe mat bhejna.' },
  5: { name: 'Backbencher', cheers: 'Practical full marks!', panic: 'Attendance ke liye aaya tha.' },
  6: { name: 'JCB Fan', cheers: 'Bucket ka angle dekho!', panic: 'Isko reverse kaun lega?' },
} as const
export type LocalId = keyof typeof locals

const categoryCaps = { repair: 10, structure: 8, physics: 3, repairObject: 9, world: 6, power: 9, mashup: 5 }
type Category = keyof typeof categoryCaps

export class BrainrotRun {
  points = 0
  actions = 0
  private nextEvent = 7
  private nextPower = 0
  private lastAction = 0
  private lastWorld?: WorldEventId
  private readonly seenWorld = new Set<WorldEventId>()
  private readonly seenPower = new Set<PowerId>()
  private readonly scores = new Set<string>()
  private readonly categories = new Map<Category, number>()

  constructor(private readonly random: () => number) {}

  get variety() { return this.categories.size }

  direct(game: Simulation, actor: Worker) {
    const time = game.time
    const remaining = BRAINROT_SECONDS - time
    const encounter = game.world.encounter
    const chaos = actor.chaos
    if (!chaos.active && !chaos.offer.length && time >= this.nextPower) {
      chaos.cooldownUntil = Math.min(chaos.cooldownUntil, time)
      const preferred = encounter && pairings[encounter.id]
      const options = (preferred ?? toys).filter(id => id !== 'giant' || game.canFitPlayer(.69))
      const newPowers = options.filter(id => !this.seenPower.has(id))
      const pool = newPowers.length ? newPowers : options
      if (pool.length) {
        chaos.offer = [pool[Math.floor(this.random() * pool.length)]]
        chaos.meter = 100
      }
    }
    if (encounter || time < this.nextEvent || actor.y > .9) return
    const active = chaos.active?.id
    const pool = (this.seenWorld.size ? worldEventIds : opening).filter(id =>
      id !== this.lastWorld && (id !== 'finale' || remaining <= 25) &&
      worldEvents[id].warning + worldEvents[id].seconds < remaining &&
      (!active || (id !== 'boss' && id !== 'mafia') || !(active === 'nano' || active === 'trowel')))
    const fresh = pool.filter(id => !this.seenWorld.has(id))
    const choices = fresh.length ? fresh : pool
    if (!choices.length) return
    const quiet = time - this.lastAction > 5
    const nearby = game.restoration?.sites.some(site =>
      site.finishedAt === undefined && Math.hypot(site.x - actor.x, site.z - actor.z) < 4)
    if (!quiet && nearby && this.nextEvent + 2 > time && remaining > 25) return
    const compatible = active ? choices.filter(id => pairings[id]?.includes(active)) : []
    const candidates = compatible.length ? compatible : choices
    const selected = candidates[Math.floor(this.random() * candidates.length)]
    if (!game.world.start(game, selected, actor)) return
    this.lastWorld = selected
    this.seenWorld.add(selected)
    this.nextEvent = game.world.encounter!.ends + 1.8 + this.random() * 2.2
  }

  observe(game: Simulation) {
    for (const event of game.events) {
      if (event.team !== 1) continue
      this.register(game, event)
    }
  }

  private register(game: Simulation, event: GameEvent) {
    const cell = cellAt(event.x, event.z)
    switch (event.kind) {
      case 'repair': this.award('repair', String(cell), 12, game.time); break
      case 'smash': this.award('structure', String(cell), 15, game.time); break
      case 'transform': if (event.restoration) {
        this.award('repairObject', event.restoration, restorationTypes[event.restoration].reward, game.time)
      } break
      case 'shove': if (!event.value) this.award('physics', String(Math.floor(game.time / 3)), 8, game.time); break
      case 'world-action':
        this.award('world', event.world ?? 'repair', 28, game.time)
        this.combo(game)
        break
      case 'power':
        if (event.power) {
          this.seenPower.add(event.power)
          this.award('power', event.power, 12, game.time)
          this.nextPower = game.time + 11 + this.random() * 3
          this.combo(game)
        }
        break
    }
  }

  private combo(game: Simulation) {
    const world = game.world.encounter
    const active = game.workers[0].chaos.active
    if (world && active && world.starts <= game.time + STEP && pairings[world.id]?.includes(active.id)) {
      this.award('mashup', world.id + '/' + active.id, 18, game.time)
    }
  }

  private award(category: Category, action: string, points: number, time: number) {
    const key = category + '/' + action
    const count = this.categories.get(category) ?? 0
    if (this.scores.has(key) || count >= categoryCaps[category]) return
    this.scores.add(key)
    this.categories.set(category, count + 1)
    this.lastAction = time
    this.actions++
    this.points += points + (count === 0 ? 10 : 0)
  }
}
