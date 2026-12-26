import {
  Box3,
  Object3D,
  ACESFilmicToneMapping,
  Color,
  Frustum,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Vector2,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { CameraDirector, CameraPose, CameraZoom, PoseCalculator, ViewKind, Viewport } from './camera-director';
import { DeviceKind } from './device';
import { Locale } from '../i18n/messages';
import { DeskScene, SceneBuildCancelled, SceneStage, buildDeskScene } from './desk-scene';
import { SCREEN_RESOLUTION, drawerWidthFor } from './layout';
import { QualityTier, detectTier, lowerTier, settingsFor } from './quality';

export interface DeskView {
  readonly kind: ViewKind;
  /** The device the camera is composed on (the one in use). */
  readonly device: DeviceKind;
  /** The device whose display carries the primary screen element: MacBook, or iPhone in phone layouts. */
  readonly host: DeviceKind;
  /** A right-hand detail drawer is open: reserve its width on the right. */
  readonly drawer: boolean;
}

export interface DeskRuntimeOptions {
  readonly canvas: HTMLCanvasElement;
  /** Container the CSS3DRenderer uses; sits behind the (transparent) canvas. */
  readonly cssHost: HTMLElement;
  readonly sizeSource: HTMLElement;
  /** The live Angular-rendered screen UI. */
  readonly screenElement: HTMLElement;
  readonly initialDevice: DeviceKind;
  readonly onMoving: (moving: boolean) => void;
  readonly onContext: (state: 'lost' | 'restored') => void;
  /** A device (its body, stand or display) was clicked or tapped, as opposed to dragged or pinched. `onControl`: the click
   * also activated a button or link on that device's screen, which does its own navigation. */
  readonly onPickDevice: (kind: DeviceKind, onControl: boolean) => void;
  readonly onStage: (stage: SceneStage | 'shaders') => void;
  readonly cancelled: () => boolean;
  /** Reports whether the visitor has zoomed in past the canonical pose (drives the Zoom out affordance). */
  readonly onZoomed?: (zoomed: boolean) => void;
}

export interface RuntimeStats {
  readonly tier: QualityTier;
  readonly pixelRatio: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly programs: number;
  readonly framesRendered: number;
  readonly steamVisible: boolean;
}

/** Inspection limits (metres / ratios of the canonical camera distance). */
/** Closest the camera may get to a device's screen centre, per device (metres). */
const DEVICE_MIN_DISTANCE = { laptop: 0.3, phone: 0.14 } as const;
/** Drag-pan travel box (world metres) for the target point: the workspace around the devices. */
const PAN_BOX = { minX: -0.5, maxX: 0.5, minY: 0.0, maxY: 0.34, minZ: -0.3, maxZ: 0.4 };
const DRAG_THRESHOLD_PX = 6;
const ZOOM_MIN_HEIGHT = 0.045;
const ZOOM_BOUNDS = { minX: -1.25, maxX: 1.25, maxY: 1.6, minZ: -0.42, maxZ: 1.9 };
const ZOOM_SMOOTH_MS = 90;
/** Gestures that start on these are the portfolio UI's own (scrolling, clicking, typing). */

const MOVE_MS = 900;
const SHIFT_MS = 520;
/** Steam only needs a low frame rate; everything else is on demand. */
const STEAM_FRAME_MS = 1000 / 30;

/**
 * Owns every Three.js resource: renderer, scene, camera tween, CSS3D bridge, render loop.
 * Angular only sees `setView`, `setReducedMotion` and two callbacks; per-frame data never leaves here.
 */
export class DeskRuntime {
  private readonly cssRenderer: CSS3DRenderer;
  private readonly camera = new PerspectiveCamera(30, 1, 0.02, 10);
  private readonly cssCamera = new PerspectiveCamera(30, 1, 0.1, 100000);
  private readonly cssScene = new Scene();
  private readonly cssObject: CSS3DObject;
  /** Second live surface: the iPhone's own display while the laptop is the active device (desktop wide view). */
  private companion: { el: HTMLElement; obj: CSS3DObject } | null = null;
  private readonly poses: PoseCalculator;
  private readonly director: CameraDirector;
  private readonly resizeObserver: ResizeObserver;
  private readonly offset = new Vector3();
  private readonly parallaxTarget = new Vector3();
  private readonly parallaxNow = new Vector3();
  private readonly tmpRight = new Vector3();
  private readonly tmpQuat = new Quaternion();
  private readonly tmpPos = new Vector3();
  private readonly frustum = new Frustum();
  private readonly projView = new Matrix4();

  private readonly zoomNow: CameraZoom = { scale: 1, shift: new Vector3() };
  private readonly zoomGoal: CameraZoom = { scale: 1, shift: new Vector3() };
  private readonly rayCam = new PerspectiveCamera(30, 1, 0.02, 10);
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly tmpA = new Vector3();
  private readonly tmpB = new Vector3();
  private readonly tmpC = new Vector3();
  private pinch: { dist: number } | null = null;
  private drag: { id: number; x: number; y: number; active: boolean } | null = null;
  private lastZoomed = false;
  /** Where the current press started; a release far away from it is a drag, not a click. */
  private press: { x: number; y: number } | null = null;
  private hoverRaf = 0;
  private hover: { x: number; y: number; target: Element } | null = null;
  private readonly deviceBounds: Record<DeviceKind, Box3>;

  private viewport: Viewport = { width: 1, height: 1 };
  private view: DeskView;
  private reducedMotion = false;
  private steamEnabled = true;
  private steamVisible = false;
  private raf = 0;
  private dirty = true;
  private lastFrame = 0;
  private lastRenderAt = 0;
  private disposed = false;
  private contextLost = false;
  private frames = 0;
  private slowSamples: number[] = [];
  private readonly parallaxEnabled: boolean;

  private readonly onVisibility = () => {
    if (!this.disposed && !document.hidden) this.invalidate();
  };
  private readonly onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.target instanceof Element) {
      this.hover = { x: e.clientX, y: e.clientY, target: e.target };
      this.hoverRaf ||= requestAnimationFrame(this.updateHover); // resolved once per frame, without a redraw
    }
    if (!this.parallaxEnabled || this.reducedMotion || this.view.kind !== 'desk' || this.view.host !== 'laptop') return;
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    this.parallaxTarget.set(nx * 0.03, -ny * 0.018, 0);
    this.invalidate();
  };
  private readonly onWheel = (e: WheelEvent) => {
    if (this.disposed || e.ctrlKey || e.metaKey || e.altKey) return; // browser zoom keeps working
    if (e.target instanceof Element && !this.canStartDrag(e.target)) return; // controls, drawer and scrollers keep the wheel
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dy = Math.max(-240, Math.min(240, e.deltaY * unit));
    if (dy === 0) return;
    e.preventDefault();
    this.zoomAtClient(Math.exp(dy * 0.0016), e.clientX, e.clientY);
  };
  private readonly onClick = (e: MouseEvent) => {
    const from = this.press;
    this.press = null;
    if (this.disposed || e.button !== 0 || !(e.target instanceof Element)) return;
    // detail 0 = activated from the keyboard: there is no press to compare with.
    if (e.detail > 0 && from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > DRAG_THRESHOLD_PX) return;
    // A real control inside a display: its own handler acts; only note which device it belongs to.
    const screen = this.screenOf(e.target);
    const kind = screen ?? (this.onScene(e.target) ? this.pickDevice(e.clientX, e.clientY) : null);
    if (kind) this.opts.onPickDevice(kind, screen !== null && e.target.closest('button, a') !== null);
  };
  /** Which device's live screen contains this element. */
  private screenOf(el: Element): DeviceKind | null {
    if (this.opts.screenElement.contains(el)) return this.view.host;
    return this.companion?.el.contains(el) ? 'phone' : null;
  }
  private onScene(el: Element): boolean {
    return this.opts.sizeSource.contains(el);
  }
  /** The registered device visible at a client position (props in front of it win). */
  private pickDevice(clientX: number, clientY: number): DeviceKind | null {
    const r = this.opts.sizeSource.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / Math.max(1, r.width)) * 2 - 1, 1 - ((clientY - r.top) / Math.max(1, r.height)) * 2);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const ray = this.raycaster.ray;
    if (!ray.intersectsBox(this.deviceBounds.laptop) && !ray.intersectsBox(this.deviceBounds.phone)) return null; // cheap reject
    const hit = this.raycaster
      .intersectObjects(this.desk.scene.children, true)
      .find((h) => h.object.visible && h.object !== this.desk.steam.mesh && h.object.name !== 'contact-shadow');
    return hit ? this.deviceOf(hit.object) : null;
  }
  /** Pointer cursor over a device that a click would bring closer. */
  private readonly updateHover = (): void => {
    this.hoverRaf = 0;
    const h = this.hover;
    if (!h || this.disposed) return;
    this.hover = null;
    let kind: DeviceKind | null = null;
    if (!this.drag?.active && this.onScene(h.target)) kind = this.screenOf(h.target) ?? this.pickDevice(h.x, h.y);
    const actionable = kind !== null && (this.view.kind === 'desk' || kind !== this.view.device);
    this.opts.sizeSource.classList.toggle('can-pick', actionable);
  };
  private readonly onPointerDown = (e: PointerEvent) => {
    this.press = { x: e.clientX, y: e.clientY };
    if (this.disposed || !this.zoomed || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target instanceof Element && !this.canStartDrag(e.target)) return;
    if (this.pinch) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
  };
  /** Drag may start on the scene and on passive parts of the device screen, never on controls or scrollers. */
  private canStartDrag(el: Element): boolean {
    if (el.closest('app-detail-drawer, app-viewport-controls, button, a, input, select, textarea, [role="dialog"]')) return false;
    for (let n: Element | null = el; n && n.tagName !== 'APP-SCREEN' && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) return false;
    }
    return true;
  }
  private readonly onPointerDrag = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId || this.pinch) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      d.active = true;
      try {
        this.opts.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* capture is best effort */
      }
    }
    d.x = e.clientX;
    d.y = e.clientY;
    this.panBy(dx, dy);
  };
  private readonly onPointerUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.active) {
      // A drag must not also activate whatever is under the pointer on release.
      const swallow = (ev: Event) => ev.stopPropagation();
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
    }
  };
  private readonly onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 2) return;
    const [a, b] = [e.touches[0], e.touches[1]];
    if ([a, b].some((t) => t.target instanceof Element && !this.canStartDrag(t.target))) return;
    this.drag = null;
    this.pinch = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
  };
  private readonly onTouchMove = (e: TouchEvent) => {
    if (!this.pinch || e.touches.length !== 2) return;
    const [a, b] = [e.touches[0], e.touches[1]];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (d < 4 || this.pinch.dist < 4) return;
    if (e.cancelable) e.preventDefault();
    this.zoomAtClient(this.pinch.dist / d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    this.pinch.dist = d;
  };
  private readonly onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length < 2) this.pinch = null;
  };
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === '+' || e.key === '=') this.zoomBy(0.8);
    else if (e.key === '-' || e.key === '_') this.zoomBy(1.25);
    else if (e.key === '0') this.resetView();
    else return;
    e.preventDefault();
  };
  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.opts.onContext('lost');
  };
  private readonly onContextRestored = () => {
    this.contextLost = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.opts.onContext('restored');
    this.invalidate();
  };

  /**
   * Builds the scene in stages (the page paints its progress in between) and compiles every shader before the
   * first frame. Rejects when WebGL is unavailable; the caller turns that into the HTML fallback.
   */
  static async create(opts: DeskRuntimeOptions): Promise<DeskRuntime> {
    const tier = detectTier(window);
    const quality = settingsFor(tier);
    const renderer = new WebGLRenderer({ canvas: opts.canvas, antialias: quality.antialias, alpha: true, powerPreference: 'high-performance' });
    let runtime: DeskRuntime | null = null;
    let desk: DeskScene | null = null;
    try {
      renderer.setClearColor(new Color(0x000000), 0);
      renderer.outputColorSpace = SRGBColorSpace;
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
      desk = await buildDeskScene(renderer, quality, {
        onAssetReady: () => runtime?.invalidate(),
        onStage: opts.onStage,
        cancelled: opts.cancelled,
      });
      await renderer.compileAsync(desk.scene, new PerspectiveCamera());
      if (opts.cancelled()) throw new SceneBuildCancelled();
      if (renderer.getContext().isContextLost()) throw new Error('WebGL context lost while loading');
      opts.onStage('shaders');
      return (runtime = new DeskRuntime(opts, renderer, desk, tier));
    } catch (err) {
      desk?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      throw err;
    }
  }

  private constructor(
    private readonly opts: DeskRuntimeOptions,
    private readonly renderer: WebGLRenderer,
    private readonly desk: DeskScene,
    private tier: QualityTier,
  ) {
    this.view = { kind: 'desk', device: opts.initialDevice, host: opts.initialDevice, drawer: false };
    this.poses = new PoseCalculator(this.desk.devices);
    this.desk.scene.updateMatrixWorld(true);
    this.poses.refresh();
    const { laptop, phone } = this.desk.deviceGroups;
    this.deviceBounds = { laptop: new Box3().setFromObject(laptop), phone: new Box3().setFromObject(phone) };

    this.cssRenderer = new CSS3DRenderer({ element: opts.cssHost });
    this.cssObject = new CSS3DObject(opts.screenElement);
    opts.screenElement.style.userSelect = ''; // keep text selectable
    this.cssScene.add(this.cssObject);
    this.applyDevice();

    this.measure();
    this.director = new CameraDirector(this.poseFor(this.view));

    opts.canvas.addEventListener('webglcontextlost', this.onContextLost);
    opts.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.parallaxEnabled = window.matchMedia('(pointer: fine)').matches;
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('click', this.onClick);
    window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('pointermove', this.onPointerDrag, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp, { passive: true });
    window.addEventListener('pointercancel', this.onPointerUp, { passive: true });
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: false });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    window.addEventListener('keydown', this.onKey);
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(opts.sizeSource);
    this.invalidate();
  }

  // ---- public API --------------------------------------------------------------------------

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
    if (value) this.parallaxTarget.set(0, 0, 0);
    this.invalidate();
  }

  /** Physical key legends follow the UI language. */
  setLocale(locale: Locale): void {
    void this.desk.setLocale(locale).then(() => this.invalidate());
  }

  /** Measurement / low-power switch for the steam effect. */
  setSteamEnabled(value: boolean): void {
    this.steamEnabled = value;
    this.desk.steam.mesh.visible = value;
    this.invalidate();
  }

  /** Moves the camera. The last call always wins and retargets from the current pose. */
  setView(view: DeskView): void {
    const prev = this.view;
    const kindChanged = view.kind !== prev.kind;
    const deviceChanged = view.device !== prev.device;
    const drawerChanged = view.drawer !== prev.drawer;
    this.view = view;
    if (view.host !== prev.host) this.applyDevice();
    this.opts.sizeSource.classList.remove('can-pick');
    if (!kindChanged && !deviceChanged && !drawerChanged) return;
    this.bakeZoom(); // navigation always returns to the canonical pose for the new state
    if (view.kind !== 'desk' || view.host !== 'laptop') this.parallaxTarget.set(0, 0, 0);
    const ms = this.reducedMotion ? 0 : kindChanged ? MOVE_MS : deviceChanged ? MOVE_MS * 0.8 : SHIFT_MS;
    this.director.retarget(this.poseFor(view), ms);
    this.opts.onMoving(ms > 0);
    this.invalidate();
  }

  get moving(): boolean {
    return this.director.moving || this.zoomAnimating();
  }

  /** True while the visitor has moved the camera away from the canonical pose. */
  get zoomed(): boolean {
    return Math.abs(this.zoomGoal.scale - 1) > 1e-4 || this.zoomGoal.shift.lengthSq() > 1e-8;
  }

  /** The camera as rendered (canonical pose + inspection transform), for diagnostics and tests. */
  poseNow(): { position: number[]; target: number[]; fov: number; scale: number } {
    const c = this.director.current;
    const s = this.zoomNow.scale;
    const p = c.position.clone().multiplyScalar(s).add(this.zoomNow.shift);
    const t = c.target.clone().multiplyScalar(s).add(this.zoomNow.shift);
    return { position: p.toArray(), target: t.toArray(), fov: c.fov, scale: s };
  }

  /** Dolly by `factor` (<1 in, >1 out) towards what is under the screen centre. */
  zoomBy(factor: number): void {
    this.zoomAtNdc(factor, 0, 0);
  }

  /** Restores the canonical camera for the current logical view, clearing any inspection offset. */
  resetView(): void {
    if (this.disposed) return;
    this.bakeZoom();
    const ms = this.reducedMotion ? 0 : SHIFT_MS + 80;
    this.director.retarget(this.poseFor(this.view), ms);
    this.notifyZoomed();
    this.opts.onMoving(ms > 0);
    this.invalidate();
  }

  invalidate(): void {
    this.dirty = true;
    if (this.raf || this.disposed || this.contextLost) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  stats(): RuntimeStats {
    const info = this.renderer.info;
    return {
      tier: this.tier,
      pixelRatio: this.renderer.getPixelRatio(),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      framesRendered: this.frames,
      steamVisible: this.steamVisible,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.hoverRaf);
    this.resizeObserver.disconnect();
    this.opts.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.opts.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('click', this.onClick);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerDrag);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
    window.removeEventListener('touchcancel', this.onTouchEnd);
    window.removeEventListener('keydown', this.onKey);
    this.cssScene.remove(this.cssObject);
    this.setCompanion(null);
    this.opts.sizeSource.classList.remove('can-pick');
    if (this.opts.cssHost.contains(this.opts.screenElement)) this.opts.screenElement.remove();
    this.opts.screenElement.style.cssText = '';
    this.cssRenderer.domElement.replaceChildren();
    this.desk.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // ---- internals ---------------------------------------------------------------------------

  private poseFor(view: DeskView): CameraPose {
    return view.kind === 'desk'
      ? this.poses.desk(this.viewport, view.host)
      : this.poses.focus(this.viewport, view.drawer ? drawerWidthFor(this.viewport.width) : 0, view.device);
  }

  private zoomAnimating(): boolean {
    return (
      Math.abs(this.zoomNow.scale - this.zoomGoal.scale) > 1e-5 ||
      this.zoomNow.shift.distanceToSquared(this.zoomGoal.shift) > 1e-10
    );
  }

  /** Folds the current inspection transform into the director so the camera does not jump, then clears it. */
  private bakeZoom(): void {
    if (!this.zoomed && !this.zoomAnimating()) return;
    const c = this.director.current;
    const s = this.zoomNow.scale;
    const pose: CameraPose = {
      position: c.position.clone().multiplyScalar(s).add(this.zoomNow.shift),
      target: c.target.clone().multiplyScalar(s).add(this.zoomNow.shift),
      up: c.up.clone(),
      fov: c.fov,
    };
    this.zoomNow.scale = this.zoomGoal.scale = 1;
    this.zoomNow.shift.set(0, 0, 0);
    this.zoomGoal.shift.set(0, 0, 0);
    this.director.jump(pose);
    this.notifyZoomed();
  }

  private zoomAtClient(factor: number, clientX: number, clientY: number): void {
    const r = this.opts.sizeSource.getBoundingClientRect();
    const x = ((clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const y = -(((clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    this.zoomAtNdc(factor, Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }

  /** Reports `zoomed` transitions to Angular (only on change). */
  private notifyZoomed(): void {
    const z = this.zoomed;
    if (z === this.lastZoomed) return;
    this.lastZoomed = z;
    this.opts.onZoomed?.(z);
  }

  /** Which registered device (if any) owns this scene object. */
  private deviceOf(obj: Object3D | null): DeviceKind | null {
    for (let o = obj; o; o = o.parent) {
      const d = o.userData['device'] as DeviceKind | undefined;
      if (d) return d;
    }
    return null;
  }

  /**
   * Zoom is object-centred: it dollies towards a registered device (MacBook / iPhone), never towards the room.
   * Anchor = the point on a device under the pointer, otherwise the active device's screen centre. Zooming in
   * homothetically closes on the anchor and eases the target onto it; zooming out retraces the same path back
   * to the canonical pose, which is also the widest view (scale 1, no overshoot).
   */
  private zoomAtNdc(factor: number, ndcX: number, ndcY: number): void {
    if (this.disposed || this.director.moving) return; // never fight a navigation animation
    const g = this.zoomGoal;
    if (factor >= 1 && !this.zoomed) return; // already at the canonical (widest) pose
    const c = this.director.current;
    if (factor >= 1) {
      // Zoom out: scale towards 1 and shrink the shift in proportion, so the path is the exact reverse.
      const newScale = Math.min(1, g.scale * factor);
      const k = g.scale >= 1 - 1e-6 ? 0 : (1 - newScale) / (1 - g.scale);
      g.scale = newScale;
      g.shift.multiplyScalar(Math.max(0, Math.min(1, k)));
      if (1 - g.scale < 1e-3) {
        g.scale = 1;
        g.shift.set(0, 0, 0);
      }
      this.afterZoomChange();
      return;
    }

    // Camera at the goal pose, used to pick the anchor.
    this.rayCam.aspect = this.camera.aspect;
    this.rayCam.fov = c.fov;
    this.rayCam.up.copy(c.up);
    this.rayCam.position.copy(c.position).multiplyScalar(g.scale).add(g.shift);
    this.tmpA.copy(c.target).multiplyScalar(g.scale).add(g.shift);
    this.rayCam.lookAt(this.tmpA);
    this.rayCam.updateProjectionMatrix();
    this.rayCam.updateMatrixWorld();
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, this.rayCam);
    const hit = this.raycaster
      .intersectObjects(this.desk.scene.children, true)
      .find((h) => h.object.visible && h.object !== this.desk.steam.mesh && this.deviceOf(h.object));
    const kind: DeviceKind = hit ? (this.deviceOf(hit.object) as DeviceKind) : this.view.device;
    // The pointer only chooses WHICH registered device; the anchor is always that device's screen centre.
    const anchor = this.tmpB;
    this.desk.devices[kind].anchor.getWorldPosition(anchor);
    const minDist = DEVICE_MIN_DISTANCE[kind];

    let f = factor;
    const sh = new Vector3();
    const t = new Vector3();
    for (let i = 0; i < 16; i++) {
      const newScale = g.scale * f;
      // Candidate goal: homothety about the anchor, then ease the framing onto it (judged on the final pose).
      sh.copy(g.shift).multiplyScalar(f).addScaledVector(anchor, 1 - f);
      const pull = Math.min(1, (1 - f) * 3);
      t.copy(c.target).multiplyScalar(newScale).add(sh);
      const pos = this.tmpC.copy(c.position).multiplyScalar(newScale).add(sh);
      const dir = t.clone().sub(pos).normalize();
      const off = anchor.clone().sub(t);
      off.addScaledVector(dir, -off.dot(dir));
      sh.addScaledVector(off, pull);
      pos.copy(c.position).multiplyScalar(newScale).add(sh);
      const ok =
        pos.distanceTo(anchor) >= minDist &&
        pos.y >= ZOOM_MIN_HEIGHT &&
        pos.z >= ZOOM_BOUNDS.minZ &&
        pos.x >= ZOOM_BOUNDS.minX && pos.x <= ZOOM_BOUNDS.maxX &&
        pos.y <= ZOOM_BOUNDS.maxY && pos.z <= ZOOM_BOUNDS.maxZ;
      if (ok) {
        g.shift.copy(sh);
        g.scale = newScale;
        this.afterZoomChange();
        return;
      }
      f = 1 + (f - 1) * 0.6; // back off towards "no change" until the camera is in a legal place
    }
    // At the closest legal distance: keep easing the framing onto the device.
    this.centreOn(anchor, 0.5);
    this.afterZoomChange();
  }

  /** Moves the goal framing in the view plane so the target approaches `anchor` (fraction `pull`). */
  private centreOn(anchor: Vector3, pull: number): void {
    const g = this.zoomGoal;
    const c = this.director.current;
    const pos = this.tmpC.copy(c.position).multiplyScalar(g.scale).add(g.shift);
    const t = this.tmpA.copy(c.target).multiplyScalar(g.scale).add(g.shift);
    const dir = t.clone().sub(pos).normalize();
    const off = anchor.clone().sub(t);
    off.addScaledVector(dir, -off.dot(dir));
    g.shift.addScaledVector(off, pull);
  }

  private afterZoomChange(): void {
    if (this.reducedMotion) {
      this.zoomNow.scale = this.zoomGoal.scale;
      this.zoomNow.shift.copy(this.zoomGoal.shift);
    }
    this.notifyZoomed();
    this.invalidate();
  }

  /** Drag inspection: moves camera and target together in the view plane, clamped to the workspace box. */
  private panBy(dxPx: number, dyPx: number): void {
    if (!this.zoomed || this.director.moving) return;
    const g = this.zoomGoal;
    const c = this.director.current;
    const pos = this.tmpC.copy(c.position).multiplyScalar(g.scale).add(g.shift);
    const tgt = this.tmpA.copy(c.target).multiplyScalar(g.scale).add(g.shift);
    const dist = pos.distanceTo(tgt);
    const wpp = (2 * dist * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, this.viewport.height);
    this.camera.updateMatrixWorld();
    const right = this.tmpRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = this.tmpB.setFromMatrixColumn(this.camera.matrixWorld, 1);
    const move = new Vector3().addScaledVector(right, -dxPx * wpp).addScaledVector(up, dyPx * wpp);
    const nt = tgt.clone().add(move);
    const np = pos.clone().add(move);
    // Per-axis rejection keeps the gesture smooth along the box walls.
    for (const ax of ['x', 'y', 'z'] as const) {
      const lo = PAN_BOX[`min${ax.toUpperCase() as 'X' | 'Y' | 'Z'}`];
      const hi = PAN_BOX[`max${ax.toUpperCase() as 'X' | 'Y' | 'Z'}`];
      if (nt[ax] < lo || nt[ax] > hi) {
        nt[ax] = tgt[ax];
        np[ax] = pos[ax];
      }
    }
    if (np.y < ZOOM_MIN_HEIGHT || np.z < ZOOM_BOUNDS.minZ || np.z > ZOOM_BOUNDS.maxZ) return;
    g.shift.add(nt.sub(tgt));
    this.afterZoomChange();
  }

  /**
   * Hosts a second screen element on the iPhone display while the laptop is the active device, so both devices
   * show live portfolio content at once. Same component, same state; only the projection surface is separate.
   */
  setCompanion(el: HTMLElement | null): void {
    if (this.disposed || el === (this.companion?.el ?? null)) return;
    if (this.companion) {
      this.cssScene.remove(this.companion.obj);
      this.companion.el.style.cssText = '';
      this.companion = null;
    }
    if (el) {
      const obj = new CSS3DObject(el);
      this.cssScene.add(obj);
      this.companion = { el, obj };
    }
    this.applyDevice();
  }

  /** Point the DOM layer and the alpha "hole" at the active device. */
  private applyDevice(): void {
    const kind = this.view.host;
    if (kind === 'phone') this.desk.showIdleWallpaper(); // the MacBook's display is idle in phone layouts
    const display = this.desk.devices[kind];
    const companion = kind === 'laptop' ? this.companion : null;
    this.desk.devices.laptop.setActive(kind === 'laptop');
    this.desk.devices.phone.setActive(kind === 'phone' || companion !== null);
    if (this.companion) this.companion.obj.visible = companion !== null;
    const res = SCREEN_RESOLUTION[kind];
    const el = this.opts.screenElement;
    el.style.width = `${res.width}px`;
    el.style.height = `${res.height}px`;
    const k = res.width / display.width;
    display.anchor.getWorldPosition(this.tmpPos);
    display.anchor.getWorldQuaternion(this.tmpQuat);
    this.cssObject.position.copy(this.tmpPos).multiplyScalar(k);
    this.cssObject.quaternion.copy(this.tmpQuat);
    this.cssObject.updateMatrixWorld(true);
    if (companion) {
      const phone = this.desk.devices.phone;
      const pr = SCREEN_RESOLUTION.phone;
      companion.el.style.width = `${pr.width}px`;
      companion.el.style.height = `${pr.height}px`;
      phone.anchor.getWorldPosition(this.tmpPos);
      phone.anchor.getWorldQuaternion(this.tmpQuat);
      companion.obj.position.copy(this.tmpPos).multiplyScalar(k);
      companion.obj.quaternion.copy(this.tmpQuat);
      companion.obj.scale.setScalar((phone.width * k) / pr.width); // physical size on the shared CSS scale
      companion.obj.updateMatrixWorld(true);
    }
    this.invalidate();
  }

  private measure(): void {
    const el = this.opts.sizeSource;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.viewport = { width: w, height: h };
    this.renderer.setSize(w, h, false);
    this.cssRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.cssCamera.aspect = w / h;
  }

  private onResize(): void {
    if (this.disposed) return;
    this.measure();
    this.bakeZoom();
    const pose = this.poseFor(this.view);
    if (this.director.moving) this.director.retarget(pose, MOVE_MS / 2);
    else this.director.jump(pose);
    this.invalidate();
  }

  private maybeDowngrade(frameMs: number): void {
    this.slowSamples.push(frameMs);
    if (this.slowSamples.length < 40) return;
    const avg = this.slowSamples.reduce((a, b) => a + b, 0) / this.slowSamples.length;
    this.slowSamples = [];
    const next = lowerTier(this.tier);
    if (avg > 26 && next) {
      this.tier = next;
      const q = settingsFor(next);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.maxPixelRatio));
      this.renderer.setSize(this.viewport.width, this.viewport.height, false);
      this.desk.setShadowSize(q.shadowMapSize);
    }
  }

  private isSteamVisible(): boolean {
    if (!this.steamEnabled || this.reducedMotion || document.hidden) return false;
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    return this.frustum.containsPoint(this.desk.steamWorld);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    if (this.disposed || this.contextLost) return;

    const parallaxActive = this.parallaxNow.distanceToSquared(this.parallaxTarget) > 0;
    const full = this.dirty || this.director.moving || parallaxActive;
    // Steam-only frames are throttled to ~30 fps; everything else renders every vsync.
    if (!full && now - this.lastRenderAt < STEAM_FRAME_MS - 2) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.dirty = false;

    const dt = this.lastFrame ? now - this.lastFrame : 16;
    this.lastFrame = now;
    const wasMoving = this.director.moving;
    let animating = this.director.update(now);
    if (wasMoving) {
      if (dt < 250) this.maybeDowngrade(dt);
      if (!animating) this.opts.onMoving(false);
    }

    const k = 1 - Math.exp(-dt / 140);
    this.parallaxNow.lerp(this.parallaxTarget, k);
    if (this.parallaxNow.distanceToSquared(this.parallaxTarget) < 1e-8) this.parallaxNow.copy(this.parallaxTarget);
    else animating = true;

    if (this.zoomAnimating()) {
      const zk = this.reducedMotion ? 1 : 1 - Math.exp(-dt / ZOOM_SMOOTH_MS);
      this.zoomNow.scale += (this.zoomGoal.scale - this.zoomNow.scale) * zk;
      this.zoomNow.shift.lerp(this.zoomGoal.shift, zk);
      if (!this.zoomAnimating() || zk >= 1) {
        this.zoomNow.scale = this.zoomGoal.scale;
        this.zoomNow.shift.copy(this.zoomGoal.shift);
      } else animating = true;
    }
    this.director.apply(this.camera, this.offsetFor(this.parallaxNow), this.zoomNow);
    this.steamVisible = this.isSteamVisible();
    this.desk.steam.setTime(this.reducedMotion ? 2.7 : now / 1000);
    this.desk.setTime(this.reducedMotion ? 2.7 : now / 1000);
    this.render();
    this.lastRenderAt = now;
    this.frames++;
    if (animating || this.steamVisible) this.raf = requestAnimationFrame(this.frame);
    else this.lastFrame = 0;
  };

  private offsetFor(p: Vector3): Vector3 {
    this.camera.updateMatrixWorld();
    this.tmpRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.offset.copy(this.tmpRight).multiplyScalar(p.x);
    this.offset.y += p.y;
    return this.offset;
  }

  private render(): void {
    this.renderer.render(this.desk.scene, this.camera);
    const kind = this.view.host; // the CSS layer's scale is defined by the display that hosts the primary screen
    const k = SCREEN_RESOLUTION[kind].width / this.desk.devices[kind].width;
    this.cssCamera.fov = this.camera.fov;
    this.cssCamera.aspect = this.camera.aspect;
    this.cssCamera.position.copy(this.camera.position).multiplyScalar(k);
    this.cssCamera.quaternion.copy(this.camera.quaternion);
    this.cssCamera.updateProjectionMatrix();
    this.cssCamera.updateMatrixWorld();
    this.cssRenderer.render(this.cssScene, this.cssCamera);
  }
}
