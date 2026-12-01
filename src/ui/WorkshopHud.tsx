import { useText } from './Language'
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
  const { t, label: local } = useText()
  const cost = tool in costs ? costs[tool as keyof typeof costs] : tool === 'grout' ? 3 : 0
  return <aside className="workshop-panel" aria-label={t("Workshop tools")}>
    <div className="workshop-heading"><strong>{local(allowed ? 'Tools' : 'Sandbox')}</strong>
      <select aria-label={t("Camera view")} value={view} onChange={event => onView(event.target.value as CameraView)}>
        {cameraViews.map(camera => <option key={camera} value={camera}>{local(cameras[camera])}</option>)}
      </select>
    </div>
    <details className="workshop-drawer" open><summary>{local(names[tool])} {t("tools")}</summary>
    <div className="workshop-tools">
      {(allowed ?? sandboxTools).map(value => <button key={value} onClick={() => onTool(value)} aria-pressed={tool === value} title={local(hints[value])}>{local(names[value])}</button>)}
    </div>
    <div className="workshop-workflow">
      <button onClick={rotate}>{t("Rotate")} <span>{local(score.turn * 90)}°</span></button>
      <button onClick={undo} disabled={!score.undo}>{t("Undo")} <span>{local(score.undo || '')}</span></button>
    </div>
    <div className="workshop-hint">{local(view === 'free' ? 'Use movement controls to pan.' : hints[tool])}
      {!score.unlimited && cost > 0 && view !== 'free' && <b> {local(tool === 'grout' ? 'Rebuild' : 'Cost')} {local(cost)} {t("grout.")}</b>}
    </div></details>
    <div className="workshop-totals"><span><b data-testid="workshop-built">{local(score.built)}</b> {t("placed")}</span>
      <span><b data-testid="workshop-broken">{local(score.broken)}</b> {t("broken")}</span></div>
  </aside>
}

export function WorkshopSettings({ options, change }: { options: SandboxOptions; change: (value: SandboxOptions) => void }) {
  const { t, label: local } = useText()
  return <fieldset className="workshop-settings">
    <legend>{t("Sandbox settings")}</legend>
    <label>{t("Gravity")} <input type="range" min="2" max="24" value={options.gravity}
      onChange={event => change({ ...options, gravity: Number(event.target.value) })} /><output>{local(options.gravity)}</output></label>
    <label><input type="checkbox" checked={options.unlimited} onChange={event => change({ ...options, unlimited: event.target.checked })} /> {t("Unlimited grout")}</label>
    <label><input type="checkbox" checked={options.locals} onChange={event => change({ ...options, locals: event.target.checked })} /> {t("Neighborhood NPCs")}</label>
    <label><input type="checkbox" checked={options.rival} onChange={event => change({ ...options, rival: event.target.checked })} /> {t("Rival foreman")}</label>
  </fieldset>
}
