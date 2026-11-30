# Development checkpoints

Updated 30 November 2026.

| Phase | Status | Evidence |
|---|---|---|
| 0 Scaffold | Verified | Pinned TypeScript, Vite, Three.js, React, Vitest and Playwright toolchain with npm lockfile. Clean dependency install, typecheck and production build passed. |
| 1 Vertical slice | Verified in Chromium | Playable Grout Nagar practice arena with one active AI rival, movement, collision, follow camera, spray, claims, repairs, supply, dash, pause and restart. |
| 2 Classic | Next | Timed match, loop capture, exposed trails, scoring and results, upgrades, configurable AI and bounded destruction. |
| 3 Sandbox and content | Planned | Sandbox, ten powers, additional assets, audio and destruction effects. |
| 4 UI and PWA | Planned | Final mode selection, local preferences and progress, accessibility pass, install and offline behavior. |
| 5 Release | Planned | Hardware/browser coverage, performance measurements, accessibility QA and release package. |

## Implementation

- `src/game/core/` owns the seeded, fixed-step grid simulation. Direct spray claims tiles, blocks through obstacles, and repairs potholes on capture. Territory counts use a fixed denominator. The player and bot use the same spray, protection and refill rules.
- `src/game/render/` owns Three.js, an interpolated orthographic follow camera, animated character rigs, visual feedback, original neighborhood meshes and pooled particles. Original GLBs come from `scripts/generate-assets.mjs` using Three.js geometry and glTF export (Blender was unavailable). The asset manifest records provenance and the bundled font license.
- `src/ui/` contains the live 3D menu, HUD, touch controls, pause dialog, zoom, mute and restart. Web Audio synthesizes short feedback sounds. The session pauses when the page loses focus or becomes hidden.
- The starter archive had its design and checkpoint files at the root. They now live under `docs/`, matching the project links and instructions. Local Git was initialized for this checkpoint.

## Verification

- `npm ci` succeeded in a fresh temporary directory with the checked-in dependency manifests. Node.js 22.22.1 was used.
- `npm run typecheck` and `npm run build` passed. The production build also entered play through `npm run preview` without failed requests or page errors in Chromium.
- `npm test` passed 8 unit tests covering grid bounds, collision, spray, repairs, economy, dash, opposing claims, seeded AI and the fixed-step clock.
- `npm run test:e2e` passed 2 Chromium tests using Playwright and software WebGL. They exercised keyboard and mouse play, repair, supply use, pause/resume, zoom control, mute state, restart, menu focus, simultaneous touch input, pointer cancellation and portrait-to-landscape resize. Desktop menu and gameplay, touch portrait and touch landscape screenshots were inspected from `test-results/`.
- `npm run assets` reproduced both GLBs byte for byte as verified by SHA-256.

## Limits and next checkpoint

Practice runs freely. Classic rules, Sandbox, persistent progress, install/offline features and release audio are scheduled for later phases. Browser evidence comes from Chromium on Linux with touch emulation. Physical phones, other browsers, sound quality and frame-rate targets remain unverified.

Start Phase 2 with the deterministic match lifecycle and territory rules. Add a configurable timer, pause-safe finish and replay, then implement and test loop capture and trail cleanup before scaling the rival count.
