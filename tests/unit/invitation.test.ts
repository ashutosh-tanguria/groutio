import { expect, it } from 'vitest'
import { invitationUrl, parseInvitation, type Invitation } from '../../src/game/invitation'
import { dailyChallenge } from '../../src/game/core/challenges'

it('round-trips seeded run settings and preserves a path-mounted game URL', () => {
  const base = 'https://example.test/game/?diagnostic=1#start'
  const cases: Invitation[] = [
    { mode: 'brainrot', seed: 4294967295, target: 230, name: 'Rani', caption: 'Beat my score!' },
    { mode: 'classic', classic: { seed: 0, seconds: 30, bots: 15, difficulty: 'expert' }, target: 1135 },
    { mode: 'asmr', target: 4 }, { mode: 'sandbox' },
    { mode: 'challenge', challenge: { challenge: 'chai', seed: 52 }, target: 40 },
    { mode: 'daily', challenge: dailyChallenge(new Date('2026-01-01T00:00:00Z')), target: 10 },
  ]
  for (const invitation of cases) {
    const url = new URL(invitationUrl(base, invitation))
    expect(url.pathname).toBe('/game/')
    expect(url.hash).toBe('')
    expect(url.searchParams.has('diagnostic')).toBe(false)
    expect(parseInvitation(url.search)).toEqual({ invitation })
  }
})

it('rejects invalid conditions before a shared run can start', () => {
  for (const query of [
    '?v=9&mode=brainrot', '?v=1&mode=brainrot&seed=4294967296', '?v=1&mode=brainrot&target=13',
    '?v=1&mode=brainrot&seed=7&seed=8', '?v=1&mode=classic&bots=16', '?v=1&mode=classic&time=banana',
    '?v=1&mode=daily&day=2026-02-31', '?v=1&mode=daily&day=2025-09-01&seed=0', '?v=1&mode=asmr&target=7',
    '?v=1&mode=challenge&id=__proto__',
  ]) expect(parseInvitation(query)).toHaveProperty('error')
  expect(parseInvitation('?metrics=1')).toBeUndefined()
})
