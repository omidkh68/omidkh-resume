import { ExtrudeGeometry, Shape } from 'three';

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
 * Rounded slab centred on the origin: plan shape in XY (true corner radius), thickness along Z,
 * with a smooth bevel on every edge. Rotate as needed.
 */
export function slab(w: number, d: number, h: number, corner: number, bevel: number): ExtrudeGeometry {
  const shape = roundedRectShape(w - 2 * bevel, d - 2 * bevel, Math.max(0.0005, corner - bevel));
  const g = new ExtrudeGeometry(shape, {
    depth: h - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  g.translate(0, 0, -(h - 2 * bevel) / 2);
  return g;
}
