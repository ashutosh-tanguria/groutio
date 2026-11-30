# Permanent coding agent instructions — GROUT.IO

Read this file on every session. Then read docs/PROGRESS.md and only the relevant parts of README.md, docs/GAME_DESIGN.md and docs/TECHNICAL_SPEC.md. MASTER_PROMPT.md is the overall commissioning brief. The user may override these instructions explicitly; update the docs if a decision changes.

- Product: GROUT.IO — Grout Bhar Denge! Original Indian meme-themed 3D browser/PWA game. Paper.io territory simplicity, blocky destructible world, funny stylized characters. Never imitate protected assets or exact interfaces.
- First release: one polished neighborhood, Classic against AI (15 target, configurable), Sandbox, repair/paint/territory, supply/progression, 10 balanced powers, desktop/touch, local progress, audio/settings, PWA. Real multiplayer and multiple maps are later.
- Stack: TypeScript, Vite, Three.js, React HUD/menus, Rapier selectively, Zustand if useful, Vitest, Playwright. Use a single authoritative simulation, decoupled from render and UI. No mandatory server or API keys.
- Build working systems, not decorative shells. Maintain strict typing and predictable simulation; seed randomness in tests. Prefer small modules. No secrets or unnecessary telemetry. Respect asset licenses.
- Read existing code before changing it. Do not reset working features, mass-format unrelated files, add dependencies without a reason, or rewrite architecture unless justified. Keep local changes intact. Never push or publish without authorization.
- Run relevant tests, typecheck and build after changes; add regression tests for bugs. Browser visuals must be inspected when tooling permits. Do not claim checks that were not run. Distinguish tests, manual evidence and targets.
- Keep each task scoped to one checkpoint. Avoid excessive reasoning/output, unnecessary repository scans, duplicated documentation or full logs. Report concise evidence, blockers, files and next step.
- At every checkpoint update docs/PROGRESS.md with completed items, test commands/outcomes, known limitations, important decisions and precise next task. Never mark an unverified feature done.
