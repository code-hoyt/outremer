// Canvas2D backend of the same Renderer surface. Used when WebGL2 is missing, fails, or
// the player asks for ?renderer=canvas. Drawing goes straight to the 2D context.

import { CONFIG } from '../config';
import { CanvasGfx } from './gfx';
import type { Gfx } from './gfx';
import type { Renderer, RendererStats, Viewport } from './Renderer';

export class Canvas2DRenderer implements Renderer {
  readonly backend = 'canvas2d' as const;
  readonly stats: RendererStats = { triangles: 0, atlasUploads: 0 };
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gfx: CanvasGfx;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D is unavailable');
    this.ctx = ctx;
    this.gfx = new CanvasGfx(ctx);
  }

  resize(): Viewport {
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.render.maxDpr);
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: w, height: h, dpr };
  }

  beginFrame(): Gfx {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.lineCap = 'butt';
    this.ctx.setLineDash([]);
    return this.gfx;
  }

  endFrame(): void { /* immediate */ }
  contextLost(): void { /* nothing to rebuild */ }
  destroy(): void { /* the canvas element stays */ }
}
