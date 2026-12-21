import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { DeviceDisplay, DeviceKind } from './device';

export interface CameraPose {
  readonly position: Vector3;
  readonly target: Vector3;
  readonly up: Vector3;
  readonly fov: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export type ViewKind = 'desk' | 'focus';

const WORLD_UP = new Vector3(0, 1, 0);
const DESK_FOV = 30;
const FOCUS_FOV = 24;
const PHONE_FOCUS_FOV = 26;
const rad = (d: number) => (d * Math.PI) / 180;

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Distance at which a w x h rectangle fills `fill` of a viewport of the given aspect. */
function fitDistance(w: number, h: number, fovDeg: number, aspect: number, fill: number): number {
  const t = Math.tan(rad(fovDeg) / 2);
  return Math.max(h / (2 * t * fill), w / (2 * t * aspect * fill));
}

interface Frame {
  readonly centre: Vector3;
  readonly normal: Vector3;
  readonly up: Vector3;
  readonly width: number;
  readonly height: number;
}

/**
 * Pure pose maths. Poses derive from each display's world transform and the viewport, never from
 * pixel coordinates, so they remain valid for any aspect ratio and device.
 */
export class PoseCalculator {
  private readonly frames: Record<DeviceKind, Frame>;
  private readonly phoneCentre = new Vector3();

  constructor(private readonly displays: Record<DeviceKind, DeviceDisplay>) {
    const empty = (d: DeviceDisplay): Frame => ({ centre: new Vector3(), normal: new Vector3(), up: new Vector3(), width: d.width, height: d.height });
    this.frames = { laptop: empty(displays.laptop), phone: empty(displays.phone) };
  }

  /** Call once the scene graph is final (the anchors never move afterwards). */
  refresh(): void {
    const q = new Quaternion();
    for (const kind of ['laptop', 'phone'] as const) {
      const d = this.displays[kind];
      const f = this.frames[kind];
      d.anchor.updateWorldMatrix(true, false);
      d.anchor.getWorldPosition(f.centre);
      d.anchor.getWorldQuaternion(q);
      f.normal.set(0, 0, 1).applyQuaternion(q).normalize();
      f.up.set(0, 1, 0).applyQuaternion(q).normalize();
    }
    this.phoneCentre.copy(this.frames.phone.centre);
  }

  screenCentre(kind: DeviceKind): Vector3 {
    return this.frames[kind].centre;
  }
  screenNormal(kind: DeviceKind): Vector3 {
    return this.frames[kind].normal;
  }

  desk(vp: Viewport, kind: DeviceKind): CameraPose {
    const aspect = vp.width / vp.height;
    if (kind === 'phone') return this.phoneDesk(aspect);
    const f = this.frames.laptop;
    const compact = aspect < 1.25;
    const az = rad(compact ? 9 : 15);
    const el = rad(compact ? 20 : 23);
    let target: Vector3;
    let dist: number;
    if (compact) {
      target = f.centre.clone();
      const fill = aspect < 0.9 ? 0.84 : 0.76;
      dist = fitDistance(f.width, f.height, DESK_FOV, aspect, fill) * 1.04;
    } else {
      // Tight product-shot framing: the MacBook screen is the focal point (about half the viewport width).
      target = new Vector3(0.02, 0.05, 0.14);
      dist = fitDistance(1.08, 0.74, DESK_FOV, aspect, 1);
    }
    const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    return { position: target.clone().addScaledVector(dir, dist), target, up: WORLD_UP.clone(), fov: DESK_FOV };
  }

  /** Mobile wide shot: the angled iPhone is the hero, MacBook and props behind it. */
  private phoneDesk(aspect: number): CameraPose {
    const target = this.phoneCentre.clone().add(new Vector3(-0.012, 0.0, -0.035));
    const az = rad(-8);
    const el = rad(36);
    const fov = 34;
    const dist = fitDistance(0.235, 0.34, fov, aspect, 1);
    const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    return { position: target.clone().addScaledVector(dir, dist), target, up: WORLD_UP.clone(), fov };
  }

  /** Straight-on pose aligned to the display; `drawerPx` reserves room on the right (laptop only). */
  focus(vp: Viewport, drawerPx: number, kind: DeviceKind): CameraPose {
    const aspect = vp.width / vp.height;
    const f = this.frames[kind];
    if (kind === 'phone') {
      // Upright portrait: look down the screen normal, tipped 12 degrees from the user's side.
      const fillV = Math.min(0.9, Math.max(0.68, 1 - 168 / vp.height));
      const dist = fitDistance(f.width, f.height, PHONE_FOCUS_FOV, aspect, fillV);
      const tilt = rad(12);
      const dir = f.normal.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(f.up, -Math.sin(tilt));
      return { position: f.centre.clone().addScaledVector(dir, dist), target: f.centre.clone(), up: f.up.clone(), fov: PHONE_FOCUS_FOV };
    }
    const freeAspect = Math.max(0.35, (vp.width - drawerPx) / vp.height);
    const fill = aspect < 0.9 ? 0.97 : 0.9;
    const dist = fitDistance(f.width, f.height, FOCUS_FOV, freeAspect, fill);
    const position = f.centre.clone().addScaledVector(f.normal, dist);
    const target = f.centre.clone();
    if (drawerPx > 0) {
      const right = new Vector3().crossVectors(WORLD_UP, f.normal).normalize();
      const shift = (drawerPx / vp.width) * dist * Math.tan(rad(FOCUS_FOV) / 2) * aspect;
      position.addScaledVector(right, shift);
      target.addScaledVector(right, shift);
    }
    return { position, target, up: WORLD_UP.clone(), fov: FOCUS_FOV };
  }
}

/** Retargetable time-based camera tween. The last `retarget` always wins, starting from the current pose. */
export interface CameraZoom {
  scale: number;
  shift: Vector3;
}

export class CameraDirector {
  readonly current: { position: Vector3; target: Vector3; up: Vector3; fov: number };
  private from: CameraPose;
  private to: CameraPose;
  private start: number | null = null;
  private duration = 0;
  private active = false;

  constructor(initial: CameraPose) {
    this.current = { position: initial.position.clone(), target: initial.target.clone(), up: initial.up.clone(), fov: initial.fov };
    this.from = initial;
    this.to = initial;
  }

  get moving(): boolean {
    return this.active;
  }

  get target(): CameraPose {
    return this.to;
  }

  retarget(to: CameraPose, durationMs: number): void {
    this.from = { position: this.current.position.clone(), target: this.current.target.clone(), up: this.current.up.clone(), fov: this.current.fov };
    this.to = to;
    this.duration = durationMs;
    this.start = null;
    this.active = durationMs > 0;
    if (!this.active) this.jump(to);
  }

  jump(to: CameraPose): void {
    this.to = to;
    this.from = to;
    this.active = false;
    this.current.position.copy(to.position);
    this.current.target.copy(to.target);
    this.current.up.copy(to.up);
    this.current.fov = to.fov;
  }

  update(now: number): boolean {
    if (!this.active) return false;
    this.start ??= now;
    const t = Math.min(1, (now - this.start) / this.duration);
    const k = easeInOutCubic(t);
    this.current.position.lerpVectors(this.from.position, this.to.position, k);
    this.current.target.lerpVectors(this.from.target, this.to.target, k);
    this.current.up.lerpVectors(this.from.up, this.to.up, k).normalize();
    this.current.fov = this.from.fov + (this.to.fov - this.from.fov) * k;
    if (t >= 1) this.active = false;
    return this.active;
  }

  /**
   * Writes the pose to `camera`. `zoom` is the visitor's inspection transform: a uniform scale about a point
   * (x -> scale * x + shift) applied to camera position and look target, so the view direction, FOV and
   * perspective never change; only the camera dolly does.
   */
  apply(camera: PerspectiveCamera, offset: Vector3, zoom?: CameraZoom): void {
    const sc = zoom?.scale ?? 1;
    camera.position.copy(this.current.position);
    if (zoom) camera.position.multiplyScalar(sc).add(zoom.shift);
    camera.position.add(offset);
    camera.up.copy(this.current.up);
    camera.fov = this.current.fov;
    const t = this.current.target;
    if (zoom) camera.lookAt(t.x * sc + zoom.shift.x + offset.x, t.y * sc + zoom.shift.y + offset.y, t.z * sc + zoom.shift.z + offset.z);
    else camera.lookAt(t.x + offset.x, t.y + offset.y, t.z + offset.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
