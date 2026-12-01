# Development checkpoints

Updated 1 December 2026.

| Phase | Status | Evidence |
|---|---|---|
| 0 Scaffold | Verified | Pinned TypeScript, Vite, Three.js, React, Vitest and Playwright with npm lockfile. |
| 1 Vertical slice | Verified | Original one-bot Practice, repair, direct paint, supply, dash, pause and restart are still available. |
| 2 Classic | Verified in Chromium | Timed rounds, loop capture, contest and trail interruption, rival crews, economy, destructible barricades, standings and replay. |
| 3A Sandbox | Verified in Chromium | Untimed workshop with destructible modules, construction, physics, camera modes and reset. |
| 3B Classic rivals | Verified in Chromium | Eight personalities, three difficulties, safer respawns and seeded match coverage. |
| 4A Chaos and signature powers | Verified in Chromium | Chaos meter, Groutzilla, Grout Tsunami and JCB Rampage. |
| 4B Powers and events | Verified in Chromium | Twelve powers, ten world events, bot counterplay and Sandbox interactions. |
| 4C Challenges and progression | Browser-verified flows | Twelve challenges, daily rotation, local career, wardrobe and result cards. See the Phase 4 matrix for remaining checks. |
| 5A World and graphics | Chromium verified | District art, updated original assets and graphics presets. |
| 5B Presentation | Chromium verified | Live title scene, compact controls, wardrobe and results. |
| 5C Game feel | Chromium verified | Camera, spray, sound mix, Classic tips and highlight metadata. |
| 5D Casual modes | Chromium verified | Brainrot, ASMR, transformations and separate local scores. |
| 6 Play Anywhere | Browser verified | Mobile controls, adaptive graphics, install and offline flows, save backups, WebGL recovery and sharing fallbacks. Physical-device checks remain open. |
| 7A Recording | Chromium verified | Optional manual and rolling canvas capture, ranked highlights and internal game audio. |
| 7B Gallery and reels | Chromium verified | Local gallery, offline playback and actual vertical and square re-exports. |
| 7C Friend links | Chromium verified | Seeded invitations, local comparisons and result cards. |
| 7D Launch preparation | Browser and media verified | Scripted footage, static and offline launch checks, performance and playtest material. |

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

Classic runs locally against bots on Grout Nagar. Human balance tuning, physical-device play and other browsers remain unverified. The fixed-step clock caps catch-up at half a second after a stall.

## Phase 3A workshop

- Sandbox has its own untimed rules. Break and grout-repair brick sections, place walls, ramps, platforms and three-cell bridges, and spawn or remove crates and barrels. Gravity, unlimited grout, neighborhood NPCs and a rival foreman are live settings. Undo covers placement and removal. Reset rebuilds the starter yard. Isometric, third-person and free camera are available on desktop and touch.
- Collision derives from the edited grid. Interactive props use planar impulse transfer. Characters and debris fall under configurable gravity. The workshop caps props at 24, debris at 72 and undo at 48 operations. Static editing updates only affected render chunks.
- `npm test` passed 23 tests, `npm run build` passed typecheck and production bundling, and both Sandbox Playwright tests passed. Inspected Chromium captures of desktop destruction, third-person gameplay and touch portrait and landscape. Touch coverage is emulated. Workshop edits and settings last for the current session.

## Phase 3B Classic rivals

- The Attacker, Builder, Expander, Supplier, Interceptor, Daredevil, Apprentice and Foreman prioritize different targets and trail risks. Rookie, Standard and Expert change reaction time, path search and tactics with the same movement, supply and scoring rules. Expert with one rival selects the Foreman. A player respawn prefers safer owned ground and receives longer grace on Rookie or after closely spaced bot cuts. A crew that loses its final tile respawns with a foothold.
- In six seeded 90-second 15-bot matches, the winning crew held 54–75 tiles. Rookie produced 244–250 rival trail cuts, Standard 288–294, and Expert 300–305. A scripted player against five rivals was cut 1–2, 4–5 and 7–8 times respectively across two seeds per difficulty. The script finished last in all six rounds. These runs check difficulty separation and simulation stability.
- `npm run typecheck`, `npm run build`, and all 30 unit tests passed. All seven Playwright scenarios passed against the production preview in Chromium with hardware WebGL. Inspected desktop Sandbox destruction, the third-person camera, Expert Classic and emulated touch portrait and landscape captures.

## Production frame measurements

Sampled five seconds of animation frames after warm-up in Chromium 159 with Intel UHD Graphics (TGL GT2). The desktop Sandbox sample included a wall collapse. The Expert sample used 15 rivals and player movement.

| Scenario | Average FPS | p95 frame time |
|---|---:|---:|
| Sandbox, 1280 × 720 | 59.8 | 16.8 ms |
| Expert Classic, 1280 × 720 | 58.0 | 16.8 ms |
| Sandbox touch emulation, 390 × 844 | 60.0 | 16.8 ms |

Forced SwiftShader samples averaged 1.6 FPS on desktop and 6.4 FPS in touch portrait on the same host. The touch numbers use the desktop GPU. Physical-device and other browser measurements remain pending.

## Phase 4A Chaos and signature powers

- Classic awards capped Chaos for closures, contested land, escapes, cuts and first-time repairs. Three seeded choices unlock at 100. Inputs are 1–3 or the on-screen buttons. Sandbox can select any unlocked registry entry directly. Activation, expiry, knockout and cooldown use the fixed simulation clock.
- Groutzilla increases collision size and spray reach at reduced speed. Tsunami telegraphs for 0.65 s, then converts at most 23 unprotected tiles along a 9-cell strip. The loader accelerates and steers with momentum, brakes with Dash and works its bucket with Spray. Classic supports destructible barricades. Sandbox also supports modular structures, bounded debris and loose props.
- `npm test` passed 37 tests. Typecheck and production build passed. Eight Chromium scenarios passed against production, including the original seven and a signature-power Sandbox smoke test. Inspected home, Classic, mobile portrait and all three power captures. Physical devices and player enjoyment remain unverified.
- Next checkpoint adds the nine remaining powers, AI power use and counterplay, ten seeded world events and workshop event controls.
- Production benchmark with `node scripts/benchmark.mjs` on Chromium 159 / Intel UHD TGL GT2 at 1280 × 720. Classic with 15 Expert rivals and the three isolated powers ran at about 60 FPS with p95 frame times under 17 ms. Wave sampled 2.1 s, other cases 5 s.

## Phase 4B Powers and world events

- The same registry now manages all twelve powers, including bounded turf reversal, an evadable rain field, supply attraction and prop physics, a repair/expansion helper, a jetpack, a buffalo mount and narrow Nano routes. Classic rivals choose powers by role and can avoid hazards and pursue event resources at their normal decision cadence.
- One seeded Classic encounter can run at a time. World warnings, event bodies and temporary targets clear on expiry and round end. Sandbox can trigger any event, spawn a loader or buffalo, mount nearby and dismount while continuing to build, edit and tune gravity.
- See the registry in `src/game/core/powers.ts` for durations and cooldowns. Chaos uses a 35-point burst budget that refills at 5 points per second. World events begin after 19 s in Classic rounds of 90 s or longer, with 12–22 s between encounters, a 30 s repeat cooldown, and limited Rookie encounter selection.
- Limitations include static decorative building shells in Classic and bounded workshop destruction. The helpers use the same repair, supply and claim rules with a local target search. The resident auto rickshaw remains a street asset. Driveable rides are the loader and buffalo.
- Next checkpoint adds challenge rules, daily seeds, local progression, character customization and result cards.
- `npm test` passed 62 tests. Typecheck and production build passed. Eight browser regressions passed against the preview. The new procession and ride scenario passed after correcting boarding to use the parked position. Inspected the procession and mounted-buffalo captures.

## Phase 4C Challenges and career

- Twelve scenario rules reuse Classic and Sandbox. The fixed clock gates objectives, hazards, timers and replay. Daily rotation uses version 1 and UTC midnight. Local career saves rank, equipped cosmetic, secret discoveries, achievements, run totals plus challenge and daily records.
- The wardrobe has twelve compatible variants and a live orbit preview. Settings control volume, reduced motion and shake. Classic and challenge results export square 1080 × 1080 and portrait 1080 × 1500 PNGs. A 64-event highlight window provides hooks for Phase 7.
- `npm run typecheck`, `npm test` (89 tests), `npm run build` and `npx playwright test -c playwright.preview.config.ts` (11 Chromium scenarios) passed. Verified production preview, legacy Practice, Classic and Sandbox, two-touch operation, rotation, power/event controls, challenge failure/retry, UTC rollover, saved cosmetics and PNG downloads.
- Inspected the [Phase 4 screenshots](verification/phase-4.jpg) and captured a short procession and wave sequence in `test-results/phase4-layout/procession-wave.webm`. See the [implementation matrix](PHASE_4.md) for verification depth and known limits.
- Start Phase 5 from the Phase 4C commit titled `Add challenges, daily rotation and local career`. First task is human playtesting of the three signature powers, Protect the Chai, Grout Parkour and the boss. Record time to first action, charge pace, clear rates and motion readability, then tune feedback and balance.

## Phase 4 production measurements

Chromium 159.0.8154.6 with Intel UHD TGL GT2 via ANGLE/Vulkan. Samples span 5 seconds, except the 2.1-second wave windows. Desktop used 1280 × 720. Touch portrait used 390 × 844 and the same GPU. The loader demolition used the touch stick at 1280 × 720 and broke one workshop wall.

| Scenario | Average FPS | p95 frame time |
|---|---:|---:|
| Classic, 15 Expert rivals | 60.0 | 16.8 ms |
| Classic, 15 Expert rivals with two concurrent powers | 60.0 | 16.8 ms |
| Groutzilla / Tsunami / loader wall demolition | 60.0 each | 16.7–16.8 ms |
| Buffalo stampede / wedding / wedding with wave | 60.0 each | 16.7–16.8 ms |
| Angry Thekedaar | 59.2 | 16.8 ms |
| Sandbox after 25 seconds / Sandbox touch portrait | 60.0 each | 16.7–16.8 ms |
| Challenge after four restarts, desktop / touch portrait | 60.0 each | 16.7 ms |

Run the preview on port 4179, then use `node scripts/benchmark.mjs classic classic-chaos giant wave loader stampede baraat boss baraat+wave sandbox:extended sandbox:touch challenge challenge:touch`.

The scripted Classic loop banked turf about three seconds after the countdown. Sandbox tools respond immediately from entry. Classic schedules the first encounter after 19 seconds, plus its warning. Physical devices, other browser engines, native file sharing, and human enjoyment remain unverified.

## Phase 5A world and graphics

- Grout Nagar now has six signed districts, a produce stand, power lines and fluttering flags. Original GLBs use local material batching and named facial pivots. Combined size fell from 625,132 to 239,204 bytes. Classic routes and destruction coverage remain as recorded above.
- The graphics selector saves Automatic, Low, Medium and High. Settings drive resolution, shadow cost, particles and ambience. Locomotion layers in gaze, blink, impact, airborne and results poses.
- `npm test` passed 89 tests. Typecheck and production build passed. The existing Chromium regression run and the focused graphics-persistence scenario passed. Inspected a 1280 × 720 Classic screenshot.
- Intel UHD 15-rival Classic measured 60 FPS before and 47.4–58.0 FPS in initial Phase 5A samples. The first updated sample showed 33.4 ms p95 and the repeat 16.8 ms. Keep the render budget under review in the final Phase 5 benchmark.
- Runtime vehicles and powers retain their procedural models. Authored ragdoll and mount clips, full-building destruction, and physical-device performance remain open. Next checkpoint updates the title screen, HUD, wardrobe, challenges and results.

## Phase 5B menus and HUD

- Added a full-screen title scene with a live mistri portrait, one-click Classic, collapsed match settings and direct mode links. Sandbox tools collapse in place. Power cards show hand-drawn symbols, durations and controls. Wardrobe, challenge reward, records, result captions and PNG styling share the new identity.
- `npm test` passed 89 tests. Typecheck, production build and all 12 Chromium scenarios passed. Inspected title layouts from 320 × 568 to 1920 × 900, plus wardrobe, challenge selection and Classic results. Replays and both PNG download sizes passed the browser suite.
- Mode-specific Brainrot and ASMR HUDs arrive in 5D. Native file sharing and physical-device accessibility remain unverified. Next checkpoint adds audio mixing, game feel, coaching and challenge checks.

## Phase 5C game feel and challenge review

- Added predictive camera follow, wider mount framing, a touch dead zone and immediate touch dash. Bounded spray droplets and repair ripples reflect gameplay, and filled potholes visibly close. Automatic graphics responds sooner to sustained missed frames.
- Original synthesized music, effects and ambience use five mix controls. Hinglish subtitles use priority and repetition gates with synthesized cues. Classic tips advance on actions and can be skipped or re-enabled. The 64-event highlight buffer records encounter and power context.
- `npm test` passed 94 tests. Typecheck, build and all 13 Chromium scenarios passed. Seeded input traces now clear 10 of 12 challenges, including Protect the Chai, One Minute Madness and Infinite Survival. Mistri vs 15 and Zero Damage have failure/rules coverage and still need successful completion evidence. Classic competitive rules and AI difficulty parameters were retained.
- Human playability, physical devices and listening tests across audio hardware remain open. Next checkpoint ships Brainrot, ASMR and interactive restoration projects.

## Phase 5D Brainrot and Grout ASMR

- Quick Play starts a seeded 90-second Brainrot session. The director limits concurrent encounters, offers powers, and scores actual play with variety bonuses and per-category caps. ASMR has six untimed projects, four grout colors, camera and audio controls, optional progress, instant restart and PNG export. Nine absurd props appear across Brainrot, Sandbox and ASMR. Nearby visitors and optional Aura captions react to real actions.
- Typecheck, production build, byte-identical GLB generation, 101 unit tests and 16 Chromium scenarios passed. All twelve challenges now have successful deterministic traces. Browser evidence covers Brainrot scoring and replay, touch restoration and rotation, saved modes, result downloads and the real-time Sandbox soundtrack fix.
- [Phase 5 evidence and limitations](PHASE_5.md) records measurements and visual captures. Independent human playtests, physical-device checks and the native share sheet remain open. Start Phase 6 on the local `Ship Brainrot and Grout ASMR` commit with installable PWA/offline behavior and physical-device QA.

## Phase 6A mobile controls

- Added configurable fixed/floating touch sticks and mirrored layout, casual repair aim assist, free-camera drag, optional supported haptics, compact standings and safe-area and resize fixes. The controls reset on rotation, focus loss and cancellation.
- Production build/typecheck and 103 unit tests passed. All 17 Chromium scenarios passed. Rechecked mobile settings, Brainrot and ASMR after the canvas resize fix and inspected both orientations. Physical-device checks are open.
- Next checkpoint profiles startup and 15-rival Classic, then tunes adaptive rendering and resource lifecycle.

## Phase 6B performance and startup

- Split the title, engine, hub and PNG exporter. Added measured model-load feedback and retry, adaptive render tiers, lazy actor and power views, reduced paused/hidden rendering, and less repeated work in rival and prop updates.
- Production build/typecheck, 105 unit tests and 18 Chromium scenarios passed. GLBs regenerated byte-for-byte. The title JS entry fell from 134.66 to 99.27 kB gzip. Initial transfer and FPS comparisons are recorded in [Phase 6](PHASE_6.md). Desktop measurements use the Intel UHD test laptop, with mobile performance and thermals still to verify on physical devices.
- Next checkpoint adds the versioned offline pack and validated save backups.

## Phase 6C install and offline

- Added original install icons, manifest and launch shortcuts. The production service worker verifies immutable pack contents and uses user-approved updates. Added versioned preferences, validated save backups, and confirmation before replacing local progress.
- Production build/typecheck, 107 unit tests and five focused Chromium checks passed. Browser evidence includes every local mode after disconnecting, offline PNG export, interrupted update recovery, pack repair after eviction, and simulated installed-mode launch. Native installation remains a device check.
- Next checkpoint verifies browser compatibility and completes graphics recovery, sharing fallbacks and static deployment documentation.

## Phase 6D compatibility and release readiness

- Added WebGL 2 preflight and context recovery, pause and audio handling for backgrounding and navigation, native-share capability checks, and PNG and link fallbacks. Added original social preview metadata and static response headers.
- The Phase 6C full Chromium regression passed 23 scenarios. Phase 6D passed production build/typecheck, 107 unit tests and 29 Chromium scenarios. Production smoke passed in Chromium, installed Edge, Firefox and WebKit. A nested production mount passed offline and under the proposed CSP. Dependency audit reported zero advisories.
- Initial transfer measured 597,233 bytes through Play. The latest 15-rival Classic desktop sample averaged 59.6 FPS with 16.8 ms p95. Startup, heap, frame-time, graphics-tier and extended-session data are in [Phase 6](PHASE_6.md). The [screenshot sheet](verification/phase-6.jpg) records the inspected layouts.
- Start Phase 7 from the local commit titled `Finish Play Anywhere production readiness`. First verify actual mid-range Android and iPhone installation, orientation and input, offline relaunch, and OS sharing. Physical Instagram, native sharing, thermals and independent playtesting remain open.

## Phase 7A game capture

- Added opt-in manual recording and independent rolling segments, canvas-only video, optional master-bus audio, adaptive safeguards and ranked game-event suggestions. Pause, visibility, restart and graphics loss finalize gameplay capture.
- Production build/typecheck, 109 unit tests with one worker and two focused Chromium recording scenarios passed. Decoded real footage and non-silent game audio. Initial concurrent unit run hit two existing full-match timeouts and passed on retry.
- [Phase 7](PHASE_7.md) records the capture architecture and browser coverage. Next checkpoint adds IndexedDB, result-to-clip actions and actual vertical reel export.

## Phase 7B highlight gallery and reels

- Added bounded local clip storage, gallery playback and management, result review, and Reel Creator with vertical, square and landscape composition. Recorded player projection supports subject-centered reframing. Export preserves audio when supported.
- Production build/typecheck passed. Focused Chromium verified capture, gallery and actual offline vertical export with cancel/retry. Independently decoded the 540 × 960 reel, its caption and non-silent audio. The Phase 7A full Chromium run passed 30 of 31 scenarios. The post-rotation mobile pause tap timed out once and passed on its focused rerun.
- Next checkpoint adds versioned invitations, recipient score comparisons, recent local results and mode-specific result cards. Alternate cameras and time effects remain open.

## Phase 7C friend challenges and cards

- Added versioned links, explicit play after arrival, seeded setups, local target comparisons, recent results and copy/native sharing fallbacks. Added four result-card themes using actual game data and ASMR start/end frames.
- Production build passed. Chromium verified link validation, shared ASMR comparison and card export, seeded Brainrot replay, challenge entry and existing compatibility flows. Focused unit assertions cover URL round-trips, limits and invalid input.
- Next checkpoint packages scripted launch footage, static readiness, playtest instructions and production performance evidence.

## Phase 7D launch preparation

- Prepared the original social preview, eight playable samples, a screenshot sheet, three result cards, 15 short-form concepts and the voluntary playtest guide. The Classic script reproduced a 17.4% to 17.0% win.
- Typecheck, production build, 115 unit tests and 36 production Chromium scenarios passed. Firefox capture and WebKit’s metadata-only fallback passed their production smokes. Verified nested scope, CSP, manifest, model type and an offline Daily link.
- The 15-rival Classic sample measured 59.0 FPS without capture and 57.4 FPS with audio capture. The through-Play transfer was 603,199 bytes. [Phase 7 evidence](PHASE_7.md)
- Start Phase 8 at the local commit titled `Prepare Phase 7 launch evidence and verification`. First verify install, recording, rotation and real OS sharing on Android and iPhone. Then recruit volunteer playtesters. Alternate replay cameras, time effects and native social delivery are open.

## Phase 7.5 localization

- Added English, Hindi and Hinglish UI, independently selectable subtitles, localized PNGs and reels, and a fingerprinted Devanagari font in the offline pack. See [localization verification](LOCALIZATION.md).
- Production build, 117 unit tests and three offline locale scenarios passed. The follow-up browser preference and independent subtitle scenario passed. Phase 8A starts with save compatibility and event attribution.

## Phase 8A functional audit

- Protected incompatible or unreadable local saves from ordinary writes and fixed reversed trail-cut highlight attribution. Added lifecycle checks for all twelve powers and individual hit checks for all six ASMR projects.
- Production build and 39 focused unit tests passed. Phase 8B follows with project labels and visual pacing. The [audit](PHASE_8.md) tracks evidence and limits.

## Phase 8B presentation audit

- Improved opening Brainrot guidance, quiet ASMR presentation, restoration labels and character pose transitions. Production build and both focused casually paced Chromium scenarios passed. Next checkpoint is the offline, capture, security and performance audit.

## Phase 8C security and reliability audit

- Bounded worker verification by declared asset size, retained hashed CSS and fonts for old tabs, and guarded the reel paint callback after cancellation. Production build and all five focused offline scenarios passed. The dependency audit returned zero advisories.
- Remaining release evidence is in Phase 8D. See [security and privacy review](PHASE_8.md).

## Phase 8D release candidate

- Closed the offline readiness race and kept rolling-save feedback visible during frame-rate warnings. Clean install, production build, 130 unit tests, 39 Chromium cases in the full invocation and the remaining two on focused reruns passed. All nine offline and recording cases passed on the follow-up build.
- Browser smoke covered Chromium, Edge, Firefox and WebKit. The [audit](PHASE_8.md) includes timings, media, screenshots and known limits. [Release instructions and testing guides](RELEASE_CANDIDATE.md)
- Physical phones, Instagram, native installation and sharing, thermals and volunteer playtests remain pending. The next decision belongs to the owner. [Multiplayer feasibility](MULTIPLAYER_FEASIBILITY.md)

## Cloudflare Pages deployment readiness

- Fixed offline installation on Pages by fetching the verified shell from the worker scope root. The update regression now exercises the `/index.html` redirect. Blob-based test playback verifies generated video under the existing CSP. See [deployment settings](DEPLOYMENT.md).
- `npm ci`, `npm run build` (with typecheck), and `npm test -- --maxWorkers=1 --testTimeout=20000` passed on Node 22.22.1 with 130 unit tests. `playwright test -c playwright.preview.config.ts` ran all 41 scenarios. It passed 40 on the first run. The intermittent mobile pause tap after rotation passed twice against the same build on a fresh preview server.
- Wrangler 4.169.1 served 28 static assets and matched all 23 offline pack digests for release `e617d1aa6398ca05dbd2`. MIME, cache, redirect, offline launch, linked challenge, and all four recording scenarios passed locally. The largest build file is 662,998 bytes. The largest local Git blob is 2,574,014 bytes. Tracked-file review found no ignored build output or credential-pattern matches.
- Next, confirm the public HTTPS origin and configure `GROUT_PUBLIC_URL` before an authorized Pages deployment. Verify the actual edge responses, social crawler preview, and physical-device install, rotation and sharing.
