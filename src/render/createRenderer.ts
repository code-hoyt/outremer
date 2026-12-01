// Pick a backend. WebGL2 is the default. ?renderer=canvas forces Canvas2D (D-00242).
// WebGL2 failures are not hidden behind an automatic switch: they throw RendererInitError
// at start, or fire onUnrecoverable if a live context is lost and does not come back.

import { Canvas2DRenderer } from './canvas2d';
import type { RendererFailure } from './errorScreen';
import { WebGL2Renderer } from './gl2';
import type { Renderer } from './Renderer';

export interface CreateRendererOptions {
  /** 'canvas' or 'canvas2d' forces Canvas2D. Anything else requires WebGL2. */
  prefer?: string | null;
  /** Fired only after a live WebGL2 context is lost and does not come back. */
  onUnrecoverable?: (fail: RendererFailure) => void;
}

export function createRenderer(canvas: HTMLCanvasElement, opts: CreateRendererOptions = {}): Renderer {
  const prefer = (opts.prefer || '').toLowerCase();
  const wantCanvas = prefer === 'canvas' || prefer === 'canvas2d';
  if (wantCanvas) return new Canvas2DRenderer(canvas);

  const gl = WebGL2Renderer.create(canvas);
  gl.onUnrecoverable = (fail) => opts.onUnrecoverable?.(fail);
  return gl;
}

export { RendererInitError } from './errorScreen';
export type { RendererFailure } from './errorScreen';
