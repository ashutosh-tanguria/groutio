import { expect, it } from 'vitest'
import { dailyKey, decodeProfile, discover, freshProfile, recordRun, unlocked, type RunRecord } from '../../src/game/profile'

const blank: RunRecord = {
  mode: 'classic', finished: true, rank: 1, territory: 12, peakTerritory: 14, captured: 48, repairs: 2, potholes: [1, 4],
  destroyed: 0, built: 0, ownBroken: 0, chaos: 99, bossWins: 0, combo: 2, powers: { wave: 2 }, hits: [],
  lead: 12, deficit: 0, finalComeback: false, expert: true,
}

it('migrates safe legacy fields and ignores corrupted or locked selections', () => {
  expect(decodeProfile('{invalid')).toEqual(freshProfile())
  expect(decodeProfile('{"version":3,"xp":900}')).toEqual(freshProfile())
  const legacy = decodeProfile(JSON.stringify({
    version: 1, points: 135, equipped: 'space', name: '  Tara  ', stats: { wins: -3, territory: 105 },
    powers: { wave: 3, invisible: 9 }, potholes: [1, 1, -1, 35],
  }))
  expect(legacy).toMatchObject({ version: 2, xp: 135, equipped: 'default', name: 'Tara', powers: { wave: 3 }, potholes: [1] })
  expect(legacy.stats).toMatchObject({ wins: 0, territory: 100 })
})

it('records actual run counters, earns one-time achievements and unlocks earned cosmetics', () => {
  const first = recordRun(freshProfile(), blank).profile
  expect(first.stats).toMatchObject({ matches: 1, wins: 1, potholeRepairs: 2, territory: 14, combo: 2 })
  expect(first.achievements).toEqual(expect.arrayContaining(['win', 'expert']))
  expect(first.powers.wave).toBe(2)
  expect(unlocked(first, 'gold')).toBe(true)
  const second = recordRun(first, { ...blank, finished: false }).profile
  expect(second.stats.matches).toBe(1)
  expect(second.achievements).toEqual(first.achievements)
  const secret = discover(first, 'moon')
  expect(unlocked(secret, 'space')).toBe(true)
  expect(discover(secret, 'moon')).toBe(secret)
})

it('keeps best clears ahead of failures and records a daily result without duplicate completion rewards', () => {
  const run = { ...blank, mode: 'challenge' as const, challenge: {
    id: 'clean' as const, day: '2026-11-30', progress: 6, score: 122, seconds: 71, elapsed: 9, status: 'cleared' as const,
  } }
  const first = recordRun(freshProfile(), run).profile
  expect(first.best.clean).toEqual({ cleared: true, score: 122, seconds: 9 })
  expect(first.daily[dailyKey('2026-11-30')]).toEqual(first.best.clean)
  expect(unlocked(first, 'ninja')).toBe(true)
  const failed = recordRun(first, { ...run, challenge: { ...run.challenge, status: 'failed', score: 555 } }).profile
  expect(failed.best.clean).toEqual(first.best.clean)
  const retry = recordRun(failed, run).profile
  expect(retry.stats.completed).toBe(1)
  expect(retry.xp).toBe(first.xp)
  expect(decodeProfile(JSON.stringify(retry))).toEqual(retry)
})
