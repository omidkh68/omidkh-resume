import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoBlending,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  Texture,
  Vector3,
} from 'three';
import { Locale } from '../i18n/messages';
import { DeviceDisplay } from './device';
import { KeyRect, anodisedGrain, keyLegendTexture, perforationAlpha } from './textures';
import { roundedRectShape, slab } from './shapes';

/**
 * Modelled on a 16-inch MacBook Pro in Space Gray (2019-era silhouette: Touch Bar, flanking speaker
 * grilles, large Force-Touch trackpad, four USB-C ports). Dimensions in metres from Apple's published
 * 357.9 x 245.9 mm footprint (the body is drawn slightly slimmer than the 16.2 mm original); the 16:10 display is 344.7 x 215.4 mm. Details Apple does not
 * publish at this precision (bevel radii, key travel) are estimated from photographs.
 */
export const LAPTOP = {
  width: 0.3579,
  depth: 0.2459,
  baseHeight: 0.0122,
  feet: 0.0013,
  lidHeight: 0.2459,
  lidThickness: 0.0048,
  lidTilt: (19 * Math.PI) / 180,
  screenWidth: 0.3447,
  screenHeight: 0.2154,
  notchWidth: 0.0265,
  notchHeight: 0.0056,
} as const;

export interface LaptopParts {
  readonly group: Group;
  readonly display: DeviceDisplay;
  /** Shown (dimmed) on the display while it hosts no live screen. */
  setIdleImage(tex: Texture): void;
  /** Swaps the printed key legends (English only, or English + Persian). Resolves once fonts are ready. */
  setLocale(locale: Locale): Promise<void>;
  /** Frees GPU resources owned outside the scene graph (cached legend textures). */
  disposeLegends(): void;
}

const PITCH = 0.0188;
/** Low-profile keycaps (flatter than the Phase 1.2 blocks). */
const KEY_H = 0.0021;

interface KeyDef {
  readonly w: number;
  readonly label: string;
  readonly half?: 'top' | 'bottom';
  /** Two half-height keys sharing one column (the Up / Down arrow pair). */
  readonly stack?: readonly [string, string];
}
const k = (label: string, w = 1, half?: 'top' | 'bottom', stack?: readonly [string, string]): KeyDef => ({ w, label, half, stack });
const letters = (s: string) => [...s].map((c) => k(c));

/** Rows in key-pitch units (each totals 14.9 units incl. gaps where noted). */
const ROWS: readonly { keys: readonly KeyDef[]; depth: number; pitch: number }[] = [
  { keys: [k('esc', 1.25), k('', 11.6), k('', 1.25)], depth: 0.0112, pitch: 0.0152 },
  { keys: [k('~\n`'), ...[..."1234567890-="].map((c) => k(c)), k('delete', 1.5)], depth: 0.0166, pitch: PITCH },
  { keys: [k('tab', 1.5), ...letters('QWERTYUIOP'), k('{\n['), k('}\n]'), k('|\n\\')], depth: 0.0166, pitch: PITCH },
  { keys: [k('caps', 1.75), ...letters('ASDFGHJKL'), k(':\n;'), k('"\n\''), k('return', 1.75)], depth: 0.0166, pitch: PITCH },
  { keys: [k('shift', 2.25), ...letters('ZXCVBNM'), k('<\n,'), k('>\n.'), k('?\n/'), k('shift', 2.25)], depth: 0.0166, pitch: PITCH },
  { keys: [k('fn'), k('ctrl'), k('opt'), k('cmd', 1.25), k('', 5.4), k('cmd', 1.25), k('opt'), k('◂'), k('', 1, undefined, ['▴', '▾']), k('▸')], depth: 0.0166, pitch: PITCH },
];

/** Display outline with the notch bitten out of its top edge (filleted like the real panel). */
function displayShape(w: number, h: number, nw: number, nh: number): Shape {
  const s = new Shape();
  const top = h / 2;
  const inner = 0.0017; // convex corners at the bottom of the notch
  const outer = 0.0009; // concave fillets where the notch meets the bezel
  s.moveTo(-w / 2, -top);
  s.lineTo(w / 2, -top);
  s.lineTo(w / 2, top);
  s.lineTo(nw / 2 + outer, top);
  s.quadraticCurveTo(nw / 2, top, nw / 2, top - outer);
  s.lineTo(nw / 2, top - nh + inner);
  s.quadraticCurveTo(nw / 2, top - nh, nw / 2 - inner, top - nh);
  s.lineTo(-nw / 2 + inner, top - nh);
  s.quadraticCurveTo(-nw / 2, top - nh, -nw / 2, top - nh + inner);
  s.lineTo(-nw / 2, top - outer);
  s.quadraticCurveTo(-nw / 2, top, -nw / 2 - outer, top);
  s.lineTo(-w / 2, top);
  s.closePath();
  return s;
}

export function buildLaptop(): LaptopParts {
  const { width: W, depth: D, baseHeight: BH, feet: F, lidHeight: LH, lidThickness: LT } = LAPTOP;

  const grain = anodisedGrain();
  grain.repeat.set(6, 6);
  const aluminium = new MeshPhysicalMaterial({
    name: 'aluminium-space-gray',
    color: 0x9c9da1,
    metalness: 1,
    roughness: 0.42,
    roughnessMap: grain,
    clearcoat: 0.06,
    clearcoatRoughness: 0.5,
    envMapIntensity: 1.05,
  });
  const black = new MeshStandardMaterial({ name: 'deck-black', color: 0x060607, metalness: 0.2, roughness: 0.62 });
  const keyMat = new MeshStandardMaterial({ name: 'keycap', color: 0x0d0e10, metalness: 0, roughness: 0.62, envMapIntensity: 0.22 });
  const glassBlack = new MeshPhysicalMaterial({
    name: 'glass-black',
    color: 0x020203,
    metalness: 0,
    roughness: 0.18,
    clearcoat: 0.5,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.35,
  });
  const padMat = new MeshPhysicalMaterial({
    name: 'trackpad',
    color: 0x9a9b9f,
    metalness: 1,
    roughness: 0.3,
    roughnessMap: grain,
    envMapIntensity: 1,
  });

  const group = new Group();
  group.name = 'laptop';

  // --- Base chassis ----------------------------------------------------------------------
  const baseGeo = slab(W, D, BH, 0.0125, 0.0036).rotateX(-Math.PI / 2);
  const base = new Mesh(baseGeo, aluminium);
  base.name = 'laptop-base';
  base.position.y = F + BH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const footGeo = new CylinderGeometry(0.0055, 0.0055, F, 32);
  const footMat = new MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
  for (const [x, z] of [[-0.15, -0.095], [0.15, -0.095], [-0.15, 0.095], [0.15, 0.095]] as const) {
    const foot = new Mesh(footGeo, footMat);
    foot.position.set(x, F / 2, z);
    group.add(foot);
  }

  const deckY = F + BH + 0.0001;
  const kbTop = -D / 2 + 0.0185;

  // --- Keyboard layout -------------------------------------------------------------------
  const rects: KeyRect[] = [];
  const keyMatrices: Matrix4[] = [];
  const kbWidth = 14.9 * PITCH;
  let z = kbTop;
  const q = new Quaternion();
  for (const row of ROWS) {
    const rowUnits = row.keys.reduce((a, b) => a + b.w, 0);
    const scale = kbWidth / (rowUnits * PITCH);
    let x = -kbWidth / 2;
    for (const key of row.keys) {
      const cellW = key.w * PITCH * scale;
      if (key.stack) {
        // Up above Down in ONE shared column, each half the row depth, flanked by Left and Right.
        const kw = cellW - 0.0021;
        const kd = row.depth / 2 - 0.0006;
        key.stack.forEach((label, idx) => {
          const zc = idx === 0 ? z + row.depth / 4 - 0.0002 : z + (row.depth * 3) / 4 + 0.0002;
          keyMatrices.push(new Matrix4().compose(new Vector3(x + cellW / 2, deckY + KEY_H / 2, zc), q, new Vector3(kw, KEY_H, kd)));
          rects.push({ x: x + cellW / 2, z: zc, w: kw, d: kd, label });
        });
        x += cellW;
        continue;
      }
      const isTouchBar = key.label === '' && key.w > 8;
      if (!isTouchBar && !(key.label === '' && key.w < 2 && row === ROWS[0])) {
        const kw = cellW - 0.0021;
        const half = key.half;
        const kd = half ? row.depth / 2 - 0.0006 : row.depth - 0.0007;
        const zc = half === 'top' ? z + row.depth / 4 - 0.0002 : half === 'bottom' ? z + (row.depth * 3) / 4 + 0.0002 : z + row.depth / 2;
        keyMatrices.push(new Matrix4().compose(new Vector3(x + cellW / 2, deckY + KEY_H / 2, zc), q, new Vector3(kw, KEY_H, kd)));
        rects.push({ x: x + cellW / 2 - 0, z: zc - 0, w: kw, d: kd, label: key.label });
      } else if (key.label === '' && row === ROWS[0] && key.w < 2) {
        // Touch ID key (blank, slightly dark glass cap).
        const kw = cellW - 0.0021;
        keyMatrices.push(new Matrix4().compose(new Vector3(x + cellW / 2, deckY + KEY_H / 2, z + row.depth / 2), q, new Vector3(kw, KEY_H, row.depth - 0.0007)));
      }
      x += cellW;
    }
    z += row.pitch;
  }
  const kbDepth = z - kbTop;

  // Black well under the keys.
  const well = new Mesh(new PlaneGeometry(kbWidth + 0.006, kbDepth + 0.004), black);
  well.rotation.x = -Math.PI / 2;
  well.position.set(0, deckY, kbTop + kbDepth / 2 - 0.001);
  well.receiveShadow = true;
  group.add(well);

  // Keycaps: tapered 4-sided frusta in one InstancedMesh.
  const keyGeo = new CylinderGeometry(0.5 * Math.SQRT2 * 0.96, 0.5 * Math.SQRT2, 1, 4, 1);
  keyGeo.rotateY(Math.PI / 4);
  const keys = new InstancedMesh(keyGeo, keyMat, keyMatrices.length);
  keys.name = 'keyboard-keys';
  keyMatrices.forEach((m, i) => keys.setMatrixAt(i, m));
  keys.instanceMatrix.needsUpdate = true;
  keys.receiveShadow = true;
  group.add(keys);

  // Legends: one transparent plane over the key tops.
  const legendCentreZ = kbTop + kbDepth / 2 - 0.001;
  const legendW = kbWidth + 0.006;
  const legendD = kbDepth + 0.004;
  const shifted = rects.map((r) => ({ ...r, z: r.z - legendCentreZ, x: r.x }));
  const legendTex = keyLegendTexture(shifted, legendW, legendD);
  const legendCache = new Map<Locale, CanvasTexture>([['en', legendTex]]);
  const legends = new Mesh(
    new PlaneGeometry(legendW, legendD),
    new MeshBasicMaterial({ map: legendTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 }),
  );
  legends.name = 'key-legends';
  legends.rotation.x = -Math.PI / 2;
  legends.position.set(0, deckY + KEY_H + 0.0002, legendCentreZ);
  legends.renderOrder = 2;
  group.add(legends);

  // Touch Bar: black glass strip between Esc and Touch ID.
  const tbWidth = (11.6 / 14.1) * kbWidth * 0.997;
  const touchBar = new Mesh(new PlaneGeometry(tbWidth, ROWS[0]!.depth - 0.0007), glassBlack);
  touchBar.name = 'touch-bar';
  touchBar.rotation.x = -Math.PI / 2;
  touchBar.position.set(0.0004, deckY + 0.0006, kbTop + ROWS[0]!.depth / 2);
  group.add(touchBar);

  // --- Speaker grilles --------------------------------------------------------------------
  const perf = perforationAlpha(22, 105);
  const grilleMat = new MeshBasicMaterial({ color: 0x050505, alphaMap: perf, transparent: true, depthWrite: false });
  for (const s of [-1, 1]) {
    const g = new Mesh(new PlaneGeometry(0.0235, 0.112), grilleMat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(s * 0.1595, deckY + 0.0001, kbTop + 0.056);
    group.add(g);
  }

  // --- Trackpad ---------------------------------------------------------------------------
  const padW = 0.16;
  const padD = 0.098;
  const padZ = D / 2 - 0.0092 - padD / 2;
  const seam = new Mesh(new PlaneGeometry(padW + 0.0016, padD + 0.0016), black);
  seam.rotation.x = -Math.PI / 2;
  seam.position.set(0, deckY + 0.00005, padZ);
  group.add(seam);
  const pad = new Mesh(new PlaneGeometry(padW, padD), padMat);
  pad.name = 'trackpad';
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, deckY + 0.0001, padZ);
  pad.receiveShadow = true;
  group.add(pad);

  // Thumb notch.
  const notch = new Mesh(new PlaneGeometry(0.026, 0.0032), black);
  notch.rotation.x = -Math.PI / 2;
  notch.position.set(0, deckY, D / 2 - 0.0022);
  group.add(notch);

  // USB-C ports: two per side, evenly spaced (18.5 mm pitch) and centred on the same line, each a machined lip,
  // a black cavity and a dark contact tongue. One shared geometry per layer keeps size/orientation identical.
  const PORT_W = 0.0088;
  const PORT_H = 0.0028;
  const lipGeo = new ShapeGeometry(roundedRectShape(PORT_W + 0.0009, PORT_H + 0.0009, (PORT_H + 0.0009) / 2));
  const cavityGeo = new ShapeGeometry(roundedRectShape(PORT_W, PORT_H, PORT_H / 2));
  const tongueGeo = new PlaneGeometry(PORT_W * 0.62, PORT_H * 0.28);
  const lipMat = new MeshStandardMaterial({ name: 'port-lip', color: 0xb9babe, metalness: 1, roughness: 0.28 });
  const tongueMat = new MeshBasicMaterial({ color: 0x1b1c1f });
  const portY = F + BH / 2;
  const portCentreZ = 0.02;
  const portPitch = 0.0185;
  for (const side of [-1, 1]) {
    for (const zz of [portCentreZ - portPitch / 2, portCentreZ + portPitch / 2]) {
      const holder = new Group();
      holder.rotation.y = side * (Math.PI / 2);
      holder.position.set(side * (W / 2 + 0.00012), portY, zz);
      const lip = new Mesh(lipGeo, lipMat);
      const cavity = new Mesh(cavityGeo, black);
      cavity.position.z = 0.00006;
      const tongue = new Mesh(tongueGeo, tongueMat);
      tongue.position.z = 0.00012;
      holder.add(lip, cavity, tongue);
      group.add(holder);
    }
  }

  // --- Hinge & lid ------------------------------------------------------------------------
  const hingeZ = -D / 2 + 0.0075;
  const hinge = new Mesh(new CylinderGeometry(0.0042, 0.0042, 0.262, 32), black);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, F + BH - 0.0006, hingeZ);
  group.add(hinge);

  const lidPivot = new Group();
  lidPivot.name = 'laptop-lid';
  lidPivot.position.set(0, F + BH + 0.0012, hingeZ + 0.0008);
  lidPivot.rotation.x = -LAPTOP.lidTilt;
  group.add(lidPivot);

  const lid = new Mesh(slab(W, LH, LT, 0.0125, 0.0021), aluminium);
  lid.name = 'laptop-lid-shell';
  lid.position.set(0, LH / 2, 0);
  lid.castShadow = true;
  lid.receiveShadow = true;
  lidPivot.add(lid);

  const zFront = LT / 2;
  const bezel = new Mesh(new ShapeGeometry(roundedRectShape(W - 0.0052, LH - 0.0052, 0.0095), 10), glassBlack);
  bezel.name = 'laptop-bezel';
  bezel.position.set(0, LH / 2, zFront + 0.0001);
  lidPivot.add(bezel);

  const webcam = new Mesh(new CircleGeometry(0.0011, 32), new MeshBasicMaterial({ color: 0x15181f }));
  webcam.position.set(0, LH / 2 + 0.0077 + LAPTOP.screenHeight / 2 - 0.0022, zFront + 0.0002);
  lidPivot.add(webcam);

  // Display: centre sits above the lid's middle (larger chin than top bezel).
  const anchor = new Object3D();
  anchor.name = 'display-anchor-laptop';
  anchor.position.set(0, LH / 2 + 0.0077, zFront + 0.0002);
  lidPivot.add(anchor);

  const sw = LAPTOP.screenWidth;
  const sh = LAPTOP.screenHeight;
  // The camera notch is not a separate part: it is the bezel glass itself, left standing where the display
  // cut-out stops short. One surface and one material, so it cannot gap, float or shift against the bezel at
  // any angle. The portfolio UI keeps the strip clear (see the notch safe area in screen-ui.css).
  const displayGeo = new ShapeGeometry(displayShape(sw, sh, LAPTOP.notchWidth, LAPTOP.notchHeight), 10);
  const hole = new Mesh(
    displayGeo,
    new MeshBasicMaterial({ name: 'display-hole', color: 0x000000, opacity: 0, blending: NoBlending, side: DoubleSide, toneMapped: false }),
  );
  hole.name = 'display-hole';
  anchor.add(hole);

  // Idle display (phone layouts, where the laptop hosts no live screen): the wallpaper, dimmed.
  const offMat = new MeshBasicMaterial({ name: 'display-idle', color: 0x10161a, toneMapped: false });
  const off = new Mesh(displayGeo, offMat);
  off.name = 'display-off';
  off.visible = false;
  anchor.add(off);

  const sheen = new Mesh(
    displayGeo,
    new MeshBasicMaterial({
      name: 'display-glass',
      color: 0xdfe8ff,
      transparent: true,
      opacity: 0.03,
      blending: NormalBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sheen.position.z = 0.0003;
  anchor.add(sheen);

  const legendMat = legends.material as MeshBasicMaterial;
  let wanted: Locale = 'en';
  return {
    async setLocale(locale: Locale): Promise<void> {
      wanted = locale;
      let tex = legendCache.get(locale);
      if (!tex) {
        // The Persian glyphs are drawn with IranSans: wait for it so the atlas is never built with a fallback face.
        try {
          await document.fonts.load('600 40px IranSans', 'ضصثقفغعهخحجچپ۱۲۳');
        } catch {
          /* fall through: the canvas then uses the Tahoma/sans fallback */
        }
        tex = legendCache.get(locale) ?? keyLegendTexture(shifted, legendW, legendD, locale === 'fa');
        legendCache.set(locale, tex);
      }
      if (wanted !== locale) return; // a newer request superseded this one
      legendMat.map = tex;
      legendMat.needsUpdate = true;
    },
    disposeLegends(): void {
      for (const t of legendCache.values()) t.dispose();
      legendCache.clear();
    },
    setIdleImage(tex: Texture): void {
      // ShapeGeometry UVs are in metres: map them onto the 0..1 image.
      tex.repeat.set(1 / sw, 1 / sh);
      tex.offset.set(0.5, 0.5);
      offMat.map = tex;
      offMat.color.set(0xb0b0b0);
      offMat.needsUpdate = true;
    },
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
