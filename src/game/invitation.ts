import { challengeIds, dailyChallenge, type ChallengeOptions } from './core/challenges'
import { DEFAULT_CLASSIC, RIVAL_COUNTS, ROUND_LENGTHS, type ClassicOptions } from './core/classic'
import { difficultyKeys, type Difficulty } from './core/rivalProfiles'

export const invitationVersion = '1'
type Destination =
  | { mode: 'brainrot'; seed?: number }
  | { mode: 'classic'; classic: ClassicOptions & { seed?: number } }
  | { mode: 'sandbox' | 'asmr' }
  | { mode: 'challenge' | 'daily'; challenge: ChallengeOptions }

export type Invitation = Destination & { target?: number; name?: string; caption?: string }
export type InvitationResult = { invitation: Invitation } | { error: string } | undefined

const uint = (raw: string | null, max = 0xffffffff) => {
  if (raw === null || !/^\d{1,10}$/.test(raw)) return
  const n = Number(raw)
  return n <= max ? n : undefined
}

const text = (raw: string | null, max: number) =>
  raw?.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) || undefined

export function parseInvitation(search: string): InvitationResult {
  const p = new URLSearchParams(search)
  if (!p.has('mode') && !p.has('v')) return
  const invalid = { error: 'This game link is invalid. Pick a mode below to play.' }
  if (search.length > 1200 || new Set(p.keys()).size !== [...p.keys()].length) return invalid
  if (p.get('v') !== invitationVersion) return { error: 'This game link uses a different rules version. Pick a mode below to play.' }
  const mode = p.get('mode')
  const seed = uint(p.get('seed'))
  if (p.has('seed') && seed === undefined) return invalid
  let destination: Destination
  switch (mode) {
    case 'brainrot': destination = { mode, seed }; break
    case 'asmr': case 'sandbox': destination = { mode }; break
    case 'classic': {
      const seconds = uint(p.get('time')) ?? DEFAULT_CLASSIC.seconds
      const bots = uint(p.get('bots')) ?? DEFAULT_CLASSIC.bots
      const difficulty = (p.get('difficulty') ?? DEFAULT_CLASSIC.difficulty) as Difficulty
      if (!ROUND_LENGTHS.some(value => value === seconds) || !RIVAL_COUNTS.some(value => value === bots)
        || !difficultyKeys.includes(difficulty) || p.has('time') && uint(p.get('time')) === undefined
        || p.has('bots') && uint(p.get('bots')) === undefined) return invalid
      destination = { mode, classic: { seconds, bots, difficulty, seed } }
      break
    }
    case 'challenge': {
      const id = challengeIds.find(id => id === p.get('id'))
      if (!id) return invalid
      destination = { mode, challenge: { challenge: id, seed: seed ?? 89173 + challengeIds.indexOf(id) * 193 } }
      break
    }
    case 'daily': {
      const day = p.get('day')
      if (p.has('day') && (!day || !/^20\d{2}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))
        || new Date(day).toISOString().slice(0, 10) !== day || day > new Date().toISOString().slice(0, 10))) return invalid
      const challenge = dailyChallenge(day ? new Date(day) : undefined)
      if (p.has('id') && challenge.challenge !== p.get('id') || seed !== undefined && seed !== challenge.seed) return invalid
      destination = { mode, challenge }
      break
    }
    default: return invalid
  }
  const limit = mode === 'classic' ? 10_000 : mode === 'asmr' ? 6 : 1_000_000
  const target = uint(p.get('target'), limit)
  if (p.has('target') && (target === undefined || mode === 'sandbox'
    || (mode === 'classic' || mode === 'brainrot') && seed === undefined)) return invalid
  return { invitation: { ...destination, target, name: text(p.get('name'), 24), caption: text(p.get('caption'), 80) } }
}

export function invitationUrl(base: string, invitation?: Invitation) {
  const url = new URL(base)
  url.search = ''
  url.hash = ''
  if (!invitation) return url.href
  const p = url.searchParams
  p.set('v', invitationVersion)
  p.set('mode', invitation.mode)
  const set = (key: string, value: number | string | undefined) => {
    if (value !== undefined && value !== '') p.set(key, String(value))
  }
  if (invitation.mode === 'brainrot') set('seed', invitation.seed)
  if (invitation.mode === 'classic') {
    const { seed, seconds, bots, difficulty } = invitation.classic
    set('seed', seed)
    set('time', seconds)
    set('bots', bots)
    set('difficulty', difficulty)
  }
  if (invitation.mode === 'challenge' || invitation.mode === 'daily') {
    set('id', invitation.challenge.challenge)
    set('seed', invitation.challenge.seed)
    set('day', invitation.challenge.day)
  }
  set('target', invitation.target)
  set('name', text(invitation.name ?? null, 24))
  set('caption', text(invitation.caption ?? null, 80))
  return url.href
}

export function targetLabel(mode: Invitation['mode'], score: number) {
  return mode === 'classic' ? `${(score / 100).toFixed(2)}% turf` : mode === 'asmr' ? `${score} restored` : `${score} pts`
}

export function invitationCaption(invitation: Invitation) {
  switch (invitation.mode) {
    case 'brainrot': return 'Can you beat my chaos score in 90 seconds?'
    case 'classic': return 'Can you capture more territory than me?'
    case 'asmr': return 'Take a chai break and restore Grout Nagar.'
    case 'sandbox': return 'What would you build in Grout Nagar?'
    case 'daily': return 'Same daily task, same rules. Can you beat my score?'
    case 'challenge': {
      switch (invitation.challenge.challenge) {
        case 'chai': return 'Keep the chai stall standing. Grout is on you.'
        case 'survival': return 'How long can you survive Grout Nagar?'
        case 'rivals': return 'Fifteen rival crews. How much turf can you keep?'
        default: return 'Think you can beat my Grout Nagar challenge?'
      }
    }
  }
}

export type RecentRun = { mode: Invitation['mode']; score: number; target?: number; at: number }
const recentKey = 'grout.recent'

export function recentRuns(): RecentRun[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(recentKey) ?? '[]')
    if (!Array.isArray(data)) return []
    return data.slice(0, 12).filter(row => row && ['brainrot', 'classic', 'asmr', 'daily', 'challenge'].includes(row.mode)
      && Number.isFinite(row.at) && row.at > 0 && row.at <= 8640000000000000
      && Number.isInteger(row.score) && row.score >= 0 && row.score <= 1_000_000
      && (row.target === undefined || Number.isInteger(row.target) && row.target >= 0 && row.target <= 1_000_000))
  } catch { return [] }
}

export function clearRecentRuns() {
  try { localStorage.removeItem(recentKey) } catch { /* local records may be unavailable */ }
}

export function rememberRun(run: RecentRun) {
  try { localStorage.setItem(recentKey, JSON.stringify([run, ...recentRuns()].slice(0, 12))) } catch { /* local records may be unavailable */ }
}
