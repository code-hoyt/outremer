// Renderer contract. Outremer draws with its own renderer (D-00241): a homemade WebGL2 batch
// (src/render/gl2.ts) and an opt-in Canvas2D backend (src/render/canvas2d.ts, ?renderer=canvas)
// behind the same surface (D-00242: no automatic fallback). Nothing outside src/render/ talks
// to a canvas context. The battle scene paints through Gfx (src/render/gfx.ts) in back-to-front
// iso order; both backends turn that into pixels.
//
// Rules modules (game, ai, hero, party, missions, maps, config) never import from here.

import type { Gfx } from './gfx';

export type RendererBackend = 'canvas2d' | 'webgl2';

export interface Viewport {
  /** canvas size in CSS px */
  width: number;
  height: number;
  /** device pixel ratio actually used (capped) */
  dpr: number;
}

/** One sprite from the texture atlas, in CSS px. The WebGL batch uses the same atlas. */
export interface SpriteDraw {
  atlas: string;
  sx: number; sy: number; sw: number; sh: number;
  dx: number; dy: number; dw: number; dh: number;
  /** painter's order: lower draws first (iso depth = x + y, then height) */
  depth: number;
  flipX?: boolean;
  alpha?: number;
  tint?: string;
}

export interface RendererStats {
  /** triangles submitted last frame (0 on the Canvas2D backend, which does not tessellate) */
  triangles: number;
  /** times the atlas texture was reuploaded */
  atlasUploads: number;
}

export interface Renderer {
  readonly backend: RendererBackend;
  readonly canvas: HTMLCanvasElement;
  readonly stats: RendererStats;
  /** the canvas changed size or DPR */
  resize(): Viewport;
  /** start a frame; paint into the returned surface, then endFrame() */
  beginFrame(): Gfx;
  endFrame(): void;
  /** WebGL context loss hook. Canvas2D: no-op. Recovery is internal; a failed restore shows the error screen. */
  contextLost(): void;
  destroy(): void;
}
