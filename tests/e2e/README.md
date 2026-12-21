# Headless browser regression scripts

Run against a dev server (`npx ng serve --port 4300`, dev mode exposes `window.__desk`). They need `playwright-core` and `axe-core`
(not project dependencies; point `lib.mjs` at wherever they are installed) and a Chromium started headless with real-GPU ANGLE flags
(see `GPU_ARGS` in `lib.mjs`). Run as `DISPLAY= node verify.mjs flow`, `p12.mjs zoom|pinch|i18n`, `z13.mjs` (zoom/drag/clamp),
`h13.mjs` (Home), `l13.mjs` (locale transition), `phone.mjs`, `perf2.mjs`. Never run them against another project's server.
