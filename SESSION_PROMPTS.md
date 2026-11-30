# Token-efficient session prompts

Default: GPT-6.2 Sol, Medium, Standard speed. Use Sol High for a clearly difficult subsystem. Escalate to Astra Medium or High only when complexity justifies it. Lower-cost models are suitable for routine documentation and minor changes if available. Do not automatically use Ultra, Extra High or accelerated speed. Actual usage depends on account and task; no fixed savings assumed.

## Start (paste in Codex)
Read AGENTS.md, README.md, MASTER_PROMPT.md and docs/. Implement phase 0 and the smallest playable phase 1 vertical slice only. Inspect existing code first. Run the relevant checks and update docs/PROGRESS.md. Keep the response concise and do not claim untested features.

## Continue (each fresh session)
Read AGENTS.md and docs/PROGRESS.md. Continue the next unchecked checkpoint using only relevant parts of the spec and code. Preserve previous working systems. Implement, test, fix, update progress. Stop at a coherent verified checkpoint.

## UI polish (Sol High if necessary)
Inspect real gameplay screenshots at desktop and mobile sizes. Improve visual hierarchy, animation, readability and responsive controls according to GAME_DESIGN.md without changing proven rules. Fix functional UI and run targeted browser tests. Record before/after evidence when possible.

## GLB assets (Sol Medium/High)
Create original low-poly mistri and modular Indian props via reproducible Blender scripts or suitable licensed assets. Export optimized GLBs with named animation clips, validate loading, scale/pivots, and document sources. If Blender is absent, use coherent procedural fallback and document limitation. No placeholder broken URLs or ripped assets.

## Complex bug (Astra Medium, then High if needed)
Reproduce the specific failure from progress, inspect only related modules and logs, identify root cause, add a minimal regression test, fix and rerun. Do not rewrite unrelated systems. Report proof and remaining limitations.

## Final audit (Astra High if warranted)
Independently compare implemented features against acceptance gates. Verify actual build, tests, browser flows, performance and asset provenance. Fix prioritized issues. Record actual evidence and produce clean source ZIP, without secrets or caches. Do not mislabel unimplemented features as done.
