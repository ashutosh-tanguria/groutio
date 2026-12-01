# Phase 8 · Release audit

## 8A · Simulation and persistence

Reviewed the fixed-step simulation, session transitions, territory ownership, seeded rival planning, progression, backup validation and Daily UTC rollover. The automated checks use local play, deterministic command traces and browser interaction. Their coverage differs from human play.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P0 | A downgraded build could replace future profile or presentation schemas. Set the profile version to 99 and edit the player name. A malformed presentation could be lost by changing graphics. | Ordinary writes preserve unreadable or incompatible data and surface the persistence failure. The existing confirmed erase or import can replace data. Browser regression tests check raw values and confirm erase. |
| P2 | The cut event stores the victim in team and the attacker in other. Highlights for both directions were reversed, so a successful cut could get the player's paycheck-loss caption. | Corrected attribution and added both directions to the regression. |
| P2 | Restoration signs went blank during the localization work. Enter ASMR and look above the nearby projects. The sprite factory allocated a canvas without lettering. | Addressed in 8B. |

The focused Phase 8A tests passed 39 tests across powers, restoration, feedback and backups. Added all twelve power expiry/cooldown cases and six ASMR restoration hit targets. Existing regression scenarios exercise all ten event lifecycles, all twelve challenge rules, seeded run clears, three Classic difficulties, territory conservation, safe respawn, Daily rollover and basic progress and capture transitions. Effects have targeted coverage. A full Cartesian test of power, encounter, browser, pause and input combinations remains open.

## 8B · Pacing and presentation

Quick Play keeps the controls tip visible until the first scoring action or the opening ten seconds. The hint then explains the current power offer on keyboard and touch. Existing seeded traces verify that repeated seeds reproduce the schedule while other seeds vary it. Classic and challenge balance stayed at the tested values. No balance defect requiring a rules change was reproduced.

ASMR suppresses announcement text and its dialogue chimes. Restoration effects, audio settings and local achievements still work. Fixed and localized the names above restoration projects, including repainting existing textures when the Hindi font loads. Character spray, recoil and NPC reactions now blend into their poses. Both focused Chromium casually paced and touch ASMR scenarios passed. Scripted runs establish response and feedback. Enjoyment, difficulty perception and reaction timing still need volunteer evidence.

## 8C · Security, privacy and reliability

Reviewed the session, recorder and audio mixer, media gallery transactions, canvas captions, navigation query parsing, service worker trust boundary, backup import, dependencies and production headers. No credential literals, arbitrary HTML assignment, analytics, permission requests for personal sensors, clip upload or third-party fetch was found in game code. React renders invitation strings as text. MediaRecorder starts by player action and uses the game canvas and optional internal audio destination. Gallery quotas are enforced in one IndexedDB write transaction. Save imports have byte, envelope, version and field checks and a replacement confirmation. Local media persists separately and has a delete action. The dependency audit returned zero advisories for the lockfile on December 1, 2026.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P2 | A staged update could deliver a larger asset than declared. The worker buffered the entire body before failing the digest. | Verification now stops reading above the release manifest's decoded size. The browser test serves an oversized replacement, checks that the installed pack stays usable offline and then activates a valid update. |
| P2 | An old tab could lose access to a lazy hashed CSS or font resource after another tab updated the worker. The previous-pack fallback covered JavaScript only. | The same exact-path fallback now recognizes CSS and WOFF2. Changed filenames still require a matching cached entry. |
| P2 | A pending video play promise could schedule the first reel frame after cancellation. | The rendering callback checks the export abort signal. The encoder, tracks, URL and video still clean up through the exporter. |

The audit covers local code, lockfile and controlled browser runs. Hosting headers need verification on the eventual public origin. The supplied policy restricts resources and permissions and was applied to the local nested fixture.

## 8D · Release verification

A clean lockfile installation, TypeScript and the production build passed. Vitest passed 130 tests. The full Chromium invocation passed 39 of 41 scenarios. Its two failures expected the old English captions. Both scenarios passed on focused reruns after updating the assertions. The old run used an earlier production build than the subsequent offline and recording follow-up.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P1 | Firefox showed offline readiness, then failed its immediate airplane-mode reload on the first smoke. The hook could publish pack readiness from the active registration before that worker controlled the page. | Wait for the controlling worker before reporting readiness. The Chromium regression asserts control and the Firefox smoke passed after the change. |
| P2 | A slow-frame capture warning hid the saved-segment status while rolling. Reproduced during the focused recording run under load. | Both statuses can now appear, so a warning leaves the outcome of a save visible. |
| P3 | Nearby project signs can overlap at certain camera angles and crops. | Open. The ASMR progress card carries the project name, and the inspected export captions had clear space. |

The local nested mount passed the release CSP, ASMR, PNG export and offline Brainrot in portrait emulation. A separate Chromium run activated the loader, forced WebGL loss, verified the paused run retained the mount, restored graphics, resumed and reset it. Three warm offline reloads made Play available in 474–1,167 ms. Cache Storage contained 23 responses and 1,690,932 decoded bytes. The measured cold page made no third-party HTTP requests.

The English, Hinglish and Hindi scripted reels decoded as 540 × 960 VP8 with non-silent Opus. Their container durations were 3.42, 3.13 and 3.38 seconds respectively. The largest frame gap among these samples was 77 ms. The screen and reel sheets were visually inspected. The 320-pixel title fit within the available width in all three languages. A separate export measured 2.82 seconds for vertical output and 3.36 seconds for square. MP4 H.264 capture also decoded in rolling and emulated touch scenarios. Synchronized audio timing on physical devices and delivery to native sharing targets remain open. [Release screens](verification/phase-8/release-screens.jpg) · [320 px menus](verification/phase-8/mobile-locales.jpg) · [Decoded reel frames](verification/phase-8/reel-frames.jpg) · [Hindi restoration reel](verification/phase-8/hindi-restoration-reel.webm)

| Deliverable | Status |
| --- | --- |
| Language selection, interface text, independent subtitles, shared setups and offline exports | Implemented and verified in production Chromium. Independent language review and native control text remain device or OS dependent. |
| Behavior, AI, scoring and persistence | Implemented and verified on the documented unit and browser paths. All modes and twelve challenge rules exercised. Exhaustive effect combinations and human difficulty perception remain open. |
| Pacing, animation and visual polish | Implemented but incompletely verified. Scripted restoration and NPC feedback are observable. Enjoyment and comfort require volunteers. |
| Performance, recording, offline and security | Implemented but incompletely verified. Local benchmark and browser results below. Hosted headers, native sharing, hardware thermals and physical device coverage remain open. |
| Physical installation, Instagram and volunteer sessions | Pending external devices and participants. The checklists and observation guide are ready. |
| Voice packs, full replay, alternate cameras, time effects and multiplayer implementation | Intentionally deferred. |

[Release instructions, privacy draft and test guides](RELEASE_CANDIDATE.md) · [Multiplayer feasibility and release choices](MULTIPLAYER_FEASIBILITY.md)

### Browser verification

| Browser | Production evidence |
| --- | --- |
| Chromium 159.0.8154.6 | Full desktop and touch regression with focused reruns. Canvas recording, offline reel export, all three locales, save handling, graphics recovery and nested CSP smoke. |
| Edge 158.0.4370.45 | Desktop ASMR, PNG, pause, offline Brainrot and playable 794 × 446 WebM. |
| Playwright Firefox 159.0 | Desktop ASMR, PNG, pause, offline Brainrot and playable 854 × 480 WebM after the controller fix. |
| Playwright WebKit 27.2 | Desktop ASMR, PNG, pause, offline Brainrot and the metadata-only recording fallback. Uses a local WPE launcher with the required shared libraries. |
| Chrome-branded browser, physical Safari/Android and Instagram | Pending. Those products or devices were unavailable to this run. |

All five offline and four recording cases passed together on the follow-up production build. Installed mode, offline, rotation, rejected Web Share and forced loss of focus here are browser test scenarios.

### Production performance

Chromium 159 with Intel UHD TGL GT2 via ANGLE/Vulkan. These are short local RAF windows. The runs took place on a shared desktop. The initial Classic sample overlapped other smoke activity and the final build, so two runs repeated it in isolation.

| Scenario | FPS | p95 / max frame time |
| --- | ---: | ---: |
| Main menu | 60.0 | 16.7 / 16.8 ms |
| Brainrot, first repair and an event | 60.0 | 16.8 / 16.8 ms |
| Classic, 15 Expert rivals, isolated repeats | 59.6 / 60.0 | 16.8 / 33.3 ms and 16.7 / 16.8 ms |
| Classic, two simultaneous powers | 51.4 | 33.4 / 50.0 ms |
| Sandbox, breaking workshop pieces | 60.0 | 16.7 / 16.8 ms |
| Vehicle · construction loader | 59.0 | 16.8 / 50.0 ms |
| Buffalo stampede | 59.0 | 16.8 / 33.4 ms |
| Wedding and wave | 60.0 | 16.7 / 16.8 ms |
| ASMR desktop | 60.0 | 16.8 / 16.8 ms |

Transferred bytes through Play were about 631 kB, compared with 597 kB at Phase 6 and 603 kB at Phase 7. The additional localized copy is about 33 kB compressed in the main bundle. The Hindi font is requested separately for applicable glyphs and is in the offline pack. Scripted Brainrot took 2.08 seconds from Play to scoring with its first repair. Isolated Classic matches the reported Phase 6 average of 59.6 FPS. The initial contended Classic run fell to 26.8 FPS and showed a 1,333 ms spike.

Isolated Classic samples used 383–389 draw calls with 16 workers. The two-power sample used 576 calls. The benchmark reports bounded kinematic workers, props and debris, with no separate rigid-body engine in this build. After nine Quick Play, ASMR and Sandbox transitions, collected JS heap changed from 12.76 to 13.37 MB between the third and ninth run. This is a short sample, and GPU memory, sustained heap stability and thermals remain open.

Extended Sandbox sampled 59.2 FPS after 25 seconds, with 16.7 ms p95 and an 83.2 ms spike. Low graphics ASMR in portrait touch emulation sampled 59.8 FPS with 16.8 ms p95 and a 33.4 ms maximum. After three start/stop cycles and a gallery playback, collected heap moved from 10.54 to 12.43 MB. This includes loading the gallery and keeping clip metadata.

Lightweight game-audio capture measured 60.0 FPS in 15-rival Classic, 58.6 FPS in Brainrot and 60.0 FPS with Groutzilla. The single sampled runs had 16.7–16.8 ms p95. Brainrot showed a 50 ms maximum. This fixture showed little overhead and does not establish an encoder budget on other devices. The Brainrot recording is a scripted playthrough of a repair, power and encounter. [Raw local benchmarks](verification/phase-8/benchmarks.jsonl) · [Brainrot recording](verification/phase-8/brainrot-demo.webm)
