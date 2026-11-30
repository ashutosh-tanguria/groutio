export const graphicsPresets = {
  auto: { title: 'Automatic', ratio: 1, shadow: 1024, particles: 1, atmosphere: true, distance: 63 },
  low: { title: 'Low', ratio: .72, shadow: 0, particles: .35, atmosphere: false, distance: 49 },
  medium: { title: 'Medium', ratio: .9, shadow: 768, particles: .65, atmosphere: true, distance: 63 },
  high: { title: 'High', ratio: 1.15, shadow: 1536, particles: 1, atmosphere: true, distance: 63 },
} as const

export type GraphicsQuality = keyof typeof graphicsPresets

export function graphicsQuality(value: unknown): GraphicsQuality {
  return typeof value === 'string' && Object.hasOwn(graphicsPresets, value) ? value as GraphicsQuality : 'auto'
}

export const adaptiveProfiles = [
  { ratio: .62, shadow: 0, particles: .38, atmosphere: false, distance: 49 },
  { ratio: .78, shadow: 512, particles: .6, atmosphere: false, distance: 57 },
  { ratio: .92, shadow: 768, particles: .8, atmosphere: true, distance: 63 },
  { ratio: 1, shadow: 1024, particles: 1, atmosphere: true, distance: 63 },
] as const

export class AdaptiveQuality {
  private elapsed = 0
  private frames = 0
  private missed = 0
  private healthy = 0
  private fast = 0

  constructor(public tier: number, private readonly ceiling: number, private readonly frameBudget: number) {}

  sample(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > .25) return false
    this.elapsed += seconds
    this.frames++
    this.missed += Number(seconds > this.frameBudget)
    this.fast += Number(seconds < this.frameBudget * .72)
    if (this.elapsed < 1.1 || this.frames < 8) return false
    const ratio = this.missed / this.frames
    this.healthy = this.fast / this.frames >= .95 ? this.healthy + 1 : 0
    this.frames = this.missed = this.fast = this.elapsed = 0
    const next = ratio > .22 ? Math.max(0, this.tier - 1)
      : this.healthy >= 5 ? Math.min(this.ceiling, this.tier + 1) : this.tier
    if (next === this.tier) return false
    this.healthy = 0
    this.tier = next
    return true
  }
}
