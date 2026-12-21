import {
  BoxGeometry,
  DoubleSide,
  Group,
  CylinderGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoBlending,
  NormalBlending,
  Object3D,
  ShapeGeometry,
  Vector2,
} from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DeviceDisplay } from './device';
import { roundedRectShape, slab } from './shapes';

/**
 * iPhone 17 Pro (Cosmic Orange aluminium unibody). Envelope from Apple's published specification:
 * 150.0 x 71.9 x 8.75 mm, 6.3-inch 2622 x 1206 display (aspect 2.174, so 66.9 x 145.4 mm active area).
 * Button positions, bezel and corner radii are estimated from Apple's photographs. The phone lies
 * face-up; its raised rear camera plateau (full-width band over the top ~36 % of the back, three lens
 * barrels in a triangle, flash, LiDAR and microphone) is real geometry, and because the plateau is
 * ~3.6 mm tall the phone rests tilted ~2 degrees on it, as the real device does.
 */
export const IPHONE = {
  width: 0.0719,
  height: 0.15,
  thickness: 0.00875,
  /** Rear camera plateau: depth from the top edge, and how far it stands proud of the back. */
  plateauDepth: 0.0545,
  plateauHeight: 0.0036,
  screenWidth: 0.0669,
  screenHeight: 0.1454,
} as const;

export function buildIphone(): { group: Group; display: DeviceDisplay } {
  const { width: W, height: H, thickness: T, screenWidth: sw, screenHeight: sh } = IPHONE;

  const frame = new MeshPhysicalMaterial({
    name: 'cosmic-orange-aluminium',
    color: 0xe0753a,
    metalness: 0.9,
    roughness: 0.36,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1,
  });
  const glass = new MeshPhysicalMaterial({
    name: 'front-glass',
    color: 0x020203,
    roughness: 0.05,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.22,
  });
  const bezel = new MeshStandardMaterial({ name: 'bezel-glass', color: 0x010101, roughness: 0.38, metalness: 0, envMapIntensity: 0.12 });
  const black = new MeshStandardMaterial({ color: 0x000000, roughness: 0.9, envMapIntensity: 0.05 });

  const group = new Group();
  group.name = 'iphone-17-pro';
  // Resting pose: the bottom edge and the plateau's lower edge touch the desk; the top end lifts by the plateau.
  const { plateauDepth: PD, plateauHeight: PH } = IPHONE;
  const tilt = new Group();
  tilt.position.z = H / 2;
  tilt.rotation.x = Math.atan(PH / (H - PD));
  group.add(tilt);
  const inner = new Group();
  inner.position.z = -H / 2;
  tilt.add(inner);

  // Body (shape's Y axis becomes the phone's length, laid flat on the desk).
  const body = new Mesh(toCreasedNormals(slab(W, H, T, 0.0105, 0.0016).rotateX(-Math.PI / 2), 0.7), frame);
  body.name = 'iphone-body';
  body.position.y = T / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  inner.add(body);

  // Front glass with its black border.
  const front = new Mesh(new ShapeGeometry(roundedRectShape(W - 0.0007, H - 0.0007, 0.0102), 12), bezel);
  front.rotation.x = -Math.PI / 2;
  front.position.y = T + 0.00008;
  inner.add(front);

  // Side buttons: left Action + volume, right power + Camera Control.
  const btn = (len: number, side: 1 | -1, y: number, protrude = 0.0006) => {
    const m = new Mesh(new BoxGeometry(0.0022 + protrude, 0.0034, len), frame);
    m.position.set(side * (W / 2 + protrude / 2 - 0.0011), T / 2, y);
    inner.add(m);
  };
  btn(0.0085, -1, -0.0405);
  btn(0.0125, -1, -0.0225);
  btn(0.0125, -1, -0.0055);
  btn(0.0215, 1, -0.0225);
  btn(0.0095, 1, 0.0345, 0.0003);

  // USB-C port on the bottom edge.
  const port = new Mesh(new ShapeGeometry(roundedRectShape(0.0085, 0.0028, 0.0014)), black);
  port.position.set(0, T / 2, H / 2 + 0.0001);
  inner.add(port);

  buildCameraPlateau(inner, frame, black);

  // Display anchor: +z = screen normal (world up when lying flat), +y = screen top (-z on the desk).
  const anchor = new Object3D();
  anchor.name = 'display-anchor-phone';
  anchor.rotation.x = -Math.PI / 2;
  anchor.position.y = T + 0.0002;
  inner.add(anchor);

  const screenShape = () => new ShapeGeometry(roundedRectShape(sw, sh, 0.0087), 14);
  const hole = new Mesh(
    screenShape(),
    new MeshBasicMaterial({ name: 'display-hole', color: 0x000000, opacity: 0, blending: NoBlending, side: DoubleSide, toneMapped: false }),
  );
  anchor.add(hole);
  const off = new Mesh(screenShape(), glass);
  off.visible = false;
  anchor.add(off);

  // Dynamic Island: black pill over the display (125 x 37 pt of 402 x 874 pt, 11 pt from the top).
  const island = new Mesh(new ShapeGeometry(roundedRectShape(sw * (125 / 402), sh * (37 / 874), sh * (18.5 / 874)), 12), black);
  island.position.set(0, sh / 2 - sh * ((11 + 18.5) / 874), 0.00012);
  anchor.add(island);

  const sheen = new Mesh(
    screenShape(),
    new MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.035, blending: NormalBlending, depthWrite: false, toneMapped: false }),
  );
  sheen.position.z = 0.0003;
  anchor.add(sheen);

  return {
    group,
    display: {
      anchor,
      width: sw,
      height: sh,
      setActive(active: boolean) {
        hole.visible = active;
        off.visible = !active;
      },
    },
  };
}


/**
 * Rear camera plateau, built on the back face (y = 0) and standing proud downwards (-y), toward the desk.
 * Layout follows Apple's photographs of the 17 Pro: three lenses in a triangle on the left, flash / LiDAR /
 * microphone on the right. Dimensions are estimates from those photographs.
 */
function buildCameraPlateau(parent: Group, frame: MeshPhysicalMaterial, black: MeshStandardMaterial): void {
  const { width: W, height: H, plateauDepth: PD, plateauHeight: PH } = IPHONE;
  const rear = new Group();
  rear.name = 'rear-camera-plateau';
  parent.add(rear);

  // Lower-back glass panel (Ceramic Shield patch for wireless charging), slightly glossier than the aluminium.
  const backGlass = new MeshPhysicalMaterial({ name: 'back-glass', color: 0xd9692f, roughness: 0.22, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.9 });
  const patch = new Mesh(new ShapeGeometry(roundedRectShape(W - 0.0075, H - PD - 0.0095, 0.0075), 10), backGlass);
  patch.rotation.x = Math.PI / 2;
  patch.position.set(0, -0.0001, PD / 2 + 0.0004);
  rear.add(patch);

  // The plateau itself: same aluminium, full width, rounded lower corners (the slab's own corners).
  const plateau = new Mesh(toCreasedNormals(slab(W - 0.0004, PD, PH, 0.0085, 0.0011).rotateX(-Math.PI / 2), 0.7), frame);
  plateau.name = 'camera-plateau';
  plateau.position.set(0, -PH / 2 + 0.0002, -H / 2 + PD / 2);
  plateau.castShadow = true;
  rear.add(plateau);

  // Shared materials.
  const ring = new MeshPhysicalMaterial({ name: 'lens-ring', color: 0xc8672f, metalness: 1, roughness: 0.2, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 1.2 });
  const glass = new MeshPhysicalMaterial({ name: 'lens-glass', color: 0x05060a, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, iridescence: 0.6, iridescenceIOR: 1.6 });
  const coat = new MeshPhysicalMaterial({ name: 'lens-coating', color: 0x2a2f6b, metalness: 0.6, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.8 });
  const flashMat = new MeshStandardMaterial({ name: 'flash', color: 0xf2e7c8, roughness: 0.35, metalness: 0.1 });

  const barrel = (x: number, zFromTop: number, outer: number) => {
    const g = new Group();
    g.position.set(x, -PH + 0.0002, -H / 2 + zFromTop);
    g.rotation.x = Math.PI; // build "up", mount facing down from the back
    // Profile (r, h): stepped, filleted metal barrel, hollow in the middle so the glass sits recessed.
    const h = 0.0021;
    const pts: Vector2[] = [
      new Vector2(outer, 0), new Vector2(outer, h * 0.78), new Vector2(outer - 0.00018, h * 0.93), new Vector2(outer - 0.0006, h),
      new Vector2(outer - 0.0013, h), new Vector2(outer - 0.0016, h * 0.86), new Vector2(outer - 0.0016, h * 0.35), new Vector2(0.0001, h * 0.35),
    ];
    const body = new Mesh(new LatheGeometry(pts, 40), ring);
    body.castShadow = true;
    g.add(body);
    const lens = new Mesh(new CylinderGeometry(outer - 0.0017, outer - 0.0017, 0.0002, 40), glass);
    lens.position.y = h * 0.35 + 0.0001;
    g.add(lens);
    const mid = new Mesh(new CylinderGeometry(outer * 0.52, outer * 0.52, 0.00025, 36), coat);
    mid.position.y = h * 0.35 + 0.00028;
    g.add(mid);
    const core = new Mesh(new CylinderGeometry(outer * 0.3, outer * 0.3, 0.0003, 28), glass);
    core.position.y = h * 0.35 + 0.00045;
    g.add(core);
    rear.add(g);
  };
  barrel(-0.0185, 0.0145, 0.00875);
  barrel(-0.0185, 0.0400, 0.00875);
  barrel(0.0050, 0.0272, 0.00875);

  const disc = (x: number, z: number, r: number, mat: MeshStandardMaterial | MeshPhysicalMaterial, ringMat?: MeshPhysicalMaterial) => {
    const g = new Group();
    g.position.set(x, -PH + 0.0002, -H / 2 + z);
    g.rotation.x = Math.PI;
    if (ringMat) {
      const r1 = new Mesh(new LatheGeometry([new Vector2(r + 0.0007, 0), new Vector2(r + 0.0007, 0.0007), new Vector2(r + 0.0002, 0.0008), new Vector2(r, 0.0004), new Vector2(0.0001, 0.0004)], 28), ringMat);
      g.add(r1);
    }
    const d = new Mesh(new CylinderGeometry(r, r, 0.0003, 28), mat);
    d.position.y = ringMat ? 0.0004 : 0.0002;
    g.add(d);
    rear.add(g);
  };
  disc(0.0235, 0.0120, 0.0031, flashMat, ring); // flash
  disc(0.0235, 0.0405, 0.0029, glass, ring); // LiDAR scanner
  disc(0.0235, 0.0272, 0.0009, black); // microphone
}
