// One CPU-side texture atlas shared by the WebGL2 renderer (uploaded when dirty) and readable
// as a canvas if we ever need to debug it. Images and text are packed once and reused.
// Regions stay at the same pixel origin if the atlas grows, so UV pixel coordinates stay valid.

import { scaleFont } from './font';

export interface Region { x: number; y: number; w: number; h: number }

export interface TextStamp extends Region {
  /** Bitmap pixel that sits on the caller's anchor for left + alphabetic. */
  ax: number;
  ay: number;
  /** Advance width in bitmap pixels (for center / right align). */
  advance: number;
  /** Bitmap y shift from alphabetic to the middle of the em square (negative = up). */
  middle: number;
  top: number;
  bottom: number;
}

function imageSize(img: CanvasImageSource): { w: number; h: number } | null {
  if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) {
    if (!img.complete || !img.naturalWidth) return null;
    return { w: img.naturalWidth, h: img.naturalHeight };
  }
  if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
    if (!img.width || !img.height) return null;
    return { w: img.width, h: img.height };
  }
  if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) return { w: img.width, h: img.height };
  if (typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas) return { w: img.width, h: img.height };
  const w = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width || 0;
  const h = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height || 0;
  return w && h ? { w, h } : null;
}

export class Atlas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  size: number;
  dirty = true;
  private x = 2;
  private y = 0;
  private rowH = 1;
  private images = new Map<CanvasImageSource, Region>();
  private texts = new Map<string, TextStamp>();
  private scratch: HTMLCanvasElement;
  private sctx: CanvasRenderingContext2D;
  /** Pixel center of the 1×1 white texel used for solid-color quads. */
  readonly white = { u: 0.5, v: 0.5 };

  constructor(size = 2048) {
    this.size = size;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(0, 0, 1, 1);
    this.scratch = document.createElement('canvas');
    this.sctx = this.scratch.getContext('2d')!;
  }

  private alloc(w: number, h: number): { x: number; y: number } {
    const pad = 2;
    const iw = Math.ceil(w), ih = Math.ceil(h);
    if (this.x + iw + pad > this.size) {
      this.x = 0;
      this.y += this.rowH + pad;
      this.rowH = 0;
    }
    while (this.y + ih + pad > this.size) this.grow();
    const pos = { x: this.x, y: this.y };
    this.x += iw + pad;
    this.rowH = Math.max(this.rowH, ih);
    this.dirty = true;
    return pos;
  }

  private grow(): void {
    const next = Math.min(this.size * 2, 8192);
    if (next === this.size) throw new Error('texture atlas is full');
    const c = document.createElement('canvas');
    c.width = c.height = next;
    const cx = c.getContext('2d')!;
    cx.drawImage(this.canvas, 0, 0);
    this.canvas = c;
    this.ctx = cx;
    this.size = next;
    this.dirty = true;
  }

  ensureImage(img: CanvasImageSource): Region | null {
    const hit = this.images.get(img);
    if (hit) return hit;
    const size = imageSize(img);
    if (!size) return null;
    const pos = this.alloc(size.w, size.h);
    this.ctx.imageSmoothingEnabled = false;
    try {
      this.ctx.drawImage(img, pos.x, pos.y, size.w, size.h);
    } catch {
      return null;
    }
    const region = { x: pos.x, y: pos.y, w: size.w, h: size.h };
    this.images.set(img, region);
    return region;
  }

  text(opts: {
    text: string; font: string; scale: number;
    fill: string | null; stroke: string | null; lineWidth: number;
  }): TextStamp | null {
    if (!opts.text) return null;
    const scale = Math.max(0.25, Math.round(opts.scale * 100) / 100);
    const key = `${opts.font}|${scale}|${opts.fill ?? ''}|${opts.stroke ?? ''}|${opts.lineWidth}|${opts.text}`;
    const hit = this.texts.get(key);
    if (hit) return hit;
    const font = scaleFont(opts.font, scale);
    const sctx = this.sctx;
    sctx.font = font;
    const metrics = sctx.measureText(opts.text);
    const fontPx = /([\d.]+)px/.exec(font);
    const px = fontPx ? Number(fontPx[1]) : 16 * scale;
    const ascent = metrics.actualBoundingBoxAscent || px * 0.8;
    const descent = metrics.actualBoundingBoxDescent || px * 0.2;
    const fontAscent = metrics.fontBoundingBoxAscent || ascent;
    const fontDescent = metrics.fontBoundingBoxDescent || descent;
    const left = metrics.actualBoundingBoxLeft || 0;
    const right = metrics.actualBoundingBoxRight || metrics.width;
    const lw = opts.stroke ? opts.lineWidth * scale : 0;
    const pad = Math.ceil(lw) + 2;
    const w = Math.max(1, Math.ceil(left + right + pad * 2));
    const h = Math.max(1, Math.ceil(ascent + descent + pad * 2 + lw));
    this.scratch.width = w;
    this.scratch.height = h;
    sctx.font = font;
    sctx.textAlign = 'left';
    sctx.textBaseline = 'alphabetic';
    sctx.lineJoin = 'round';
    sctx.miterLimit = 2;
    const tx = pad + left;
    const ty = pad + lw / 2 + ascent;
    if (opts.stroke) {
      sctx.lineWidth = Math.max(1, lw);
      sctx.strokeStyle = opts.stroke;
      sctx.strokeText(opts.text, tx, ty);
    }
    if (opts.fill) {
      sctx.fillStyle = opts.fill;
      sctx.fillText(opts.text, tx, ty);
    }
    const pos = this.alloc(w, h);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.scratch, pos.x, pos.y);
    const stamp: TextStamp = {
      x: pos.x, y: pos.y, w, h,
      ax: tx, ay: ty,
      advance: metrics.width,
      middle: -(fontAscent - fontDescent) / 2,
      top: -fontAscent,
      bottom: fontDescent,
    };
    this.texts.set(key, stamp);
    return stamp;
  }
}
