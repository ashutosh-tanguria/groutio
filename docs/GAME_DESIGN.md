# Game design — GROUT.IO

## Player fantasy
A tiny Indian mistri discovers grout can fix almost anything and becomes the most powerful contractor in the neighborhood. Everything is stylized, toy-like and comical. The game is approachable rather than realistic. Default perspective is tilted orthographic or perspective-isometric with smooth follow; sandbox supports a separate orbit/third-person camera.

## Classic mode
A 180-second default match (configurable up to 300 seconds). Each crew starts on a small patch of its own turf with a brief shield, basic tool and full supply. AI rivals begin on separated spawn points. Moving off your turf automatically lays a grout trail while supplies last. Spraying from your color claims adjacent turf. Filling nearby holes awards repair points and supplies. Closing a connected loop from owned territory can claim enclosed neutral or opposing cells, while exposed trails are vulnerable to rivals. Direct spraying can reclaim a small number of cells at a supply cost. Clearly show trail state, contested ownership, protection and repairs. Reward skill, not passive waiting. Use seeded map generation or a designed arena with deterministic spawn points. No real-money purchases.

Territory percentage is the primary result. Ties break by repair count, then by earlier achievement of score, with stable fallback. Repairs, loop captures and trail cuts award XP. Repairs and pickups refill grout. Percentage uses a fixed claimable-cell denominator; decoration, protected areas and walls are excluded. Capture rules must be consistent across human and bots. Death/knockout is cartoon: respawn after a brief delay, lose exposed trail and some supply; existing territory stays. Spawn protection prevents instant repeated knockouts. End match exactly once, show recap and retry. Tune parameters after playtesting.

## Sandbox
The Grout Nagar workshop offers untimed exploration with optional locals and a rival foreman who shoves on a cooldown. Wall sections take two hits and grout restores their strength. Place walls, ramps, raised decks and bridges over the drain. Spawn, knock around and remove crates or barrels. Finite grout uses the street refill pads. Undo covers placement, spawning and removal. Confirm a full reset from pause. Isometric and third-person follow keep the tools in reach. Free camera pans independently. Settings adjust gravity, supply and visitors during the session.

## Input
Desktop WASD/arrows, mouse aim (ray-to-ground), primary spray, Space dodge/jump depending mode, 1–3 mapped powers, Esc pause, optional remappable keys. Touch twin-stick or move stick plus drag aim, large spray and ability buttons, safe-area layout. Default auto-aim assist optional. Prevent stuck controls on blur/pointercancel; do not intercept inputs when menus active. No external game controller required. Pause local simulation on explicit pause/visibility change. Use click-to-start for audio.

## Economy and progression
Grout supply is finite in Classic. Collect bags, repair holes, or return to refill station. HUD displays resource cost. XP unlocks tool tiers during a match: Chhotu Mistri → Local Mistri → Thekedaar → Grout Don → Grout Emperor. Size, range, capacity and animation evolve but cap power to preserve counterplay. Persistent cosmetic unlocks separate from match power; no pay-to-win. Values in a data file, not hardcoded throughout engine.

## Chaos and powers
Award Chaos for risky loop closures, combos, repairs, trail cuts and skillful movement. At full meter, offer three powers the player can use in the current ruleset. Phase 4A starts with Groutzilla, Grout Tsunami and JCB Rampage. Telegraph the affected area, cap cells or actions, and protect spawn exits. Define activation, expiry, cooldown and counterplay for each power. Power effects cannot generate enough Chaos to sustain a loop. Keep a clear comeback path for trailing crews.

Phase 4B adds Rocket Mistri, Bhains Express, Reverse Grout, Grout Black Hole, Grout Clone, Grout Magnet, Super Trowel, Monsoon and Nano Grout.

## AI
Attacker, Builder, Expander, Supplier, Interceptor, Daredevil, Apprentice and Foreman profiles balance trail cuts, defense, repair, refills and expansion. Rookie reacts more slowly and takes shorter excursions. Standard and Expert can intercept trails, seek safer return paths and react to contested turf. A solo Expert round pits the player against the Foreman. Difficulty keeps the same movement, supply and tool rules. Respawns prefer safer owned cells. Rookie and closely repeated bot knockouts grant a longer visible player shield.

## World and interactions
One map: Grout Nagar, compact readable Indian neighborhood with chai stall, pastel houses, rooftops, potholes, auto rickshaw, parked vehicles, signboards, trees, construction yard and small park. Buildings use reusable modular blocks; destroy bounded chunks with pooled debris, then repair via grout. Interactions have clear highlights. Noncompetitive NPCs may react comically but are not essential for territory rules. Avoid culturally derogatory caricatures. Future maps: Shaadi Nagar, college district, GPU-themed fictional district, moon. Classic event rotation includes Golden Pothole repairs, JCB Ki Khudai crowds, Bhains Stampede, supply rainfall, Traffic Jam, Earthquake, wedding processions, Mistri Mafia, Angry Thekedaar and Final-Minute Madness. Warnings precede activity. Sandbox can trigger any event and spawn the loader or buffalo.

## Art direction
Premium toy diorama: warm cream, coral, teal, sky blue, leaf green, deep navy outlines/text. Distinct saturated player colors with patterns or outlines for color vision accessibility. Original character with oversized hard hat, square torso, chunky hands, work boots, grout backpack and expressive face. Modular accessories and readable team color. Rounded bevels on focal objects, blocky environment, gentle AO and soft shadows, not excessive bloom. UI playful chunky sans, thick borders, tactile buttons, restrained animation, no glassmorphism or dashboard clutter. Use custom or licensed font with local fallback. No copying exact commercial game UI.

## UI states
Boot/load with progress and recovery; main menu with animated live diorama and prominent Play, Sandbox, Skins, Settings, local records; mode select if needed; tutorial micro-overlay; match HUD; pause; results; cosmetics; error; offline-ready notice. HUD: ownership %, timer, compact bot leaderboard, supply, powers/cooldowns, optional minimap, name above player. On touch use reachable thumb zones, scalable controls and safe-area padding. Provide sound sliders, quality tiers, reduced motion, shake toggle, camera sensitivity and key hints. All buttons keyboard focusable; dialogs trap/restore focus. Respect prefers-reduced-motion. Show only features that work.

## Audio and shareability
Original or licensed short Hinglish lines e.g. “Arre bhai, grout bhar denge!”, “Thekedaar aa gaya!”, “Pothole? Kahan pothole?”; spray loop, pickup, capture, impact, victory, UI clicks. Avoid copying viral recordings. Use sound rate limits, separate music/SFX/voice volume and mute. Results show score, title, duration, repairs and funny stats. Local share image/text and optional 9:16 clip recording using canvas/MediaRecorder where supported; no uploads without consent. A replay clip is a nice-to-have gated by capability, not a reason to delay a working launch. No guarantee of virality.

## Checkpoint roadmap

- **3A–3B** Sandbox physics and construction, then Classic personalities, difficulty and seeded balance.
- **4A** Chaos Meter and the first three powers. **4B** Seeded, telegraphed events and selected powers or vehicle interactions. Start with Golden Pothole or grout rainfall, then test traffic jams, buffalo stampedes and wedding processions. Reserve boss arrivals and final-minute chaos for rulesets that keep outcomes fair.
- **4C** Start with a finite-resource repair puzzle, a timed loop and a workshop parkour course. Reuse the same challenge framework for survival, boss, defense and chain-reaction objectives. Save best scores, completions, achievements, ranks, match records and cosmetic unlocks locally. Rotate a seeded daily challenge without streak incentives.
- **5** Polish movement, spray, expressions, impact, capture and results feedback. Keep animation and Hinglish lines readable amid busy matches, with reduced-motion support.
- **6** Profile physical mobile devices and add graphics controls, install and offline support.
- **7** Share branded result cards with match statistics. Gate optional 15-second, 9:16 highlights on recording support and performance. Mark last-second wins, big captures, chain reactions, rare power combos, boss defeats and funny failures as candidates.
