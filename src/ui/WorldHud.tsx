import { useState } from 'react'
import { worldEventIds, worldEvents, type WorldEventId } from '../game/core/worldEvents'
import type { Score, Session } from '../game/session'

export function WorldHud({ score, session }: { score: Score; session: Session }) {
  const [event, setEvent] = useState<WorldEventId>('stampede')
  const [ride, setRide] = useState<'loader' | 'buffalo'>('loader')
  const active = score.world
  const mounted = score.chaos?.active === 'loader' || score.chaos?.active === 'buffalo'
  return <>
    {active && <div className="world-status" role="status" aria-label="Active world event">
      <strong>{worldEvents[active.id].name}</strong>
      <span>{active.warning ? `Incoming · ${active.warning.toFixed(1)}s`
        : active.id === 'boss' ? `${active.health}/8 health` : `${Math.ceil(active.seconds)}s`}</span>
    </div>}
    {score.casual === 'brainrot' && mounted && <button className="brainrot-dismount quiet-button"
      onClick={() => session.controls.requestRide('exit')}>Dismount</button>}
    {score.workshop && !score.casual && !score.challenge && <details className="world-menu">
      <summary>World events & rides</summary>
      <div>
        <select aria-label="World event" value={event} onChange={e => setEvent(e.target.value as WorldEventId)}>
          {worldEventIds.map(id => <option key={id} value={id}>{worldEvents[id].name}</option>)}
        </select>
        <button disabled={!!active} onClick={() => session.controls.requestEvent(event)}>Trigger event</button>
      </div>
      <div>
        <select aria-label="Ride" value={ride} onChange={e => setRide(e.target.value as typeof ride)}>
          <option value="loader">Construction loader</option><option value="buffalo">Buffalo</option>
        </select>
        <button disabled={!!score.chaos?.cooldown && score.ride === ride && !mounted}
          onClick={() => session.controls.requestRide(mounted ? 'exit' : ride)}>
          {mounted ? 'Dismount' : score.ride === ride ? 'Mount nearby' : 'Spawn ride'}
        </button>
      </div>
    </details>}
  </>
}
