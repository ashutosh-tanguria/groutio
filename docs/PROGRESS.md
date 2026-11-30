# Development checkpoints

Updated 30 November 2026.

| Phase | Status | Evidence |
|---|---|---|
| 0 Scaffold | Verified | Pinned TypeScript, Vite, Three.js, React, Vitest and Playwright with npm lockfile. |
| 1 Vertical slice | Verified | Original one-bot Practice, repair, direct paint, supply, dash, pause and restart are still available. |
| 2 Classic | Verified in Chromium | Timed rounds, loop capture, contest and trail interruption, rival crews, economy, destructible barricades, standings and replay. |
| 3A Sandbox | Verified in Chromium | Untimed workshop with destructible modules, construction, physics, camera modes and reset. |
| 3B Classic rivals | Next | Personalities, difficulty, recovery and seeded balance checks. |
| 4A–4C Chaos, events and challenges | Planned | Three starting powers, then a seeded event director and local progression. |
| 5–7 Polish, mobile and launch | Planned | Game feel, mobile performance and PWA, share cards and optional recording. |

## Classic rules and implementation

- Classic defaults to 3 minutes and five bots. The menu offers 30 seconds to 5 minutes and one to 15 rivals. A fixed-step countdown gates movement. Pause and focus loss freeze the simulation. The finish locks the results and replay starts a fresh round on the same settings.
- Leaving owned turf lays a finite-supply trail. Returning banks the trail and newly enclosed neutral or rival tiles by comparing exterior flood fills before and after closure. Nonclaimable ground stays outside the score denominator and walls alone cannot close a loop. Stepping on or spraying an exposed rival trail clears it. The rival keeps its banked turf and respawns with a supply penalty and brief protection.
- Direct spray takes nearby edge cells from owned ground. Rival cells show pressure before they change owners. Defenders can clear that pressure by crossing a contested tile. Exact owned tile count decides rank, then repairs, the time the current tile count was reached, and stable crew order. The HUD shows leading crews and the player's rank. Results include full standings.
- Gold pads and replenishing bags refill grout. Repairs, loop combos and trail cuts award match XP across five tool tiers. Dash breaks four striped barricades and spray rebuilds them. Only the first rebuild of each barricade pays a repair reward. Rivals plan loops, cut threats, return to their turf and seek refills using the same capture, spray and supply rules.
- Three.js renders turf and trail/pressure in two instanced meshes. Capture spreads from the closure point with pooled particles, ripples and audio cues. Static world shadows are cached and resolution adapts during sustained slow rendering. Spawn shields, tool upgrades, combos and Hinglish callouts appear during play. The original GLBs and neighborhood remain in place.

## Verification

- Phase 1 dependency reproducibility, production preview and byte-for-byte original GLB generation are recorded in checkpoint `937d440`.
- `npm run typecheck`, `npm test` and `npm run build` passed. The 19 unit tests cover Practice regression, enclosure and exterior boundaries, contested turf, cut trails, respawn protection, scoring, progression, barricade collision and fixed-step match transitions. Two seeded 90-second matches were each run twice with 15 bots to check determinism, rival activity and ownership totals.
- Four Playwright scenarios passed in Chromium with software WebGL. Coverage includes desktop loop capture, focus-loss pause and resume, results, replay, simultaneous touch controls, pointer cancellation, rotation, restart, and the original Practice flows. The desktop Classic test advances Playwright's clock in fixed increments for consistent keyboard travel. The touch round uses elapsed browser time.
- Captured and inspected the production preview at 1280 × 720 for loop capture and results, 390 × 844 for touch portrait, and 844 × 390 for touch landscape. Playwright saves the screenshots under `test-results/`.

## Limits and next checkpoint

Classic runs locally against bots on Grout Nagar. Human balance tuning, physical-device play, other browsers and frame-rate targets remain unverified. The fixed-step clock caps catch-up at half a second after a stall. The ten powers, Sandbox, persistent progression and PWA remain later milestones.

### Phase 3A workshop

- Sandbox has its own untimed rules. Break and grout-repair brick sections, place walls, ramps, platforms and three-cell bridges, and spawn or remove crates and barrels. Gravity, unlimited grout, neighborhood NPCs and a rival foreman are live settings. Undo covers placement and removal. Reset rebuilds the starter yard. Isometric, third-person and free camera are available on desktop and touch.
- Collision derives from the edited grid. Interactive props use planar impulse transfer. Characters and debris fall under configurable gravity. The workshop caps props at 24, debris at 72 and undo at 48 operations. Static editing updates only affected render chunks.
- `npm test` passed 23 tests, `npm run build` passed typecheck and production bundling, and both Sandbox Playwright tests passed. Inspected Chromium captures of desktop destruction, third-person gameplay and touch portrait and landscape. Touch coverage is emulated. Workshop edits and settings last for the current session.

Next, implement Phase 3B with differentiated Classic rivals, difficulty and safer respawns. Run multi-seed balance checks and the complete browser regression suite.
