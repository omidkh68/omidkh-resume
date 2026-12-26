import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function finish(tex: CanvasTexture, opts: { repeat?: boolean; aniso?: number; srgb?: boolean } = {}): CanvasTexture {
  tex.colorSpace = opts.srgb === false ? NoColorSpace : SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = opts.aniso ?? 4;
  tex.wrapS = tex.wrapT = opts.repeat ? RepeatWrapping : ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic value noise so procedural textures never change between loads. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, seed: number): number {
  return vnoise(x, y, seed) * 0.55 + vnoise(x * 2.1, y * 2.1, seed + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, seed + 2) * 0.15;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function heightToNormal(h: Float32Array, w: number, ht: number, strength: number): HTMLCanvasElement {
  const [c, ctx] = canvas(w, ht);
  const img = ctx.createImageData(w, ht);
  const at = (x: number, y: number) => h[((y + ht) % ht) * w + ((x + w) % w)] ?? 0;
  for (let y = 0; y < ht; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * strength;
      let ny = dy * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      const o = (y * w + x) * 4;
      img.data[o] = (nx * 0.5 + 0.5) * 255;
      img.data[o + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[o + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export interface WoodMaps {
  readonly map: CanvasTexture;
  readonly roughnessMap: CanvasTexture;
  readonly normalMap: CanvasTexture;
}

/**
 * Walnut desktop: three boards with their own tone and ring pattern, warped growth rings, long
 * fibres, open pores and dark seams. Colour, roughness and normal are all derived from the same
 * height field so highlights follow the grain. Mapped once across the whole 2.6 m top (no tiling).
 */
export function woodMaps(width: number, anisotropy: number): WoodMaps {
  const w = width;
  const h = width / 2;
  const LEN = 2.6;
  const WID = 1.2;
  const color = new Uint8ClampedArray(w * h * 4);
  const rough = new Uint8ClampedArray(w * h * 4);
  const height = new Float32Array(w * h);
  const BOARDS = 3;
  // Fields that only vary along the board (u) are evaluated once per column instead of once per pixel.
  const colPith = new Float32Array(BOARDS * w);
  const colDepth = new Float32Array(BOARDS * w);
  const colFreq = new Float32Array(BOARDS * w);
  const colExp = new Float32Array(BOARDS * w);
  const colDrift = new Float32Array(BOARDS * w);
  for (let b = 0; b < BOARDS; b++) {
    const off = hash(b, 9, 5) * 40;
    for (let x = 0; x < w; x++) {
      const u = (x / w) * LEN;
      const i = b * w + x;
      colPith[i] = WID / BOARDS / 2 + (fbm(u * 0.45 + off, b * 2.7, 51) - 0.5) * 0.34;
      colDepth[i] = 0.012 + 0.11 * Math.pow(fbm(u * 0.32 + off * 0.3, b * 3.1 + 4, 57), 1.5);
      colFreq[i] = 62 + 18 * fbm(u * 0.7, b, 63);
      colExp[i] = 1.4 + 0.6 * vnoise(u * 3, b * 9, 67);
      colDrift[i] = 0.9 + 0.2 * fbm(u * 0.25 + b * 5, 0.4, 73);
    }
  }
  for (let y = 0; y < h; y++) {
    const v = (y / h) * WID;
    const board = Math.min(BOARDS - 1, Math.floor(v / (WID / BOARDS)));
    const vb = v - board * (WID / BOARDS);
    const tone = 0.9 + hash(board, 3, 11) * 0.22;
    const offset = hash(board, 9, 5) * 40;
    const seam = Math.min(vb, WID / BOARDS - vb);
    for (let x = 0; x < w; x++) {
      const u = (x / w) * LEN;
      // Flat-sawn walnut: growth rings are cylinders around a pith that wanders along the board, so the cut
      // plane produces long "cathedral" arches whose spacing changes along the length (no periodic stripes).
      const warp = fbm(u * 1.3 + offset, vb * 5 + board * 7, 21);
      const ci = board * w + x;
      const radial = Math.hypot(vb - (colPith[ci] ?? 0), colDepth[ci] ?? 0);
      const ring = radial * (colFreq[ci] ?? 62) + warp * 2.6 + offset;
      const rings = Math.pow(Math.abs(Math.sin(ring * Math.PI)), colExp[ci] ?? 1.5);
      const fibre = vnoise(u * 26 + offset, vb * 820, 31);
      const fibre2 = vnoise(u * 90, vb * 1900, 33);
      const pore = smooth(0.78, 0.9, vnoise(u * 160, vb * 1500, 37)) * (0.4 + rings * 0.6);
      const cloud = fbm(u * 0.9, v * 1.8, 41);
      // Long dark mineral streaks and slow tonal drift keep neighbouring metres from looking alike.
      const streak = smooth(0.62, 0.8, vnoise(u * 2.2 + offset, vb * 60, 71)) * 0.22;
      const drift = colDrift[ci] ?? 1;
      let t = rings * 0.55 + fibre * 0.3 + fibre2 * 0.15;
      t = Math.min(1, Math.max(0, t));
      const seamDark = 1 - smooth(0, 0.0022, seam) * 1;
      const k = tone * drift * (0.86 + cloud * 0.3) * (1 - streak);
      const r = mix(50, 112, t) * k * (1 - pore * 0.25) * (1 - seamDark * 0.8);
      const g = mix(32, 76, t) * k * (1 - pore * 0.25) * (1 - seamDark * 0.8);
      const b = mix(23, 54, t) * k * (1 - pore * 0.25) * (1 - seamDark * 0.8);
      const o = (y * w + x) * 4;
      color[o] = r;
      color[o + 1] = g;
      color[o + 2] = b;
      color[o + 3] = 255;
      // Satin oil finish: rougher in the open grain and pores, smoother on late-wood.
      const ro = 0.4 + (1 - t) * 0.16 + pore * 0.08 + seamDark * 0.2;
      const rv = Math.min(1, ro) * 255;
      rough[o] = rv;
      rough[o + 1] = rv;
      rough[o + 2] = rv;
      rough[o + 3] = 255;
      height[y * w + x] = t * 0.35 + fibre * 0.25 + fibre2 * 0.1 - pore * 0.18 - seamDark * 0.5;
    }
  }
  const [cc, cctx] = canvas(w, h);
  cctx.putImageData(new ImageData(color, w, h), 0, 0);
  const [rc, rctx] = canvas(w, h);
  rctx.putImageData(new ImageData(rough, w, h), 0, 0);
  const normalCanvas = heightToNormal(height, w, h, 0.22);
  return {
    map: finish(new CanvasTexture(cc), { aniso: anisotropy }),
    roughnessMap: finish(new CanvasTexture(rc), { aniso: anisotropy, srgb: false }),
    normalMap: finish(new CanvasTexture(normalCanvas), { aniso: anisotropy, srgb: false }),
  };
}

/** Painted plaster: nearly white warm wall with fine mottling and a bump channel. */
export function wallMaps(): { map: CanvasTexture; bumpMap: CanvasTexture } {
  const n = 512;
  const color = new Uint8ClampedArray(n * n * 4);
  const bump = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = fbm(x / 60, y / 60, 51);
      const grain = vnoise(x / 1.8, y / 1.8, 53);
      const o = (y * n + x) * 4;
      const l = 0.93 + f * 0.1 + (grain - 0.5) * 0.035;
      color[o] = 205 * l;
      color[o + 1] = 197 * l;
      color[o + 2] = 186 * l;
      color[o + 3] = 255;
      const bv = (fbm(x / 9, y / 9, 57) * 0.6 + grain * 0.4) * 255;
      bump[o] = bump[o + 1] = bump[o + 2] = bv;
      bump[o + 3] = 255;
    }
  }
  const [cc, cctx] = canvas(n, n);
  cctx.putImageData(new ImageData(color, n, n), 0, 0);
  const [bc, bctx] = canvas(n, n);
  bctx.putImageData(new ImageData(bump, n, n), 0, 0);
  return { map: finish(new CanvasTexture(cc), { repeat: true }), bumpMap: finish(new CanvasTexture(bc), { repeat: true, srgb: false }) };
}

/** Soft radial blob used as a cheap contact shadow under objects. */
export function blobShadowTexture(): CanvasTexture {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.9)');
  g.addColorStop(0.4, 'rgba(0,0,0,0.5)');
  g.addColorStop(0.75, 'rgba(0,0,0,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finish(new CanvasTexture(c));
}

/** Window light falling on the wall: two panes with soft edges, fading downward. */
export function windowLightTexture(): CanvasTexture {
  const [c, ctx] = canvas(256, 256);
  const pane = (x: number, y: number, w: number, h: number) => {
    for (let i = 8; i >= 0; i--) {
      ctx.fillStyle = `rgba(255,255,255,${0.12})`;
      ctx.fillRect(x - i * 2, y - i * 2, w + i * 4, h + i * 4);
    }
  };
  pane(34, 28, 78, 190);
  pane(144, 28, 78, 190);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return finish(new CanvasTexture(c));
}

/** Light oak wall panel with a geometric routed pattern (original layout). */
export function panelTexture(seed: number): CanvasTexture {
  const w = 512;
  const h = 640;
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = '#c9a779';
  ctx.fillRect(0, 0, w, h);
  // Subtle oak grain.
  for (let i = 0; i < 260; i++) {
    const y = hash(i, 1, seed) * h;
    ctx.strokeStyle = `rgba(${90 + hash(i, 2, seed) * 40},${60 + hash(i, 3, seed) * 30},30,${0.04 + hash(i, 4, seed) * 0.08})`;
    ctx.lineWidth = 0.6 + hash(i, 5, seed) * 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + hash(i, 6, seed) * 10 - 5, w * 0.6, y + hash(i, 7, seed) * 10 - 5, w, y + hash(i, 8, seed) * 8 - 4);
    ctx.stroke();
  }
  // Routed grooves forming blocks of parallel lines at different angles.
  ctx.strokeStyle = 'rgba(70,42,20,0.8)';
  ctx.lineWidth = 2;
  const blocks: [number, number, number, number, number][] = [
    [0, 0, w * 0.5, h * 0.4, 0.78],
    [w * 0.5, 0, w * 0.5, h * 0.4, 0],
    [0, h * 0.4, w * 0.6, h * 0.6, -0.78],
    [w * 0.6, h * 0.4, w * 0.4, h * 0.6, Math.PI / 2],
  ];
  for (const [bx, by, bw, bh, ang] of blocks) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx + 4, by + 4, bw - 8, bh - 8);
    ctx.clip();
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.rotate(ang);
    for (let k = -700; k < 700; k += 16) {
      ctx.beginPath();
      ctx.moveTo(k, -800);
      ctx.lineTo(k, 800);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,42,20,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(70,42,20,0.8)';
  }
  return finish(new CanvasTexture(c));
}

/** Directional brushing (constant along u, fine random lines along v), used as a roughness variation. */
export function brushedMetal(): CanvasTexture {
  const [c, ctx] = canvas(128, 512);
  for (let y = 0; y < 512; y++) {
    const v = Math.round(178 + hash(1, y, 71) * 58 + vnoise(0.5, y / 9, 73) * 18);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 128, 1);
  }
  return finish(new CanvasTexture(c), { repeat: true, aniso: 8, srgb: false });
}

/** Fine anodised-aluminium micro grain used as a roughness variation. */
export function anodisedGrain(): CanvasTexture {
  const n = 256;
  const d = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 190 + vnoise(x / 1.5, y / 1.5, 61) * 65 - fbm(x / 20, y / 20, 63) * 30;
      const o = (y * n + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = v;
      d[o + 3] = 255;
    }
  }
  const [c, ctx] = canvas(n, n);
  ctx.putImageData(new ImageData(d, n, n), 0, 0);
  return finish(new CanvasTexture(c), { repeat: true, srgb: false });
}

/** Perforation dots (white on black) used as alpha for speaker grilles. */
export function perforationAlpha(cols: number, rows: number): CanvasTexture {
  // Hex-staggered micro-perforations: tiny round holes on an even pitch (alpha = hole).
  const cell = 24;
  const [c, ctx] = canvas(cols * cell, rows * cell);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#fff';
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const x = k * cell + cell / 2 + (r % 2 ? cell / 2 : 0);
      for (const dx of [0, -cols * cell]) {
        ctx.beginPath();
        ctx.arc(x + dx, r * cell + cell / 2, cell * 0.27, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const t = finish(new CanvasTexture(c), { srgb: false, aniso: 8 });
  return t;
}

/** Woven speaker mesh: dot grid used as colour + bump. */
export function meshFabric(): { map: CanvasTexture; bumpMap: CanvasTexture } {
  const [c, ctx] = canvas(128, 128);
  ctx.fillStyle = '#26272a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#0c0c0d';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.beginPath();
      ctx.arc(x * 8 + 4 + (y % 2) * 4 - 2, y * 8 + 4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const [b, bctx] = canvas(128, 128);
  bctx.fillStyle = '#fff';
  bctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#000';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      bctx.beginPath();
      bctx.arc(x * 8 + 4 + (y % 2) * 4 - 2, y * 8 + 4, 2.4, 0, Math.PI * 2);
      bctx.fill();
    }
  }
  return {
    map: finish(new CanvasTexture(c), { repeat: true }),
    bumpMap: finish(new CanvasTexture(b), { repeat: true, srgb: false }),
  };
}

export interface KeyRect {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly label: string;
}

/** Persian (ISIRI 9147 / standard Persian layout) legend for each QWERTY key, keyed by its unshifted Latin character. */
export const PERSIAN_KEY_LEGEND: Readonly<Record<string, string>> = {
  q: 'ض', w: 'ص', e: 'ث', r: 'ق', t: 'ف', y: 'غ', u: 'ع', i: 'ه', o: 'خ', p: 'ح', '[': 'ج', ']': 'چ', '\\': 'پ',
  a: 'ش', s: 'س', d: 'ی', f: 'ب', g: 'ل', h: 'ا', j: 'ت', k: 'ن', l: 'م', ';': 'ک', "'": 'گ',
  z: 'ظ', x: 'ط', c: 'ز', v: 'ر', b: 'ذ', n: 'د', m: 'ئ', ',': 'و', '.': '.', '/': '/',
  '1': '۱', '2': '۲', '3': '۳', '4': '۴', '5': '۵', '6': '۶', '7': '۷', '8': '۸', '9': '۹', '0': '۰', '-': '-', '=': '=',
};

/**
 * Key legends drawn over the key tops. Coordinates are metres relative to the plane centre.
 * `persian` adds the Persian character beside the Latin one (dual legend: Latin small top-left, Persian
 * larger bottom-right), exactly as printed on bilingual keyboards.
 */
export function keyLegendTexture(keys: readonly KeyRect[], widthM: number, depthM: number, persian = false): CanvasTexture {
  const pxPerM = 7600;
  const [c, ctx] = canvas(Math.ceil(widthM * pxPerM), Math.ceil(depthM * pxPerM));
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(235,238,245,0.9)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const latin = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  for (const k of keys) {
    if (!k.label) continue;
    const cx = (k.x + widthM / 2) * pxPerM;
    const cy = (k.z + depthM / 2) * pxPerM;
    const big = k.label.length === 1;
    const lines = k.label.split('\n');
    const base = lines[lines.length - 1] ?? '';
    const fa = persian ? PERSIAN_KEY_LEGEND[base.toLowerCase()] : undefined;
    if (fa && (big || lines.length === 2)) {
      // Dual legend. Latin (and shifted symbol) sit top-left; the Persian glyph sits bottom-right.
      const lx = cx - k.w * 0.24 * pxPerM;
      ctx.font = `500 ${0.0036 * pxPerM}px ${latin}`;
      if (lines.length === 2) {
        ctx.fillText(lines[0] ?? '', lx, cy - 0.0036 * pxPerM);
        ctx.fillText(base, lx, cy - 0.0004 * pxPerM);
      } else {
        ctx.fillText(base, lx, cy - 0.0024 * pxPerM);
      }
      ctx.font = `600 ${0.0054 * pxPerM}px IranSans, Tahoma, sans-serif`;
      ctx.fillText(fa, cx + k.w * 0.22 * pxPerM, cy + 0.0022 * pxPerM);
      continue;
    }
    ctx.font = `500 ${(big ? 0.0052 : 0.0033) * pxPerM}px ${latin}`;
    if (lines.length === 2) {
      ctx.fillText(lines[0] ?? '', cx, cy - 0.0032 * pxPerM);
      ctx.fillText(lines[1] ?? '', cx, cy + 0.0032 * pxPerM);
    } else {
      ctx.fillText(k.label, cx, cy + (big ? 0.0003 * pxPerM : 0));
    }
  }
  return finish(new CanvasTexture(c), { aniso: 8 });
}

/** Soft vertical wisp used by the steam shader (alpha in all channels). */
export function wispTexture(): CanvasTexture {
  const w = 64;
  const h = 128;
  const [c, ctx] = canvas(w, h);
  for (let i = 0; i < 60; i++) {
    const t = i / 59;
    const y = h * (1 - t);
    const x = w / 2 + Math.sin(t * 5.2) * 9 * (0.3 + t);
    const r = 7 + t * 14;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.05));
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return finish(new CanvasTexture(c), { srgb: false });
}

/** Radial crema gradient for the coffee surface. */
export function coffeeTexture(): CanvasTexture {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, '#5a3720');
  g.addColorStop(0.7, '#3c2312');
  g.addColorStop(0.92, '#6b4527');
  g.addColorStop(1, '#2a170b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finish(new CanvasTexture(c));
}


/** Worley (cellular) height for pebbled leather / grain; tileable on `cells` x `cells`. */
function pebbleHeight(size: number, cells: number, seed: number): Float32Array {
  const h = new Float32Array(size * size);
  const cell = size / cells;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      let d1 = 9;
      let d2 = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i;
          const gy = cy + j;
          const wx = ((gx % cells) + cells) % cells;
          const wy = ((gy % cells) + cells) % cells;
          const px = (gx + hash(wx, wy, seed)) * cell;
          const py = (gy + hash(wx, wy, seed + 9)) * cell;
          const d = Math.hypot(x - px, y - py) / cell;
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
      }
      // Rounded pebbles separated by thin creases.
      h[y * size + x] = smooth(0, 0.34, d2 - d1) * (0.8 + 0.2 * vnoise(x / 9, y / 9, seed + 3));
    }
  }
  return h;
}

export interface SurfaceMaps {
  readonly map: CanvasTexture;
  readonly roughnessMap: CanvasTexture;
  readonly normalMap: CanvasTexture;
}

/** Fine-grain, near-black bookbinding leather (tileable 512 px, about 0.6 mm pebbles). */
export function leatherMaps(anisotropy: number): SurfaceMaps {
  const n = 512;
  const h = pebbleHeight(n, 64, 101);
  const [cc, cctx] = canvas(n, n);
  const [rc, rctx] = canvas(n, n);
  const ci = cctx.createImageData(n, n);
  const ri = rctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const t = h[i] ?? 0;
    const v = 15 + t * 11 + vnoise((i % n) / 40, Math.floor(i / n) / 40, 7) * 5;
    ci.data[i * 4] = v;
    ci.data[i * 4 + 1] = v + 0.6;
    ci.data[i * 4 + 2] = v + 2;
    ci.data[i * 4 + 3] = 255;
    const r = (0.5 + (1 - t) * 0.22) * 255;
    ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = r;
    ri.data[i * 4 + 3] = 255;
  }
  cctx.putImageData(ci, 0, 0);
  rctx.putImageData(ri, 0, 0);
  return {
    map: finish(new CanvasTexture(cc), { repeat: true, aniso: anisotropy }),
    roughnessMap: finish(new CanvasTexture(rc), { repeat: true, aniso: anisotropy, srgb: false }),
    normalMap: finish(new CanvasTexture(heightToNormal(h, n, n, 2.2)), { repeat: true, aniso: anisotropy, srgb: false }),
  };
}

/** Stacked-paper fore-edge: hundreds of fine leaf lines with slight tone and shadow variation. */
export function pageEdgeTexture(): CanvasTexture {
  const [c, ctx] = canvas(512, 256);
  const img = ctx.createImageData(512, 256);
  for (let y = 0; y < 256; y++) {
    const leaf = 0.5 + 0.5 * Math.sin(y * 2.7 + vnoise(y / 3, 1, 5) * 4);
    const gap = smooth(0.82, 1, leaf) * 0.35 + hash(0, y, 17) * 0.1;
    // Soft shadow where the leaves meet the covers.
    const edge = Math.min(y, 255 - y) / 255;
    const occl = 0.55 + 0.45 * smooth(0, 0.16, edge);
    for (let x = 0; x < 512; x++) {
      const dirt = 0.97 + 0.03 * vnoise(x / 30, y / 4, 19);
      const k = (1 - gap) * occl * dirt;
      const o = (y * 512 + x) * 4;
      img.data[o] = 238 * k;
      img.data[o + 1] = 229 * k;
      img.data[o + 2] = 208 * k;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(new CanvasTexture(c));
}

/** Woven linen for the lamp shade: thread-level colour and bump, plus a back-lit glow map (u: around, v: bottom->top). */
export function linenMaps(): { map: CanvasTexture; bumpMap: CanvasTexture; emissiveMap: CanvasTexture } {
  const n = 512;
  const [mc, mctx] = canvas(n, n);
  const [bc, bctx] = canvas(n, n);
  const [ec, ectx] = canvas(n, n);
  const mi = mctx.createImageData(n, n);
  const bi = bctx.createImageData(n, n);
  const ei = ectx.createImageData(n, n);
  const thread = 4; // px per thread
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const tx = Math.floor(x / thread);
      const ty = Math.floor(y / thread);
      const over = (tx + ty) % 2 === 0; // plain weave
      const fx = (x % thread) / thread;
      const fy = (y % thread) / thread;
      const wave = over ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const slub = 0.88 + 0.24 * vnoise(over ? x / 2 : x / 40, over ? y / 40 : y / 2, 29) + (hash(tx, ty, 31) - 0.5) * 0.08;
      const v = (0.82 + 0.18 * wave) * slub;
      const o = (y * n + x) * 4;
      mi.data[o] = 247 * v;
      mi.data[o + 1] = 240 * v;
      mi.data[o + 2] = 226 * v;
      mi.data[o + 3] = 255;
      const b = (0.45 + 0.55 * wave) * 255;
      bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = b;
      bi.data[o + 3] = 255;
      // Light passes through thin threads more than through their crossings; brightest at bulb height (v = 0.35).
      const vv = 1 - y / n; // canvas y down == v up
      const glow = Math.exp(-Math.pow((vv - 0.35) / 0.4, 2));
      const e = (0.55 + 0.45 * (1 - wave * 0.5)) * glow * slub * 255;
      ei.data[o] = Math.min(255, e);
      ei.data[o + 1] = Math.min(255, e * 0.8);
      ei.data[o + 2] = Math.min(255, e * 0.5);
      ei.data[o + 3] = 255;
    }
  }
  mctx.putImageData(mi, 0, 0);
  bctx.putImageData(bi, 0, 0);
  ectx.putImageData(ei, 0, 0);
  return {
    map: finish(new CanvasTexture(mc), { repeat: true, aniso: 8 }),
    bumpMap: finish(new CanvasTexture(bc), { repeat: true, aniso: 8, srgb: false }),
    emissiveMap: finish(new CanvasTexture(ec), { repeat: true, aniso: 4 }),
  };
}


/** Periodic value noise (period px x py lattice cells) so the detail tile repeats without seams. */
function pnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const m = (a: number, n: number) => ((a % n) + n) % n;
  const a = hash(m(xi, px), m(yi, py), seed);
  const b = hash(m(xi + 1, px), m(yi, py), seed);
  const d = hash(m(xi + 1, px), m(yi + 1, py), seed);
  const c2 = hash(m(xi, px), m(yi + 1, py), seed);
  return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
}

/**
 * Tileable, grain-aligned micro detail for wood (long fibres along u, open pores). Zero-mean around 0.5 so it
 * sharpens close-ups without shifting the colour of the base maps.
 */
export function woodDetailTexture(): CanvasTexture {
  const n = 512;
  const [c, ctx] = canvas(n, n);
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fibre = pnoise((x / n) * 6, (y / n) * 120, 6, 120, 81);
      const fine = pnoise((x / n) * 16, (y / n) * 260, 16, 260, 83);
      const pore = pnoise((x / n) * 40, (y / n) * 110, 40, 110, 85);
      const v = 0.5 + (fibre - 0.5) * 0.55 + (fine - 0.5) * 0.4 - Math.max(0, pore - 0.72) * 0.9;
      const k = Math.max(0, Math.min(255, v * 255));
      const o = (y * n + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = k;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(new CanvasTexture(c), { repeat: true, aniso: 8, srgb: false });
}
