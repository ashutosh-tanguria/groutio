import type { Difficulty } from './rivalProfiles'
import type { PowerId } from './powers'
import type { Simulation, Command } from './simulation'
import type { SandboxTool } from './sandbox'
import type { EventBody, WorldEventId } from './worldEvents'
import { cellAt, cellX } from './map'

interface ChallengeSpec {
  name: string
  objective: string
  seconds: number
  difficulty: Difficulty
  target: number
  reward: number
  bots?: number
  supply?: number
  powers?: readonly PowerId[]
  tools?: readonly SandboxTool[]
}

export const challenges = {
  turf: { name: '99% Grouted', objective: 'Close loops and claim 99% of this fenced-off block.', seconds: 75, difficulty: 'rookie', target: 99, reward: 140, bots: 0 },
  drop: { name: 'One Drop Challenge', objective: 'Start with seven grout and claim 24 tiles. Fill potholes and find supply bags.', seconds: 90, difficulty: 'standard', target: 24, reward: 150, bots: 0, supply: 7, powers: ['nano', 'magnet', 'trowel'] },
  rivals: { name: 'Mistri vs 15', objective: 'Take turf and finish in the top eight against fifteen rival crews.', seconds: 90, difficulty: 'expert', target: 8, reward: 210, bots: 15 },
  floor: { name: 'Floor Is Grout', objective: 'Climb ramps or build decks before the rising grout swallows the street.', seconds: 36, difficulty: 'standard', target: 36, reward: 155, supply: 40, tools: ['grout', 'ramp', 'platform', 'bridge'], powers: ['rocket'] },
  chai: { name: 'Protect the Chai', objective: 'Keep the chai cart intact for 42 seconds. Dash buffaloes aside or spray to mend it.', seconds: 42, difficulty: 'standard', target: 42, reward: 180, supply: 80, tools: ['grout', 'wreck'], powers: ['wave', 'loader', 'giant'] },
  parkour: { name: 'Grout Parkour', objective: 'Rotate a bridge across the drain, then use a ramp and deck to reach the raised flag.', seconds: 85, difficulty: 'standard', target: 2, reward: 165, supply: 55, tools: ['bridge', 'ramp', 'platform', 'salvage'], powers: [] },
  minute: { name: 'One Minute Madness', objective: 'Earn 75 points in 60 seconds through Chaos, captures and repairs.', seconds: 60, difficulty: 'standard', target: 75, reward: 165, bots: 3 },
  boss: { name: 'Angry Thekedaar Boss Fight', objective: 'Dodge the marked slam, then hit the contractor with spray, dash or the loader.', seconds: 33, difficulty: 'expert', target: 8, reward: 230, supply: 60, tools: ['grout', 'wreck'], powers: ['loader', 'rocket', 'giant'] },
  prison: { name: 'Grout Prison', objective: 'Break through your enclosure and reach the marked exit.', seconds: 55, difficulty: 'rookie', target: 2, reward: 115, supply: 30, tools: ['wreck', 'grout', 'wall'], powers: ['nano', 'giant'] },
  clean: { name: 'Zero Damage', objective: 'Fill six potholes without breaking a structure.', seconds: 80, difficulty: 'standard', target: 6, reward: 170, supply: 42, tools: ['grout', 'wreck'], powers: ['trowel', 'nano'] },
  survival: { name: 'Infinite Survival', objective: 'Survive escalating hazards. Bank your run after 45 seconds or play until you fall.', seconds: 0, difficulty: 'expert', target: 45, reward: 240, supply: 80, tools: ['grout', 'wall', 'ramp', 'platform', 'wreck'], powers: ['rocket', 'buffalo', 'magnet', 'trowel'] },
  jugaad: { name: 'Ultimate Jugaad', objective: 'Use the black hole and physics to roll the barrel onto the yellow pad.', seconds: 60, difficulty: 'expert', target: 2, reward: 210, supply: 30, tools: ['grout'], powers: ['void'] },
} as const satisfies Record<string, ChallengeSpec>

export type ChallengeId = keyof typeof challenges
export const challengeIds = Object.keys(challenges) as ChallengeId[]
export const challengeSpec = (id: ChallengeId): ChallengeSpec => challenges[id]
export interface ChallengeOptions { challenge: ChallengeId; seed: number; day?: string }
export interface ChallengeResult {
  id: ChallengeId
  day?: string
  progress: number
  status: 'running' | 'cleared' | 'failed'
  score: number
  seconds: number
  health?: number
  elapsed: number
}
export const TURF_COURSE = { left: 7, right: 17, top: 14, bottom: 20 }
export const dailyVersion = 1
export function dailyChallenge(date = new Date()): ChallengeOptions {
  const day = date.toISOString().slice(0, 10)
  const seed = Array.from(`${dailyVersion}:${day}`).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0
  return { challenge: challengeIds[seed % challengeIds.length], seed, day }
}

const survivalEvents: readonly WorldEventId[] = ['stampede', 'traffic', 'mafia', 'boss', 'baraat']
const prizes: Partial<Record<ChallengeId, { x: number; z: number }>> = {
  parkour: { x: 23.5, z: 18.5 }, prison: { x: 12.5, z: 18.5 }, jugaad: { x: 17.5, z: 19.5 }, chai: { x: 12.5, z: 18 },
}

export class ChallengeRun {
  readonly spec: ChallengeSpec
  readonly id: ChallengeId
  readonly goal?: { x: number; z: number }
  result: ChallengeResult
  floor = 0
  private crossed = false
  private nextHazard = 0
  private nextRepair = 0
  private waves = 0
  private readonly reachedCart = new WeakSet<EventBody>()

  constructor(readonly options: ChallengeOptions) {
    this.id = options.challenge
    this.spec = challenges[this.id]
    this.goal = prizes[this.id]
    this.result = { id: this.id, day: options.day, progress: 0, status: 'running', score: 0, seconds: this.spec.seconds, elapsed: 0 }
  }

  setup(game: Simulation) {
    const actor = game.workers[0]
    actor.supply = this.spec.supply ?? 100
    if (this.spec.powers) actor.chaos.allowed = this.spec.powers
    const start = (x: number, z: number) => {
      actor.prevX = actor.x = x
      actor.prevZ = actor.z = z
      actor.home = cellAt(x, z)
    }
    const sandbox = game.sandbox
    if (this.id === 'turf') for (let z = 14; z <= 20; z++) {
      for (let x = 7; x <= 13; x++) {
        const cell = cellAt(x, z)
        game.territory.claim(cell, actor.id, game.time, 0, -1)
      }
    }
    if (this.id === 'parkour') start(17.5, 18.5)
    if (this.id === 'prison' && sandbox) {
      start(8.5, 17.5)
      for (let z = 15; z <= 19; z++) for (let x = 6; x <= 10; x++) {
        if (x === 6 || x === 10 || z === 15 || z === 19) sandbox.coursePiece(cellAt(x, z), 'wall')
      }
    }
    if (this.id === 'jugaad' && sandbox) {
      start(16.5, 20.5)
      sandbox.props.splice(0, sandbox.props.length, { kind: 'barrel', x: 14.5, z: 19.5, vx: 0, vz: 0, spin: 0 })
    }
    if (this.id === 'chai' || this.id === 'boss' || this.id === 'floor' || this.id === 'survival') actor.guardHealth = 100
    if (this.id === 'turf' || this.id === 'drop') game.territory.dirty.add(actor.home)
  }

  update(game: Simulation, command: Command) {
    const time = game.time
    const actor = game.workers[0]
    const sandbox = game.sandbox
    const result = this.result
    result.elapsed = time
    result.health = actor.guardHealth
    result.seconds = Math.max(0, this.spec.seconds - time)
    let success = false
    let failed = false
    let timed = false
    switch (this.id) {
      case 'turf':
        result.progress = game.percent(1)
        success = result.progress >= this.spec.target
        break
      case 'drop':
        result.progress = game.counts[1]
        success = result.progress >= this.spec.target
        break
      case 'rivals':
        result.progress = game.standings().find(entry => entry.id === 1)!.rank
        timed = true
        success = result.progress <= this.spec.target
        break
      case 'floor':
        if (time > 8) {
          this.floor = Math.min(.55, .1 + (time - 8) * .017)
          if (time >= this.nextHazard && actor.y < this.floor) {
            actor.guardHealth = Math.max(0, (actor.guardHealth ?? 100) - 15)
            this.nextHazard = time + 1.25
          }
        }
        result.progress = time
        timed = true
        success = true
        break
      case 'chai': {
        if (!game.world.encounter && time >= this.nextHazard) {
          game.world.start(game, 'stampede', actor)
          this.nextHazard = time + 12
        }
        const { x, z } = this.goal!
        for (const body of game.world.encounter?.bodies ?? []) {
          if (body.kind !== 'buffalo' || body.downUntil > time || this.reachedCart.has(body) || Math.hypot(body.x - x, body.z - z) > 1.24) continue
          this.reachedCart.add(body)
          actor.guardHealth = Math.max(0, (actor.guardHealth ?? 100) - 23)
          game.worldSignal('world-impact', 'stampede', x, z)
        }
        if ((actor.guardHealth ?? 100) < 100 && actor.supply >= 5 && command.spray && time >= this.nextRepair
          && Math.hypot(actor.x - x, actor.z - z) < 3.7 && (x - actor.x) * actor.aimX + (z - actor.z) * actor.aimZ > .7
          && Math.abs((x - actor.x) * actor.aimZ - (z - actor.z) * actor.aimX) < .8 && game.clearLine(actor.x, actor.z, x, z)) {
          actor.supply -= 5
          actor.guardHealth = Math.min(100, (actor.guardHealth ?? 100) + 16)
          this.nextRepair = time + 1.2
          game.worldSignal('world-action', 'golden', x, z)
        }
        result.progress = time
        timed = true
        success = true
        break
      }
      case 'parkour': {
        const cell = cellAt(actor.x, actor.z)
        if (cellX(cell) === 19.5 && sandbox?.pieces[cell]?.kind === 'bridge') this.crossed = true
        success = this.crossed && actor.y >= .60 && this.atGoal(actor)
        result.progress = success ? 2 : this.crossed ? 1 : 0
        break
      }
      case 'minute':
        result.progress = this.score(game)
        timed = true
        success = result.progress >= this.spec.target
        break
      case 'boss':
        if (!this.waves && !game.world.encounter && time >= .25) {
          game.world.start(game, 'boss', actor)
          this.waves++
        }
        result.progress = actor.bossWins ? 8 : this.waves ? 8 - (game.world.encounter?.health ?? 8) : 0
        success = actor.bossWins > 0
        failed = this.waves > 0 && !game.world.encounter && !success
        break
      case 'prison': {
        const broke = (sandbox?.broken ?? 0) > 0
        success = broke && this.atGoal(actor)
        result.progress = success ? 2 : broke ? 1 : 0
        break
      }
      case 'clean':
        result.progress = actor.repairs
        success = result.progress >= this.spec.target
        failed = (sandbox?.broken ?? 0) > 0 || actor.destroyed > 0
        break
      case 'survival':
        if (time >= this.nextHazard && !game.world.encounter) {
          const offset = this.options.seed % survivalEvents.length
          game.world.start(game, survivalEvents[(this.waves + offset) % survivalEvents.length], actor)
          this.waves++
          this.nextHazard = time + Math.max(6, 17 - this.waves * 1.2)
          if (this.waves > 2) actor.guardHealth = Math.max(0, (actor.guardHealth ?? 100) - Math.min(12, this.waves))
        }
        result.progress = time
        timed = true
        success = time >= this.spec.target
        failed = !!command.finishChallenge && !success
        if ((command.finishChallenge || actor.guardHealth === 0) && success) {
          this.finish(game, true)
          return
        }
        break
      case 'jugaad': {
        const prop = sandbox?.props[0]
        const used = actor.chaos.used.has('void')
        success = used && !!prop && this.atGoal(prop, .75)
        result.progress = success ? 2 : used ? 1 : 0
        break
      }
    }
    result.health = actor.guardHealth
    result.score = this.score(game)
    if (failed || actor.guardHealth === 0) this.finish(game, false)
    else if (success && !timed) this.finish(game, true)
    else if (this.spec.seconds > 0 && time >= this.spec.seconds) this.finish(game, success)
  }

  private atGoal(position: { x: number; z: number }, radius = .59) {
    return !!this.goal && Math.hypot(position.x - this.goal.x, position.z - this.goal.z) < radius
  }

  private score(game: Simulation) {
    const actor = game.workers[0]
    if (this.id === 'minute') return Math.floor(actor.chaos.earned) + actor.captured + actor.repairs * 4 + actor.cuts * 6
    if (this.id === 'survival') return Math.floor(game.time * 2) + actor.eventActions * 15 + actor.bossWins * 20
    if (this.id === 'rivals') return (16 - this.result.progress) * 12 + game.counts[1]
    const progress = Math.min(this.result.progress / this.spec.target, 1)
    return Math.floor(progress * 100 + (this.result.status === 'cleared' ? this.result.seconds * 2 : 0)
      + actor.repairs * 3 + (actor.guardHealth ?? 0) / 5)
  }

  private finish(game: Simulation, success: boolean) {
    this.result.status = success ? 'cleared' : 'failed'
    this.result.score = this.score(game)
    game.finishRound()
  }
}
