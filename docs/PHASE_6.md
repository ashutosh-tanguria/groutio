# Phase 6 · Play Anywhere

## Mobile controls

On touchscreens, move and aim with the joystick and hold Spray. The same action uses a selected Sandbox tool. Dash becomes Hold to climb while the jetpack is active. Tap a power card to activate it, and use contextual ride, workshop and restoration controls when available. In the Sandbox Free camera, drag the arena or pan with the stick.

Settings → Touch controls offers a Fixed or Floating joystick, stick size, sensitivity, dead zone, free-camera sensitivity and a mirrored left-handed layout. Floating starts where the thumb lands inside the move area. Casual repair assist widens directional tolerance for eligible Brainrot and ASMR exhibits while retaining range and line-of-sight checks. Classic uses its existing aiming rules. Haptics are opt-in on browsers that expose vibration. Reset settings restores the default preferences and honors the system reduced-motion preference.

Rotation retains the run and clears held controls. Focus loss pauses the run. The Classic standings toggle expands the compact touch ranking. Portrait and landscape share the same simulation.

## Verification scope

Mobile checks use browser touch emulation. Physical Android, iPhone, installed OS launch, Instagram and haptic feel require device testing.

## Graphics and startup

Automatic starts at tier 2 of 3 on coarse-pointer displays and tier 3 on other displays. It uses measured frame intervals against 37 ms and 26 ms budgets, respectively. A window with more than 22% missed frames lowers one tier. Five consecutive fast windows are required to raise it again. Tiers trade off DPR, render scale, shadows, particles, atmosphere and distant fog. Low, Medium and High lock those settings. Low also works as a battery-saving option. Gameplay actors, interactions and bot counts use the same simulation on every tier.

The title UI can render before the Three.js session loads. The two essential GLBs preload while the game code starts, and the loading meter counts parsed GLBs. The hub and result-image generator load on demand. Character and power views allocate when first needed and are reused across runs. Paused rendering is invalidated by settings, view changes or resize. Hidden tabs stop frame scheduling and suspend the synthesizer. Use `?metrics=1` for local renderer counters.

The two GLBs total 239,204 bytes and regenerate byte-for-byte. They contain original batched geometry without texture payloads or baked animation. Audio remains synthesized. The initial JS entry fell from 134.66 to 99.27 kB gzip. The remaining core code loads before Play. Combined JS through Play rose from 301.84 to 303.95 kB gzip. Optional hub and PNG code add 3.47 kB gzip when opened. See the final measurements for wall-clock and frame-time results.

Rival danger scans use a precomputed footprint, and sleeping props bypass physics work. The existing caps on debris, live props, world encounters and fixed-step catch-up keep the simulation bounded. Restarts retain one renderer, clear pending inputs, and replace the simulation. Full teardown aborts model fetches, releases instance buffers, textures, materials, the GPU context and the audio context.

## Installation and offline architecture

Open Settings → Install and offline play. In a browser with an install prompt, select **Install game**. On iPhone or iPad, open the game in Safari and use Share → Add to Home Screen. The installed shortcuts open Brainrot or ASMR directly. Installation is optional. [Browser installation guide](https://web.dev/learn/pwa/installation)

Wait for **Ready for offline play** before disconnecting. A production-only, same-origin worker caches the shell, the two GLBs, fonts, icons and emitted gameplay and menu chunks. The build hashes each response and generates a scope-specific cache revision. Downloads begin after the game becomes playable. The entire pack is small enough to include every local mode and PNG export. The status reports verified pack size. Retry offline files fetches missing files of the same build. Browser eviction can require a new online visit.

An update must finish verifying its pack before it waits for activation. Apply it from title Settings. Only the tab that applies the update reloads automatically. The previous cache generation serves pending lazy requests from already-open tabs. Each activation evicts older generations. If the pack is incomplete, the current release remains in service. Root and configured base-path entry URLs serve the matching cached shell.

## Local saves and backups

`grout.profile` uses schema 2 and migrates schema 1 points to XP. `grout.presentation` uses schema 1 and accepts the previous unversioned preferences. Saves stay in this browser origin. The backup is a UTF-8 JSON file up to 128 KiB with this envelope.

```json
{
  "format": "grout-save",
  "version": 1,
  "profile": { "version": 2, "xp": 0, "name": "Mistri", "stats": {} },
  "presentation": { "version": 1 }
}
```

Exports include the full career, ranks via XP, cosmetic selection and unlock criteria, achievements, discoveries, daily and challenge records, and audio, graphics, touch and coaching preferences. Import validates and normalizes the payload, then waits for **Replace local save**. Failed writes keep the in-memory state and attempt to restore the prior stored profile. These records are local, editable data. Installed apps and private sessions can have separate or temporary storage.

## Static deployment

Build and preview with Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run build
npm run preview -- --port 4179 --strictPort
npm test -- --maxWorkers 1
npx playwright test -c playwright.preview.config.ts
node scripts/browser-smoke.mjs chromium firefox webkit
```

For Cloudflare Pages, set the build command to `npm run build` and publish `dist`. Set `GROUT_PUBLIC_URL` to the final public game URL before building to emit absolute Open Graph and canonical URLs. Equivalent static hosts can apply [the production header rules](../public/_headers). Serve the game over HTTPS, or localhost for previews. [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/)

Use `no-cache` for the shell, manifest, worker and mutable GLBs. Hashed JS, CSS and fonts can use immutable caching. Serve JavaScript, the web manifest, PNGs, fonts and GLBs with their normal MIME types, and enable host compression. The game uses one entry route per scope and needs no general SPA rewrite. Deploy an entire build atomically. For a nested mount, build with `npx vite build --base=/grout/`, serve at `/grout/`, set `GROUT_PUBLIC_URL` to that full path, and scope the header rules to the same path. Changing scheme, host or port changes the save origin.

## Physical-device checklist

Run these on a budget, mid-range and high-end Android phone, an iPhone, an integrated-graphics laptop and a desktop. Record the model, OS, browser version, refresh rate, graphics preset and connection. Repeat the phone entry from Instagram's in-app browser and then from the device browser.

- Clear site data on a test profile. Time cold title, Play enabled and first useful Brainrot action. Restore the heart, activate a power, and try Classic, ASMR and Sandbox.
- Hold the joystick and Spray together. Try Floating and left-handed controls, then rotate with fingers held and try the gesture again. Check notches, home indicators and browser bars in both orientations. Check supported haptics and reduced motion.
- Background during a countdown, active power, ride and spray. Return, confirm the run is paused, resume and check that audio and controls restart cleanly. Use browser Back and return. Try Low, Medium, High and Automatic with 15 Classic rivals.
- Install with the actual OS prompt or Safari share menu. Launch from the icon, wait for the offline indicator, then turn on airplane mode and reopen Brainrot, Classic, ASMR and a challenge. Start a run before connecting to a staged update. Confirm that the active run is preserved.
- Share a result to the actual OS sheet and cancel it. Try clipboard, image download and Open image in the device browser and Instagram. Export a save, change settings and reimport it after a reload.
- Play at least 20 minutes across Brainrot and Sandbox. Record FPS and stalls, browser/GPU memory if available, system thermal warnings, battery change and any loss of touch responsiveness. Compare presets on the same device and connection.

The native install UI, native destination handoff, Instagram in-app browser, battery/thermal behavior and independent human playtesting require hardware or participants outside this workspace.

## Implementation matrix

| Phase requirements | Status | Evidence and limits |
|---|---|---|
| 1–3, 5–9 · Mobile menus, controls, orientation, insets, camera and onboarding | Implemented and verified | Chromium multi-touch and cancellation, mirrored floating controls, safe-area overrides, rotation, Classic standings, Brainrot prompts and mobile captures. Physical comfort remains open. Free-camera drag is available in Sandbox. |
| 4 · Aim assistance | Implemented and verified | Directional tolerance for casual exhibits with range and obstruction checks. Classic retains its existing aiming rules. |
| 10 · Supported haptics | Implemented but incompletely verified | Opt-in and rate-limited. Physical vibration testing is pending. |
| 11, 22 · Benchmarks and engineering targets | Implemented but incompletely verified | Same-host production samples below. Android/iOS FPS and battery targets remain unmeasured. |
| 12–14, 18–19 · Rendering, quality, AI and physics | Implemented and verified | Real quality tiers, hysteresis tests, renderer samples and unchanged 15-bot capacity. Existing bounded collision and debris architecture retained. |
| 15–17 · Asset audit, code splitting and loading | Implemented and verified | Reproducible original GLBs, lazy hub/PNG loading, throttled-network and failed-GLB retry. Compressed model decoders were unnecessary at the measured asset size. |
| 20–21 · Resource lifecycle and battery controls | Implemented but incompletely verified | Repeated mode switches, failed-load teardown, paused-frame scheduling, hidden audio suspension and heap samples. GPU byte usage and physical thermal behavior remain open. |
| 23, 25–30 · Manifest, cache, updates, persistence and backups | Implemented and verified | Production manifest/icon dimensions, root and nested scopes, full offline mode coverage, PNG export, update rollback/activation, eviction repair, schema migration and confirmation before import. |
| 24, 31 · Install and launch experience | Implemented but incompletely verified | Capability-based install UI and simulated standalone shortcut launch. Actual OS installation remains open. |
| 32–33 · Browser and embedded-browser compatibility | Implemented but incompletely verified | See browser evidence. Physical iOS Safari, Android Chrome and Instagram are pending. |
| 34–35 · Graphics recovery and lifecycle | Implemented and verified | Unsupported WebGL, forced context loss/restoration, touch cancellation, focus/visibility pause, resize, and repeated mode changes. |
| 36 · Sharing and downloads | Implemented but incompletely verified | PNG files and fallback links verified. OS share sheet and native target handoff are pending. |
| 37 · Accessibility | Implemented and verified | Keyboard navigation, focus states, readable controls, text cues, distinct player trails, reduced motion, subtitles and mirrored touch. |
| 38–42 · Production readiness and playtest procedure | Implemented but incompletely verified | Source/dependency review, local production and offline tests, network emulation, headers, metadata and the checklist above. Live hosting and physical-device runs are pending. |

## Browser and release evidence

- TypeScript, production build, 107 Vitest tests and 29 production Chromium scenarios passed. The existing 12 deterministic challenge clears still pass. The ASMR screenshot regression now waits for the WebGL drawing buffer to reach the resized aspect ratio.
- Chromium 159.0.8154.6, installed Edge 158.0.4370.45, Playwright Firefox 159.0 and Playwright WebKit 27.2 passed headless production smoke at 1280 × 720. Each verified ASMR, pause/resume, PNG download and offline Brainrot launch. WebKit used a temporary local runtime for missing system libraries. Chrome-branded desktop, macOS Safari, physical phones and Instagram are pending.
- Also verified manifest MIME and icon sizes, an interrupted worker update, cache-eviction repair, airplane-mode simulation after caching, slow-network emulation at 140 ms RTT and 125 kB/s download, failed-asset retry, and a production `/grout/` smoke under the recommended CSP with browser Back, canonical metadata and offline launch. The CSP was tested on a local static server. A hosted environment remains to be tested.
- Audited client requests, HTML handling, save validation and permissions. No third-party network requests or exposed credentials were found. `npm audit --json` reported zero advisories for the installed lockfile at the time of testing.
- The Chromium share test simulated a rejected Web Share request and a denied clipboard write, then verified the openable PNG and copyable URL. The headless tests exercised downloads and emulated installed-mode detection. The OS share sheet, real installation and Instagram behavior are pending.
- Inspected 16 production captures including portrait and landscape Brainrot, desktop and mobile Classic, ASMR, Sandbox tools, power offers, wardrobe, settings, results and offline startup. [Screenshot sheet](verification/phase-6.jpg)

## Phase 7 handoff

Start from the local commit titled `Finish Play Anywhere production readiness`. Resolve its exact SHA with `git log -1 --format=%H --grep='^Finish Play Anywhere production readiness$'`. First run the physical-device checklist on a mid-range Android phone and an iPhone. Capture time to first action, input recovery, offline relaunch and native sharing results before adding optional recording.

## Production performance

Measurements use a RedmiBook 15 with an Intel Core i3-1115G4 and Intel UHD TGL GT2, Chromium 159.0.8154.6 and ANGLE/Vulkan. Each frame sample covers five seconds on the local production preview. The viewport was 1280 × 720 unless labeled touch, which emulated 390 × 844 on the same laptop GPU. The comparison uses the Phase 5D production build from `23ec168`. Earlier Phase 5 samples fill rows that were outside the final rerun.

The first JS entry went from 134.66 to 102.54 kB gzip. Total JS required through Play went from 301.84 to 307.44 kB gzip. The two original GLBs total 239,204 bytes. Chromium measured 590,743 → 597,233 transferred bytes through Play, excluding background offline-cache preparation. The final offline pack contains 18 entries totaling 1,485,583 file bytes. Its storage footprint depends on the browser.

The initial title sample painted at 604 → 256 ms and enabled Play at 1,401 → 518 ms. Timing varied between page launches on the same host. The scripted first Brainrot restoration took 1,054 → 1,244 ms from the automation's Play action, so that single sample showed a slower first interaction.

| Scenario | Phase 5 FPS / p95 ms | Phase 6 FPS / p95 ms | Phase 6 max ms |
|---|---:|---:|---:|
| Animated title (Automatic) | 60.0 / 16.7 | 60.0 / 16.7 | 16.8 |
| Brainrot with encounter and power | 60.0 / 16.8 | 60.0 / 16.8 | 16.8 |
| Classic · 15 Expert rivals (Automatic) | 59.8 / 16.7 | 59.6 / 16.8 | 33.4 |
| Classic · concurrent powers | 59.6 / 16.7 | 60.0 / 16.8 | 16.8 |
| Loader demolition | 60.0 / 16.8 | 59.8 / 16.8 | 33.4 |
| Buffalo stampede | 60.0 / 16.7 | 60.0 / 16.8 | 16.8 |
| Sandbox destruction | 60.0 / 16.8 | 60.0 / 16.7 | 16.8 |
| ASMR restoration | 59.6 / 16.8 | 60.0 / 16.8 | 16.8 |
| Title after nine mode switches | 60.0 / 16.8 | 60.0 / 16.8 | 16.8 |
| Sandbox after 25 s | 59.8 / 16.8 | 60.0 / 16.7 | 16.8 |
| Brainrot after 25 additional s | — | 60.0 / 16.8 | 16.8 |
| ASMR · emulated touch | 60.0 / 16.8 | 60.0 / 16.7 | 16.8 |
| Classic · 15 rivals, Low | — | 60.0 / 16.7 | 16.8 |
| Classic · 15 rivals, Medium | — | 59.6 / 16.8 | 33.3 |
| Classic · 15 rivals, High | — | 60.0 / 16.8 | 16.8 |

Phase 6 p50 was 16.7 ms in these samples, with zero frames over 50 ms. The sampled Automatic 15-rival match reported 458 draw calls, 84,490 triangles, 16 workers and 53 active visual particles. The title reported 93 calls and 35,858 triangles. Renderer diagnostics count geometry and texture objects. GPU memory bytes were unavailable.

After forced collection, the JavaScript heap was 14.39 → 14.88 MB between the third and ninth switches in Phase 5 and 12.36 → 12.96 MB in Phase 6. This short sample measures retained JS heap at those checkpoints. Longer sessions, native mobile FPS and battery/thermal behavior still need physical measurements.

Run `node scripts/benchmark.mjs menu brainrot classic classic-chaos loader stampede sandbox-break asmr switching sandbox:extended brainrot:extended asmr:touch classic::low classic::medium classic::high` against the preview. Set `GROUT_PREVIEW` to compare another production build. [Raw before](../test-results/phase-6-metrics/before-final.jsonl), [raw after](../test-results/phase-6-metrics/after-final.jsonl), [earlier Phase 5 measurements](PHASE_5.md)
