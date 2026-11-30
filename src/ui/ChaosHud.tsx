import { useState } from 'react'
import { powers, powerIds, type PowerId } from '../game/core/powers'
import type { Score } from '../game/session'

export function ChaosHud({ chaos, sandbox, activate }: {
  chaos: NonNullable<Score['chaos']>; sandbox: boolean; activate: (power: number | PowerId) => void
}) {
  const [selected, setSelected] = useState<PowerId>('wave')
  const { meter, active, remaining, cooldown, offer } = chaos
  const choices = chaos.allowed ?? powerIds
  const selection = choices.includes(selected) ? selected : choices[0]
  const title = active ? `${powers[active].name} · ${remaining.toFixed(1)}s`
    : cooldown ? `Recharging · ${Math.ceil(cooldown)}s` : offer.length ? 'Choose a power' : 'Chaos'
  return <section className="chaos-panel" aria-label="Chaos powers">
    <div className="chaos-heading"><strong>{title}</strong>{!sandbox && !active && !cooldown && <b>{Math.floor(meter)}%</b>}</div>
    {!sandbox && <progress aria-label="Chaos charged" value={active ? remaining / powers[active].seconds * 100 : meter} max="100" />}
    {!active && offer.length > 0 && <div className="power-offer">
      {offer.map((id, index) => <button key={id} onClick={() => activate(index)} title={powers[id].hint}>
        <kbd>{index + 1}</kbd> {powers[id].name}<small>{powers[id].rarity} · {powers[id].hint}</small>
      </button>)}
    </div>}
    {sandbox && <div className="power-picker">
      <select aria-label="Sandbox power" value={selection} onChange={event => setSelected(event.target.value as PowerId)}>
        {choices.map(id => <option key={id} value={id}>{powers[id].name}</option>)}
      </select>
      <button disabled={!!active || cooldown > 0} onClick={() => activate(selection)}>Activate</button>
    </div>}
  </section>
}
