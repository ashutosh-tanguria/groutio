import type { Difficulty } from './rivalProfiles'

export const STEP = 1 / 60
export const ROUND_LENGTHS = [30, 90, 180, 300] as const
export const RIVAL_COUNTS = [1, 3, 5, 9, 15] as const
export const DEFAULT_CLASSIC: Required<Pick<ClassicOptions, 'seconds' | 'bots' | 'difficulty'>> = { seconds: 180, bots: 5, difficulty: 'standard' }
export const COUNTDOWN = 3

export interface ClassicOptions { seed?: number; seconds: number; bots: number; difficulty?: Difficulty; events?: boolean; botPowers?: boolean }
export type Phase = 'practice' | 'sandbox' | 'countdown' | 'playing' | 'results'

export const crews = [
  { name: 'You', color: 0x08b99d, x: 10, z: 17 },
  { name: 'Bunty', color: 0xf06b4b, x: 19, z: 7 },
  { name: 'Guddu', color: 0x9f69eb, x: 5, z: 20 },
  { name: 'Pinky', color: 0xe754a4, x: 24, z: 20 },
  { name: 'Chintu', color: 0x347bed, x: 9, z: 5 },
  { name: 'Tinku', color: 0xdf9a22, x: 25, z: 5 },
  { name: 'Golu', color: 0x64a842, x: 3, z: 12 },
  { name: 'Pappu', color: 0x2da7cf, x: 15, z: 20 },
  { name: 'Munna', color: 0x9d6053, x: 26, z: 10 },
  { name: 'Rani', color: 0xe74559, x: 12, z: 12 },
  { name: 'Bablu', color: 0x5871ca, x: 5, z: 4 },
  { name: 'Monty', color: 0x45a16d, x: 14, z: 4 },
  { name: 'Babli', color: 0xbc5137, x: 20, z: 15 },
  { name: 'Lucky', color: 0x2b8488, x: 8, z: 10 },
  { name: 'Dimpy', color: 0xce6e9d, x: 17, z: 11 },
  { name: 'Bittu', color: 0xa29435, x: 21, z: 22 },
] as const

export const tools = [
  { name: 'Chhotu Mistri', xp: 0, capacity: 100, range: 5.4, brush: .83 },
  { name: 'Local Mistri', xp: 20, capacity: 110, range: 5.6, brush: .86 },
  { name: 'Thekedaar', xp: 55, capacity: 120, range: 5.8, brush: .89 },
  { name: 'Grout Don', xp: 105, capacity: 130, range: 6, brush: .92 },
  { name: 'Grout Emperor', xp: 170, capacity: 140, range: 6.2, brush: .95 },
] as const

export const DIRECT_INTERVAL = .24
export const DIRECT_REACH = 2.35
export const TRAIL_COST = .65
export const SHIELD_TIME = .65
export const RESPAWN_DELAY = 1.35
export const SPAWN_SHIELD = 2.15
export const REPAIR_REFUND = 7
export const COMBO_WINDOW = 9

export interface Standing {
  id: number
  cells: number
  percent: number
  repairs: number
  reachedAt: number
  rank: number
  personality?: string
}
