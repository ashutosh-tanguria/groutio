import { useText } from './Language'
import { useState } from 'react'
import { powers, powerIds, type PowerId } from '../game/core/powers'
import type { Score } from '../game/session'

const marks: Record<PowerId, string> = {
  giant: 'M4 19V9l4-3 4 2 4-2 4 3v10H4m4-6h1m6 0h1m-7 3h6',
  wave: 'M2 17c4 0 6-2 7-6 2-7 11-7 13 0-5-3-6 4-2 6M2 21h20',
  loader: 'M3 16V8h9l4 8H3m13 0 3-4 3 4v3h-6M7 19h5',
  rocket: 'M8 16 5 19m3-8 3-5 8-3-2 9-5 4zm4 1 3-3m-2 10-3 2m-4-7-3 2',
  buffalo: 'M6 10C2 9 2 5 3 4l5 5m10 1c4-1 4-5 3-6l-5 5M7 11h10l2 5-3 4H8l-3-4zm3 5h.1m4 0h.1',
  reverse: 'M4 9a8 8 0 1 1 0 7M4 4v5h5m3 0v4l3 2',
  void: 'M21 11a9 9 0 1 1-9-9 6 6 0 1 1-6 6 3 3 0 1 1 3 3',
  clone: 'M4 7h10v13H4zm6-4h10v13h-3',
  magnet: 'M6 4h4v9a2 2 0 0 0 4 0V4h4v9a6 6 0 0 1-12 0V4zm0 4h4m4 0h4',
  trowel: 'm3 20 5-14 10 10-15 4zm10-9 5-6 3 3-5 5',
  rain: 'M5 13a3 3 0 0 1 0-6h2a5 5 0 0 1 9-1 3 3 0 1 1 2 7H5zm1 4-1 3m7-3-1 3m7-3-1 3',
  nano: 'M9 3h6v6H9zm-6 9h6v6H3zm12 0h6v6h-6zm-3 0v9',
}

function PowerMark({ id }: { id: PowerId }) {
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={marks[id]} /></svg>
}

export function ChaosHud({ chaos, sandbox, activate }: {
  chaos: NonNullable<Score['chaos']>; sandbox: boolean; activate: (power: number | PowerId) => void
}) {
  const { t, label: local } = useText()
  const [selected, setSelected] = useState<PowerId>('wave')
  const { meter, active, remaining, cooldown, offer } = chaos
  const choices = chaos.allowed ?? powerIds
  const selection = choices.includes(selected) ? selected : choices[0]
  const title = active ? local(powers[active].name) + ' · ' + t('{count}s', { count: remaining.toFixed(1) })
    : cooldown ? t('Recharging · {count}s', { count: Math.ceil(cooldown) }) : offer.length ? 'Choose a power' : 'Chaos'
  return <section className="chaos-panel" aria-label={t("Chaos powers")}>
    <div className="chaos-heading"><strong>{active && <PowerMark id={active} />}{local(title)}</strong>{!sandbox && !active && !cooldown && <b>{local(Math.floor(meter))}%</b>}</div>
    {!sandbox && <progress aria-label={t("Chaos charged")} value={active ? remaining / powers[active].seconds * 100 : meter} max="100" />}
    {!active && offer.length > 0 && <div className="power-offer">
      {offer.map((id, index) => <button key={id} onClick={() => activate(index)} title={local(powers[id].hint)}>
        <span><PowerMark id={id} /><kbd>{local(index + 1)}</kbd></span>
        <b>{local(powers[id].name)}</b><small>{local(powers[id].seconds)}{t("s ·")} {local(powers[id].hint)}</small>
      </button>)}
    </div>}
    {sandbox && <div className="power-picker">
      <select aria-label={t("Sandbox power")} value={selection} onChange={event => setSelected(event.target.value as PowerId)}>
        {choices.map(id => <option key={id} value={id}>{local(powers[id].name)}</option>)}
      </select>
      <button disabled={!!active || cooldown > 0} onClick={() => activate(selection)}>{t("Activate")}</button>
    </div>}
  </section>
}
