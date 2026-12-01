# Phase 7 · The Viral Update

## Game capture

Capture is off until the player selects **Start recording**. The renderer provides the finished game canvas immediately after drawing. A second canvas samples it into a fixed, capped resolution and fits any orientation changes inside the original frame. The HUD and browser chrome are outside the recorded canvas.

One MediaRecorder negotiates a supported MP4 or WebM container. Manual takes stop at 60 seconds and any take is capped at 48 MiB. Rolling mode rotates through independently playable 10, 15 or 30-second segments. It holds one completed segment and one in-flight take. Saving finalizes the current take if it has at least two seconds, otherwise it uses the previous completed segment when present. There can be a short gap while the encoder finalizes. Pause, focus loss, backgrounding, match finish, restart and graphics loss finalize the current take. Start again after resuming. Disposal cancels any active take and stops capture tracks. Repeated slow frames lower rolling quality or stop capture.

Opt-in audio taps the existing master gain into a Web Audio stream destination. The speaker route and volume controls retain their existing behavior, and music, effects, ambience and synthesized dialogue share the tap. Future voiceover can use the same master bus. Capture requests neither microphone nor screen permissions. Audio unavailability falls back to an explicitly labeled silent take.

## Highlight events

The session ranks up to 12 real events, retaining match and event IDs, simulation time, player position, camera view, actor and event data, score, caption and framing suggestion. Related destruction is grouped within five seconds. Typed events share a cooldown, and notifications are spaced at least eight seconds apart. Highlight suggestions can be disabled in Presentation settings. ASMR records restoration metadata without a notification during play.

## Capture verification

| Desktop runtime | Recording evidence | Gameplay and fallback |
|---|---|---|
| Chromium 159 | 854 × 480 VP8 + Opus with decoded game audio. H.264 MP4 played for silent capture. | End-to-end manual, rolling, gallery, reel and offline coverage. |
| Playwright Firefox 159 | 794 × 446 WebM played during production smoke. Game audio was requested and signal was not measured in this engine. | ASMR, PNG download, pause and offline Brainrot passed. |
| Playwright WebKit 27.2 | The installed Linux runtime exposed the metadata-only fallback. | ASMR, PNG download, pause and offline Brainrot passed using a temporary local runtime with the missing libraries. |
| Physical Android and iOS | Pending. | Native share sheets and Instagram delivery are pending. |

## Local gallery and reels

Clips the player saves live in IndexedDB database `grout.media`, separate from career and save backups. The gallery permits 12 clips up to 120 MiB combined, with a per-clip cap of 48 MiB and no automatic eviction. Captured drafts disappear on a new run or reload unless saved or downloaded. Saved clips are available offline within the same browser storage profile. Delete from the gallery or clear site data to remove them.

Reel Creator plays the recorded pixels into a new canvas at 540 × 960, 720 × 720 or 960 × 540. Fit, centered crop, manual pan and recorded player coordinates use the same composition in preview and export. Captions and the optional wordmark are rendered locally. Exports run in real time with one encoder and optional audio routed directly from the source file. Backgrounding, cancellation and closing the editor stop the export. Filename extensions reflect the chosen container.

Chromium played an independently exported 540 × 960 WebM with burnt-in caption and 48 kHz Opus. The 2.417-second sample decoded into 74 frames with a 52 ms maximum inter-frame gap and non-silent audio. Chromium also verified result-to-gallery handoff, quota error recovery, rename, offline reload and export, cancellation, retry and deletion. Video playback and reframing use captured footage. Simulation replay, alternate camera angles and time effects are open.

## Shareable URL specification

Mode links use the game’s base path and query `?v=1&mode=…`. The bare base opens the normal title. Opening a link displays the mode or objective and a Play button. Installed shortcuts retain their one-tap behavior.

| Mode | Fields |
|---|---|
| `brainrot` | Optional unsigned 32-bit `seed`. The recipient gets the same seeded setup and power offer. Inputs change the outcome. |
| `classic` | Optional `seed`, `time` (a menu round length), `bots` (a menu rival count) and `difficulty`. |
| `sandbox`, `asmr` | Default workshop or restoration session. |
| `challenge` | Known `id` and optional `seed`. Unseeded links use the normal challenge setup. |
| `daily` | Optional UTC `day`. The challenge and seed derive from that day. |

Friend links can add a self-reported integer `target`, an optional 24-character `name` and an optional 80-character `caption`. Classic uses hundredths of a percentage point of territory, ASMR uses projects restored, and Brainrot and challenges use points. Classic and Brainrot targets require a seed. Malformed parameters, duplicates and incompatible versions leave the main game accessible. The share interface offers a same-setup link without a score, a copy fallback and native sharing where supported. Names are opt-in. Links contain no save payload or clip.

The last 12 completed results and any compared target stay in `grout.recent`. Records are local, and profile reset clears this history. The career’s existing bests still work. Square and portrait cards use recorded statistics and mode palettes. ASMR cards can include captured start and end gameplay images.

## Launch artwork and captures

The 1200 × 630 [Open Graph card](../public/social-preview.jpg) uses the live title scene and original wordmark. The artwork also includes the [square PWA icon](../public/icons/icon-512.png), [wordmark](verification/phase-7/groutio-logo.png), [portrait promo](verification/phase-7/portrait-promo.jpg), [landscape promo](verification/phase-7/landscape-promo.jpg), and [Brainrot](verification/phase-7/brainrot-thumbnail.jpg), [ASMR](verification/phase-7/asmr-thumbnail.jpg) and [Classic](verification/phase-7/classic-thumbnail.jpg) thumbnails. The [screenshot sheet](verification/phase-7/screens.jpg) shows the touch title, shared landing, captured gameplay, player-framed editor and Classic standings. [Launch concepts and playtest guide](LAUNCH_CONTENT.md)

The following are scripted demonstrations of actual gameplay. The Classic route consistently produced 17.4% to 17.0% against one Rookie rival. The final-seconds clip is paired with the screenshot and card for the standings, which live in the HTML interface.

| Sample | Duration | Evidence |
|---|---:|---|
| [Brainrot chain](verification/phase-7/brainrot-chain.webm) | 13.649 s | Broken Heart restoration, NPC reaction, seeded encounter and a power |
| [Groutzilla](verification/phase-7/groutzilla.webm) | 7.500 s | Sandbox transformation and two broken structures |
| [Grout Tsunami](verification/phase-7/grout-tsunami.webm) | 4.266 s | Sandbox spray wave |
| [Loader](verification/phase-7/loader.webm) | 8.566 s | Loader activation, steering and wall destruction |
| [Buffalo stampede](verification/phase-7/stampede.webm) | 8.800 s | Triggered world encounter |
| [Wedding and wave](verification/phase-7/wedding-wave.webm) | 6.333 s | Procession and Grout Tsunami in the same scene |
| [Close Classic](verification/phase-7/classic-close.mp4) | 2.073 s | Final seconds of a narrow victory, H.264 |
| [ASMR vertical](verification/phase-7/asmr-vertical.webm) | 2.417 s | 540 × 960 player crop, real restoration, burnt-in caption and game audio |

The seven WebM samples decode as VP8 with non-silent Opus audio. The Classic MP4 is silent. Independent FFmpeg/PyAV decoding checked container, dimensions, duration and inter-frame timing. The longest measured gap across the samples was 188 ms in the loader take. Result cards are [Brainrot square](verification/phase-7/brainrot-square.png), [Classic square](verification/phase-7/classic-square.png) and [ASMR portrait](verification/phase-7/asmr-portrait.png).

Reproduce the title, preview card and scripted Classic run with `node scripts/capture-launch.mjs`. For the other gameplay sequences, run this against the production preview:

```sh
GROUT_CAPTURE_DIR=test-results/launch GROUT_CAPTURE_AUDIO=1 \
  node scripts/benchmark.mjs brainrot giant wave loader stampede baraat+wave asmr
GROUT_GAMEPLAY_DIR=test-results/launch node scripts/capture-launch.mjs
```

## Production performance

Chromium 159 on Intel UHD TGL GT2 via ANGLE/Vulkan. FPS and percentiles use five-second windows after setup. Extended Sandbox spent 25 seconds recording before the window. Timing is local instrumentation. Desktop used 1280 × 720. Touch used 390 × 844 emulation on the same laptop.

| Scenario | Average FPS | p95 / max frame time |
|---|---:|---:|
| Phase 6 Classic, 15 Expert rivals | 59.6 | 16.8 / 33.4 ms |
| Phase 7 Classic, recording off | 59.0 | 16.7 / 33.4 ms |
| Phase 7 Classic, Lightweight with audio | 57.4 | 16.8 / 49.9 ms |
| Brainrot, recording | 59.0 | 16.8 / 33.4 ms |
| Sandbox, destruction and recording | 54.0 | 33.3 / 83.3 ms |
| Sandbox, extended recording | 58.4 | 16.8 / 33.4 ms |
| ASMR, recording | 52.8 | 33.4 / 83.3 ms |
| ASMR, low graphics, emulated touch recording | 57.8 | 16.8 / 33.4 ms |
| Buffalo stampede, recording | 57.0 | 16.8 / 50.0 ms |
| Wedding and wave, recording | 53.3 | 33.3 / 50.0 ms |

Initial transfer through Play was 603,199 bytes versus the Phase 6 reference of 597,233. Three start/stop cycles and one saved gallery playback moved collected JavaScript heap from 10.7 to 12.1 MB, including the newly loaded UI and clip metadata. Recording and editing code loads only after interaction. Lightweight capture can reduce sampling to 15 FPS after sustained slow frames, and a second threshold ends the take. The 60-second Sandbox cap yielded a 3.89 MB take with 1,396 decoded frames. Consecutive 2.47-second source exports completed in 2.64 seconds for vertical and 3.05 seconds for square, producing 518 kB and 486 kB. GPU encoder memory, sustained thermals and physical mobile performance remain open.

## Static hosting

Build with Node.js 22.12+ or 20.19+ and publish only `dist/`. Set `GROUT_PUBLIC_URL` to the final HTTPS address before building. For a subfolder, build with the corresponding `--base=/grout/` and serve the manifest, assets and worker within that scope. All game links use the same entry path and query parameters. Cache hashed assets immutably and revalidate the shell, worker, manifest and mutable models. Serve JS, `.webmanifest`, GLB, JPEG/PNG and any separately hosted videos with their proper MIME types. The local gallery uses blob URLs permitted by the provided CSP. [Phase 6 deployment guide](PHASE_6.md) · [Netlify Vite hosting](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/) · [Netlify headers](https://docs.netlify.com/manage/routing/headers/)

```sh
npm ci
npm run build
npm run preview -- --port 4179 --strictPort
npm test -- --maxWorkers=1
npx playwright test -c playwright.preview.config.ts
GROUT_SMOKE_CAPTURE=1 node scripts/browser-smoke.mjs chromium firefox webkit
node scripts/benchmark.mjs classic capture-cycles
```

## Verification commands and results

- Typecheck and production build passed. Vitest passed 115 tests with one worker. All 36 production Chromium scenarios passed, including offline install, update recovery, rotation, simulated graphics loss, video decode and repeated reel export.
- The nested HTTPS-metadata build opened under the release CSP at `/grout/`. Chromium verified the worker scope, cached Daily invocation with the network disabled, PNG export and captured-video playback. Manifest and GLB response types were checked on the local static fixture. Firefox and WebKit results are in the capture matrix.
- Simulated native image and video share rejection left working download or copy actions. No live OS share sheet or promotional post was exercised.

## Implementation matrix

| Area | Status | Evidence or remaining work |
|---|---|---|
| Manual and rolling capture, ranking, internal audio | Implemented and verified | Chromium playback and independent decoding. Rolling saves recent independent segments. |
| Gallery, local quota handling, offline playback, export | Implemented and verified | Production Chromium, including discard, rename, simulated quota failure and deletion. |
| Framing and cinematic replay | Partially implemented | Pixel playback, recorded subject tracking and manual framing are available. New replay camera angles, simulation replay and time effects are open. |
| Friend links, local scores and result cards | Implemented and verified | URL validation, seeded replay, self-reported targets, local results and PNG exports. |
| Native file sharing | Implemented but incompletely verified | Browser capability checks, copy/download fallback and simulated rejection. OS delivery is pending. |
| Launch material, static build and offline | Implemented and verified | Scripted media, concepts, playtest guide, Open Graph asset and production regression coverage. |
| Physical devices and voluntary human playtest | Blocked | Physical hardware and independent participants were unavailable. No audience statistics were collected. |
| Analytics collection | Not implemented | Optional aggregate plan only. |

Phase 8 starts from the local commit titled `Prepare Phase 7 launch evidence and verification`. Resolve its SHA with `git log -1 --format=%H --grep='^Prepare Phase 7 launch evidence and verification$'`. Begin with an Android and iPhone capture/share test, then run the voluntary playtest checklist. Original Hindi voiceover work remains deferred.
