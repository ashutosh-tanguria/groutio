# GROUT.IO — Grout Bhar Denge!

**If it exists, grout it.** An original colorful 3D Indian comedy territory game and physics sandbox. Play in a browser without signing in.

## Status
Brainrot, Grout ASMR, Classic, Sandbox, Practice, twelve Challenges and a rotating Daily Challenge are playable in Grout Nagar. Classic supports up to fifteen rivals, twelve powers and ten dynamic world events. Records, wardrobe unlocks and settings save on this browser. Results can be downloaded as branded PNGs. Supported browsers can record gameplay, keep clips in a local gallery and export vertical reels. The interface and subtitles support English, Hindi and Hinglish. See [development progress](docs/PROGRESS.md), [localization](docs/LOCALIZATION.md) and the [Phase 8 release candidate](docs/RELEASE_CANDIDATE.md).

## Product
Players control a blocky mistri with a grout tool. Gather supplies, fill potholes, claim colored land, upgrade and cause cartoon chaos. Classic is a 3–5 minute timed match with AI competitors; Sandbox offers unrestricted experimentation. Original Hinglish comedy and quick replayable sessions make it suitable for short gameplay clips. Gameplay must remain entertaining after the meme trend fades.

## Files and use
- `AGENTS.md`: persistent instructions loaded by Codex from the repository root.
- `MASTER_PROMPT.md`: complete commission; paste once or instruct agent to read it.
- `docs/GAME_DESIGN.md`: gameplay, art, UX, audio and release scope.
- `docs/TECHNICAL_SPEC.md`: architecture, algorithms, testing and budgets.
- `docs/PROGRESS.md`: living handoff, checkpoints and truthful verification.
- `SESSION_PROMPTS.md`: short prompts for implementation and model/effort selection.

## Run and play

Use Node.js 20.19+ on the 20.x line or 22.12+. A browser with WebGL 2 is required.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. **Play Brainrot** starts a 90-second session with one available power. Spray a broken object to transform it, dash through workshop pieces, and interact with encounters to score. **Grout ASMR** opens six untimed restoration projects. Aim and hold Spray, F or the mouse button. Choose a grout color, hide progress, or finish and export your work at any time.

Select **Play Classic** for territory competition. Expand **Classic settings** to change the round and rivals. Choose a 30-second, 90-second, 3-minute or 5-minute round and 1, 3, 5, 9 or 15 rivals. Rookie, Standard and Expert change how rivals plan and react. Choose one Expert rival to face the Foreman. Move with WASD or the arrow keys, aim and hold the left mouse button to spray, dash with Space, and pause with Esc. Holding F sprays in your movement direction when the mouse is outside the arena. On touchscreens, the left stick moves and aims, while the right buttons spray and dash.

Leave your color to lay a trail, then loop back to bank the enclosed turf. Cross or spray an opponent’s exposed trail to cut it. When a rival contests your land, walk over the contested tile to clear the pressure. Spray from owned turf to reclaim nearby cells, repair potholes for grout and XP, and dash through striped barricades to clear a route. Gold **＋** pads refill grout, and supply bags give an instant top-up. The crew with the most turf when time runs out wins. Pause to zoom, mute, restart, or return to the menu.

Skillful closures, repairs and trail cuts charge Chaos. At 100%, press **1–3** or select a power on screen. Dash brakes a mount. Hold Space or the touch Dash button to climb with Rocket Mistri. World events and bot power use enter Classic rounds of 90 seconds or longer.

Open **Sandbox** to build and explore without a clock. Select a tool, then click or tap a cell, press **F**, or use the touch action. Hold Grout to rebuild. Rotate ramps and bridges with **R** and undo placements or removals with **Z**. Rotate a bridge across the drain, or pair a ramp with a platform to walk onto the deck. Pause to change gravity, grout limits, or visitors, or to reset the workshop. In Free Camera, movement pans the view. Pick powers from the Chaos panel, or open **World events & rides** to trigger encounters, place a ride and mount nearby. Press **E** or tap Inspect when you approach a secret.

**Challenges** gives each course an objective, tools and conditions. **Daily Challenge** rotates at midnight UTC using the same versioned date seed on every client. Use **Wardrobe** to preview and equip cosmetic accessories, **Records** to see progress, or **Settings** to change graphics, sound mix, motion, Aura captions, Classic tips and the name on result cards.

```sh
npm run typecheck
npm test
npm run build
npm run preview -- --port 4179
npx playwright install chromium
npm run test:e2e
npx playwright test -c playwright.preview.config.ts
node scripts/benchmark.mjs
```

The production site builds to `dist/`. Use `npm run assets` to regenerate both original GLBs from [the asset script](scripts/generate-assets.mjs). See [asset provenance](public/assets/LICENSES.md).

## Clips and friend challenges

During a run, open **Recording controls** to start manual or rolling capture. Choose whether to include game audio. Stop to download a clip or open **Clips** from pause or results to save it locally and create a reel. From results, use **Challenge a friend** to copy a setup or share a self-reported target. Recipients choose when to play.

## Release boundaries
Desktop and touch browser controls, locally simulated rivals and local saves. See the Phase 6 verification matrix for device and browser coverage. Online PvP, multiple maps, cross-device progress, global leaderboard, native Android packaging and monetization are future features. Local leaderboard only until a real backend exists.

## Licensing
Use original brand/characters, custom procedural art or correctly licensed assets. Record author, source, license and modifications. Check domain and trademark availability separately before release. No official relationship to Paper.io, Minecraft or Roblox is implied.

## Install and play offline

Open **Settings → Install and offline play**. Wait for **Ready for offline play** before disconnecting. Settings also lets you tune touch controls and back up or restore local progress. See the [Phase 6 guide](docs/PHASE_6.md) for controls, deployment and verification.
