import { cameraViews, costs, sandboxTools, type CameraView, type SandboxOptions, type SandboxTool } from '../game/core/sandbox'
import type { Score } from '../game/session'

const names: Record<SandboxTool, string> = {
  grout: 'Grout', wreck: 'Wreck', wall: 'Wall', bridge: 'Bridge', ramp: 'Ramp',
  platform: 'Platform', crate: 'Crate', barrel: 'Barrel', salvage: 'Remove',
}
const hints: Record<SandboxTool, string> = {
  grout: 'Hold to rebuild damaged pieces or fill potholes.',
  wreck: 'Break a section or send a prop sliding.',
  wall: 'Put up a brick wall that takes two hits to break.',
  bridge: 'Aim at the drain and rotate the deck across it.',
  ramp: 'Rotate the high end toward a platform.',
  platform: 'Place a raised deck and climb up a ramp.',
  crate: 'Spawn a crate. Dash to push it.',
  barrel: 'Spawn a rolling barrel. Dash to push it.',
  salvage: 'Remove a piece or prop. Undo restores it.',
}

const cameras: Record<CameraView, string> = { isometric: 'Isometric', 'third-person': 'Third-person', free: 'Free camera' }

export function WorkshopHud({ score, allowed, tool, view, onTool, onView, rotate, undo }: {
  allowed?: readonly SandboxTool[]
  score: NonNullable<Score['workshop']>; tool: SandboxTool; view: CameraView
  onTool: (value: SandboxTool) => void; onView: (value: CameraView) => void; rotate: () => void; undo: () => void
}) {
  const cost = tool in costs ? costs[tool as keyof typeof costs] : tool === 'grout' ? 3 : 0
  return <aside className="workshop-panel" aria-label="Workshop tools">
    <div className="workshop-heading"><strong>{allowed ? 'Tools' : 'Sandbox'}</strong>
      <select aria-label="Camera view" value={view} onChange={event => onView(event.target.value as CameraView)}>
        {cameraViews.map(camera => <option key={camera} value={camera}>{cameras[camera]}</option>)}
      </select>
    </div>
    <details className="workshop-drawer" open><summary>{names[tool]} tools</summary>
    <div className="workshop-tools">
      {(allowed ?? sandboxTools).map(value => <button key={value} onClick={() => onTool(value)} aria-pressed={tool === value} title={hints[value]}>{names[value]}</button>)}
    </div>
    <div className="workshop-workflow">
      <button onClick={rotate}>Rotate <span>{score.turn * 90}°</span></button>
      <button onClick={undo} disabled={!score.undo}>Undo <span>{score.undo || ''}</span></button>
    </div>
    <div className="workshop-hint">{view === 'free' ? 'Use movement controls to pan.' : hints[tool]}
      {!score.unlimited && cost > 0 && view !== 'free' && <b> {tool === 'grout' ? 'Rebuild' : 'Cost'} {cost} grout.</b>}
    </div></details>
    <div className="workshop-totals"><span><b data-testid="workshop-built">{score.built}</b> placed</span>
      <span><b data-testid="workshop-broken">{score.broken}</b> broken</span></div>
  </aside>
}

export function WorkshopSettings({ options, change }: { options: SandboxOptions; change: (value: SandboxOptions) => void }) {
  return <fieldset className="workshop-settings">
    <legend>Sandbox settings</legend>
    <label>Gravity <input type="range" min="2" max="24" value={options.gravity}
      onChange={event => change({ ...options, gravity: Number(event.target.value) })} /><output>{options.gravity}</output></label>
    <label><input type="checkbox" checked={options.unlimited} onChange={event => change({ ...options, unlimited: event.target.checked })} /> Unlimited grout</label>
    <label><input type="checkbox" checked={options.locals} onChange={event => change({ ...options, locals: event.target.checked })} /> Neighborhood NPCs</label>
    <label><input type="checkbox" checked={options.rival} onChange={event => change({ ...options, rival: event.target.checked })} /> Rival foreman</label>
  </fieldset>
}
