import type { Simulation, GameEvent } from './core/simulation'
import type { ChallengeId } from './core/challenges'
import type { PowerId } from './core/powers'

export class SubtitleGate {
  private until = 0
  private priority = 0
  private last = ''

  accept(line: string, priority: number, time: number) {
    if (!line || time < this.until && (priority < this.priority || line === this.last || priority === this.priority && priority >= 4)) return false
    this.last = line
    this.priority = priority
    this.until = time + (priority > 2 ? 2.2 : 1.45)
    return true
  }
}

export type Highlight = GameEvent & {
  seconds: number
  spotlight: string
  concurrent: PowerId[]
  challenge?: ChallengeId
}

export function highlight(game: Simulation, event: GameEvent): Highlight | undefined {
  if (event.team !== 1 && !(event.kind === 'cut' && event.other === 1)) return
  const world = event.world ?? game.world.encounter?.id
  const concurrent: PowerId[] = []
  if (event.kind === 'power') for (const worker of game.workers) {
    const id = worker.chaos.active?.id
    if (id && !concurrent.includes(id)) concurrent.push(id)
  }
  let spotlight: string = event.kind
  switch (event.kind) {
    case 'capture': if ((event.value ?? 0) < 10) return; spotlight = 'massive-capture'; break
    case 'cut': spotlight = event.team === 1 ? 'trail-cut' : 'player-trail-lost'; break
    case 'power':
      spotlight = event.power === 'giant' ? 'transformation' : (game.workers.filter(worker => worker.chaos.active).length > 1 || world) ? 'power-combination' : 'power'
      break
    case 'world-action': spotlight = world === 'boss' ? 'boss-defeat' : 'encounter-action'; break
    case 'shove': spotlight = world === 'stampede' ? 'buffalo-collision' : 'prop-impact'; break
    case 'finish': {
      const [first, second] = game.standings()
      if (game.classic && !game.challenge && first?.id === 1 && second && first.cells - second.cells <= 3) spotlight = 'close-victory'
      break
    }
    case 'smash': case 'break': case 'secret': case 'empty': break
    default: return
  }
  return { ...event, world, seconds: game.time, spotlight, concurrent, challenge: game.challenge?.id }
}

export const coachSteps = [
  'Move with WASD, arrows or the stick.',
  'Aim at a cracked pothole and hold Spray, F or click.',
  'Leave your color, then loop back to bank turf. Rivals can cut exposed trails.',
  'Stop on a gold + pad to refill grout.',
  'Repairs and loops charge Chaos. At 100%, pick a power or press 1–3.',
] as const

export function progressCoach(game: Simulation, step: number) {
  const actor = game.workers[0]
  const did = (kind: GameEvent['kind']) => game.events.some(event => event.team === 1 && event.kind === kind)
  const complete = [actor.moving, did('repair'), did('capture'), did('refill') || did('pickup'), did('power')][step]
  return complete ? step + 1 : step
}
