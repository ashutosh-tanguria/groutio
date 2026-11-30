# Game design — GROUT.IO

## Player fantasy
A tiny Indian mistri discovers grout can fix almost anything and becomes the most powerful contractor in the neighborhood. Everything is stylized, toy-like and comical. The game is approachable rather than realistic. Default perspective is tilted orthographic or perspective-isometric with smooth follow; sandbox supports a separate orbit/third-person camera.

## Classic mode
A 180-second default match (configurable up to 300 seconds). Each crew starts on a small patch of its own turf with a brief shield, basic tool and full supply. AI rivals begin on separated spawn points. Moving off your turf automatically lays a grout trail while supplies last. Spraying from your color claims adjacent turf. Filling nearby holes awards repair points and supplies. Closing a connected loop from owned territory can claim enclosed neutral or opposing cells, while exposed trails are vulnerable to rivals. Direct spraying can reclaim a small number of cells at a supply cost. Clearly show trail state, contested ownership, protection and repairs. Reward skill, not passive waiting. Use seeded map generation or a designed arena with deterministic spawn points. No real-money purchases.

Territory percentage is the primary result. Ties break by repair count, then by earlier achievement of score, with stable fallback. Repairs, loop captures and trail cuts award XP. Repairs and pickups refill grout. Percentage uses a fixed claimable-cell denominator; decoration, protected areas and walls are excluded. Capture rules must be consistent across human and bots. Death/knockout is cartoon: respawn after a brief delay, lose exposed trail and some supply; existing territory stays. Spawn protection prevents instant repeated knockouts. End match exactly once, show recap and retry. Tune parameters after playtesting.

## Sandbox
The Grout Nagar workshop offers untimed exploration with optional locals and a rival foreman who shoves on a cooldown. Wall sections take two hits and grout restores their strength. Place walls, ramps, raised decks and bridges over the drain. Spawn, knock around and remove crates or barrels. Finite grout uses the street refill pads. Undo covers placement, spawning and removal. Confirm a full reset from pause. Isometric and third-person follow keep the tools in reach. Free camera pans independently. Settings adjust gravity, supply and visitors during the session.

## Brainrot

Quick Play starts a 90-second workshop session. The player moves faster than in Classic and starts alongside repairable objects and one power offer. Repairs, destruction, prop impacts, transformations, powers and actions during encounters contribute to score. A first action of each kind earns a variety bonus. Per-category caps and per-object, per-cell or per-power keys limit farming. Buffalo collisions push the player and can trigger Aura captions.

The seeded director offers an initial power and follows with fresh choices as cooldowns permit. It picks a single encounter at a time, checks nearby opportunities and remaining time, and uses compatible pairings when the player has an active power. Nearby visitors react to actual transformations, prop impacts and world actions. A finished score can be replayed or shared locally.

## Grout ASMR

Six untimed projects share the workshop movement and spray controls. Layer mint, marigold, rose or indigo strokes on courtyard tiles, a small wall, lane patches and three sculptures or objects. Hold spray to fill visible segments and reveal the completed model. The player can choose another project, hide progress, change camera and audio, or finish and replay at any point.

The restoration registry supplies nine comedic props across Brainrot, Sandbox and ASMR. Timed spray pulses must reach a nearby target. Each site stores stroke colors and completes once per run. Brainrot and ASMR bests persist separately from Classic career progression.

## Input
Desktop WASD/arrows, mouse aim (ray-to-ground), primary spray, Space dodge/jump depending mode, 1–3 mapped powers, Esc pause, optional remappable keys. Touch twin-stick or move stick plus drag aim, large spray and ability buttons, safe-area layout. Default auto-aim assist optional. Prevent stuck controls on blur/pointercancel; do not intercept inputs when menus active. No external game controller required. Pause local simulation on explicit pause/visibility change. Use click-to-start for audio.

## Economy and progression
Grout supply is finite in Classic. Collect bags, repair holes, or return to refill station. HUD displays resource cost. XP unlocks tool tiers during a match: Chhotu Mistri → Local Mistri → Thekedaar → Grout Don → Grout Emperor. Size, range, capacity and animation evolve but cap power to preserve counterplay. Persistent cosmetic unlocks separate from match power; no pay-to-win. Values in a data file, not hardcoded throughout engine.

## Chaos and powers
Classic earns Chaos for trail closures with four or more cells, contested turf taken in a loop, escapes, first-time repairs, event objectives and trail cuts. Behind-the-leader and stronger-opponent bonuses reward comebacks. Combo gain multiplies by up to 1.45. The burst allowance is 35 and refills at five points per second. At 100, choose one of three seeded offers using 1–3 or touch. Active powers and cooldowns stop Chaos gain. Normal trail cut and spawn protection rules still apply.

| Power | Active / cooldown | Rules |
|---|---:|---|
| Groutzilla | 8 / 15 s | Radius .69, 68% movement speed, wider spray and heavy steps break supported pieces. Requires open space. |
| Grout Tsunami | 2.2 / 16 s | .65 s warning, 9-cell reach, 4.2-cell width, at most 23 claims. Protected tiles and actively defended cells resist. |
| JCB Rampage | 10 / 16 s | Accelerates to 7.1 cells/s. Limited steering, Dash brakes and Spray works the bucket. |
| Rocket Mistri | 8 / 14 s | Hold Dash to reach 2.25 cells above ground. Spray below and descend on release. |
| Bhains Express | 8 / 13 s | Mount with inertia, 9.2 cells/s maximum and bounded prop impacts. |
| Reverse Grout | 5 / 15 s | Telegraph for .7 s, neutralize up to 12 tiles within 3.4 cells, restore unclaimed tiles on exit. |
| Grout Black Hole | 7 / 14 s | Fixed 4.8-cell field pulls loose props, debris and eligible supplies. |
| Grout Clone | 8 / 14 s | One local helper, 5-cell search radius, up to nine actions at two supply each. |
| Grout Magnet | 7 / 12 s | 5.5-cell reach, at most four static bags, at least .9 s between bag draws. |
| Super Trowel | 7 / 12 s | Hold Spray to repair within 3.8 cells. Potholes cost two supply before refunds. |
| Monsoon | 6 / 14 s | .8 s warning, 4.4-cell area. Clears uncured pressure and drains exposed opponents. |
| Nano Grout | 10 / 12 s | Radius .18, reduced trail and spray cost, designated narrow gates. Finds a safe position on expiry. |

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

## Challenge and career rules

The challenge registry defines objectives, timers, early completion, failure rules, kits and rewards. 99% Grouted fences in a block with roughly two-thirds owned. One Drop starts with seven grout and disables refill pads. Mistri vs 15 requires a top-eight finish. Floor Is Grout rises to .55 cells. Protect the Chai gives the cart 100 integrity and repairable buffalo damage. Grout Parkour requires crossing a built bridge and reaching a raised flag. One Minute Madness scores ordinary captures, repairs and Chaos. The boss fight grants the player 100 integrity and an eight-health contractor. Grout Prison requires breaking out. Zero Damage requires six repairs and no destroyed structures. Infinite Survival introduces increasingly costly hazards and can be banked after 45 seconds. Ultimate Jugaad uses a barrel, a goal pad and the black hole.

Local career XP earns ten ranks and twelve wardrobe variants. Cosmetics change materials and attachments while team colors, collision and tools still follow match rules. Challenge records prefer clears, then score, then time. Secrets are interactive discoveries in Sandbox. Match rewards, challenge clears and achievements are separate from temporary tool tiers. Players can erase career data from Settings.

## Checkpoint roadmap

- **4A–4C** Chaos, twelve powers, ten events, challenges, daily, career records, wardrobe and PNG sharing shipped in the local Phase 4 checkpoints. See [verification](PHASE_4.md) for scope.
- **5** Playtest powers and challenges with people, then tune movement, spray, encounter pacing, expressions, camera and sound.
- **6** Profile physical mobile devices and other browsers, then add graphics controls, installability and offline support.
- **7** Use gameplay highlight events to prototype a short rolling buffer with recording capability and memory checks.
