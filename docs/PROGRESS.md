# Development checkpoints

Updated 30 November 2026.

| Phase | Status | Evidence |
|---|---|---|
| 0 Scaffold | Verified | Pinned TypeScript, Vite, Three.js, React, Vitest and Playwright with npm lockfile. |
| 1 Vertical slice | Verified | Original one-bot Practice, repair, direct paint, supply, dash, pause and restart are still available. |
| 2 Classic | Verified in Chromium | Timed rounds, loop capture, contest and trail interruption, rival crews, economy, destructible barricades, standings and replay. |
| 3 Sandbox and content | Next | Sandbox, ten powers, original skins, events and expanded audio. |
| 4 UI and PWA | Planned | Local preferences and progress, accessibility pass, install and offline behavior. |
| 5 Release | Planned | Hardware and browser coverage, performance measurements and release package. |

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

Start Phase 3 by adding Sandbox as a separate untimed ruleset using the existing movement, spray, terrain and repair systems. Add optional AI, unlimited supply, building/reset controls and a free camera, then layer in the ten powers with cooldown and interaction tests.
