# Localization · Phase 7.5

The title screen, settings and pause menu offer English, Hindi and Hinglish. On first launch the browser's ordered language preferences pick the first supported language, with English as fallback. The document language and runtime title follow the selection. Settings and backups store the interface and independent subtitle choice. Voice-pack preference is reserved for optional assets. Synthesized cues continue through the existing mixer.

`src/i18n/messages.ts` holds source keys and both translations, with English adaptations for selected jokes and cultural labels. Compose dynamic strings using interpolation and preserve source keys for simulation descriptors. Unit tests check the interpolation fields and content tables. User-written player names and invitation captions are carried as text. Share links keep versioned mode and seed fields independent of language. The static social preview uses international metadata and original art.

The session dispatches stable gameplay event kinds with actor, power, encounter and restoration IDs. Its subtitle gate controls repetition and priority. Future voice packs can resolve clips and variations against these IDs and reuse that gate and the audio mix. English and Hindi campaign copy retain Grout Nagar, Mistri, Thekedaar, chai and the baraat. Painted street signs remain part of the original setting.

Vite fingerprints the bundled, OFL-licensed Noto Sans Devanagari WOFF2. Hindi layouts request it as needed. The service worker includes the font and locale data in its verified offline pack. Result PNG export waits for the font, and reel export draws full text runs after loading the font so the browser shapes Devanagari. Audio is the synthesized game mix.

## Verification

- Phase 7.5 production build and 117 unit tests passed before the fingerprint and fallback follow-up. Three Chromium browser runs switched locale, reloaded offline and produced a portrait card and reel. The follow-up also exercises browser language selection and independent subtitles.
- Independently decoded VP8/Opus output for English, Hindi and Hinglish at 540 × 960. The samples contained 47, 68 and 50 video frames. The last frame timestamps were 3.04, 3.49 and 3.45 seconds. Inspected the caption frames, all three cards, and the main menu, settings, challenges, wardrobe, gameplay, results, gallery and editor in each locale. [Visual evidence](verification/phase-8/localization.jpg)
- Native-speaker playtesting and physical device coverage remain pending. OS-controlled strings use the platform's language.
