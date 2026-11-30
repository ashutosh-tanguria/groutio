export const graphicsPresets = {
  auto: { title: 'Automatic', ratio: 1, shadow: 1024, particles: 1, atmosphere: true },
  low: { title: 'Low', ratio: .72, shadow: 0, particles: .35, atmosphere: false },
  medium: { title: 'Medium', ratio: .9, shadow: 768, particles: .65, atmosphere: true },
  high: { title: 'High', ratio: 1.15, shadow: 1536, particles: 1, atmosphere: true },
} as const

export type GraphicsQuality = keyof typeof graphicsPresets

export function graphicsQuality(value: unknown): GraphicsQuality {
  return typeof value === 'string' && Object.hasOwn(graphicsPresets, value) ? value as GraphicsQuality : 'auto'
}
