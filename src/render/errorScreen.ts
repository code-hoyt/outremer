// Shown when the WebGL2 renderer cannot start or cannot recover. Canvas2D is not
// swapped in automatically (D-00242); the player has to ask for it with ?renderer=canvas.

export interface RendererFailure {
  /** Short headline-level reason, e.g. "WebGL2 is unavailable". */
  reason: string;
  /** Extra detail: shader log, exception message, and so on. */
  details?: string;
  /** GPU / renderer string, when the browser will give one. */
  gpu?: string;
}

export class RendererInitError extends Error implements RendererFailure {
  readonly reason: string;
  readonly details?: string;
  readonly gpu?: string;
  constructor(fail: RendererFailure) {
    const extra = [fail.details, fail.gpu ? 'GPU: ' + fail.gpu : ''].filter(Boolean).join(' — ');
    super(extra ? fail.reason + ': ' + extra : fail.reason);
    this.name = 'RendererInitError';
    this.reason = fail.reason;
    this.details = fail.details;
    this.gpu = fail.gpu;
  }
}

/** Vendor and renderer strings from a live context, preferring the unmasked debug extension. */
export function describeGpu(gl?: WebGLRenderingContext | WebGL2RenderingContext | null): string | undefined {
  if (!gl) return undefined;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(ext
      ? gl.getParameter((ext as WEBGL_debug_renderer_info).UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER) || '');
    const vendor = String(ext
      ? gl.getParameter((ext as WEBGL_debug_renderer_info).UNMASKED_VENDOR_WEBGL)
      : gl.getParameter(gl.VENDOR) || '');
    const parts = [vendor, renderer].map((s) => s.trim()).filter((s) => s && s !== 'undefined');
    return parts.length ? parts.join(', ') : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Best-effort GPU string when WebGL2 itself failed. Tries WebGL2, then WebGL1, on a
 * throwaway canvas so a stubbed or failed page canvas is not disturbed.
 */
export function probeGpu(): string | undefined {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const info = describeGpu(gl);
    const lose = gl?.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return info;
  } catch {
    return undefined;
  }
}

export function logRendererFailure(fail: RendererFailure): void {
  const parts = ['WebGL renderer failed:', fail.reason];
  if (fail.details) parts.push(fail.details);
  if (fail.gpu) parts.push('GPU: ' + fail.gpu);
  console.error(parts.join(' '));
}

/** Paint a readable, phone-sized error over the stage and log the same text to the console. */
export function showRendererError(fail: RendererFailure): void {
  logRendererFailure(fail);
  document.getElementById('app')?.classList.add('renderer-failed');
  let root = document.getElementById('renderer-error');
  if (!root) {
    root = document.createElement('div');
    root.id = 'renderer-error';
    root.setAttribute('role', 'alert');
    root.setAttribute('aria-live', 'assertive');
    (document.getElementById('stage') || document.body).appendChild(root);
  }
  root.replaceChildren();
  const box = document.createElement('div');
  box.className = 'box';
  const h = document.createElement('h1');
  h.textContent = 'The WebGL renderer failed';
  box.appendChild(h);
  const reason = document.createElement('p');
  reason.className = 'reason';
  reason.textContent = fail.reason;
  box.appendChild(reason);
  if (fail.details) {
    const details = document.createElement('p');
    details.className = 'details';
    details.textContent = fail.details;
    box.appendChild(details);
  }
  if (fail.gpu) {
    const gpu = document.createElement('p');
    gpu.className = 'gpu';
    const label = document.createElement('span');
    label.textContent = 'GPU: ';
    gpu.appendChild(label);
    gpu.appendChild(document.createTextNode(fail.gpu));
    box.appendChild(gpu);
  }
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.append('To force the old Canvas2D renderer, add ');
  const code = document.createElement('code');
  code.textContent = '?renderer=canvas';
  hint.appendChild(code);
  hint.append(' to the URL.');
  box.appendChild(hint);
  root.appendChild(box);
}
