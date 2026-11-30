# GROUT.IO — Grout Bhar Denge!

**If it exists, grout it.** An original colorful 3D Indian comedy territory game and physics sandbox. Play in a browser, install as a PWA where supported, no mandatory sign-in.

## Status
The Phase 1 practice arena is playable. Claim Grout Nagar against Bunty, repair potholes for grout, and refill at the marked supply pads. See [development progress](docs/PROGRESS.md) for verified features and release scope.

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

Open the local URL printed by Vite and select **Play**. Move with WASD or the arrow keys, aim and hold the left mouse button to spray, dash with Space, and pause with Esc. Holding F sprays in your movement direction when the mouse is outside the arena. On touchscreens, the left stick moves and aims, while the right buttons spray and dash.

Potholes award 7 grout when repaired. Stand on a gold **＋** pad to refill. Territory is scored as a percentage of claimable ground. Pause to zoom, restart, mute, or return to the menu.

```sh
npm run typecheck
npm test
npm run build
npm run preview
npx playwright install chromium
npm run test:e2e
```

The production site builds to `dist/`. Use `npm run assets` to regenerate both original GLBs from [the asset script](scripts/generate-assets.mjs). See [asset provenance](public/assets/LICENSES.md).

## Release boundaries
Desktop and mobile browsers; Classic and Sandbox; locally simulated rivals; no backend-required launch. Online PvP, multiple maps, cross-device progress, global leaderboard, native Android packaging and monetization are future features. Local leaderboard only until a real backend exists.

## Licensing
Use original brand/characters, custom procedural art or correctly licensed assets. Record author, source, license and modifications. Check domain and trademark availability separately before release. No official relationship to Paper.io, Minecraft or Roblox is implied.
