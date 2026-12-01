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
