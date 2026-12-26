import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { ExtrudeGeometry, Path, RepeatWrapping } from 'three';
import { coffeeTexture, leatherMaps, linenMaps, meshFabric, pageEdgeTexture, panelTexture } from './textures';
import { roundedRectShape, slab, smoothProfile } from './shapes';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Supporting desk objects: visual context only, no interactions in Phase 1.x. */
export interface PropContext {
  readonly blob: Texture;
}

function shadowMesh(geo: BufferGeometry, mat: Material | Material[], cast = true): Mesh {
  const m = new Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function blob(ctx: PropContext, w: number, d: number, opacity = 0.5): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(w, d),
    new MeshBasicMaterial({ map: ctx.blob, transparent: true, opacity, depthWrite: false, toneMapped: false, color: 0x000000 }),
  );
  mesh.name = 'contact-shadow';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.0004;
  mesh.renderOrder = 1;
  return mesh;
}

export function buildLamp(ctx: PropContext): { group: Group; light: PointLight } {
  const brass = new MeshStandardMaterial({ name: 'brass', color: 0xc99a55, metalness: 1, roughness: 0.26, envMapIntensity: 1.2 });
  const linen = linenMaps();
  linen.map.repeat.set(13, 4);
  linen.bumpMap.repeat.set(13, 4);
  linen.emissiveMap.repeat.set(1, 1);
  linen.emissiveMap.wrapS = linen.emissiveMap.wrapT = RepeatWrapping;
  // Back-lit linen: the bulb shows through the weave (brightest at bulb height), not a flat white cone.
  const shadeMat = new MeshStandardMaterial({
    name: 'lampshade-linen',
    color: 0xf1e9d9,
    map: linen.map,
    bumpMap: linen.bumpMap,
    bumpScale: 0.9,
    roughness: 0.95,
    metalness: 0,
    side: DoubleSide,
    emissive: 0xffb866,
    emissiveMap: linen.emissiveMap,
    emissiveIntensity: 0.55,
  });
  const group = new Group();
  group.name = 'lamp';
  group.add(blob(ctx, 0.24, 0.24, 0.55));

  // Weighted base: turned brass foot sitting on the desk (profile starts at y = 0).
  const foot = shadowMesh(
    new LatheGeometry(
      smoothProfile([[0.054, 0], [0.0568, 0.0008], [0.058, 0.003], [0.058, 0.006], [0.0555, 0.0092], [0.048, 0.0125], [0.034, 0.0148], [0.02, 0.0162], [0.011, 0.0178], [0.0072, 0.0205], [0.0042, 0.024]], 48),
      112,
    ),
    brass,
  );
  group.add(foot);
  // Rubber pad so the foot visibly rests on (and grips) the desk.
  const pad = new Mesh(new CylinderGeometry(0.052, 0.052, 0.0012, 96), new MeshStandardMaterial({ name: 'rubber', color: 0x161616, roughness: 0.9 }));
  pad.position.y = 0.0006;
  group.add(pad);

  // Continuous stem from the foot up to the shade spider (nothing floats).
  const stem = shadowMesh(new CylinderGeometry(0.0042, 0.0042, 0.275, 32), brass);
  stem.position.y = 0.02 + 0.275 / 2 - 0.004;
  group.add(stem);
  const socket = shadowMesh(new CylinderGeometry(0.014, 0.017, 0.034, 48), new MeshStandardMaterial({ name: 'socket-ceramic', color: 0x2a2623, roughness: 0.5, metalness: 0.2 }));
  socket.position.y = 0.17;
  group.add(socket);
  const collar = shadowMesh(new CylinderGeometry(0.009, 0.009, 0.008, 20), brass);
  collar.position.y = 0.286;
  group.add(collar);
  // Three spokes (harp) from the stem top to the shade's upper rim.
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const from = new Vector3(0, 0.286, 0);
    const to = new Vector3(Math.cos(ang) * 0.066, 0.294, Math.sin(ang) * 0.066);
    const dir = to.clone().sub(from);
    const spoke = shadowMesh(new CylinderGeometry(0.0011, 0.0011, dir.length(), 8), brass);
    spoke.position.copy(from).add(to).multiplyScalar(0.5);
    spoke.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    group.add(spoke);
  }
  // Cable grommet at the rear of the foot (where the power lead leaves).
  const grommet = new Mesh(new CylinderGeometry(0.0034, 0.0034, 0.006, 16), new MeshStandardMaterial({ name: 'grommet', color: 0x0e0e0e, roughness: 0.7 }));
  grommet.rotation.x = Math.PI / 2;
  grommet.position.set(0, 0.007, -0.057);
  group.add(grommet);

  const shade = shadowMesh(new CylinderGeometry(0.066, 0.1, 0.16, 112, 1, true), shadeMat);
  shade.position.y = 0.215;
  shade.name = 'lamp-shade';
  group.add(shade);
  for (const [y, r] of [[0.135, 0.1], [0.295, 0.066]] as const) {
    const rim = new Mesh(new TorusGeometry(r, 0.0012, 10, 112), shadeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    group.add(rim);
  }

  const bulb = new Mesh(new SphereGeometry(0.02, 20, 14), new MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }));
  bulb.position.y = 0.19;
  group.add(bulb);

  const light = new PointLight(0xffc27a, 0.5, 1.4, 2);
  light.name = 'lamp-light';
  light.position.y = 0.19;
  group.add(light);
  return { group, light };
}

export function buildNotebook(ctx: PropContext): Group {
  const group = new Group();
  group.name = 'notebook';
  group.add(blob(ctx, 0.27, 0.32, 0.6));

  const W = 0.148; // along x (spine at -x)
  const D = 0.21; // along z
  const T = 0.0185; // total thickness
  const board = 0.0025;
  const leather = leatherMaps(8);
  for (const t of [leather.map, leather.roughnessMap, leather.normalMap]) t.repeat.set(1 / 0.04, 1 / 0.04);
  const coverMat = new MeshPhysicalMaterial({
    name: 'notebook-leather', color: 0xffffff, map: leather.map, roughnessMap: leather.roughnessMap, normalMap: leather.normalMap,
    normalScale: new Vector2(0.9, 0.9), roughness: 1, metalness: 0, sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0x2a2c31,
  });
  const edgeTex = pageEdgeTexture();
  const edgeMat = new MeshStandardMaterial({ name: 'page-edge', map: edgeTex, roughness: 0.95 });
  const paperMat = new MeshStandardMaterial({ name: 'paper', color: 0xe9e1cd, roughness: 0.95 });

  // Boards (true plan corners + bevel), spine (half-round), and the page block between them.
  const boardGeo = () => slab(W, D, board, 0.006, 0.0009).rotateX(-Math.PI / 2);
  const back = shadowMesh(boardGeo(), coverMat);
  back.position.set(0, board / 2, 0);
  const front = shadowMesh(boardGeo(), coverMat);
  front.position.set(0, T - board / 2, 0);
  group.add(back, front);

  const spineR = T / 2;
  const spineMat = coverMat.clone();
  spineMat.side = DoubleSide;
  // Side = leather; the two half-disc ends show the stacked leaves, as on a real hardback.
  const spine = shadowMesh(new CylinderGeometry(spineR, spineR, D, 48, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2), [spineMat, edgeMat, edgeMat]);
  spine.position.set(-W / 2 + 0.0004, T / 2, 0);
  group.add(spine);

  const inset = 0.0035;
  const pw = W - inset - 0.004;
  const pagesH = T - 2 * board - 0.0006;
  const pages = shadowMesh(new BoxGeometry(pw, pagesH, D - 2 * inset), [edgeMat, paperMat, paperMat, paperMat, edgeMat, edgeMat]);
  pages.position.set(-W / 2 + 0.004 + pw / 2, T / 2, 0);
  group.add(pages);

  // Elastic closure: a grosgrain loop around the book, near the fore-edge.
  const bandW = 0.0095;
  const gap = 0.0007;
  const outer = roundedRectShape(D + 2 * gap + 0.0016, T + 2 * gap + 0.0016, T / 2 + gap);
  const inner = new Path(roundedRectShape(D + 2 * gap, T + 2 * gap, T / 2 + gap - 0.0008).getPoints(24));
  outer.holes.push(inner);
  const bandGeo = new ExtrudeGeometry(outer, { depth: bandW, bevelEnabled: false, curveSegments: 24 });
  bandGeo.translate(0, 0, -bandW / 2).rotateY(Math.PI / 2);
  const band = shadowMesh(
    bandGeo,
    new MeshStandardMaterial({ name: 'elastic-band', color: 0x9a7440, roughness: 0.72, metalness: 0 }),
  );
  band.position.set(W / 2 - 0.028, T / 2, 0);
  group.add(band);

  // Pen resting across the cover: barrel radius 3.6 mm, contact with the cover top.
  const pen = buildPen();
  pen.position.set(-0.012, T + 0.0036, 0.028);
  pen.rotation.y = -0.42;
  group.add(pen);
  return group;
}

/** Ballpoint pen: lathed satin-enamel barrel, rubberised grip, polished tip and cap, flat spring clip. Axis = +x. */
function buildPen(): Group {
  const g = new Group();
  g.name = 'pen';
  const enamel = new MeshPhysicalMaterial({ name: 'pen-enamel', color: 0x1c1e22, metalness: 0.15, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 1 });
  const chrome = new MeshStandardMaterial({ name: 'pen-chrome', color: 0xd6d8db, metalness: 1, roughness: 0.16, envMapIntensity: 1.3 });
  const gold = new MeshStandardMaterial({ name: 'pen-gold', color: 0xc99a55, metalness: 1, roughness: 0.22, envMapIntensity: 1.2 });
  const grip = new MeshStandardMaterial({ name: 'pen-grip', color: 0x0e0f11, metalness: 0, roughness: 0.72 });
  const lathe = (pts: [number, number][], mat: Material, segs = 36) => {
    const geo = new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), segs).rotateZ(-Math.PI / 2);
    const m = shadowMesh(geo, mat);
    g.add(m);
  };
  const R = 0.0036;
  // Lathe axis = y before rotation; after rotateZ(-90deg) it points along +x (tip at -x, cap at +x).
  lathe([[0.00022, -0.0735], [0.0007, -0.0722], [0.0013, -0.0686], [0.0021, -0.0625], [0.0025, -0.0600]], chrome, 28); // tip cone
  lathe([[0.0025, -0.0600], [0.0027, -0.0596], [0.0030, -0.0585], [0.0033, -0.0510], [0.0035, -0.0430], [0.0036, -0.0405]], grip); // grip
  lathe([[0.0036, -0.0405], [0.0039, -0.0402], [0.0039, -0.0392], [0.0036, -0.0389]], chrome); // collar
  lathe([[R, -0.0389], [R + 0.0002, -0.0300], [R + 0.0002, 0.0420], [R, 0.0560], [R - 0.0004, 0.0630], [0.0031, 0.0660]], enamel); // barrel
  lathe([[0.0031, 0.0660], [0.0034, 0.0664], [0.0034, 0.0672], [0.0031, 0.0676]], gold); // ring
  lathe([[0.0031, 0.0676], [0.0033, 0.0690], [0.0030, 0.0715], [0.0017, 0.0732], [0.0, 0.0735]], chrome); // end cap
  // Clip: a thin spring strip on top of the barrel with a rounded free end that lifts slightly.
  const clip = new Mesh(new BoxGeometry(0.036, 0.0005, 0.0026), chrome);
  clip.position.set(0.0475, R + 0.0006, 0);
  clip.rotation.z = 0.012;
  clip.castShadow = true;
  g.add(clip);
  const clipEnd = new Mesh(new SphereGeometry(0.0014, 14, 10), chrome);
  clipEnd.position.set(0.0475 - 0.018, R + 0.0009, 0);
  clipEnd.castShadow = true;
  g.add(clipEnd);
  const clipHinge = new Mesh(new BoxGeometry(0.0045, 0.0019, 0.0032), chrome);
  clipHinge.position.set(0.0659, R + 0.0008, 0);
  g.add(clipHinge);
  return g;
}

/** Outer wall profile (r, y) of the mug; reused to wrap the logo decal exactly. */
const MUG_OUTER: readonly [number, number][] = [
  [0, 0], [0.030, 0], [0.0338, 0.0012], [0.0364, 0.005], [0.0372, 0.010],
  [0.0386, 0.050], [0.0399, 0.090], [0.0402, 0.094],
];
const MUG_RIM: readonly [number, number][] = [
  [0.0399, 0.0955], [0.0391, 0.0963], [0.0383, 0.0958], [0.0377, 0.0945],
];
const MUG_INNER: readonly [number, number][] = [
  [0.0368, 0.093], [0.036, 0.060], [0.0351, 0.020], [0.0344, 0.012], [0.033, 0.0095], [0, 0.009],
];

function outerRadiusAt(y: number): number {
  for (let i = 1; i < MUG_OUTER.length; i++) {
    const [r0, y0] = MUG_OUTER[i - 1]!;
    const [r1, y1] = MUG_OUTER[i]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return MUG_OUTER[MUG_OUTER.length - 1]![0];
}

export interface Mug {
  readonly group: Group;
  /** Local position of the coffee surface centre, for the steam emitter. */
  readonly steamOrigin: Vector3;
  /** Assign `map` once the logo texture is loaded, then set `visible = true`. */
  readonly decal: Mesh;
}

export function buildMug(ctx: PropContext): Mug {
  const group = new Group();
  group.name = 'mug';
  group.add(blob(ctx, 0.16, 0.16, 0.55));

  const ceramic = new MeshPhysicalMaterial({
    name: 'ceramic-charcoal',
    color: 0x1b1c1f,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1,
  });
  const profile = [...MUG_OUTER, ...MUG_RIM, ...MUG_INNER].map(([r, y]) => new Vector2(r, y));
  const body = shadowMesh(new LatheGeometry(profile, 128), ceramic);
  group.add(body);

  // Coffee, filled to ~80%.
  const coffee = new Mesh(
    new CircleGeometry(0.0352, 112),
    new MeshPhysicalMaterial({ name: 'coffee', map: coffeeTexture(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.0775;
  coffee.receiveShadow = true;
  group.add(coffee);

  // Handle: swept tube.
  const curve = new CatmullRomCurve3([
    new Vector3(0.0385, 0.082, 0),
    new Vector3(0.0585, 0.08, 0),
    new Vector3(0.0685, 0.058, 0),
    new Vector3(0.0635, 0.032, 0),
    new Vector3(0.0375, 0.022, 0),
  ]);
  const handle = shadowMesh(new TubeGeometry(curve, 48, 0.0046, 24, false), ceramic);
  handle.scale.z = 0.82;
  group.add(handle);

  // Logo decal: a lathe slice of the *same* outer profile, pushed out 0.15 mm, so it wraps the curve exactly.
  const yLow = 0.021;
  const yHigh = 0.071;
  const rows = 14;
  const pts: Vector2[] = [];
  for (let i = 0; i < rows; i++) {
    const y = yLow + ((yHigh - yLow) * i) / (rows - 1);
    pts.push(new Vector2(outerRadiusAt(y) + 0.00015, y));
  }
  const arc = (yHigh - yLow) / outerRadiusAt((yLow + yHigh) / 2);
  const decal = new Mesh(
    new LatheGeometry(pts, 56, -arc / 2, arc),
    new MeshPhysicalMaterial({
      name: 'angular-cafe-print',
      transparent: true,
      roughness: 0.42,
      metalness: 0,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  decal.name = 'angular-cafe-decal';
  decal.visible = false; // shown when the supplied artwork has loaded
  decal.renderOrder = 3;
  group.add(decal);

  return { group, steamOrigin: new Vector3(0, 0.082, 0), decal };
}

export function buildSpeaker(ctx: PropContext): { group: Group; glow: ShaderMaterial } {
  const group = new Group();
  group.name = 'speaker';
  group.add(blob(ctx, 0.22, 0.22, 0.6));
  // One continuous silhouette: tucked base, faintly bellied wall and a generous rolled shoulder. The profile is
  // resampled by arc length, so the knit keeps one even, near-square stitch from the foot to the rim.
  const profile = smoothProfile(
    [
      [0.0400, 0.0000], [0.0448, 0.0010], [0.0486, 0.0042], [0.0509, 0.0095], [0.0520, 0.0180], [0.0526, 0.0420], [0.0528, 0.0750],
      [0.0526, 0.1060], [0.0520, 0.1240], [0.0508, 0.1360], [0.0484, 0.1455], [0.0448, 0.1516], [0.0405, 0.1545], [0.0360, 0.1550],
    ],
    48,
  );
  const fabric = meshFabric();
  for (const t of [fabric.map, fabric.bumpMap]) {
    t.repeat.set(22, 12);
    t.anisotropy = 8;
  }
  const mat = new MeshStandardMaterial({ name: 'speaker-mesh', map: fabric.map, bumpMap: fabric.bumpMap, bumpScale: 1.1, roughness: 0.85, metalness: 0 });
  group.add(shadowMesh(new LatheGeometry(profile, 96), mat));
  // Touch surface: black glass with a soft multicolour light that slowly drifts (powered-on look). Emissive only:
  // it lights nothing else, so it costs one tiny draw call.
  const glow = new ShaderMaterial({
    name: 'speaker-glow',
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime;
      void main(){
        float r = length(vP) / 0.036;
        float a = atan(vP.y, vP.x);
        vec3 c = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + a / 6.2831 * 1.0 + uTime * 0.06));
        float swirl = 0.55 + 0.45 * sin(a * 2.0 + uTime * 0.7 + r * 3.0);
        float ring = smoothstep(0.15, 0.55, r) * (1.0 - smoothstep(0.78, 1.0, r));
        float core = (1.0 - smoothstep(0.0, 0.35, r)) * 0.55;
        float k = (ring * swirl + core) * 0.62;
        gl_FragColor = vec4(mix(vec3(1.0), c, 0.78) * k, k);
      }`,
  });
  const glass = new Mesh(
    new CircleGeometry(0.0365, 96),
    new MeshPhysicalMaterial({ name: 'speaker-top', color: 0x050506, roughness: 0.14, clearcoat: 1, metalness: 0 }),
  );
  glass.rotation.x = -Math.PI / 2;
  glass.position.y = 0.1552;
  group.add(glass);
  const lit = new Mesh(new CircleGeometry(0.036, 96), glow);
  lit.name = 'speaker-glow';
  lit.rotation.x = -Math.PI / 2;
  lit.position.y = 0.1555;
  lit.renderOrder = 3;
  group.add(lit);
  return { group, glow };
}

/** Light-oak routed wall panels. */
export function buildPanel(width: number, height: number, seed: number): Group {
  const group = new Group();
  group.name = 'wall-panel';
  const tex = panelTexture(seed);
  const front = new MeshStandardMaterial({ name: 'oak-panel', map: tex, roughness: 0.7, metalness: 0 });
  const edge = new MeshStandardMaterial({ color: 0xb89260, roughness: 0.7 });
  const box = new Mesh(new BoxGeometry(width, height, 0.012), [edge, edge, edge, edge, front, edge]);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);
  return group;
}

/** Wall outlet (Type F style plate) with a plug inserted, anchored on the wall plane at the origin, facing +z. */
export function buildOutlet(): Group {
  const g = new Group();
  g.name = 'wall-outlet';
  const plastic = new MeshStandardMaterial({ name: 'outlet-plastic', color: 0xefece4, roughness: 0.45 });
  const plate = shadowMesh(new BoxGeometry(0.086, 0.086, 0.009), plastic);
  plate.position.z = 0.0045;
  g.add(plate);
  const ring = shadowMesh(new CylinderGeometry(0.031, 0.031, 0.006, 40), plastic);
  ring.rotation.x = Math.PI / 2;
  ring.position.z = 0.012;
  g.add(ring);
  // Plug: body + two round pins that disappear into the socket face.
  const plugMat = new MeshStandardMaterial({ name: 'plug-black', color: 0x131313, roughness: 0.5 });
  const body = shadowMesh(new RoundedBoxGeometry(0.044, 0.04, 0.026, 3, 0.006), plugMat);
  body.position.z = 0.012 + 0.003 + 0.013;
  g.add(body);
  const grip = shadowMesh(new CylinderGeometry(0.0085, 0.011, 0.016, 24), plugMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.z = 0.012 + 0.003 + 0.026 + 0.007;
  g.add(grip);
  return g;
}

/** Lead from the lamp foot, along the desk, up to the outlet. Points are in desk/world space. */
export function buildPowerCable(points: readonly Vector3[]): Mesh {
  const curve = new CatmullRomCurve3([...points], false, 'centripetal');
  const mesh = shadowMesh(
    new TubeGeometry(curve, 96, 0.0022, 10, false),
    new MeshStandardMaterial({ name: 'power-cable', color: 0x0f0f10, roughness: 0.55, metalness: 0 }),
  );
  mesh.name = 'power-cable';
  return mesh;
}
