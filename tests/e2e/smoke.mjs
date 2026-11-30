// Smoke: the built game loads on a phone, draws through the renderer interface, and logs no errors.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { PHONE, BASE, SHOTS } from './phone.mjs';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
page.on('requestfailed', (r) => errs.push('request failed: ' + r.url()));
await page.goto(BASE + '?seed=7', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__outremer && window.__outremer.picker, null, { timeout: 15000 });
const info = await page.evaluate(() => {
  const o = window.__outremer, cv = document.getElementById('cv');
  return { version: o.CONFIG.version, renderer: o.renderer, picker: o.picker.kind, dpr: window.devicePixelRatio, w: innerWidth, h: innerHeight,
    touch: navigator.maxTouchPoints > 0, canvas: [cv.width, cv.height], title: document.title };
});
console.log(JSON.stringify(info));
assert.equal(info.version, pkg.version, 'CONFIG.version matches package.json');
assert.equal(info.renderer, 'canvas2d-legacy');
assert.equal(info.picker, 'title');
assert.deepEqual([info.w, info.h, info.dpr, info.touch], [390, 844, 3, true], 'phone viewport 390x844, DPR 3, touch');
assert.ok(info.canvas[0] > 0 && info.canvas[1] > 0, 'canvas sized');
// start a skirmish from the title: Ridge, then Yes → a battle with a player turn
await page.goto(BASE + '?seed=7&map=ridge', { waitUntil: 'networkidle' });
await page.waitForFunction(() => { const o = window.__outremer; return o && o.state && o.state.active && o.mode !== 'busy'; }, null, { timeout: 20000 });
await page.screenshot({ path: `${SHOTS}/smoke-battle.png` });
assert.deepEqual(errs, [], 'no page errors');
await browser.close();
console.log('smoke: ALL OK');
