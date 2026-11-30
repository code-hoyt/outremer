// Renderer contract. Outremer draws with its own renderer (D-00241): a homemade WebGL2 sprite renderer arrives
// in M2, with a Canvas2D fallback for weak or old mobile GPUs. Nothing outside src/render/ talks to a canvas
// context directly once M2 lands; in M1 the v0.14 hand-drawn UI sits behind this interface as the
// 'canvas2d-legacy' backend (src/main.ts, LegacyCanvasRenderer).
//
// Rules modules (game, ai, hero, party, missions, maps, config) never import from here.

export type RendererBackend = 'canvas2d-legacy' | 'canvas2d' | 'webgl2';

export interface Viewport {
  /** canvas size in CSS px */
  width: number;
  height: number;
  /** device pixel ratio actually used (capped) */
  dpr: number;
}

/** One sprite draw: a rectangle of a texture atlas placed in device px (M2). */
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

export interface Renderer {
  readonly backend: RendererBackend;
  /** the canvas changed size or DPR */
  resize(): Viewport;
  /** draw one frame of whatever the current scene hands over */
  frame(now: number): void;
  /** WebGL2 context loss / Canvas2D fallback switch (M2); legacy backend: no-op */
  contextLost?(): void;
  destroy?(): void;
}
