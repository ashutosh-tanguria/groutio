import { useText } from './Language'
import { useState } from 'react'
import { worldEventIds, worldEvents, type WorldEventId } from '../game/core/worldEvents'
import type { Score, Session } from '../game/session'

export function WorldHud({ score, session }: { score: Score; session: Session }) {
  const { t, label: local } = useText()
  const [event, setEvent] = useState<WorldEventId>('stampede')
  const [ride, setRide] = useState<'loader' | 'buffalo'>('loader')
  const active = score.world
  const mounted = score.chaos?.active === 'loader' || score.chaos?.active === 'buffalo'
  return <>
    {active && <div className="world-status" role="status" aria-label={t("Active world event")}>
      <strong>{local(worldEvents[active.id].name)}</strong>
      <span>{local(active.warning ? t('Incoming · {count}s', { count: active.warning.toFixed(1) })
        : active.id === 'boss' ? t('{count}/8 health', { count: active.health }) : `${Math.ceil(active.seconds)}s`)}</span>
    </div>}
    {score.casual === 'brainrot' && mounted && <button className="brainrot-dismount quiet-button"
      onClick={() => session.controls.requestRide('exit')}>{t("Dismount")}</button>}
    {score.workshop && !score.casual && !score.challenge && <details className="world-menu">
      <summary>{t("World events & rides")}</summary>
      <div>
        <select aria-label={t("World event")} value={event} onChange={e => setEvent(e.target.value as WorldEventId)}>
          {worldEventIds.map(id => <option key={id} value={id}>{local(worldEvents[id].name)}</option>)}
        </select>
        <button disabled={!!active} onClick={() => session.controls.requestEvent(event)}>{t("Trigger event")}</button>
      </div>
      <div>
        <select aria-label={t("Ride")} value={ride} onChange={e => setRide(e.target.value as typeof ride)}>
          <option value="loader">{t("Construction loader")}</option><option value="buffalo">{t("Buffalo")}</option>
        </select>
        <button disabled={!!score.chaos?.cooldown && score.ride === ride && !mounted}
          onClick={() => session.controls.requestRide(mounted ? 'exit' : ride)}>
          {local(mounted ? 'Dismount' : score.ride === ride ? 'Mount nearby' : 'Spawn ride')}
        </button>
      </div>
    </details>}
  </>
}
