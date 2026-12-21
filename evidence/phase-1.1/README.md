# Phase 1.1 evidence

All numbers: Chrome (Chromium 1248 build), **headed**, real GPU (Intel Iris Xe via ANGLE/Mesa), Linux, Angular dev server.
Phone runs are **viewport/DPR emulation in desktop Chrome**, not real devices. Safari, Firefox and real phones: **not run**.

* `before/` – Phase 1 renders (desktop wide + close-up, mobile 390x844).
* `after/` – Phase 1.1 renders: desktop wide, mid-flight, Projects close-up, section + drawer, back to desk;
  mug close-ups at two steam moments; mobile 390x844 and 430x932 (initial wide, mid-flight, final, section, drawer,
  back to desk, re-entry); landscape 844x390.

## Performance (same machine, DPR as stated)

| Metric | Phase 1 | Phase 1.1 |
|---|---|---|
| Desktop camera-move frame median / p95 | 16.7 / 16.7 ms | 16.7 / 16.8 ms (one 33 ms frame in some runs) |
| Phone (390x844, DPR3 -> pixelRatio 1.5) median / p95 | 16.7 / 16.8 ms | 16.7 / 16.8 ms (steam on); 16.7 / 19.3 ms (steam off run) |
| Idle frames, desktop desk view, steam on | 0 | **~30 /s** (steam-only, throttled) |
| Idle frames, desktop desk view, steam off | 0 | 0 after a ~3-6 s settle (transient seen right after toggling) |
| Idle frames, any focus view / phone wide at 390 px / reduced motion | 0 | 0 (steam suspended) |
| Draw calls / triangles, desktop desk view | 46 / 8,054 | 75 / 23,997 |
| Draw calls / triangles, phone wide | n/a | 46 / 19,833 |
| Geometries / textures / programs (desktop) | 45 / 8 / 12 | 59 / 21 / 19 |
| JS heap | ~32 MB | ~33 MB |
| Initial bundle (raw / transfer) | 276.5 / 74.6 kB | 278.8 / 75.1 kB |
| Lazy 3D chunk (raw / transfer) | 584.6 / 122.8 kB | 639.6 / 138.0 kB |
| GPU frame (render + `gl.finish`, desktop) | – | 0.15 ms (steam on) / 0.17 ms (off) |

Caveats: GPU is fast, so frame times say little about weak phones; the adaptive-quality tier dropped to "low" during a
long cycling run on desktop. The headed window can receive the real pointer (parallax); runs used an off-screen window.

## Test results

| Suite | Result |
|---|---|
| Unit tests (Vitest, 5 files) | 29 passed |
| `tsc` strict (app + spec) | passed |
| `ng lint` | passed |
| `ng build` (production) | passed, no budget warnings |
| Desktop regression: flow (17), rapid (4), cycles (3), motion (1), viewports (10), axe (2), no-WebGL (3), failed chunk (1), context loss (2), skip/show 3D (2) | all passed (failed-chunk test needed a selector fix: it hard-coded an old chunk hash) |
| Phone suite (27): intro, back-to-desk without retrigger, re-entry, sections, drawer, history, deep link, reduced motion, rotation, 700/701 px breakpoint, 430x932, 360x640, axe, 20 cycles | 27/27 on the final run. **One earlier run failed the 360x640 docked check intermittently** (timing); not reproduced in two later runs. |
| 20+ cycles | GL resources constant (geometries 61, textures 21, programs 19 after warm-up); 1 canvas, 1 screen element. The first landscape render uploads laptop-view resources once (55/17/17 -> 61/21/19). |
| Safari, Firefox, real iPhone/Android, low-end GPUs | **not run** |

Reproduction scripts lived in a session scratchpad and are not part of the repo.
