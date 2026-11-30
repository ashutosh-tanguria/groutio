import type { Worker } from './simulation'

export const groutColors = {
  mint: { name: 'Mint', tint: 0x5bbda0 },
  marigold: { name: 'Marigold', tint: 0xf3b94f },
  rose: { name: 'Rose', tint: 0xe48591 },
  indigo: { name: 'Indigo', tint: 0x8894d8 },
} as const
export type GroutColor = keyof typeof groutColors

export const restorationTypes = {
  heart: { name: 'Broken Heart', hits: 5, reward: 40, line: 'Dil ka joint ab lifetime warranty.', color: 0xee706e },
  computer: { name: 'Broken Computer', hits: 6, reward: 45, line: 'Restart bhi grout se ho gaya.', color: 0x6cc4bb },
  wallet: { name: 'Empty Wallet', hits: 4, reward: 30, line: 'Balance: 500 imaginary rupaye.', color: 0xf1b65c },
  marksheet: { name: 'Failed Marksheet', hits: 5, reward: 40, line: 'Passed with distinction in civil jugaad.', color: 0xe6c779 },
  auto: { name: 'Broken Auto', hits: 7, reward: 50, line: 'Meter works. Driver is shocked.', color: 0x55ac83 },
  chai: { name: 'Cracked Chai Cup', hits: 4, reward: 35, line: 'Cutting chai, family-pack size.', color: 0xdc976a },
  router: { name: 'Broken Router', hits: 5, reward: 35, line: 'Wi-Fix connected. Password: grout.', color: 0x89a7df },
  ego: { name: 'Broken Ego', hits: 5, reward: 35, line: 'Confidence restored to unreasonable levels.', color: 0xe6a566 },
  moon: { name: 'Cracked Moon', hits: 8, reward: 55, line: 'Chand pe bhi patch work.', color: 0xbaafd8 },
  mosaic: { name: 'Courtyard Tiles', hits: 9, reward: 0, line: 'Courtyard tiles restored.', color: 0x6fb798 },
  wall: { name: 'Garden Wall', hits: 7, reward: 0, line: 'Garden wall restored.', color: 0xcc9370 },
  pothole: { name: 'Quiet Lane', hits: 6, reward: 0, line: 'Lane resurfaced.', color: 0x85ada3 },
} as const
export type RestorationId = keyof typeof restorationTypes
export type CasualMode = 'brainrot' | 'asmr'
export interface CasualOptions { casual: CasualMode; seed?: number }
type Layout = readonly (readonly [id: RestorationId, x: number, z: number])[]

const layouts = {
  brainrot: [
    ['heart', 10.5, 14.7], ['chai', 12.3, 18.45], ['marksheet', 8.1, 16.3], ['computer', 8, 19.6],
    ['wallet', 11.1, 11.55], ['auto', 16.9, 20.4], ['router', 21.5, 17.4], ['ego', 6.7, 20.5], ['moon', 25.1, 20.5],
  ],
  asmr: [
    ['mosaic', 10.5, 14.7], ['wall', 8, 16], ['pothole', 7.7, 19.5], ['chai', 12.1, 18.45],
    ['heart', 6.9, 16.15], ['moon', 10.3, 11.7],
  ],
  sandbox: [
    ['heart', 8.25, 11.2], ['computer', 21.75, 11.8], ['chai', 25.15, 11.7], ['moon', 25.1, 20.5],
  ],
} as const satisfies Record<CasualMode | 'sandbox', Layout>

export interface RestorationSite {
  id: RestorationId
  x: number
  z: number
  strokes: GroutColor[]
  finishedAt?: number
}

export class Restoration {
  readonly sites: RestorationSite[]
  color: GroutColor = 'mint'
  complete = 0
  strokes = 0
  private focus = 0

  constructor(mode: CasualMode | 'sandbox') {
    this.sites = layouts[mode].map(([id, x, z]) => ({ id, x, z, strokes: [] }))
  }

  get featured() {
    return this.sites[this.focus]
  }

  next() {
    for (let offset = 1; offset <= this.sites.length; offset++) {
      const index = (this.focus + offset) % this.sites.length
      if (this.sites[index].finishedAt === undefined) {
        this.focus = index
        return
      }
    }
  }

  spray(actor: Worker, time: number, point: { x: number; z: number } | undefined, clear: (x: number, z: number) => boolean, assist = 0) {
    if (actor.y > .85) return
    let closest = 4.35
    let target: RestorationSite | undefined
    for (const site of this.sites) {
      if (site.finishedAt !== undefined) continue
      const dx = site.x - actor.x
      const dz = site.z - actor.z
      const distance = Math.hypot(dx, dz)
      if (distance >= closest || point && Math.hypot(point.x - site.x, point.z - site.z) > 1.2) continue
      if (dx * actor.aimX + dz * actor.aimZ < -.1 || Math.abs(dx * actor.aimZ - dz * actor.aimX) > .63 + (point ? 0 : .85 * Math.max(0, Math.min(1, assist))) * Math.min(1, distance / 2)) continue
      if (!clear(site.x, site.z)) continue
      closest = distance
      target = site
    }
    if (!target) return
    target.strokes.push(this.color)
    this.strokes++
    if (target.strokes.length === restorationTypes[target.id].hits) {
      target.finishedAt = time
      this.complete++
      if (this.featured === target) this.next()
    }
    return target
  }
}
