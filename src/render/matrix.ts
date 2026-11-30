// 2D affine matrix, same layout as CanvasRenderingContext2D / DOMMatrix:
// | a c e |
// | b d f |
// | 0 0 1 |
// Points are column vectors. `multiply(m, n)` is m × n, so n applies first.

export interface Mat2D { a: number; b: number; c: number; d: number; e: number; f: number }

export const IDENTITY: Mat2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

export function applyMat(m: Mat2D, x: number, y: number): [number, number] {
  return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
}

export function multiplyMat(m: Mat2D, n: Mat2D): Mat2D {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}

export function cloneMat(m: Mat2D): Mat2D {
  return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f };
}
