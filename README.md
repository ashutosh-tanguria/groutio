# GROUT.IO — Grout Bhar Denge!

**If it exists, grout it.** An original colorful 3D Indian comedy territory game and physics sandbox. Play in a browser without signing in.

## Status
Classic and Sandbox are playable in Grout Nagar. Close loops and cut rival trails against up to 15 bots, or build and break structures in the untimed workshop. Practice keeps the original one-bot spray-and-repair rules. See [development progress](docs/PROGRESS.md) for verification and release scope.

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

Open the local URL printed by Vite and select **Play Classic**. Choose a 30-second, 90-second, 3-minute or 5-minute round and 1, 3, 5, 9 or 15 rivals. Rookie, Standard and Expert change how rivals plan and react. Choose one Expert rival to face the Foreman. Move with WASD or the arrow keys, aim and hold the left mouse button to spray, dash with Space, and pause with Esc. Holding F sprays in your movement direction when the mouse is outside the arena. On touchscreens, the left stick moves and aims, while the right buttons spray and dash.

Leave your color to lay a trail, then loop back to bank the enclosed turf. Cross or spray an opponent’s exposed trail to cut it. When a rival contests your land, walk over the contested tile to clear the pressure. Spray from owned turf to reclaim nearby cells, repair potholes for grout and XP, and dash through striped barricades to clear a route. Gold **＋** pads refill grout, and supply bags give an instant top-up. The crew with the most turf when time runs out wins. Pause to zoom, mute, restart, or return to the menu.

Open **Sandbox** to build and explore without a clock. Select a tool, then click or tap a cell, press **F**, or use the touch action. Hold Grout to rebuild. Rotate ramps and bridges with **R** and undo placements or removals with **Z**. Rotate a bridge across the drain, or pair a ramp with a platform to walk onto the deck. Pause to change gravity, grout limits, or visitors, or to reset the workshop. In Free Camera, movement pans the view.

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
