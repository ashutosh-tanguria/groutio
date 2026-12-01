# Phase 8 · Release audit

## 8A · Simulation and persistence

Reviewed the fixed-step simulation, session transitions, territory ownership, seeded rival planning, progression, backup validation and Daily UTC rollover. The automated checks use local play, deterministic command traces and browser interaction. Their coverage differs from human play.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P0 | A downgraded build could replace future profile or presentation schemas. Set the profile version to 99 and edit the player name. A malformed presentation could be lost by changing graphics. | Ordinary writes preserve unreadable or incompatible data and surface the persistence failure. The existing confirmed erase or import can replace data. Browser regression tests check raw values and confirm erase. |
| P2 | The cut event stores the victim in team and the attacker in other. Highlights for both directions were reversed, so a successful cut could get the player's paycheck-loss caption. | Corrected attribution and added both directions to the regression. |
| P2 | Restoration signs went blank during the localization work. Enter ASMR and look above the nearby projects. The sprite factory allocated a canvas without lettering. | Addressed in 8B. |

The focused Phase 8A tests passed 39 assertions across powers, restoration, feedback and backups. Added all twelve power expiry/cooldown cases and six ASMR restoration hit targets. Existing regression scenarios exercise all ten event lifecycles, all twelve challenge rules, seeded run clears, three Classic difficulties, territory conservation, safe respawn, Daily rollover and basic progress and capture transitions. Effects have targeted coverage. A full Cartesian test of power, encounter, browser, pause and input combinations remains open.

## 8B · Pacing and presentation

Quick Play keeps the controls tip visible until the first scoring action or the opening ten seconds. The hint then explains the current power offer on keyboard and touch. Existing seeded traces verify that repeated seeds reproduce the schedule while other seeds vary it. Classic and challenge balance stayed at the tested values. No balance defect requiring a rules change was reproduced.

ASMR suppresses announcement text and its dialogue chimes. Restoration effects, audio settings and local achievements still work. Fixed and localized the names above restoration projects, including repainting existing textures when the Hindi font loads. Character spray, recoil and NPC reactions now blend into their poses. Both focused Chromium casually paced and touch ASMR scenarios passed. Scripted runs establish response and feedback. Enjoyment, difficulty perception and reaction timing still need volunteer evidence.
