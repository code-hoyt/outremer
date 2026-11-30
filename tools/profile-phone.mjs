// Phone-proxy frame-time probe. Viewport is 390x844 CSS px at DPR 3 (same as the e2e phone).
// CPU 4x is Chrome's mid-tier mobile slowdown; CPU 6x is the low-end slowdown.
// This VM has no physical GPU, so WebGL runs on SwiftShader. That is already a weak GPU;
// the script also tries Chrome's GPU throttling CDP methods and records which ones exist.
// Usage: node tools/profile-phone.mjs http://127.0.0.1:4173/
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';

const base = (process.argv[2] || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const outPath = process.argv[3] || 'test-results/profile-phone.json';
const browser = await chromium.launch({
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu-benchmarking'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  screen: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const url = base + '?seed=7&map=ridge&debug=fps';
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => {
  const o = window.__outremer;
  return o && o.state && o.state.active && o.layout;
}, null, { timeout: 20000 });

const glInfo = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  if (!gl) return { webgl2: false };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const o = window.__outremer;
  return {
    webgl2: true,
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : String(gl.getParameter(gl.RENDERER)),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : String(gl.getParameter(gl.VENDOR)),
    gameBackend: o.renderer,
    dpr: o.layout && o.layout.dpr,
    canvas: [document.getElementById('cv').width, document.getElementById('cv').height],
  };
});

async function sample(ms) {
  return page.evaluate((dur) => new Promise((resolve) => {
    const times = [];
    let last = performance.now();
    const t0 = last;
    function tick(now) {
      times.push(now - last);
      last = now;
      if (now - t0 < dur) requestAnimationFrame(tick);
      else {
        times.sort((a, b) => a - b);
        const avg = times.reduce((s, n) => s + n, 0) / times.length;
        const pct = (p) => times[Math.min(times.length - 1, Math.floor((times.length - 1) * p))];
        resolve({
          frames: times.length,
          fps: Math.round((times.length / (dur / 1000)) * 10) / 10,
          avgMs: Math.round(avg * 100) / 100,
          p50Ms: Math.round(pct(0.5) * 100) / 100,
          p95Ms: Math.round(pct(0.95) * 100) / 100,
          maxMs: Math.round(times[times.length - 1] * 100) / 100,
        });
      }
    }
    requestAnimationFrame(tick);
  }), ms);
}

const gpuMethods = [
  'Emulation.setCPUThrottlingRate',
  'Emulation.setHardwareConcurrencyOverride',
  'Emulation.setFocusEmulationEnabled',
];
const gpuTried = {};
for (const name of ['Emulation.setGPUThrottlingRate', 'Emulation.setHardwareConcurrencyOverride']) {
  try {
    if (name.endsWith('GPUThrottlingRate')) await cdp.send(name, { rate: 4 });
    else await cdp.send(name, { hardwareConcurrency: 4 });
    gpuTried[name] = 'ok';
  } catch (e) {
    gpuTried[name] = String(e).split('\n')[0];
  }
}

const phases = [];
async function phase(name, setup) {
  if (setup) await setup();
  await page.waitForTimeout(300);
  const frame = await sample(2500);
  const hud = (await page.locator('#fps').count()) ? (await page.textContent('#fps')) : null;
  phases.push({ name, ...frame, fpsHud: hud });
  console.log(name, JSON.stringify(frame), 'hud', hud);
}

await phase('unthrottled', async () => {
  try { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); } catch { /* ignore */ }
});
await phase('cpu-4x-mid-phone', async () => {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
});
await phase('cpu-6x-low-phone', async () => {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
});
try { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); } catch { /* ignore */ }

const report = {
  at: new Date().toISOString(),
  url,
  viewport: '390x844 dpr 3 touch',
  gl: glInfo,
  cdp: gpuTried,
  phases,
  note: 'Headless Chromium on this VM rasterizes WebGL with SwiftShader (no physical GPU). CPU 4x/6x are Chrome DevTools slowdown rates used as mid-tier and low-end phone proxies.',
};
mkdirSync(new URL('../test-results/', import.meta.url), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log('wrote', outPath);
await browser.close();
