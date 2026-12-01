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

## 8C · Security, privacy and reliability

Reviewed the session, recorder and audio mixer, media gallery transactions, canvas captions, navigation query parsing, service worker trust boundary, backup import, dependencies and production headers. No credential literals, arbitrary HTML assignment, analytics, permission requests for personal sensors, clip upload or third-party fetch was found in game code. React renders invitation strings as text. MediaRecorder starts by player action and uses the game canvas and optional internal audio destination. Gallery quotas are enforced in one IndexedDB write transaction. Save imports have byte, envelope, version and field checks and a replacement confirmation. Local media persists separately and has a delete action. The dependency audit returned zero advisories for the lockfile on December 1, 2026.

| Severity | Finding and reproduction | Disposition |
| --- | --- | --- |
| P2 | A staged update could deliver a larger asset than declared. The worker buffered the entire body before failing the digest. | Verification now stops reading above the release manifest's decoded size. The browser test serves an oversized replacement, checks that the installed pack stays usable offline and then activates a valid update. |
| P2 | An old tab could lose access to a lazy hashed CSS or font resource after another tab updated the worker. The previous-pack fallback covered JavaScript only. | The same exact-path fallback now recognizes CSS and WOFF2. Changed filenames still require a matching cached entry. |
| P2 | A pending video play promise could schedule the first reel frame after cancellation. | The rendering callback checks the export abort signal. The encoder, tracks, URL and video still clean up through the exporter. |

The audit covers local code, lockfile and controlled browser runs. Hosting headers need verification on the eventual public origin. The supplied policy restricts resources and permissions and was applied to the local nested fixture.
