# Architecture notes (Phase 1 + 1.1)

## Versions (resolved, from `npm ls` / lockfile)

| Package | Version | Note |
| --- | --- | --- |
| `@angular/core`, `common`, `compiler`, `compiler-cli`, `forms`, `platform-browser`, `router` | **22.3.4** | latest published 22.3.x patch for the framework packages |
| `@angular/cli`, `@angular/build` | **22.3.2** | latest published 22.3.x of the tooling (22.3.3/22.3.4 do not exist on npm for these) |
| TypeScript | 6.0.3 | `@angular/build` peer range `>=6.0 <6.1` |
| RxJS | 7.8.2 | used only to read `Router.events` |
| three / @types/three | 0.187.0 | latest stable at implementation time |
| Vitest / jsdom | 4.1.12 / 28 | CLI-recommended `@angular/build:unit-test` runner |
| angular-eslint | 22.x | added because the scaffold had no linter |
| Node | 24.16.0 | satisfies `^22.22.3 \|\| ^24.15.0` engine range |

The workspace already contained an Angular 22.0.4 scaffold (no `node_modules`, no lockfile); it was
reused and bumped to 22.3, not regenerated.

## Decisions

- **Zoneless, standalone, signals.** No zone.js, no NgModules. Components use the default
  OnPush-style change detection of v22; `@Service()` for singletons; `inject()` everywhere.
- **URL is the source of navigation intent.** `NavigationService` parses `/`, `/:section`,
  `/:section/:itemId` from the router; browser Back/Forward therefore drive both camera and drawer.
  `phase` (`desk | approaching | section-focused | detail-open | returning`) is a `computed` from
  URL intent + "is the camera moving / where did it last settle", reported by the runtime. There are no
  free-floating animation flags.
- **Three.js owns 3D state; Angular owns content and UI state.** `scene/desk-runtime.ts` holds the
  renderer, scene, camera tween, CSS3D bridge, loop and context-loss handling. `scene/desk-canvas.ts`
  is the only Angular↔Three boundary: it forwards *view* (`desk|focus`, drawer open), reduced motion
  and compact mode, and receives two callbacks (`moving`, `context`). Camera position never enters
  Angular's reactive graph.
- **Screen = real DOM in a CSS3D layer.** The `<app-screen>` element is parented to a
  `CSS3DRenderer` layer *behind* a transparent WebGL canvas. The display mesh is an alpha "hole"
  (`NoBlending`, opacity 0) that cuts the canvas open, and a faint glass sheen plane is drawn over
  the DOM. Result: text is crisp at any zoom, links/buttons are real, text is selectable, the layer
  tracks the mesh exactly (same projection), and the canvas has `pointer-events: none` so the DOM
  receives input with accurate hit-testing.
  CSS3DRenderer treats world units as pixels, so the DOM is driven by a *parallel CSS camera and
  object* scaled by `k = screenPx / screenWidthMetres` rather than by the metre-scale scene.
- **Poses derived, never hard-coded in pixels.** `PoseCalculator` reads the display anchor's world
  transform and the viewport aspect: focus = along the screen normal at the distance that fits the
  screen in the space not covered by the drawer; desk = oblique wide shot (or a closer, screen-fit
  shot for portrait/narrow aspect). With the drawer open the camera slides sideways so the screen
  sits in the free area (no `setViewOffset`, because CSS3DRenderer ignores view offsets).
- **Retargetable tween.** `CameraDirector.retarget` always starts from the *current* pose, so the
  last navigation intent wins and an interrupted move never snaps. Reduced motion → duration 0.
- **On-demand rendering.** `requestAnimationFrame` runs only while the camera tween or pointer parallax
  is easing; otherwise there are zero frames. Shadow map renders once (`autoUpdate = false`) because
  the scene is static. Hidden tabs pause naturally (rAF) and resume via `visibilitychange`.
- **Quality policy.** Starting tier from `hardwareConcurrency` / `deviceMemory` / pointer type;
  DPR cap 2 / 1.5 / 1; shadow map 2048 / 1024 / 512; MSAA off on low. During camera moves, 40 frames
  averaging > 26 ms step the tier down once.
- **Lazy three.js.** `App` `import()`s `scene/desk-canvas` (three.js) after bootstrap; a failed import,
  missing WebGL, or context loss lands in the same HTML fallback (the screen element is returned to
  normal flow). The loading state offers **Skip 3D view**.
- **No SSR/prerender (deliberate).** The page's value is a client-only WebGL scene; SSR would add a
  server runtime for markup that has no real content yet and complicates reparenting the screen
  element into the CSS3D layer. The semantic HTML is the fallback view and is present in the DOM at
  all times. Revisit prerendering in Phase 2 once real copy exists (`ng add @angular/ssr`, prerender
  `/` only; the 3D runtime is already browser-only behind `afterNextRender`).
- **No post-processing, no GLTF.** Procedural geometry + an HDR-less room environment; draw calls and
  triangles are small (see measurements), so Draco/Meshopt/KTX2 would add decode cost for no gain.

## Render-loop ownership

`DeskRuntime.frame` (rAF) → `CameraDirector.update` → parallax easing → `renderer.render` →
mirror camera to CSS camera → `CSS3DRenderer.render`. Created in `DeskCanvas` after first render,
disposed in its `DestroyRef` (cancels rAF, removes listeners, ResizeObserver, disposes geometries,
materials, textures, env map, renderer, forces context loss).

## Content boundary

`content/content.model.ts` defines the types; `portfolio.content.ts` is the bilingual CV content.
The synthetic preview fixture was removed in Phase 1.4, when real content arrived.

## Phase 1.1 additions

- **Two devices, one DOM screen.** `DeviceDisplay {anchor,width,height,setActive}` is implemented by the laptop and
  the iPhone. A single `<app-screen>` element and one `CSS3DObject` are re-pointed by `DeskRuntime.applyDevice()`;
  the inactive device shows dark glass instead of the alpha hole. `PoseCalculator` is per device (`up` vector
  included, because the phone is viewed upright while lying flat on the desk).
- **Phone intro state** lives in `SceneBridge` (`phoneEngaged`, `introPlayed`). `DeskCanvas` derives
  `docked = section !== null || (phone && phoneEngaged)` and sends `{kind, device, drawer}` to the runtime.
  The URL still wins: a deep link docks immediately. `leavePhone()` marks the intro as played so Back to desk
  cannot retrigger it.
- **Steam** (`scene/steam.ts`): shader-driven instanced billboards; steam-only frames are throttled to 30 fps via a
  `dirty` flag and skipped when the mug is outside the frustum, tab hidden or reduced motion. This is the only
  source of continuous rendering; everything else remains on-demand.
- **Environment** is baked once with PMREM (`scene/environment.ts`); the shadow map stays static.
- **Known approximations**: procedural (not scanned) models; low-res user logo; no real-device or non-Chromium testing.

## Phase 1.2 (display clarity, realism, zoom, i18n)

**Display blur diagnosis.** DOM text in the CSS3D layer is rasterised crisply at DPR 1 and 2 (native crops in
`evidence/phase-1.2/after/display-crop-wide-dpr*.png`). The Phase 1.1 "blur" was projected size (screen about 340 px of 1440, text 4-5 px)
plus dense small type and low-contrast placeholders. Fix at the source: a closer wide pose, and an `overview` density mode
(`SceneBridge.overview`) that enlarges type and collapses secondary content while the camera is on the wide shot; it eases
back to the rich layout on docking. Projected screen is now about 486x326 CSS px at 1440x900 with ~22 px nav labels.

**Zoom.** A homothety (uniform scale + shift) over the canonical pose, applied to camera position and target, anchored at the
raycast point under the cursor; bounds: scale <= 1.35, min surface distance 0.085 m, min height, box limits. Navigation, resize
and view changes bake it away; `resetView()` retargets the canonical pose.

**i18n.** See README. `.css-layer` is forced `direction: ltr` because CSS3DRenderer positions by static offset; `<app-screen>` sets its own `dir`/`lang`.

**Measured (headless, real Intel Iris Xe via ANGLE/GL-EGL, 1440x900 DPR 1, dev server):** scene build: wood maps ~1.2 s,
notebook ~0.8 s, laptop ~0.2 s, iPhone ~0.1-0.2 s; steady 16.7 ms frames at idle and during zoom; camera flight p95 ~83 ms
(includes click/layout work, to be re-checked on real hardware); 23 draw calls, ~7.9k triangles in the wide view; 88 geometries, 27 textures, 22 programs,
constant over 20 navigation cycles. Initial bundle 300.5 kB raw (78.8 kB transfer), lazy scene chunk 655 kB raw (143 kB transfer).
Frame times are a 60 Hz headless rAF cadence on a desktop iGPU; they say nothing about low-end phones.

## Phase 1.4 additions

- `DeskView` separates `host` (which device the layout is built around) from `device` (which one the camera docks on). `SceneBridge.selected`
  holds the desktop choice; `App.companionInUse` moves `main`, focus and the accessibility tree to the matching screen.
- Picking runs on `click`, ignores presses that travelled, and reports `onControl` so a button inside a device screen navigates by itself.
- `DeskRuntime.create` is async: the build yields between stages, so the progress line can paint, and can be cancelled on destroy.
- The laptop display shape contains the notch, so the notch is bezel and cannot separate from it at any angle.
- Lathe profiles are resampled by arc length (`smoothProfile`), giving smooth curves at 96 segments.
