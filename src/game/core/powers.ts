import { STEP } from './classic'

export const powers = {
  giant: { name: 'Groutzilla', hint: 'Smash barricades with heavy steps', seconds: 8, cooldown: 15, rarity: 'Rare', color: 0xffa34e, radius: 0 },
  wave: { name: 'Grout Tsunami', hint: 'Aim a wave down the street', seconds: 2.2, cooldown: 16, rarity: 'Rare', color: 0x46e8df, radius: 9 },
  loader: { name: 'JCB Rampage', hint: 'Steer to drive, dash to brake, spray to work the bucket', seconds: 10, cooldown: 16, rarity: 'Rare', color: 0xffcf4c, radius: 0 },
  rocket: { name: 'Rocket Mistri', hint: 'Hold Dash to climb, release to land. Spray below', seconds: 8, cooldown: 14, rarity: 'Rare', color: 0xff8f58, radius: 2 },
  buffalo: { name: 'Bhains Express', hint: 'Stampede with limited turning. Dash to brake', seconds: 8, cooldown: 13, rarity: 'Rare', color: 0x9c81e6, radius: 0 },
  reverse: { name: 'Reverse Grout', hint: 'Temporarily neutralize nearby rival turf', seconds: 5, cooldown: 15, rarity: 'Rare', color: 0xdc8af5, radius: 3.4 },
  void: { name: 'Grout Black Hole', hint: 'Pull loose objects and supplies together', seconds: 7, cooldown: 14, rarity: 'Rare', color: 0x9475ee, radius: 4.8 },
  clone: { name: 'Grout Clone', hint: 'A helper repairs and expands within reach', seconds: 8, cooldown: 14, rarity: 'Standard', color: 0x7ceae1, radius: 5 },
  magnet: { name: 'Grout Magnet', hint: 'Pull up to four supply bags into range', seconds: 7, cooldown: 12, rarity: 'Standard', color: 0xff737d, radius: 5.5 },
  trowel: { name: 'Super Trowel', hint: 'Hold Spray to repair a wide area', seconds: 7, cooldown: 12, rarity: 'Standard', color: 0xffe184, radius: 3.8 },
  rain: { name: 'Monsoon', hint: 'Rain washes contested grout and drains exposed trails', seconds: 6, cooldown: 14, rarity: 'Rare', color: 0x67aff8, radius: 4.4 },
  nano: { name: 'Nano Grout', hint: 'Squeeze through narrow gaps and stretch your supply', seconds: 10, cooldown: 12, rarity: 'Standard', color: 0xaee761, radius: 1.8 },
} as const

export type PowerId = keyof typeof powers
export const powerIds = Object.keys(powers) as PowerId[]

export interface ActivePower {
  id: PowerId
  started: number
  ends: number
  x: number
  z: number
  dx: number
  dz: number
  hit: Set<number>
  next: number
  angle: number
  speed: number
  action: number
  affected: number
  temporary: Map<number, number>
  helperX: number
  helperZ: number
}

export const WAVE_WARNING = .65
export const WAVE_HALF_WIDTH = 2.1
export const WAVE_SPEED = 6

export function wavePosition(power: ActivePower, time: number, x: number, z: number) {
  const dx = x - power.x
  const dz = z - power.z
  const along = dx * power.dx + dz * power.dz
  const across = Math.abs(dx * power.dz - dz * power.dx)
  const front = Math.max(0, (time - power.started - WAVE_WARNING) * WAVE_SPEED)
  return { along, across, front }
}

export class Chaos {
  meter = 0
  earned = 0
  cooldownUntil = 0
  offer: PowerId[] = []
  allowed: readonly PowerId[] = powerIds
  active?: ActivePower
  readonly used = new Set<PowerId>()
  readonly activations: Partial<Record<PowerId, number>> = {}
  private burst = 0
  private readonly seen = new Map<string, number>()

  readonly #random: () => number

  constructor(random: () => number) { this.#random = random }

  tick() {
    this.burst = Math.max(0, this.burst - 5 * STEP)
  }

  gain(amount: number, time: number, key?: string, combo = 0) {
    if (this.active || this.cooldownUntil > time || this.offer.length || amount <= 0) return 0
    if (key && (this.seen.get(key) ?? -Infinity) > time) return 0
    const gain = Math.max(0, Math.min(100 - this.meter, 35 - this.burst, amount * (1 + Math.min(3, combo) * .15)))
    if (!gain) return 0
    if (key) this.seen.set(key, time + 12)
    this.burst += gain
    this.earned += gain
    this.meter += gain
    if (this.meter >= 100) {
      const choices = [...this.allowed]
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(this.#random() * (i + 1))
        ;[choices[i], choices[j]] = [choices[j], choices[i]]
      }
      this.offer = choices.slice(0, 3)
    }
    return gain
  }

  start(id: PowerId, time: number, x: number, z: number, dx: number, dz: number, workshop: boolean) {
    if (!this.allowed.includes(id) || this.active || time < this.cooldownUntil || !workshop && !this.offer.includes(id)) return false
    this.meter = 0
    this.offer = []
    this.used.add(id)
    this.activations[id] = (this.activations[id] ?? 0) + 1
    this.active = { id, started: time, ends: time + powers[id].seconds, x, z, dx, dz, hit: new Set(),
      next: time, angle: Math.atan2(dz, dx), speed: 0, action: 0, affected: 0, temporary: new Map(), helperX: x, helperZ: z }
    return true
  }

  stop(time: number) {
    if (!this.active) return
    this.cooldownUntil = time + powers[this.active.id].cooldown
    this.active = undefined
  }
}

export function drive(power: ActivePower, x: number, z: number, brake: boolean, buffalo = false) {
  const input = Math.hypot(x, z)
  if (input > .1) {
    const angle = Math.atan2(z, x) - power.angle
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
    const limit = (buffalo ? 2.25 : 1.85) * STEP
    power.angle += Math.max(-limit, Math.min(limit, turn))
  }
  const target = brake ? 0 : input > .1 ? (buffalo ? 9.2 : 7.1) : 0
  const change = (brake ? 21 : target > power.speed ? 5.8 : 3.3) * STEP
  power.speed += Math.max(-change, Math.min(change, target - power.speed))
  return { x: Math.cos(power.angle) * power.speed, z: Math.sin(power.angle) * power.speed }
}
