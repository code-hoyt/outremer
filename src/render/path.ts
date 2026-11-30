// Polygon fill for the shapes the battle paint actually builds: diamonds, tile faces,
// ellipses, wedges. Convex polygons fan; anything else is ear-clipped.

export interface Pt { x: number; y: number }

export function polygonArea(pts: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function isConvex(pts: readonly Pt[]): boolean {
  const n = pts.length;
  if (n < 3) return false;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], c = pts[(i + 2) % n];
    const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(z) < 1e-8) continue;
    const s = z > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

function pointInTri(p: Pt, a: Pt, b: Pt, c: Pt): boolean {
  const s1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const s2 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x);
  const s3 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x);
  const hasNeg = s1 < -1e-8 || s2 < -1e-8 || s3 < -1e-8;
  const hasPos = s1 > 1e-8 || s2 > 1e-8 || s3 > 1e-8;
  return !(hasNeg && hasPos);
}

/** Triangle indices into `pts`. */
export function triangulate(pts: readonly Pt[]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  if (n === 3) return [0, 1, 2];
  if (isConvex(pts)) {
    const out: number[] = [];
    for (let i = 1; i < n - 1; i++) out.push(0, i, i + 1);
    return out;
  }
  const V = pts.map((_, i) => i);
  if (polygonArea(pts) < 0) V.reverse();
  const out: number[] = [];
  let guard = 0;
  while (V.length > 3 && guard++ < n * n) {
    let clipped = false;
    for (let i = 0; i < V.length; i++) {
      const i0 = V[(i + V.length - 1) % V.length];
      const i1 = V[i];
      const i2 = V[(i + 1) % V.length];
      const a = pts[i0], b = pts[i1], c = pts[i2];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (cross <= 1e-8) continue;
      let inside = false;
      for (const j of V) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (pointInTri(pts[j], a, b, c)) { inside = true; break; }
      }
      if (inside) continue;
      out.push(i0, i1, i2);
      V.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  return out;
}

/** Canvas-style ellipse/arc samples in user space, including the final point. */
export function ellipsePoints(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false): Pt[] {
  const TAU = Math.PI * 2;
  let sweep = a1 - a0;
  if (!ccw) {
    while (sweep < 0) sweep += TAU;
    if (sweep > TAU) sweep = sweep % TAU;
    if (sweep === 0 && a1 !== a0) sweep = TAU;
  } else {
    while (sweep > 0) sweep -= TAU;
    if (sweep < -TAU) sweep = -((-sweep) % TAU);
    if (sweep === 0 && a1 !== a0) sweep = -TAU;
  }
  if (Math.abs(sweep) < 1e-6) return [];
  const steps = Math.max(10, Math.min(64, Math.ceil((Math.abs(sweep) / TAU) * Math.max(18, (Math.abs(rx) + Math.abs(ry)) * 1.15))));
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + sweep * (i / steps);
    const ex = Math.cos(t) * rx, ey = Math.sin(t) * ry;
    pts.push({ x: x + ex * cos - ey * sin, y: y + ex * sin + ey * cos });
  }
  return pts;
}
