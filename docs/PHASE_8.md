# Phase 8 · Release audit

## 8A · Simulation and persistence

Reviewed the fixed-step simulation, session transitions, territory ownership, seeded rival planning, progression, backup validation and Daily UTC rollover. The automated checks use local play, deterministic command traces and browser interaction. Their coverage differs from human play.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P0 | A downgraded build could replace future profile or presentation schemas. Set the profile version to 99 and edit the player name. A malformed presentation could be lost by changing graphics. | Ordinary writes preserve unreadable or incompatible data and surface the persistence failure. The existing confirmed erase or import can replace data. Browser regression tests check raw values and confirm erase. |
| P2 | The cut event stores the victim in team and the attacker in other. Highlights for both directions were reversed, so a successful cut could get the player's paycheck-loss caption. | Corrected attribution and added both directions to the regression. |
| P2 | Restoration signs went blank during the localization work. Enter ASMR and look above the nearby projects. The sprite factory allocated a canvas without lettering. | Addressed in 8B. |

The focused Phase 8A tests passed 39 assertions across powers, restoration, feedback and backups. Added all twelve power expiry/cooldown cases and six ASMR restoration hit targets. Existing regression scenarios exercise all ten event lifecycles, all twelve challenge rules, seeded run clears, three Classic difficulties, territory conservation, safe respawn, Daily rollover and basic progress and capture transitions. Effects have targeted coverage. A full Cartesian test of power, encounter, browser, pause and input combinations remains open.
