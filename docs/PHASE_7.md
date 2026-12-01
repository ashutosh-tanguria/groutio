# Phase 7 · The Viral Update

## Game capture

Capture is off until the player selects **Start recording**. The renderer provides the finished game canvas immediately after drawing. A second canvas samples it into a fixed, capped resolution and fits any orientation changes inside the original frame. The HUD and browser chrome are outside the recorded canvas.

One MediaRecorder negotiates a supported MP4 or WebM container. Manual takes stop at 60 seconds and any take is capped at 48 MiB. Rolling mode rotates through independently playable 10, 15 or 30-second segments. It holds one completed segment and one in-flight take. Saving finalizes the current take if it has at least two seconds, otherwise it uses the previous completed segment when present. There can be a short gap while the encoder finalizes. Pause, focus loss, backgrounding, match finish, restart and graphics loss finalize the current take. Start again after resuming. Disposal cancels any active take and stops capture tracks. Repeated slow frames lower rolling quality or stop capture.

Opt-in audio taps the existing master gain into a Web Audio stream destination. The speaker route and volume controls retain their existing behavior, and music, effects, ambience and synthesized dialogue share the tap. Future voiceover can use the same master bus. Capture requests neither microphone nor screen permissions. Audio unavailability falls back to an explicitly labeled silent take.

## Highlight events

The session ranks up to 12 real events, retaining match and event IDs, simulation time, player position, camera view, actor and event data, score, caption and framing suggestion. Related destruction is grouped within five seconds. Typed events share a cooldown, and notifications are spaced at least eight seconds apart. Highlight suggestions can be disabled in Presentation settings. ASMR records restoration metadata without a notification during play.

## Capture verification

| Capability | Chromium desktop | Firefox and WebKit |
|---|---|---|
| Manual with internal audio | Played VP8 + Opus WebM, decoded non-silent game audio | Pending capture check |
| Silent rolling segment | Independently playable MP4 | Pending capture check |
| Fallback | Runtime encoder checks, unsupported browsers retain gameplay and suggestions | Runtime-dependent |
| Native sharing and physical mobile | Pending physical-device checks | Pending physical-device checks |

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
