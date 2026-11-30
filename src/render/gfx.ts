// Immediate-mode 2D surface the battle paint speaks. Canvas2D forwards to a real context
// (pixel-identical fallback). WebGL records triangles into one batch, sampling a shared atlas
// (images, text, and a 1×1 white texel for solid fills). Painter's order is submission order:
// the battle view already sorts tiles and units back to front.

import type { RGBA } from './color';
import { parseColor } from './color';
import type { Atlas, TextStamp } from './atlas';
import { applyMat, cloneMat, multiplyMat, type Mat2D } from './matrix';
import { ellipsePoints, triangulate, type Pt } from './path';

export interface Gfx {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  imageSmoothingEnabled: boolean;
  lineDashOffset: number;
  globalCompositeOperation: string;
  setLineDash(segments: number[]): void;
  getTransform(): Mat2D;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(rad: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void;
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  strokeText(text: string, x: number, y: number): void;
  drawImage(img: CanvasImageSource, ...args: number[]): void;
}

export class CanvasGfx implements Gfx {
  constructor(private ctx: CanvasRenderingContext2D) {}
  get fillStyle() { return String(this.ctx.fillStyle); }
  set fillStyle(v: string) { this.ctx.fillStyle = v; }
  get strokeStyle() { return String(this.ctx.strokeStyle); }
  set strokeStyle(v: string) { this.ctx.strokeStyle = v; }
  get lineWidth() { return this.ctx.lineWidth; }
  set lineWidth(v: number) { this.ctx.lineWidth = v; }
  get lineCap() { return this.ctx.lineCap; }
  set lineCap(v: CanvasLineCap) { this.ctx.lineCap = v; }
  get globalAlpha() { return this.ctx.globalAlpha; }
  set globalAlpha(v: number) { this.ctx.globalAlpha = v; }
  get font() { return this.ctx.font; }
  set font(v: string) { this.ctx.font = v; }
  get textAlign() { return this.ctx.textAlign; }
  set textAlign(v: CanvasTextAlign) { this.ctx.textAlign = v; }
  get textBaseline() { return this.ctx.textBaseline; }
  set textBaseline(v: CanvasTextBaseline) { this.ctx.textBaseline = v; }
  get imageSmoothingEnabled() { return this.ctx.imageSmoothingEnabled; }
  set imageSmoothingEnabled(v: boolean) { this.ctx.imageSmoothingEnabled = v; }
  get lineDashOffset() { return this.ctx.lineDashOffset; }
  set lineDashOffset(v: number) { this.ctx.lineDashOffset = v; }
  get globalCompositeOperation() { return this.ctx.globalCompositeOperation; }
  set globalCompositeOperation(v: string) { this.ctx.globalCompositeOperation = v as GlobalCompositeOperation; }
  setLineDash(segments: number[]) { this.ctx.setLineDash(segments); }
  getTransform(): Mat2D {
    const m = this.ctx.getTransform();
    return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f };
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { this.ctx.setTransform(a, b, c, d, e, f); }
  save() { this.ctx.save(); }
  restore() { this.ctx.restore(); }
  translate(x: number, y: number) { this.ctx.translate(x, y); }
  scale(x: number, y: number) { this.ctx.scale(x, y); }
  rotate(rad: number) { this.ctx.rotate(rad); }
  beginPath() { this.ctx.beginPath(); }
  moveTo(x: number, y: number) { this.ctx.moveTo(x, y); }
  lineTo(x: number, y: number) { this.ctx.lineTo(x, y); }
  closePath() { this.ctx.closePath(); }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean) { this.ctx.arc(x, y, r, a0, a1, ccw); }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) {
    this.ctx.ellipse(x, y, rx, ry, rot, a0, a1, ccw);
  }
  fill() { this.ctx.fill(); }
  stroke() { this.ctx.stroke(); }
  fillRect(x: number, y: number, w: number, h: number) { this.ctx.fillRect(x, y, w, h); }
  strokeRect(x: number, y: number, w: number, h: number) { this.ctx.strokeRect(x, y, w, h); }
  clearRect(x: number, y: number, w: number, h: number) { this.ctx.clearRect(x, y, w, h); }
  fillText(text: string, x: number, y: number) { this.ctx.fillText(text, x, y); }
  strokeText(text: string, x: number, y: number) { this.ctx.strokeText(text, x, y); }
  drawImage(img: CanvasImageSource, ...args: number[]) {
    const a = args;
    if (a.length === 2) this.ctx.drawImage(img, a[0], a[1]);
    else if (a.length === 4) this.ctx.drawImage(img, a[0], a[1], a[2], a[3]);
    else if (a.length >= 8) this.ctx.drawImage(img, a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
  }
}

interface Contour { pts: Pt[]; closed: boolean }
interface GfxState {
  m: Mat2D;
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  imageSmoothingEnabled: boolean;
  dash: number[];
  lineDashOffset: number;
  globalCompositeOperation: string;
}

const STRIDE = 9;

export class WebGlGfx implements Gfx {
  data = new Float32Array(STRIDE * 4096);
  /** Float count. */
  count = 0;
  fillStyle = '#000';
  strokeStyle = '#000';
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  globalAlpha = 1;
  font = '10px sans-serif';
  textAlign: CanvasTextAlign = 'left';
  textBaseline: CanvasTextBaseline = 'alphabetic';
  imageSmoothingEnabled = true;
  lineDashOffset = 0;
  /** source-atop (hit flash) is drawn source-over; the flash is a small overlay. */
  globalCompositeOperation = 'source-over';
  private dash: number[] = [];
  private m: Mat2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  private stack: GfxState[] = [];
  private contours: Contour[] = [];
  private cur: Contour | null = null;

  constructor(private atlas: Atlas) {}

  reset(dpr: number): void {
    this.count = 0;
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.lineWidth = 1;
    this.lineCap = 'butt';
    this.globalAlpha = 1;
    this.font = '10px sans-serif';
    this.textAlign = 'start';
    this.textBaseline = 'alphabetic';
    this.imageSmoothingEnabled = true;
    this.lineDashOffset = 0;
    this.globalCompositeOperation = 'source-over';
    this.dash = [];
    this.m = { a: dpr, b: 0, c: 0, d: dpr, e: 0, f: 0 };
    this.stack.length = 0;
    this.contours = [];
    this.cur = null;
  }

  setLineDash(segments: number[]) { this.dash = segments.slice(); }
  getTransform(): Mat2D { return cloneMat(this.m); }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { this.m = { a, b, c, d, e, f }; }
  save() { this.stack.push(this.capture()); }
  restore() {
    const s = this.stack.pop();
    if (!s) return;
    this.m = s.m;
    this.fillStyle = s.fillStyle;
    this.strokeStyle = s.strokeStyle;
    this.lineWidth = s.lineWidth;
    this.lineCap = s.lineCap;
    this.globalAlpha = s.globalAlpha;
    this.font = s.font;
    this.textAlign = s.textAlign;
    this.textBaseline = s.textBaseline;
    this.imageSmoothingEnabled = s.imageSmoothingEnabled;
    this.dash = s.dash;
    this.lineDashOffset = s.lineDashOffset;
    this.globalCompositeOperation = s.globalCompositeOperation;
  }
  translate(x: number, y: number) { this.m = multiplyMat(this.m, { a: 1, b: 0, c: 0, d: 1, e: x, f: y }); }
  scale(x: number, y: number) { this.m = multiplyMat(this.m, { a: x, b: 0, c: 0, d: y, e: 0, f: 0 }); }
  rotate(rad: number) {
    const c = Math.cos(rad), s = Math.sin(rad);
    this.m = multiplyMat(this.m, { a: c, b: s, c: -s, d: c, e: 0, f: 0 });
  }
  beginPath() { this.contours = []; this.cur = null; }
  moveTo(x: number, y: number) {
    this.cur = { pts: [{ x, y }], closed: false };
    this.contours.push(this.cur);
  }
  lineTo(x: number, y: number) {
    if (!this.cur) this.moveTo(x, y);
    else this.cur.pts.push({ x, y });
  }
  closePath() { if (this.cur) this.cur.closed = true; }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean) {
    this.addCurve(ellipsePoints(x, y, r, r, 0, a0, a1, !!ccw));
  }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) {
    this.addCurve(ellipsePoints(x, y, rx, ry, rot, a0, a1, !!ccw));
  }
  fill() {
    for (const c of this.contours) {
      const { pts } = normalize(c);
      if (pts.length < 3) continue;
      const dev = pts.map((p) => this.dev(p.x, p.y));
      const idx = triangulate(dev);
      const col = this.ink(this.fillStyle);
      for (let i = 0; i < idx.length; i += 3) {
        const a = dev[idx[i]], b = dev[idx[i + 1]], c2 = dev[idx[i + 2]];
        this.tri(a, b, c2, col, true);
      }
    }
  }
  stroke() {
    const scale = Math.hypot(this.m.a, this.m.b) || 1;
    const width = Math.max(0.75, this.lineWidth * scale);
    const col = this.ink(this.strokeStyle);
    const dash = this.dash.map((d) => d * scale);
    const offset = this.lineDashOffset * scale;
    for (const c of this.contours) {
      const { pts, closed } = normalize(c);
      if (pts.length < 2) continue;
      const dev = pts.map((p) => this.dev(p.x, p.y));
      const segs = dashSegments(dev, closed, dash, offset);
      for (const [a, b] of segs) this.line(a, b, width, col);
      if (!closed && this.lineCap === 'round' && segs.length) {
        this.disc(segs[0][0].x, segs[0][0].y, width / 2, col);
        const end = segs[segs.length - 1][1];
        this.disc(end.x, end.y, width / 2, col);
      }
    }
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const col = this.ink(this.fillStyle);
    const a = this.dev(x, y), b = this.dev(x + w, y), c = this.dev(x + w, y + h), d = this.dev(x, y + h);
    this.tri(a, b, c, col, true);
    this.tri(a, c, d, col, true);
  }
  strokeRect(x: number, y: number, w: number, h: number) {
    this.beginPath();
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
    this.stroke();
  }
  clearRect(_x: number, _y: number, _w: number, _h: number) { /* the renderer clears the target before the batch */ }
  fillText(text: string, x: number, y: number) { this.paintText(text, x, y, this.fillStyle, null); }
  strokeText(text: string, x: number, y: number) { this.paintText(text, x, y, null, this.strokeStyle); }
  drawImage(img: CanvasImageSource, ...args: number[]) {
    const region = this.atlas.ensureImage(img);
    if (!region) return;
    let sx = 0, sy = 0, sw = region.w, sh = region.h, dx = 0, dy = 0, dw = region.w, dh = region.h;
    if (args.length === 2) { dx = args[0]; dy = args[1]; }
    else if (args.length === 4) { dx = args[0]; dy = args[1]; dw = args[2]; dh = args[3]; }
    else if (args.length >= 8) {
      sx = args[0]; sy = args[1]; sw = args[2]; sh = args[3];
      dx = args[4]; dy = args[5]; dw = args[6]; dh = args[7];
    } else return;
    const crisp = this.imageSmoothingEnabled ? 0 : 1;
    const col: RGBA = [1, 1, 1, this.globalAlpha];
    this.quadUser(dx, dy, dw, dh, region.x + sx, region.y + sy, sw, sh, col, crisp);
  }

  private capture(): GfxState {
    return {
      m: cloneMat(this.m),
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      globalAlpha: this.globalAlpha,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      imageSmoothingEnabled: this.imageSmoothingEnabled,
      dash: this.dash.slice(),
      lineDashOffset: this.lineDashOffset,
      globalCompositeOperation: this.globalCompositeOperation,
    };
  }

  private addCurve(pts: Pt[]) {
    if (!pts.length) return;
    if (!this.cur || this.cur.closed) {
      this.cur = { pts: [], closed: false };
      this.contours.push(this.cur);
    }
    for (const p of pts) {
      const prev = this.cur.pts[this.cur.pts.length - 1];
      if (prev && Math.hypot(prev.x - p.x, prev.y - p.y) < 1e-4) continue;
      this.cur.pts.push(p);
    }
  }

  private dev(x: number, y: number): Pt {
    const [dx, dy] = applyMat(this.m, x, y);
    return { x: dx, y: dy };
  }

  private ink(style: string): RGBA {
    const c = parseColor(style);
    c[3] *= this.globalAlpha;
    return c;
  }

  private paintText(text: string, x: number, y: number, fill: string | null, stroke: string | null) {
    const scale = Math.hypot(this.m.a, this.m.b) || 1;
    const stamp = this.atlas.text({ text, font: this.font, scale, fill, stroke, lineWidth: this.lineWidth });
    if (!stamp) return;
    const [dx, dy] = applyMat(this.m, x, y);
    const anchor = textAnchor(stamp, this.textAlign, this.textBaseline);
    const left = dx - anchor.x;
    const top = dy - anchor.y;
    const col: RGBA = [1, 1, 1, this.globalAlpha];
    this.quadDevice(left, top, stamp.w, stamp.h, stamp.x, stamp.y, stamp.w, stamp.h, col, 1);
  }

  private quadUser(dx: number, dy: number, dw: number, dh: number, au: number, av: number, aw: number, ah: number, col: RGBA, crisp: number) {
    const p00 = this.dev(dx, dy), p10 = this.dev(dx + dw, dy), p11 = this.dev(dx + dw, dy + dh), p01 = this.dev(dx, dy + dh);
    this.triUv(p00, au, av, p10, au + aw, av, p11, au + aw, av + ah, col, crisp);
    this.triUv(p00, au, av, p11, au + aw, av + ah, p01, au, av + ah, col, crisp);
  }

  private quadDevice(x: number, y: number, w: number, h: number, au: number, av: number, aw: number, ah: number, col: RGBA, crisp: number) {
    const p00 = { x, y }, p10 = { x: x + w, y }, p11 = { x: x + w, y: y + h }, p01 = { x, y: y + h };
    this.triUv(p00, au, av, p10, au + aw, av, p11, au + aw, av + ah, col, crisp);
    this.triUv(p00, au, av, p11, au + aw, av + ah, p01, au, av + ah, col, crisp);
  }

  private tri(a: Pt, b: Pt, c: Pt, col: RGBA, solid: boolean) {
    const u = this.atlas.white.u, v = this.atlas.white.v;
    if (solid) this.triUv(a, u, v, b, u, v, c, u, v, col, 0);
    else this.triUv(a, u, v, b, u, v, c, u, v, col, 0);
  }

  private line(a: Pt, b: Pt, width: number, col: RGBA) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const nx = -dy / len, ny = dx / len;
    const hx = nx * width / 2, hy = ny * width / 2;
    const ex = (dx / len) * width * 0.5, ey = (dy / len) * width * 0.5;
    const a2 = { x: a.x - ex, y: a.y - ey }, b2 = { x: b.x + ex, y: b.y + ey };
    this.tri({ x: a2.x + hx, y: a2.y + hy }, { x: b2.x + hx, y: b2.y + hy }, { x: b2.x - hx, y: b2.y - hy }, col, true);
    this.tri({ x: a2.x + hx, y: a2.y + hy }, { x: b2.x - hx, y: b2.y - hy }, { x: a2.x - hx, y: a2.y - hy }, col, true);
  }

  private disc(x: number, y: number, r: number, col: RGBA) {
    const n = 8;
    let prev = { x: x + r, y };
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const p = { x: x + Math.cos(t) * r, y: y + Math.sin(t) * r };
      this.tri({ x, y }, prev, p, col, true);
      prev = p;
    }
  }

  private triUv(a: Pt, au: number, av: number, b: Pt, bu: number, bv: number, c: Pt, cu: number, cv: number, col: RGBA, crisp: number) {
    if (col[3] <= 0) return;
    this.vert(a.x, a.y, au, av, col, crisp);
    this.vert(b.x, b.y, bu, bv, col, crisp);
    this.vert(c.x, c.y, cu, cv, col, crisp);
  }

  private vert(x: number, y: number, u: number, v: number, col: RGBA, crisp: number) {
    if (this.count + STRIDE > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
    }
    const o = this.count;
    this.data[o] = x;
    this.data[o + 1] = y;
    this.data[o + 2] = u;
    this.data[o + 3] = v;
    this.data[o + 4] = col[0];
    this.data[o + 5] = col[1];
    this.data[o + 6] = col[2];
    this.data[o + 7] = col[3];
    this.data[o + 8] = crisp;
    this.count += STRIDE;
  }
}

function normalize(c: Contour): { pts: Pt[]; closed: boolean } {
  const pts = c.pts.slice();
  let closed = c.closed;
  if (pts.length >= 2) {
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-3) { pts.pop(); closed = true; }
  }
  return { pts, closed };
}

function textAnchor(stamp: TextStamp, align: CanvasTextAlign, baseline: CanvasTextBaseline): Pt {
  let x = stamp.ax;
  if (align === 'center') x = stamp.ax + stamp.advance / 2;
  else if (align === 'right' || align === 'end') x = stamp.ax + stamp.advance;
  let y = stamp.ay;
  if (baseline === 'middle') y = stamp.ay + stamp.middle;
  else if (baseline === 'top') y = stamp.ay + stamp.top;
  else if (baseline === 'bottom') y = stamp.ay + stamp.bottom;
  return { x, y };
}

function dashSegments(pts: Pt[], closed: boolean, dash: number[], offset: number): [Pt, Pt][] {
  const n = pts.length;
  const count = closed ? n : n - 1;
  const solid: [Pt, Pt][] = [];
  for (let i = 0; i < count; i++) solid.push([pts[i], pts[(i + 1) % n]]);
  if (!dash.length) return solid;
  const pattern = dash.map((d) => Math.max(0, d));
  const total = pattern.reduce((s, d) => s + d, 0);
  if (total <= 1e-4) return solid;
  let cursor = ((offset % total) + total) % total;
  let pi = 0;
  while (cursor + 1e-6 >= pattern[pi]) {
    cursor -= pattern[pi];
    pi = (pi + 1) % pattern.length;
    if (pattern[pi] <= 0) break;
  }
  let drawing = pi % 2 === 0;
  let left = Math.max(0, pattern[pi] - cursor);
  const out: [Pt, Pt][] = [];
  for (const [a0, b0] of solid) {
    let ax = a0.x, ay = a0.y;
    const dx0 = b0.x - a0.x, dy0 = b0.y - a0.y;
    let segLen = Math.hypot(dx0, dy0);
    if (segLen < 1e-4) continue;
    const ux = dx0 / segLen, uy = dy0 / segLen;
    while (segLen > 1e-4) {
      const take = Math.min(segLen, Math.max(left, 1e-4));
      const nx = ax + ux * take, ny = ay + uy * take;
      if (drawing) out.push([{ x: ax, y: ay }, { x: nx, y: ny }]);
      ax = nx; ay = ny; segLen -= take; left -= take;
      if (left <= 1e-4) {
        pi = (pi + 1) % pattern.length;
        left = pattern[pi];
        drawing = pi % 2 === 0;
      }
    }
  }
  return out;
}
