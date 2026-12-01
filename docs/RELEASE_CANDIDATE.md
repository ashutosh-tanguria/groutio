# GROUT.IO · Phase 8 release candidate

Build from the Phase 8D local commit named `Verify and document the Phase 8 release candidate`. The package version is 0.1.0. The root production pack verified here is `04dbd1c74f8e5133cdc6`. Record the Git SHA and generated worker's `RELEASE` identifier with the build artifact.

```sh
git log -1 --format=%H --grep='^Verify and document the Phase 8 release candidate$'
npm ci
npm run build
npm run preview -- --port 4179 --strictPort
npm test -- --maxWorkers=1 --testTimeout=20000
npx playwright test -c playwright.preview.config.ts
npm audit
```

Use Node.js 20.19+ in the 20 line, or 22.12+ and Chromium installed with `npx playwright install chromium`. For interactive development use `npm run dev`. Publish atomic snapshots of `dist/` over HTTPS after owner approval. Set `GROUT_PUBLIC_URL` to the final public URL. For a nested mount pass `npm run build -- --base=/grout/`, scope the static headers and worker to that path, and serve its manifest and asset types. Keep hashed JS, CSS and WOFF2 immutable. Revalidate the shell, worker, manifest and GLB. Keep a copy of the entire prior build. For rollback restore that artifact atomically, confirm its worker scope and test browser update from the menu. Keep the same origin so saves remain accessible. [Static hosting and response headers](PHASE_6.md)

## Release notes and assets

This update brings English, Hindi and Hinglish, independent subtitles, localized cards and reels, clearer Brainrot onboarding, calmer ASMR feedback, safer local save handling and tighter offline and recorder cleanup. The asset inventory covers original characters, models, signs, scenery, UI artwork, PWA icons and synthesized audio. Bricolage Grotesque and Noto Sans Devanagari ship with their OFL notices. [Asset inventory and provenance](../public/assets/LICENSES.md)

## Privacy draft

GROUT.IO runs locally in your browser. The game stores preferences, progress and records on the device. Saved video clips and their metadata stay in this browser's IndexedDB. Recording begins when you start it and captures the game canvas, with game audio only if selected. The game does not request the camera, microphone, contacts or location, and has no analytics or account system. Sharing and downloads are player actions. A friend link may include the setup, a self-reported target and an optional name or caption. A static hosting provider may receive normal request information, including the requested URL. You can remove clips from the gallery, clear progress in Settings, or delete all game data using the browser's site data controls. The owner should add contact details and confirm provider logging before publishing.

## Troubleshooting and limits

- For slow rendering use Low graphics. If graphics recovery fails, restart at Low or verify hardware acceleration and WebGL 2 support. Wait for the offline indicator before disconnecting. If files are missing, reconnect and select Retry offline files.
- Export a save from Settings before changing browsers or clearing site data. Clip downloads are separate. If the browser blocks storage, progress remains in memory for that session. Keep the original browser storage for newer or unreadable saves and use a version that can read it.
- Use Copy link or file download where native sharing is unavailable. Depending on browser support, clips export as MP4 or WebM. Recording-ineligible engines can still show highlight suggestions. Alternate cameras, time effects and simulation replay are deferred.
- End-user device checks remain pending for budget, mid-range and high-end Android, iPhone, Instagram's embedded browser, Android PWA and iOS web app. The integrated-GPU Linux laptop has automated desktop evidence. Manual installation, offline icon launch, OS handoff, battery and sustained thermals are pending for the full device matrix. Follow the existing per-device steps, and on each device keep a real ASMR clip with game audio, try Reel Creator, download, and verify the destination app opens the exported file. [Physical device checklist](PHASE_6.md)

## Volunteer playtesting

Recruit 15–30 volunteers when available, including English and Hindi readers, social-video users and competitive and relaxed players. Ask consent for observations. Give them the game link and let them choose the first mode. Log time to first action, unaided control use, first session completion, amusement, idle or confusing moments and any voluntary replay. Ask which mode they preferred, whether touch felt comfortable and whether they would share it. Keep feedback and observed actions separate. Volunteer sessions and audience measurements are pending. [Detailed guide](LAUNCH_CONTENT.md)
