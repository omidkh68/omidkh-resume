# Interactive 3D desk portfolio

An Angular 22.3 + Three.js portfolio presented as a realistic desk with an open laptop. The
laptop display is a real, accessible HTML interface; selecting a section dollies the camera to the
screen, selecting an item opens a right-hand detail drawer, **Back to desk** returns to the wide shot.

The content is the owner's real CV in English and Persian (first stage; see [Editing the content](#editing-the-content)).

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` (lockfile: `package-lock.json`) |
| Dev server | `npm start` → http://localhost:4200 |
| Production build | `npm run build` → `dist/omidkh-resume/browser` (static files; any SPA host with an `index.html` fallback) |
| Unit tests (Vitest + jsdom) | `npm test -- --watch=false` |
| Lint | `npm run lint` |

Requires Node `^22.22.3 || ^24.15.0` (verified on 24.16.0).

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for versions, state model, render-loop ownership, decisions
and measured results.

```
src/app
├─ content/     typed content boundary + the bilingual CV content
├─ core/        NavigationService (URL = intent), ContentStore, DetailController, SceneBridge, Preferences
├─ screen/      the laptop-display UI (semantic HTML; also the no-WebGL page)
├─ drawer/      right-hand detail drawer + reusable detail layouts
├─ i18n/        single locale source of truth (EN/FA catalogue, <html lang/dir>)
├─ shell/       viewport-level controls (Back to desk, language, zoom/reset)
└─ scene/       Three.js runtime — lazy chunk, owns all GPU state
```

## Editing the content

- All copy about the owner lives in [`portfolio.content.ts`](src/app/content/portfolio.content.ts), once per locale; supply both `en` and `fa`
  with the same ids (types in [`content.model.ts`](src/app/content/content.model.ts)). Interface labels are in [`messages.ts`](src/app/i18n/messages.ts).
- The portrait is `profile.portrait`; without it the intro shows a neutral silhouette.
- Page title and description for crawlers are in [`index.html`](src/index.html).

## Adjusting the scene

| Want to… | Edit |
| --- | --- |
| Move/rotate objects | `PLACEMENT` in [`scene/desk-scene.ts`](src/app/scene/desk-scene.ts) |
| Add a desk object | write a builder in [`scene/desk-props.ts`](src/app/scene/desk-props.ts), add one `place(...)` line in `buildDeskScene` |
| Change camera framing | `desk()` / `focus()` and `DESK_FOV`/`FOCUS_FOV` in [`scene/camera-director.ts`](src/app/scene/camera-director.ts) |
| Change move duration | `MOVE_MS` / `SHIFT_MS` in [`scene/desk-runtime.ts`](src/app/scene/desk-runtime.ts) |
| Quality tiers (DPR cap, shadow map size, AA) | [`scene/quality.ts`](src/app/scene/quality.ts) |
| Screen resolution / drawer width | [`scene/layout.ts`](src/app/scene/layout.ts) (keep `--drawer-w` in `styles.css` in sync) |
| Laptop dimensions / lid angle | `LAPTOP` in [`scene/laptop.ts`](src/app/scene/laptop.ts) |

## Asset provenance

| Item | Source | Licence / status |
|---|---|---|
| All 3D geometry (desk, MacBook Pro 16-class laptop, iPhone 17 Pro, lamp, mug, notebook, speaker, wall art) | Procedural Three.js code in `src/app/scene/*.ts` | Original to this repo. **Approximations**, not Apple assets: dimensions follow Apple's published specs (MacBook Pro 16: 357.9 x 245.9 x 16.2 mm; iPhone 17 Pro: 150 x 71.9 x 8.75 mm), details (buttons, bezels, radii, keyboard layout) are estimated from the supplied reference images. The iPhone rear camera plateau is not modelled (never visible). No Apple model, trademark artwork or logo is used. |
| Walnut, plaster wall, brushed-aluminium grain, speaker mesh, keyboard legends, steam wisp, coffee | Generated at runtime on a 2D canvas with fixed seeds (`scene/textures.ts`) | Original to this repo. |
| Reflection environment | Baked at runtime from a small procedural studio (`scene/environment.ts`) | Original. `RoomEnvironment` is no longer used. |
| Mug print | `public/assets/angular-cafe-logo.png` (150 x 150 RGBA, 21 KB) | **User-supplied** (`images/4.png`). Used unaltered, not upscaled, so it is soft in extreme close-ups. The white text is why the mug is a dark ceramic. If the file fails to load the print is hidden and the mug stays plain (slot kept; a console warning is logged). |
| Fonts | System stack | None to license. |

## Devices and the mobile experience

* Device is chosen from layout, never the user agent: `(max-width: 700px) and (orientation: portrait)` -> iPhone
  (display 402 x 874 CSS px). Everything else (landscape phones, tablets, desktops) -> MacBook (1280 x 800).
* On a phone the camera first shows a composed wide desk shot, then auto-dollies to an upright view of the
  phone display (once per visit). "Back to desk" returns to the wide shot and does **not** replay the intro;
  "Open phone screen" re-enters. Reduced motion jumps straight to the final pose. Skip 3D is always present.
* Rotation or crossing the 700 px breakpoint re-targets the camera deterministically (same inputs -> same pose).

## Steam: the one idle-frame trade-off

Phase 1 rendered **0 idle frames**. The mug steam is animated, so while the mug is inside the camera frustum
the scene renders steam-only frames at a **throttled ~30 fps** (measured 30-32 fps). It is suspended (0 fps)
when the mug is out of frame (every focus view, the mobile wide shot at 390 px), when the tab is hidden, and
for `prefers-reduced-motion`. It is a single instanced draw call. `window.__desk.setSteamEnabled(false)` (dev
only) turns it off for A/B measurement.

## Evidence

Screenshots, measurements and test results for Phase 1.1 are in [`evidence/phase-1.1/`](evidence/phase-1.1/README.md).

## Phase 1.2 notes

- **Removed controls:** "Layout preview data" and "Skip 3D view" no longer exist. The HTML fallback is
  automatic only (no WebGL, failed chunk/assets, lost context) and shows a localized notice + "Try 3D again".
- **Languages:** English (OpenSans) and Persian (IranSans, RTL). `I18n` service holds the one `locale`
  signal; initial value = saved `portfolio.locale`, else `navigator.language` starting `fa`, else `en`.
  It sets `<html lang dir>`, title and description. Routes are locale-independent, so switching keeps
  section, drawer and camera. Catalogue: `src/app/i18n/messages.ts` (FA must have the same keys: compile-time checked).
- **Fonts:** copied from the owner-supplied paths into `public/fonts/{opensans,iransans}` (TTF as-is, no WOFF2).
  **IranSans licence is unverified** - confirm before publishing. Font URLs are absolute (`/fonts/...`), so the app must be served from `/`.
- **Zoom:** wheel, pinch, `+ - 0` keys and buttons (3D only; absent in the HTML fallback). Camera-level, bounded,
  anchored at the cursor; Ctrl/Cmd+wheel and gestures on the screen UI / drawer / controls are left alone.
  Reset view restores the exact canonical pose and keeps section/drawer. In the 3D scene `touch-action` is `pan-x pan-y`, so
  browser pinch-zoom is replaced by scene zoom there.
- **Logo:** only a 150x150 source exists. `angular-cafe-logo-{4096,2048}.webp` are interpolated derivatives, **not real 4K art**. Supply a vector/high-res original.
- **Models** (iPhone, MacBook, notebook, pen, lamp) are procedural approximations; no Apple assets are used.

## Phase 1.3 notes

- **Home:** a Home tab sits in the section navigation on both device screens (`/home` = device docked on the profile + main menu;
  Back to desk (`/`) is separate and restores the wide workspace). On a phone viewport Home returns to the docked phone menu.
- **Two live screens:** on desktop the iPhone shows a second `<app-screen companion>` (same content/state/locale, aria-hidden,
  not tabbable, ids stripped). Narrow viewports still dolly into the single phone screen.
- **Locale switch:** `I18n.change()` loads the font, applies the locale, and screens FLIP-animate their elements (`screen/locale-motion.ts`).
  Persian shows English secondary labels; the keyboard shows dual Persian/Latin legends (`PERSIAN_KEY_LEGEND` in `scene/textures.ts`).
- **Zoom:** canonical pose is the widest view; zoom centres on a device screen; bounded drag while zoomed; Zoom out only after zooming in.
- **Browser tests:** `tests/e2e/` (see README there).

## Phase 1.4 notes

- **Two devices, one state:** clicking a device (or a control on it) docks the camera on it; the URL still decides *what* is shown.
  Only the device in use is `main` and focusable. Keyboard users get a device switch that appears on focus.
- **Loading line:** real start-up stages, weighted by measured cost ([`load-progress.ts`](src/app/core/load-progress.ts)); no timer. A 30 s stall falls back to HTML.
- **Phone stand:** [`phone-stand.ts`](src/app/scene/phone-stand.ts). The iPhone pose derives from its cradle.
- **Wallpapers** are original shader art, rendered by [`render-wallpaper.mjs`](tools/render-wallpaper.mjs).
