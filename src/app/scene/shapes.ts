import { BufferGeometry, Float32BufferAttribute, Shape, SplineCurve, Vector2 } from 'three';

/** Rounded rectangle centred on the origin. */
export function roundedRectShape(w: number, h: number, r: number): Shape {
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  const s = new Shape();
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rr);
  s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + h);
  s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr);
  s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * Rounded slab centred on the origin: plan outline in XY (true corner radius), thickness along Z, with a
 * quarter-round bevel on every edge. Normals are analytic (corner direction x bevel angle), so corners and
 * bevels shade as continuous curves at any distance instead of as averaged facets.
 */
export function slab(w: number, d: number, h: number, corner: number, bevel: number, cornerSegments = 14, bevelSegments = 6): BufferGeometry {
  const r = Math.max(corner, bevel + 1e-5);
  // Outline: four corner arcs; the straight edges are the spans between them.
  const outline: { cx: number; cy: number; nx: number; ny: number }[] = [];
  for (let q = 0; q < 4; q++) {
    const cx = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r);
    const cy = (q < 2 ? 1 : -1) * (d / 2 - r);
    for (let i = 0; i <= cornerSegments; i++) {
      const a = ((q + i / cornerSegments) * Math.PI) / 2;
      outline.push({ cx, cy, nx: Math.cos(a), ny: Math.sin(a) });
    }
  }
  // Section, bottom to top: radius offset from the outer wall, height, and normal tilt.
  const rings: { inset: number; z: number; tilt: number }[] = [];
  for (const top of [false, true]) {
    for (let j = 0; j <= bevelSegments; j++) {
      const t = ((top ? j : bevelSegments - j) / bevelSegments) * (Math.PI / 2);
      const z = h / 2 - bevel + bevel * Math.sin(t);
      rings.push({ inset: bevel * (1 - Math.cos(t)), z: top ? z : -z, tilt: top ? t : -t });
    }
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const n = outline.length;
  let along = 0;
  for (let i = 0; i <= n; i++) {
    const o = outline[i % n]!;
    const prev = i > 0 ? outline[i - 1]! : o;
    along += Math.hypot(o.cx + o.nx * r - prev.cx - prev.nx * r, o.cy + o.ny * r - prev.cy - prev.ny * r);
    for (const g of rings) {
      pos.push(o.cx + o.nx * (r - g.inset), o.cy + o.ny * (r - g.inset), g.z);
      nor.push(o.nx * Math.cos(g.tilt), o.ny * Math.cos(g.tilt), Math.sin(g.tilt));
      uv.push(along, g.z);
    }
  }
  const m = rings.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      index.push(a, a + m, a + m + 1, a, a + m + 1, a + 1);
    }
  }
  // Flat caps (the outline is convex: a fan is enough), UV in metres like the walls.
  for (const side of [-1, 1]) {
    const centre = pos.length / 3;
    pos.push(0, 0, (side * h) / 2);
    nor.push(0, 0, side);
    uv.push(0, 0);
    for (const o of outline) {
      const x = o.cx + o.nx * (r - bevel);
      const y = o.cy + o.ny * (r - bevel);
      pos.push(x, y, (side * h) / 2);
      nor.push(0, 0, side);
      uv.push(x, y);
    }
    for (let i = 0; i < n; i++) {
      const a = centre + 1 + i;
      const b = centre + 1 + ((i + 1) % n);
      if (side > 0) index.push(centre, a, b);
      else index.push(centre, b, a);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

/**
 * Lathe profile through `points` (radius, height) as a smooth curve, resampled at equal arc length so that
 * LatheGeometry's v coordinate (which follows the point index) maps textures evenly.
 */
export function smoothProfile(points: readonly (readonly [number, number])[], samples: number): Vector2[] {
  const curve = new SplineCurve(points.map(([r, y]) => new Vector2(r, y)));
  curve.arcLengthDivisions = samples * 4;
  return curve.getSpacedPoints(samples).map((p) => new Vector2(Math.max(0, p.x), p.y));
}
