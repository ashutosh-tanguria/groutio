export const difficulties = {
  rookie: { label: 'Rookie', reaction: .67, horizon: 5, noise: 3.5, risk: .74, tactics: false },
  standard: { label: 'Standard', reaction: .39, horizon: 8, noise: 1.9, risk: 1, tactics: true },
  expert: { label: 'Expert', reaction: .25, horizon: 11, noise: .75, risk: 1.16, tactics: true },
} as const

export type Difficulty = keyof typeof difficulties
export const difficultyKeys = ['rookie', 'standard', 'expert'] as const

const personalities = [
  { name: 'Attacker', attack: 4, defend: 1, grow: 1, refill: 23, repair: 1, risk: 12 },
  { name: 'Builder', attack: 0, defend: 4, grow: .9, refill: 30, repair: 3, risk: 8 },
  { name: 'Expander', attack: 1, defend: 1, grow: 1.6, refill: 20, repair: 1, risk: 14 },
  { name: 'Supplier', attack: 0, defend: 2, grow: .85, refill: 44, repair: 5, risk: 9 },
  { name: 'Interceptor', attack: 4, defend: 3, grow: 1, refill: 27, repair: 1, risk: 10 },
  { name: 'Daredevil', attack: 3, defend: 0, grow: 1.55, refill: 14, repair: 0, risk: 18 },
  { name: 'Apprentice', attack: 0, defend: 1, grow: .8, refill: 29, repair: 2, risk: 6 },
  { name: 'Foreman', attack: 5, defend: 4, grow: 1.35, refill: 32, repair: 3, risk: 13 },
] as const

export function rivalProfile(id: number, difficulty: Difficulty, solo: boolean) {
  return solo && difficulty === 'expert' ? personalities[7] : personalities[(id - 2) % personalities.length]
}
