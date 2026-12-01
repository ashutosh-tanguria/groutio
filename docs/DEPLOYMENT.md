# Cloudflare Pages Free deployment

In Workers & Pages, create a **Pages** project using Git integration after release approval. The build serves GROUT.IO at the origin root.

| Setting | Value |
|---|---|
| Plan | Cloudflare Pages Free |
| Production branch | `master` |
| Build system | Version 3 |
| Framework preset | React (Vite) |
| Root directory | Leave blank for the repository root |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Build environment | `NODE_VERSION=22.22.1` |
| Production metadata | Set `GROUT_PUBLIC_URL` to the confirmed public HTTPS origin, with a trailing `/` |

Keep automatic dependency installation enabled. The lockfile and build require npm dev dependencies. `npm run build` runs typecheck before Vite. Leave `GROUT_PUBLIC_URL` unset until the production origin is confirmed. A configured build emits absolute `og:image`, `og:url`, and canonical URLs. [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Build image](https://developers.cloudflare.com/pages/configuration/build-image/)

## Routing and caching

`public/_headers` is copied into `dist`. It revalidates `/`, the manifest, `sw.js` and the GLBs, and caches fingerprinted JS, CSS and WOFF2 immutably. The existing CSP permits same-origin service workers and blob media. Pages redirects `/index.html` to `/`. The worker fetches the shell at its scope root and verifies its digest. Friend and Daily links use the root query string and need no `_redirects` file. Keep custom cache rules and content transformations off for the offline pack so the worker receives the original build bytes. [Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Headers](https://developers.cloudflare.com/pages/configuration/headers/)

## Release checks

Run `npm ci` and `npm run build` from the repository root. Verify each file in `dist` is under 25 MiB. Record the source commit and the `RELEASE` on the first line of `dist/sw.js`. Keep the previous complete `dist` artifact for rollback and use the same origin to preserve saves. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

Serve the build locally with `WRANGLER_SEND_METRICS=false npx wrangler@4.169.1 pages dev dist --ip 127.0.0.1 --port 4181` to test Pages routing and headers. [Local Pages development](https://developers.cloudflare.com/pages/functions/local-development/)

After an authorized deployment, check HTTPS response headers and MIME types, title screen and both GLBs, a fresh friend or Daily link, PWA installation and offline reload, and a recording export. Confirm the Open Graph preview with the final URL. For upgrades, confirm the Settings update prompt and an existing save after activation. See the [release candidate guide](RELEASE_CANDIDATE.md) for the device checklist.
