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
