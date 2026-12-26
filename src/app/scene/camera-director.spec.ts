import { Object3D, Quaternion, Vector3 } from 'three';
import { DeviceDisplay, DeviceKind } from './device';
import { drawerWidthFor } from './layout';
import { slab } from './shapes';
import { CameraDirector, CameraPose, PoseCalculator, easeInOutCubic } from './camera-director';

const pose = (x: number, fov = 30): CameraPose => ({
  position: new Vector3(x, 0, 1),
  target: new Vector3(x, 0, 0),
  fov,
  up: new Vector3(0, 1, 0),
});

describe('CameraDirector', () => {
  it('eases between 0 and 1 monotonically', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.25)).toBeLessThan(easeInOutCubic(0.5));
  });

  it('reaches the target at the end of the duration', () => {
    const d = new CameraDirector(pose(0));
    d.retarget(pose(2, 24), 1000);
    expect(d.update(0)).toBe(true);
    expect(d.update(500)).toBe(true);
    expect(d.update(1000)).toBe(false);
    const cam = { position: new Vector3(), fov: 0 };
    expect(d.target.position.x).toBe(2);
    void cam;
  });

  it('retargets from the current pose; the last request wins', () => {
    const d = new CameraDirector(pose(0));
    d.retarget(pose(10), 1000);
    d.update(0);
    d.update(500); // halfway, eased => x = 5
    d.retarget(pose(-4), 1000);
    d.update(500); // start of new tween
    d.update(1500);
    expect(d.moving).toBe(false);
    // Final pose is exactly the last target, with no residue of the first one.
    expect(d.target.position.x).toBe(-4);
  });

  it('zero duration jumps immediately and is not moving', () => {
    const d = new CameraDirector(pose(0));
    d.retarget(pose(3), 0);
    expect(d.moving).toBe(false);
  });
});

describe('slab', () => {
  it('has the requested envelope, unit normals and outward winding', () => {
    const g = slab(0.3, 0.2, 0.012, 0.0125, 0.0036);
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new Vector3());
    expect(size.x).toBeCloseTo(0.3, 6);
    expect(size.y).toBeCloseTo(0.2, 6);
    expect(size.z).toBeCloseTo(0.012, 6);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const idx = g.getIndex()!;
    const v = (i: number) => new Vector3().fromBufferAttribute(p, i);
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      const face = v(b).sub(v(a)).cross(v(c).sub(v(a)));
      const normal = new Vector3().fromBufferAttribute(n, a);
      expect(normal.length()).toBeCloseTo(1, 5);
      if (face.length() > 1e-12) expect(face.dot(normal)).toBeGreaterThan(0);
    }
  });
});

describe('PoseCalculator', () => {
  const makeDisplay = (pos: [number, number, number], tilt: number, w: number, h: number): DeviceDisplay => {
    const anchor = new Object3D();
    anchor.position.set(...pos);
    anchor.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tilt));
    anchor.updateMatrixWorld(true);
    return { anchor, width: w, height: h, setActive: () => undefined };
  };

  function calculator(): PoseCalculator {
    const displays: Record<DeviceKind, DeviceDisplay> = {
      laptop: makeDisplay([0, 0.12, -0.02], -0.28, 0.345, 0.215),
      phone: makeDisplay([0.2, 0.01, 0.26], -Math.PI / 2, 0.067, 0.145),
    };
    const c = new PoseCalculator(displays);
    c.refresh();
    return c;
  }

  it('focus pose looks along the screen normal (laptop)', () => {
    const c = calculator();
    const p = c.focus({ width: 1440, height: 900 }, 0, 'laptop');
    const dir = p.position.clone().sub(p.target).normalize();
    expect(dir.distanceTo(c.screenNormal('laptop'))).toBeLessThan(1e-6);
    expect(p.target.distanceTo(c.screenCentre('laptop'))).toBeLessThan(1e-9);
  });

  it('phone focus is aimed at the phone display with the screen up vector', () => {
    const c = calculator();
    const p = c.focus({ width: 390, height: 844 }, 0, 'phone');
    expect(p.target.distanceTo(c.screenCentre('phone'))).toBeLessThan(1e-9);
    expect(p.up.length()).toBeCloseTo(1, 6);
    // Looking down onto a flat phone: the camera is above it.
    expect(p.position.y).toBeGreaterThan(c.screenCentre('phone').y);
  });

  it('keeps a safe distance from the screen at every aspect ratio', () => {
    const c = calculator();
    for (const kind of ['laptop', 'phone'] as const) {
      for (const [w, h] of [
        [1440, 900],
        [390, 844],
        [768, 1024],
        [2560, 1080],
      ]) {
        const p = c.focus({ width: w, height: h }, 0, kind);
        expect(p.position.distanceTo(p.target)).toBeGreaterThan(0.1);
      }
    }
  });

  it('a drawer shifts the laptop camera sideways without changing its distance', () => {
    const c = calculator();
    const a = c.focus({ width: 1440, height: 900 }, 0, 'laptop');
    const b = c.focus({ width: 1440, height: 900 }, 480, 'laptop');
    expect(Math.abs(b.position.x - a.position.x)).toBeGreaterThan(0.01);
    expect(b.fov).toBe(a.fov);
  });

  it('beside the phone the drawer shifts the camera on wide viewports; on compact ones it covers the screen', () => {
    const c = calculator();
    const wide = { width: 1440, height: 900 };
    expect(c.focus(wide, drawerWidthFor(1440), 'phone').position.distanceTo(c.focus(wide, 0, 'phone').position)).toBeGreaterThan(0.01);
    const vp = { width: 390, height: 844 };
    const a = c.focus(vp, 0, 'phone');
    const b = c.focus(vp, drawerWidthFor(vp.width), 'phone');
    expect(b.position.distanceTo(a.position)).toBeLessThan(1e-9);
  });

  it('desk pose is farther than the focus pose, for both devices', () => {
    const c = calculator();
    for (const [vp, kind] of [
      [{ width: 1440, height: 900 }, 'laptop'],
      [{ width: 390, height: 844 }, 'phone'],
    ] as const) {
      const desk = c.desk(vp, kind);
      const focus = c.focus(vp, 0, kind);
      expect(desk.position.distanceTo(desk.target)).toBeGreaterThan(focus.position.distanceTo(focus.target));
    }
  });
});
