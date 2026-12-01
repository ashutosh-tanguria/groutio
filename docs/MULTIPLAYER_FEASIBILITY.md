# Multiplayer feasibility · Owner decision

The browser currently owns the entire match. `Simulation` in `src/game/core/simulation.ts` drives a fixed 60 Hz clock. Territory, timers, scoring, seeded rival decisions and seeded power and encounter selection can be reproduced given the same rules, seed and tick-indexed commands. Floating-point motion, collision ordering, frame-derived input and differing browser schedules still require cross-runtime validation. Rendering, audio, progression, recordings and share targets are client-side. Shared seeds reproduce setups. Shared scores are self-reported.

| System | Online requirement |
| --- | --- |
| Match and territory | Server validates commands and owns ticks, captures, trail cuts, spawn protection, supply, scores and results. Send sequenced cell deltas and occasional full snapshots. Check tick and rules version on every reconnect. |
| Powers and encounters | Replicate offers, activation and expiry ticks, targets, affected-cell deltas and encounter phases. Server seeds random choices. Clients can predict effect presentation. |
| Vehicles and physics | Server owns placement, mount/exit, movement, collisions, destruction and temporary objects. Reuse the current bounded kinematic proxies on the server. Keep particles and cosmetic debris client-side. Browser and server equivalence needs replay tests. |
| Inputs and feedback | Clients can predict local movement and interpolate remote actors. Replay pending inputs after correction. Keep territory rewards, contact results and scorable effects server-confirmed. |
| Reconnect and fairness | Use expiring room and reconnection credentials. Resume from a snapshot and current tick. Bound inputs by rate and tick window, and validate speed, cooldown, positions and allowed actions. Treat all client data and claimed results as untrusted. |
| Hosting | Regional realtime match processes, TLS, room lifecycle, uptime and monitoring. Cost depends mainly on concurrent rooms, tick rate, bandwidth per client, regions, logs and abuse mitigation. Load-test representative matches before budgeting. |

The current architecture is a useful starting point. The simulation is decoupled from React and Three.js and already uses bounded maps and event state. Start with invite-only Classic on the current map, a low player cap, no global ladder, and one region. Keep independent local saves, Sandbox, ASMR and offline play. Matchmaking, shared Sandbox edits and server-recorded replays increase complexity significantly.

| Release choice | Upside | Cost and risk |
| --- | --- | --- |
| A · Launch single-player first | Uses the existing static release and reveals whether players enjoy and share the game. Provides real input on bot balance and mobile. | Multiplayer arrives later. Local audience or scores cannot establish online concurrency or fairness. |
| B · Develop online before public launch | Friends can play together on day one and test multiplayer directly. | Adds substantial architecture, testing, operations and abuse handling before learning which features retain an audience. Latency and concurrency QA become release dependencies. |

A is the lower-risk starting point while physical-device behavior and human playtesting are still unverified.
