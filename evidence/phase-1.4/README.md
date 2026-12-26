# Phase 1.4 evidence

`before/` and `after/` hold headless captures (Chromium, real Intel Iris Xe GPU through ANGLE). Same names = same viewport and view.
Phone and tablet captures are viewport emulation, not physical devices. Only Chromium was run.

Repeat: `node tests/e2e/shots14.mjs <dir>`, `node tests/e2e/v14.mjs [device|menu|zoom|loader|content|a11y]`, `node tests/e2e/contrast14.mjs [en|fa]`.

## Measured (1440x900, dpr 1)

| | before | after |
| --- | --- | --- |
| Opening view: draw calls / triangles | 127 / 42,069 | 137 / 86,305 |
| Geometries / textures / programs | 116 / 27 / 23 | 126 / 28 / 24 |
| Idle frame, median / p95 | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Camera flight frame, p95 (two runs) | 50 / 50 ms | 33.4 / 33.4 ms |

Triangles include the shadow pass. The increase pays for smooth silhouettes and the phone stand.

## Content sources

Text comes from the owner's English and Persian CVs.
The portrait is a 400 px crop at native resolution of the supplied 640 px photo, so it softens at high zoom.
