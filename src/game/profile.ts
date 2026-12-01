import { canWriteSave } from './localSave'
import { challenges, challengeIds, dailyVersion, type ChallengeId, type ChallengeResult } from './core/challenges'
import { powerIds, type PowerId } from './core/powers'
import { secretIds, type SecretId } from './core/secrets'

export const PROFILE_KEY = 'grout.profile'
const VERSION = 2
const maxNumber = 1_000_000_000
const validDay = /^\d{4}-\d{2}-\d{2}$/

export const ranks = [
  ['Chhotu Mistri', 0], ['Apprentice Mistri', 100], ['Local Mistri', 280], ['Senior Mistri', 550], ['Thekedaar', 950],
  ['Grout Don', 1450], ['Grout Mafia', 2200], ['Grout Emperor', 3100], ['Grout Legend', 4400], ['Grout Bhagwan', 6000],
] as const

export const cosmetics = {
  default: { name: 'Default Mistri', hint: 'Available from the start', color: 0x08b99d, accent: 0xffc746, style: 'helmet' },
  gold: { name: 'Golden Thekedaar', hint: 'Win a Classic match', color: 0xffb73c, accent: 0xffdf70, style: 'crown' },
  chai: { name: 'Chai Mistri', hint: 'Clear Protect the Chai', color: 0xb47353, accent: 0xf6dfb3, style: 'cap' },
  engineer: { name: 'Construction Engineer', hint: 'Reach Apprentice Mistri', color: 0x6381b3, accent: 0xffa84c, style: 'visor' },
  corporate: { name: 'Corporate Mistri', hint: 'Reach Local Mistri', color: 0x2d4467, accent: 0xf5f5e7, style: 'tie' },
  student: { name: 'Student Mistri', hint: 'Clear a challenge', color: 0x6b90fa, accent: 0xf4d872, style: 'cap' },
  space: { name: 'Space Mistri', hint: 'Discover the Grout Moon Portal', color: 0xd4d5e8, accent: 0x9baaf0, style: 'visor' },
  wedding: { name: 'Wedding Mistri', hint: 'Disrupt the Shaadi Baraat', color: 0xf167a6, accent: 0xffd56f, style: 'crown' },
  ninja: { name: 'Ninja Mistri', hint: 'Clear Zero Damage', color: 0x46416b, accent: 0xcd5373, style: 'mask' },
  giant: { name: 'Groutzilla Mistri', hint: 'Break a structure as Groutzilla', color: 0x8bbf57, accent: 0x54783e, style: 'spikes' },
  royal: { name: 'Royal Mistri', hint: 'Reach Grout Don', color: 0x9955b9, accent: 0xffca50, style: 'crown' },
  rainbow: { name: 'Rainbow Grout Mistri', hint: 'Use all twelve powers', color: 0xfd8b9e, accent: 0x7fe8c8, style: 'stripes' },
} as const
export type CosmeticId = keyof typeof cosmetics
export const cosmeticIds = Object.keys(cosmetics) as CosmeticId[]

export const achievementNames = {
  win: ['Certified Mistri', 'Win a Classic match.'],
  fumble: ['Generational Fumble', 'Lose after leading by 15 tiles.'],
  dil: ['Dil Bhi Bhar Denge', 'Repair a Golden Pothole.'],
  allTurf: ['Grout Bhagwan', 'Claim 99% of eligible turf.'],
  streak: ['Sigma Thekedaar', 'Win three Classic matches in a row.'],
  buffalo: ['Bhains Intelligence', 'Redirect a stampede.'],
  engineer: ['Engineering Failed', 'Break a structure you placed.'],
  scientist: ['Jugaadu Scientist', 'Discover the hidden lab.'],
  road: ['Road Repair Specialist', 'Fill 25 potholes.'],
  loader: ['JCB Enjoyer', 'Break a structure using the loader.'],
  chaos: ['Chaos Department', 'Earn 500 Chaos across runs.'],
  expert: ['Noob No More', 'Win on Expert.'],
  comeback: ['Aakhri Second', 'Take the lead in the final five seconds after trailing by five tiles and win.'],
  clean: ['Zero Damage Legend', 'Clear Zero Damage.'],
  giant: ['Groutzilla Returns', 'Break a structure as Groutzilla.'],
  potholes: ['Pothole Collector', 'Fill all 12 distinct neighborhood potholes.'],
  wedding: ['Baraat Destroyer', 'Disrupt the Shaadi Baraat.'],
  builder: ['Master Builder', 'Place 35 structures.'],
  powers: ['Grout Scientist', 'Use all twelve powers.'],
  completion: ['Completionist Mistri', 'Clear all twelve challenges.'],
} as const
export type AchievementId = keyof typeof achievementNames
const achievementIds = Object.keys(achievementNames) as AchievementId[]

export interface Best { score: number; seconds: number; cleared: boolean }
const statDefaults = {
  matches: 0, wins: 0, streak: 0, territory: 0, captured: 0, repairs: 0, potholeRepairs: 0, destroyed: 0, built: 0,
  chaos: 0, bosses: 0, completed: 0, fastest: 0, survival: 0, combo: 0, comeback: 0,
}
export interface Profile {
  version: typeof VERSION
  xp: number
  name: string
  equipped: CosmeticId
  stats: typeof statDefaults
  achievements: AchievementId[]
  secrets: SecretId[]
  potholes: number[]
  powers: Partial<Record<PowerId, number>>
  best: Partial<Record<ChallengeId, Best>>
  daily: Record<string, Best>
  casual: { brainrot: number; asmr: number }
}
export const freshProfile = (): Profile => ({
  version: VERSION, xp: 0, name: 'Mistri', equipped: 'default', stats: { ...statDefaults }, achievements: [],
  secrets: [], potholes: [], powers: {}, best: {}, daily: {}, casual: { brainrot: 0, asmr: 0 },
})

export interface RunRecord {
  casual?: { mode: 'brainrot' | 'asmr'; score: number }
  mode: 'classic' | 'challenge' | 'sandbox' | 'practice'
  finished: boolean
  rank: number
  territory: number
  peakTerritory: number
  captured: number
  repairs: number
  potholes: number[]
  destroyed: number
  built: number
  ownBroken: number
  chaos: number
  bossWins: number
  combo: number
  powers: Partial<Record<PowerId, number>>
  hits: Array<PowerId | 'stampede' | 'baraat' | 'golden'>
  lead: number
  deficit: number
  finalComeback: boolean
  expert: boolean
  challenge?: ChallengeResult
}

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value)
  ? value as Record<string, unknown> : {}
const num = (value: unknown, limit = maxNumber) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(value, limit)) : 0
const flags = <T>(raw: unknown, allowed: readonly T[]) => Array.isArray(raw) ? allowed.filter(item => raw.includes(item)) : []
const potholeList = (raw: unknown): number[] => Array.isArray(raw)
  ? [...new Set(raw.filter(item => Number.isInteger(item) && item >= 0 && item < 12))] : []
function bestRecord(raw: unknown): Best | undefined {
  const item = object(raw)
  return typeof item.score === 'number' && Number.isFinite(item.score)
    ? { score: num(item.score), seconds: num(item.seconds), cleared: item.cleared === true }
    : undefined
}
export const dailyKey = (day: string) => `${dailyVersion}:${day}`

export function decodeProfile(serialized: string | null): Profile {
  const profile = freshProfile()
  if (!serialized) return profile
  let raw: Record<string, unknown>
  try { raw = object(JSON.parse(serialized)) } catch { return profile }
  if (raw.version !== 1 && raw.version !== VERSION) return profile
  profile.xp = num(raw.version === 1 ? raw.points ?? raw.xp : raw.xp)
  if (typeof raw.name === 'string' && raw.name.trim()) profile.name = raw.name.trim().slice(0, 24)
  const stats = object(raw.stats)
  for (const key of Object.keys(statDefaults) as Array<keyof typeof statDefaults>) {
    profile.stats[key] = num(stats[key], key === 'territory' ? 100 : maxNumber)
  }
  profile.achievements = flags(raw.achievements, achievementIds)
  profile.secrets = flags(raw.secrets, secretIds)
  profile.potholes = potholeList(raw.potholes)
  const usage = object(raw.powers)
  for (const id of powerIds) if (num(usage[id])) profile.powers[id] = num(usage[id])
  const best = object(raw.best)
  for (const id of challengeIds) {
    const record = bestRecord(best[id])
    if (record) profile.best[id] = record
  }
  const daily = Object.entries(object(raw.daily)).filter(([key]) => {
    const [version, day] = key.split(':')
    return version === String(dailyVersion) && !!day && validDay.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day && dailyKey(day) === key
  }).sort(([a], [b]) => b.localeCompare(a)).slice(0, 30)
  for (const [key, value] of daily) {
    const record = bestRecord(value)
    if (record) profile.daily[key] = record
  }
  const casual = object(raw.casual)
  for (const mode of ['brainrot', 'asmr'] as const) profile.casual[mode] = Math.floor(num(casual[mode]))
  const equipped = flags([raw.equipped], cosmeticIds)[0]
  if (equipped && unlocked(profile, equipped)) profile.equipped = equipped
  return profile
}

export function readProfile(): Profile {
  try { return decodeProfile(localStorage.getItem(PROFILE_KEY)) } catch { return freshProfile() }
}

export function writeProfile(profile: Profile, replace = false) {
  try {
    if (!replace && !canWriteSave(localStorage.getItem(PROFILE_KEY), [1, VERSION])) return false
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    return true
  } catch { return false }
}

export const profileRank = (profile: Profile) => [...ranks].reverse().find(([_, threshold]) => profile.xp >= threshold) ?? ranks[0]
export function unlocked(profile: Profile, id: CosmeticId) {
  switch (id) {
    case 'default': return true
    case 'gold': return profile.stats.wins > 0
    case 'chai': return !!profile.best.chai?.cleared
    case 'engineer': return profile.xp >= ranks[1][1]
    case 'corporate': return profile.xp >= ranks[2][1]
    case 'student': return profile.stats.completed > 0
    case 'space': return profile.secrets.includes('moon')
    case 'wedding': return profile.achievements.includes('wedding')
    case 'ninja': return !!profile.best.clean?.cleared
    case 'giant': return profile.achievements.includes('giant')
    case 'royal': return profile.xp >= ranks[5][1]
    case 'rainbow': return profile.achievements.includes('powers')
  }
}

const addAchievement = (profile: Profile, id: AchievementId, met = true) => {
  if (!met || profile.achievements.includes(id)) return
  profile.achievements.push(id)
  profile.xp += 30
}

export function discover(profile: Profile, id: SecretId): Profile {
  if (profile.secrets.includes(id)) return profile
  const next = { ...profile, achievements: [...profile.achievements], secrets: [...profile.secrets, id], xp: profile.xp + 50 }
  addAchievement(next, 'scientist', id === 'lab')
  return next
}

function updateBest(current: Best | undefined, next: Best) {
  if (!current || next.cleared && !current.cleared || next.cleared === current.cleared && (
    next.score > current.score || next.score === current.score && next.seconds < current.seconds)) return next
  return current
}

export function recordRun(profile: Profile, run: RunRecord): { profile: Profile; record: string } {
  if (run.casual) {
    const { mode, score } = run.casual
    if (!run.finished || score <= profile.casual[mode]) return { profile, record: '' }
    return { profile: { ...profile, casual: { ...profile.casual, [mode]: score } },
      record: mode === 'brainrot' ? 'New Brainrot best' : 'Most projects restored' }
  }
  const p: Profile = { ...profile, stats: { ...profile.stats }, achievements: [...profile.achievements], powers: { ...profile.powers },
    potholes: [...new Set([...profile.potholes, ...run.potholes])], best: { ...profile.best }, daily: { ...profile.daily } }
  const s = p.stats
  const classic = run.mode === 'classic' && run.finished
  const won = classic && run.rank === 1
  if (classic) {
    s.matches++
    s.wins += Number(won)
    s.streak = won ? s.streak + 1 : 0
    p.xp += 25 + (won ? 45 : 0) + Math.min(22, Math.floor(run.territory))
  }
  const previousTurf = s.territory
  s.territory = Math.max(s.territory, run.peakTerritory)
  s.captured += run.captured
  s.repairs += run.repairs
  s.potholeRepairs += run.potholes.length
  s.destroyed += run.destroyed
  s.built += run.built
  s.chaos += run.chaos
  s.bosses += run.bossWins
  s.combo = Math.max(s.combo, run.combo)
  if (won) s.comeback = Math.max(s.comeback, run.deficit)
  for (const id of powerIds) if (run.powers[id]) p.powers[id] = (p.powers[id] ?? 0) + run.powers[id]
  let record = classic && s.territory > previousTurf ? 'New territory record' : ''
  const result = run.finished ? run.challenge : undefined
  if (result && result.status !== 'running') {
    const next: Best = { score: result.score, seconds: result.elapsed, cleared: result.status === 'cleared' }
    const old = p.best[result.id]
    const best = updateBest(old, next)
    p.best[result.id] = best
    if (best !== old) { record = 'New challenge best'; p.xp += next.cleared ? 15 : 0 }
    if (next.cleared && !old?.cleared) {
      s.completed++
      p.xp += challenges[result.id].reward
    }
    if (next.cleared) s.fastest = s.fastest ? Math.min(s.fastest, next.seconds) : next.seconds
    if (result.id === 'survival') s.survival = Math.max(s.survival, result.elapsed)
    if (result.day) {
      const key = dailyKey(result.day)
      p.daily[key] = updateBest(p.daily[key], next)
      const oldest = Object.keys(p.daily).sort().reverse().slice(30)
      oldest.forEach(day => { delete p.daily[day] })
    }
  }
  addAchievement(p, 'win', won)
  addAchievement(p, 'fumble', classic && !won && run.lead >= 15)
  addAchievement(p, 'dil', run.hits.includes('golden'))
  addAchievement(p, 'allTurf', s.territory >= 99)
  addAchievement(p, 'streak', s.streak >= 3)
  addAchievement(p, 'buffalo', run.hits.includes('stampede'))
  addAchievement(p, 'engineer', run.ownBroken > 0)
  addAchievement(p, 'road', s.potholeRepairs >= 25)
  addAchievement(p, 'loader', run.hits.includes('loader'))
  addAchievement(p, 'chaos', s.chaos >= 500)
  addAchievement(p, 'expert', won && run.expert)
  addAchievement(p, 'comeback', won && run.finalComeback)
  addAchievement(p, 'clean', !!p.best.clean?.cleared)
  addAchievement(p, 'giant', run.hits.includes('giant'))
  addAchievement(p, 'potholes', p.potholes.length >= 12)
  addAchievement(p, 'wedding', run.hits.includes('baraat'))
  addAchievement(p, 'builder', s.built >= 35)
  addAchievement(p, 'powers', powerIds.every(id => p.powers[id]))
  addAchievement(p, 'completion', challengeIds.every(id => p.best[id]?.cleared))
  return { profile: p, record }
}
