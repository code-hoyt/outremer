// M2: WebGL2 is the default, ?renderer=canvas forces Canvas2D, ?debug=fps shows frame time,
// a lost WebGL context comes back without leaving the battle, and a WebGL2 init failure
// shows the error screen instead of falling back to Canvas2D (D-00242).
import { chromium } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';

const browser = await chromium.launch({ args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };

await page.goto(BASE + '?seed=7&map=ridge&debug=fps', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__outremer && window.__outremer.layout, null, { timeout: 15000 });
await page.waitForTimeout(400);
const gl = await page.evaluate(() => {
  const o = window.__outremer;
  return { backend: o.renderer, scene: o.scene, fps: document.getElementById('fps').textContent, tris: o.frameStats.triangles, dpr: o.layout.dpr };
});
console.log('webgl', JSON.stringify(gl));
assert(gl.backend === 'webgl2', 'default backend ' + gl.backend);
assert(gl.scene === 'battle', 'battle scene');
assert(gl.tris > 0, 'webgl submitted triangles');
assert(gl.dpr === 3, 'dpr capped at 3');
assert(/^\d+ fps\s+\d+\.\d+ ms$/.test(gl.fps || ''), 'fps readout ' + gl.fps);
await page.screenshot({ path: `${SHOTS}/renderer-webgl-390.png` });

const lost = await page.evaluate(async () => {
  const o = window.__outremer;
  o.loseContext();
  await new Promise((r) => setTimeout(r, 80));
  const during = o.renderer;
  o.restoreContext();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await new Promise((r) => setTimeout(r, 150));
  return { during, after: o.renderer, tris: o.frameStats.triangles };
});
console.log('context loss', JSON.stringify(lost));
assert(lost.after === 'webgl2' && lost.tris > 0, 'context restored ' + JSON.stringify(lost));

await page.goto(BASE + '?seed=7&map=breach&renderer=canvas', { waitUntil: 'networkidle' });
await page.waitForFunction(() => {
  const o = window.__outremer;
  return o && o.state && o.state.active && o.mode === 'menu' && o.state.active.team === 'player';
}, null, { timeout: 20000 });
const cv = await page.evaluate(() => ({ backend: window.__outremer.renderer, map: window.__outremer.mapId, tris: window.__outremer.frameStats.triangles }));
console.log('canvas', JSON.stringify(cv));
assert(cv.backend === 'canvas2d' && cv.map === 'breach' && cv.tris === 0, 'canvas fallback ' + JSON.stringify(cv));
await page.tap('#btnA');
await page.waitForTimeout(200);
const mode = await page.evaluate(() => window.__outremer.mode);
assert(mode === 'move', 'canvas backend still takes A as confirm, mode ' + mode);
await page.screenshot({ path: `${SHOTS}/renderer-canvas-390.png` });

assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
await ctx.close();

// WebGL2 unavailable: a readable error is shown, and Canvas2D is not swapped in.
const failCtx = await browser.newContext(PHONE);
const failPage = await failCtx.newPage();
await failPage.addInitScript(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (String(type).toLowerCase() === 'webgl2') return null;
    return orig.call(this, type, ...rest);
  };
});
const failLogs = [];
failPage.on('console', (m) => { if (m.type() === 'error') failLogs.push(m.text()); });
await failPage.goto(BASE + '?seed=7&map=ridge', { waitUntil: 'networkidle' });
const err = failPage.locator('#renderer-error');
await err.waitFor({ state: 'visible', timeout: 15000 });
const text = (await err.innerText()).replace(/\s+/g, ' ').trim();
console.log('webgl failure', JSON.stringify({ text, logs: failLogs }));
assert(/The WebGL renderer failed/i.test(text), 'error heading: ' + text);
assert(/WebGL2 is unavailable/i.test(text), 'error reason: ' + text);
assert(/\?renderer=canvas/.test(text), 'canvas hint: ' + text);
const failInfo = await failPage.evaluate(() => {
  const o = window.__outremer;
  return {
    backend: o ? o.renderer : null,
    failedClass: document.getElementById('app')?.classList.contains('renderer-failed'),
    hasError: !!document.getElementById('renderer-error'),
  };
});
assert(failInfo.backend === 'failed', 'must not fall back to canvas2d, got ' + failInfo.backend);
assert(failInfo.failedClass && failInfo.hasError, 'error screen flags ' + JSON.stringify(failInfo));
assert(failLogs.some((l) => /WebGL renderer failed/i.test(l)), 'logged to console: ' + failLogs.join(' | '));
await failPage.screenshot({ path: `${SHOTS}/renderer-error-390.png` });
await failCtx.close();

console.log('renderer: ALL OK');
await browser.close();
