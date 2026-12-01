import type { Simulation, GameEvent } from './core/simulation'
import type { ChallengeId } from './core/challenges'
import { powers, type PowerId } from './core/powers'
import { restorationTypes } from './core/restoration'
import type { CameraView } from './core/sandbox'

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
  mode?: Simulation['casual']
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
      if (game.classic && !game.challenge && first?.id === 1 && second) {
        if (game.peakDeficit >= 5 && game.leadSince > game.time - 5) spotlight = 'comeback'
        else if (first.cells - second.cells <= 3 || game.leadSince > game.time - 3) spotlight = 'close-victory'
      }
      break
    }
    case 'transform': spotlight = 'object-transformation'; break
    case 'reaction': spotlight = 'npc-reaction'; break
    case 'smash': case 'break':
      if (game.workers[0].chaos.active?.id === 'loader') spotlight = 'loader-demolition'
      break
    case 'secret': case 'empty': break
    default: return
  }
  return { ...event, world, seconds: game.time, spotlight, concurrent, challenge: game.challenge?.id, mode: game.casual }
}

const captions: Record<string, string> = {
  'massive-capture': 'Bhai, ek gali boli thi.',
  'close-victory': 'Jeet gayi. Saans ab le sakte hain.',
  comeback: 'Last minute jugaad.',
  transformation: 'Pothole ek tha. Mistri ka size dekho.',
  'power-combination': 'Absolute Grout Cinema',
  'buffalo-collision': 'Bhains ne right of way le liya.',
  'boss-defeat': 'Thekedaar ka final bill clear.',
  'player-trail-lost': 'Aaj ki dihaadi gayi.',
  'loader-demolition': 'Ek deewar boli thi, bhai.',
}

export type Moment = Highlight & {
  id: string
  match: string
  gameMode: string
  player: { x: number; y: number; z: number }
  camera: CameraView
  significance: number
  score: number
  caption: string
  framing: 'fit' | 'player'
  grouped: number
}

export class HighlightLog {
  readonly moments: Moment[] = []
  private latest = new Map<string, Moment>()
  private serial = 0

  constructor(private match: string, readonly mode: string) {}

  add(game: Simulation, events: GameEvent[], camera: CameraView) {
    let best: Moment | undefined
    for (const event of events) {
      const h = highlight(game, event)
      if (!h) continue
      const destruction = h.kind === 'break' || h.kind === 'smash' || h.spotlight === 'loader-demolition'
      const strength = destruction ? h.other === 1 || h.spotlight === 'loader-demolition' ? 5 : 2 : h.kind === 'transform' || h.kind === 'power' ? 5
        : h.spotlight === 'massive-capture' ? (h.value ?? 0) >= 18 ? 7 : 4
        : h.spotlight === 'comeback' || h.spotlight === 'close-victory' ? 8
        : h.spotlight === 'boss-defeat' || h.spotlight === 'buffalo-collision' ? 6
        : h.kind === 'world-action' || h.kind === 'cut' ? 4 : 0
      if (!strength) continue
      const key = destruction ? 'destruction' : [h.spotlight, h.power, h.restoration, h.world].join('/')
      const previous = this.latest.get(key)
      if (previous && h.seconds - previous.seconds < 5) {
        previous.grouped++
        if (destruction && previous.grouped === 3) {
          previous.significance = Math.max(5, previous.significance)
          best = previous
        }
        continue
      }
      const { x, y, z } = game.workers[0]
      const caption = h.restoration ? h.restoration === 'heart' ? 'Dil toota? Grout bhar denge.'
        : h.restoration === 'marksheet' ? 'I repaired my CGPA with grout.' : restorationTypes[h.restoration].line
        : h.kind === 'world-action' && h.world === 'baraat' ? 'This wedding was not prepared for grout.'
        : captions[h.spotlight] ?? (h.power ? powers[h.power].name : destruction ? 'Bhai, road banani thi.' : 'Peak Mistri Gameplay')
      const moment: Moment = { ...h, id: `${this.match}:${++this.serial}`, match: this.match, gameMode: this.mode,
        camera, player: { x, y, z }, significance: strength, score: game.brainrot?.points ?? game.challenge?.result.score ?? game.restoration?.complete ?? game.percent(1),
        caption, framing: destruction || h.world ? 'fit' : 'player', grouped: 1 }
      this.latest.set(key, moment)
      this.moments.push(moment)
      if (strength >= 4 && (!best || strength > best.significance)) best = moment
    }
    for (const [key, value] of this.latest) if (game.time - value.seconds >= 5) this.latest.delete(key)
    if (events.length) {
      this.moments.sort((a, b) => b.significance - a.significance || b.seconds - a.seconds)
      this.moments.length = Math.min(this.moments.length, 12)
    }
    return best
  }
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

export function auraCaption(game: Simulation, event: GameEvent) {
  if (event.kind === 'transform') return 'CERTIFIED MISTRI'
  if (event.kind === 'shove' && event.world === 'stampede' && event.value) return '−9999 AURA'
  if (event.kind === 'world-action' && event.world === 'baraat' && game.workers[0].chaos.active?.id === 'loader') return 'UNINVITED LEGEND'
  if (event.kind === 'capture' && (event.value ?? 0) >= 18) return '+1000 AURA'
  if (event.kind === 'empty' && game.workers[0].path.length) return 'BRO IS FINISHED'
  if (event.kind === 'smash' && event.other === 1) return 'GENERATIONAL FUMBLE'
  return ''
}
