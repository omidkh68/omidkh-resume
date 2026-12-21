# Phase 1.2 evidence

All images captured **headless** (Chrome `--headless=new`, ANGLE GL-EGL, real Intel Iris Xe, no window) against the dev server.

- `before/` - the owner's screenshot (image(3)) and Phase 1.1 captures. The owner's reference images `image.webp`, `image(1).webp`, `image(2).webp` were not available to me.
- `after/` - 66 captures: desktop wide/mid-flight/close-up EN+FA (1440x900), wide/close-up at 1920x1080, 1280x720, 768x1024;
  mobile initial/mid-flight/final EN+FA at 390x844 and 360x640, EN at 430x932, landscape 844x390; native display crops (DPR 1 and 2);
  macros (mug 4 angles + coffee, notebook, notebook edge, pen, lamp, wood, laptop keyboard/ports/hinge); iPhone rear camera oblique/top and low-angle;
  zoom before/after on desktop and mobile (with reset); drawer, no-WebGL fallback and language-switch states.
- Macro and rear shots move the camera or flip the phone through the dev-only `window.__desk` hook; they are not reachable by users.
- Not run: Safari, Firefox, real phones, low-end GPUs.
