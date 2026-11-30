# Phase 5 delivery

## Art direction

Grout Nagar uses turmeric yellow, terracotta, painted teal and sage against cream concrete and charcoal tools. Crew colors carry the competitive information. Signs use cream on dark painted boards. The HUD uses Bricolage Grotesque, strong weights and solid silhouettes.

One ground tile is one world unit. The mistri stands about 1.9 units tall with a broad helmet, oversized gloves and a compact spray gun. Houses are roughly 3 units high. Market furniture, cables and shop signs occupy existing nonplayable perimeter or island space. Matte paint, warm sunlight, soft cached shadows and contact discs carry the miniature-diorama style.

Named pivots retain gameplay-driven poses. Walk and dash share a damped gait. Aim, spray, mount, airborne poses, blinking and results layer over that gait without delaying simulation input. Animated flags and steam use bounded instance batches. Low graphics hides those batches, reduces particles and resolution, and disables the shadow pass. Medium and High keep fixed render scales and distinct shadow resolutions. Automatic uses adaptive resolution and a smaller shadow map on coarse-pointer devices.

## Implementation matrix

| Scope | Status | Evidence or limit |
|---|---|---|
| 5A neighborhood and original art | Implemented and verified | Six signed districts, market, overhead wires, fluttering flags and upgraded character art. The competitive grid and collision rules are unchanged. |
| 5A assets and poses | Partially implemented | Original Three.js GLBs use indexed material batches on existing rig pivots. Vehicles and event actors reuse procedural assets. Blender scene authoring, ragdoll animation and dedicated mount/dismount sequences remain open. |
| 5A graphics | Implemented and verified | Automatic, Low, Medium and High alter render scale, shadows, particle density and ambience. |
| 5B title, power cards, workshop drawer and results | Implemented and verified | Dedicated portrait camera, accessible controls, twelve power symbols, challenge reward context, contextual captions and actual-score PNGs. Existing modes and wardrobe persist. |
| 5B responsiveness | Implemented and verified | Menu checked on six viewport sizes. Regression suite includes touch portrait, landscape, rotation and wardrobe. Physical-device checks remain open. |
| 5C controls, camera and feedback | Implemented and verified | Predictive isometric follow, mount framing, earlier touch dash, bounded spray, visible pothole finish and repair ripples. Camera occlusion testing remains limited to current views and map. |
| 5C audio, dialogue and coaching | Implemented and verified in Chromium | Original procedural cues and music, five persistent mix channels, priorities, contextual hints and skip/re-enable coverage. Recorded voices and independent listening tests are open. |
| 5C challenge and balance review | Partially implemented | All twelve resolve under deterministic tests. Ten have successful traces. Mistri vs 15 and Zero Damage still need clear traces. Original competitive tuning retained. |
| 5C highlight metadata | Implemented and verified | Bounded tagged timeline with meaningful captures, power context, impacts, failures and close finishes. |
| 5D Brainrot and director | Implemented and verified | A 90-second round, immediate single-power offer, seeded encounters, score from actual actions, bounded credits, quick retry and local best. |
| 5D Grout ASMR | Implemented and verified | Six untimed projects, four stroke colors, optional progress, camera and audio controls, reset, finish and PNG export. Touch repair and rotation verified in Chromium emulation. |
| 5D transformations and Aura | Implemented and verified | Nine comedic object meshes with distinct repaired states, plus three restoration surfaces. Each target can complete once per session. Aura captions derive from actual events and can be disabled. |
| 5D NPCs and emergent interactions | Partially implemented | Five reactive workshop personalities, plus event buffaloes and foremen. Reactions depend on real nearby actions. Buffaloes can push workshop props which transfer bounded impulses. Broader behavior, such as filming and dancing routines, remains open. |
| Competitive balance and onboarding | Partially implemented | Classic tips react to player actions, and all twelve challenges have deterministic successful traces. Rival tuning and entertainment quality need human playtesting. |
| Native file sharing | Implemented but incompletely verified | PNG downloads passed. Testing the native share sheet requires a compatible physical device. |
| Human playtesting and physical devices | Not performed | Automated Chromium on desktop hardware and touchscreen emulation. |
| Phase 7 recording | Not implemented | Context-rich highlight hooks are available. The linked clip is a QA capture. |

## Evidence

### Unit tests

`npm test` passed 101 tests. All twelve challenges have successful simulation traces, including six real Zero Damage repairs and an unmodified top-eight run using legal player commands against 15 Expert rivals. The Brainrot traces check 90-second termination, schedule variation for different seeds, one active encounter, cleanup and one-time scoring. ASMR and profile tests cover stroke colors, line of sight, untimed play and separate saved bests.

### Browser tests

`npx playwright test -c playwright.preview.config.ts` passed 16 Chromium scenarios against the production preview. It includes first-run tips, graphics and sound persistence, legacy mode regressions, challenge results, two-thumb controls, touch rotation, Brainrot transformation and reaction, and ASMR restoration. A real-time Sandbox regression covers a soundtrack rest that previously interrupted the render loop. Full images are produced by the tests. See the [Phase 4 baseline](verification/phase-4.jpg) the [Phase 5 layout captures](verification/phase-5.jpg) and the [powers and Sandbox captures](verification/phase-5-powers.jpg).

### Production build and assets

`npm run typecheck`, `npm run build` and byte-for-byte regeneration via `npm run assets` passed. Combined original GLBs decreased from 625,132 to 239,204 bytes. [Asset inventory and licensing](../public/assets/LICENSES.md)

### Production performance

Chromium 159 on Intel UHD Graphics (TGL GT2), ANGLE/Vulkan, at 1280 × 720. Samples cover five seconds each. The earlier same-host 15-rival Classic baseline was 60.0 FPS with 16.8 ms p95.

| Scenario | FPS | p95 frame |
|---|---:|---:|
| Animated title | 60.0 | 16.7 ms |
| Classic, 15 Expert rivals | 59.4 | 16.8 ms |
| Classic, two concurrent powers | 59.6 | 16.7 ms |
| Sandbox after 25 seconds | 59.8 | 16.8 ms |
| Sandbox wall break / loader demolition | 60.0 each | 16.7–16.8 ms |
| Buffalo stampede / wedding procession / boss | 60.0 / 59.8 / 60.0 | 16.7–16.8 ms |
| Brainrot with an encounter warning and power | 60.0 | 16.8 ms |
| ASMR restoration | 59.6 | 16.8 ms |
| Title after nine mode entries and exits | 60.0 | 16.8 ms |
| ASMR / Sandbox, emulated 390 × 844 touch viewport | 60.0 each | 16.7–16.8 ms |

The longest sampled frame was 50 ms during ASMR. Local title readiness was 272–613 ms across the final desktop samples, with about 588 KB of encoded resources reported by Chromium. V8 heap after forced collection measured 13.9 MB after the first three mode switches and 14.4 MB after nine. The touch runs used the desktop GPU. Long-session and GPU memory behavior remain open. [Raw benchmark data](../test-results/phase-5/benchmark.jsonl)

### Gameplay capture

In one real-time scripted opening, the heart transformed 1.13 seconds after the timer appeared and the first encounter warning arrived at 7.29 seconds. The combined clip shows a Brainrot repair, a local reaction, power activation and rose-colored ASMR restoration. [Local gameplay clip](../test-results/phase-5/brainrot-asmr.webm)

### Reproduce locally

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npm run preview -- --port 4179
```

With the preview running:

```sh
npx playwright test -c playwright.preview.config.ts --output test-results/phase-5/browser
node scripts/benchmark.mjs menu classic classic-chaos sandbox:extended sandbox-break loader stampede baraat boss brainrot asmr switching asmr:touch sandbox:touch
```

### Phase 6 handoff

Start on the Phase 5D commit titled `Ship Brainrot and Grout ASMR`. Resolve its full hash with `git log -1 --format=%H --grep='^Ship Brainrot and Grout ASMR$'`. Implement and verify fresh-install and offline PWA flows on physical mid-range Android and iOS devices. Measure input, frame times, asset-cache behavior, orientation, audio and native sharing, then schedule short human playtests of the two casual modes.
