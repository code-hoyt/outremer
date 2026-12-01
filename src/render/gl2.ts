// Homemade WebGL2 sprite/quad batch. One shader, one atlas texture bound twice (linear and
// nearest samplers), one draw call per frame. Context loss rebuilds the GL objects from the
// CPU atlas; if the context never comes back, the caller shows the renderer error (D-00242)
// instead of switching to Canvas2D.

import { CONFIG } from '../config';
import { RendererInitError, describeGpu, probeGpu, type RendererFailure } from './errorScreen';
import { Atlas } from './atlas';
import { WebGlGfx } from './gfx';
import type { Gfx } from './gfx';
import type { Renderer, RendererStats, Viewport } from './Renderer';

const VERT = `#version 300 es
layout(location=0) in vec2 a_pos;
layout(location=1) in vec2 a_uv;
layout(location=2) in vec4 a_color;
layout(location=3) in float a_crisp;
uniform vec2 u_view;
out vec2 v_uv;
out vec4 v_color;
out float v_crisp;
void main() {
  vec2 ndc = vec2(a_pos.x / u_view.x * 2.0 - 1.0, 1.0 - a_pos.y / u_view.y * 2.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_uv = a_uv;
  v_color = a_color;
  v_crisp = a_crisp;
}`;

const FRAG = `#version 300 es
precision mediump float;
uniform sampler2D u_lin;
uniform sampler2D u_near;
uniform vec2 u_atlas;
in vec2 v_uv;
in vec4 v_color;
in float v_crisp;
out vec4 o_color;
void main() {
  vec2 uv = v_uv / u_atlas;
  vec4 t = mix(texture(u_lin, uv), texture(u_near, uv), step(0.5, v_crisp));
  float a = t.a * v_color.a;
  o_color = vec4(t.rgb * v_color.rgb * a, a);
}`;

const GL_ATTRS: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
};

export function webglContextAttributes(): WebGLContextAttributes { return { ...GL_ATTRS }; }

export class WebGL2Renderer implements Renderer {
  readonly backend = 'webgl2' as const;
  readonly stats: RendererStats = { triangles: 0, atlasUploads: 0 };
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private gfx: WebGlGfx;
  private atlas: Atlas;
  private prog: WebGLProgram | null = null;
  private buf: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private tex: WebGLTexture | null = null;
  private sampLin: WebGLSampler | null = null;
  private sampNear: WebGLSampler | null = null;
  private uView: WebGLUniformLocation | null = null;
  private uAtlas: WebGLUniformLocation | null = null;
  private lost = false;
  private timer = 0;
  private dpr = 1;
  private cssW = 1;
  private cssH = 1;
  onUnrecoverable?: (fail: RendererFailure) => void;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.atlas = new Atlas(CONFIG.render.atlasSize);
    this.gfx = new WebGlGfx(this.atlas);
    this.initResources();
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  static create(canvas: HTMLCanvasElement): WebGL2Renderer {
    let gl: WebGL2RenderingContext | null = null;
    try { gl = canvas.getContext('webgl2', GL_ATTRS); }
    catch (err) {
      throw new RendererInitError({
        reason: 'WebGL2 is unavailable',
        details: err instanceof Error ? err.message : String(err),
        gpu: probeGpu(),
      });
    }
    if (!gl) {
      throw new RendererInitError({
        reason: 'WebGL2 is unavailable',
        details: 'The browser did not return a WebGL2 context.',
        gpu: probeGpu(),
      });
    }
    try { return new WebGL2Renderer(canvas, gl); }
    catch (err) {
      if (err instanceof RendererInitError) throw err;
      throw new RendererInitError({
        reason: 'WebGL2 failed to start',
        details: err instanceof Error ? err.message : String(err),
        gpu: describeGpu(gl),
      });
    }
  }

  resize(): Viewport {
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.render.maxDpr);
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    if (!this.lost) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return { width: w, height: h, dpr };
  }

  beginFrame(): Gfx {
    this.gfx.reset(this.dpr);
    return this.gfx;
  }

  endFrame(): void {
    if (this.lost || !this.prog) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.atlas.dirty) this.upload();
    const n = this.gfx.count;
    this.stats.triangles = n / 9 / 3;
    if (n === 0 || !this.buf || !this.vao) return;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.gfx.data.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.uniform2f(this.uView, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.uAtlas, this.atlas.size, this.atlas.size);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindSampler(0, this.sampLin);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindSampler(1, this.sampNear);
    gl.drawArrays(gl.TRIANGLES, 0, n / 9);
    gl.bindVertexArray(null);
  }

  contextLost(): void { /* events drive recovery */ }

  loseContextForTest(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  restoreContextForTest(): void {
    this.gl.getExtension('WEBGL_lose_context')?.restoreContext();
  }

  destroy(): void {
    window.clearTimeout(this.timer);
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.lost) this.giveUp({ reason: 'WebGL context was not restored', gpu: describeGpu(this.gl) });
    }, CONFIG.render.contextRestoreMs);
  };

  private onRestored = () => {
    this.lost = false;
    window.clearTimeout(this.timer);
    try {
      this.initResources();
      this.atlas.dirty = true;
    } catch (err) {
      this.giveUp({
        reason: 'WebGL restore failed',
        details: err instanceof Error ? err.message : String(err),
        gpu: describeGpu(this.gl),
      });
    }
  };

  private giveUp(fail: RendererFailure) {
    this.lost = true;
    window.clearTimeout(this.timer);
    this.onUnrecoverable?.(fail);
  }

  private initResources() {
    const gl = this.gl;
    const prog = program(gl, VERT, FRAG);
    this.prog = prog;
    this.uView = gl.getUniformLocation(prog, 'u_view');
    this.uAtlas = gl.getUniformLocation(prog, 'u_atlas');
    const uLin = gl.getUniformLocation(prog, 'u_lin');
    const uNear = gl.getUniformLocation(prog, 'u_near');
    gl.useProgram(prog);
    gl.uniform1i(uLin, 0);
    gl.uniform1i(uNear, 1);
    this.vao = gl.createVertexArray();
    this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 32);
    gl.bindVertexArray(null);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.sampLin = sampler(gl, gl.LINEAR);
    this.sampNear = sampler(gl, gl.NEAREST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    this.atlas.dirty = true;
  }

  private upload() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
    this.atlas.dirty = false;
    this.stats.atlasUploads++;
  }
}

function sampler(gl: WebGL2RenderingContext, filter: number): WebGLSampler {
  const s = gl.createSampler()!;
  gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, filter);
  gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, filter);
  gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return s;
}

function program(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const vs = shader(gl, gl.VERTEX_SHADER, vert);
  const fs = shader(gl, gl.FRAGMENT_SHADER, frag);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error('shader link failed: ' + log);
  }
  return p;
}

function shader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('shader compile failed: ' + log);
  }
  return s;
}
