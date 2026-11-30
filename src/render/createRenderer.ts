// Pick a backend. WebGL2 is the default. ?renderer=canvas forces Canvas2D. If WebGL2 cannot
// be created or later dies for good, the same canvas slot is handed to Canvas2D (a live WebGL
// context cannot become 2D, so the element is replaced).

import { Canvas2DRenderer } from './canvas2d';
import { WebGL2Renderer } from './gl2';
import type { Renderer } from './Renderer';

const claimed = new WeakSet<HTMLCanvasElement>();

export interface CreateRendererOptions {
  /** 'canvas' or 'canvas2d' forces the fallback. Anything else tries WebGL2 first. */
  prefer?: string | null;
  /** Fired only after a live WebGL2 context is lost and does not come back. */
  onFallback?: (next: Renderer, reason: string) => void;
}

function replaceCanvas(old: HTMLCanvasElement): HTMLCanvasElement {
  const next = document.createElement('canvas');
  next.id = old.id;
  next.className = old.className;
  old.replaceWith(next);
  return next;
}

export function createRenderer(canvas: HTMLCanvasElement, opts: CreateRendererOptions = {}): Renderer {
  const prefer = (opts.prefer || '').toLowerCase();
  const wantCanvas = prefer === 'canvas' || prefer === 'canvas2d';
  if (!wantCanvas) {
    const gl = WebGL2Renderer.tryCreate(canvas);
    if (gl) {
      claimed.add(canvas);
      gl.onFallback = (reason) => {
        const host = replaceCanvas(canvas);
        const next = new Canvas2DRenderer(host);
        opts.onFallback?.(next, reason);
      };
      return gl;
    }
    if (claimed.has(canvas) || canvas.getContext('webgl2')) {
      canvas = replaceCanvas(canvas);
    }
    console.warn('WebGL2 unavailable; using the Canvas2D renderer.');
  }
  return new Canvas2DRenderer(canvas);
}
