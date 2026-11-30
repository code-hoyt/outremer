// Outremer v0.7: classic ▲▶▼◀ battle cross. Per map: each arm moves the cursor one tile in the expected
// SCREEN direction (▲ up-right, ▶ down-right, ▼ down-left, ◀ up-left), hold repeats, facing arms set the
// facing whose on-map arrow points the same way, pad footprint constant, menus still ▲▼, dimmed on enemy turns.
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const O = (f, a) => page.evaluate(f, a);
const st = () => O(() => { const o = window.__outremer, a = o.state.active; return { mode: o.mode, pad: o.padMode, cursor: o.cursor, over: o.state.over, active: a && { id: a.id, team: a.team, x: a.x, y: a.y, facing: a.facing } }; });
const waitPlayer = async () => { let off = false; for (let i = 0; i < 300; i++) { const s = await st(); if (s.over || (s.active && s.active.team === 'player' && s.mode === 'menu')) return { s, off };
  if (s.active && s.active.team === 'enemy' && s.pad === 'off' && await O(() => document.getElementById('dpad').classList.contains('off'))) off = true; await page.waitForTimeout(100); } throw new Error('timeout'); };
const settle = async () => { for (let i = 0; i < 50; i++) { if (await O(() => window.__outremer.camSettled)) return; await page.waitForTimeout(40); } };
const box = () => O(() => ['dpad', 'btnA', 'btnB'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(','); }).join('|'));
const ARMS = ['up', 'right', 'down', 'left'];
const SCREEN = { up: [1, -1], right: [1, 1], down: [-1, 1], left: [-1, -1] }; // expected sign of on-screen dx, dy
const cfg = await (async () => { await page.goto(base + '?seed=7&map=ridge', { waitUntil: 'networkidle' }); return O(() => ({ v: window.__outremer.CONFIG.version, cross: window.__outremer.CONFIG.controls.padCross })); })();
console.log('version', cfg.v, 'padCross', JSON.stringify(cfg.cross));
for (const map of ['ridge', 'breach']) {
  await page.goto(base + `?seed=7&map=${map}`, { waitUntil: 'networkidle' });
  let { s } = await waitPlayer(); const b0 = await box();
  // menus keep ▲▼
  assert(s.pad === 'menu' && await O(() => document.querySelector('#dpad .lay-menu').classList.contains('on')), 'menu → ▲▼ layer');
  // DOM: map and facing layers are the cross (4 arms, no diagonal quadrants)
  const dom = await O(() => [...document.querySelectorAll('#dpad .lay-map .arm, #dpad .lay-face .arm')].map((b) => b.textContent + b.dataset.arm).join(' ') + ' q=' + document.querySelectorAll('#dpad .q').length);
  assert(dom === '▲up ▶right ▼down ◀left ▲up ▶right ▼down ◀left q=0', 'cross arms ' + dom);
  // free cursor (B on the menu), put the cursor in the middle of the map
  await page.tap('#btnB'); await page.waitForTimeout(250); s = await st(); assert(s.mode === 'free' && s.pad === 'map', 'B → free cursor, map cross');
  assert(await O(() => document.querySelector('#dpad .lay-map').classList.contains('on')), 'map cross layer on');
  assert((await box()) === b0, 'pad footprint unchanged menu → map');
  const mid = await O(() => { const S = window.__outremer.state; return { x: Math.floor(S.w / 2), y: Math.floor(S.h / 2) }; });
  await settle(); let p = await O(([x, y]) => window.__outremer.tileClient(x, y), [mid.x, mid.y]); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(150);
  s = await st(); assert(s.cursor.x === mid.x && s.cursor.y === mid.y, 'cursor to middle ' + JSON.stringify(s.cursor));
  for (const arm of ARMS) {
    const c0 = (await st()).cursor;
    await page.tap(`#dpad .lay-map [data-arm="${arm}"]`); await page.waitForTimeout(80);
    const c1 = (await st()).cursor; // both tiles projected at the same instant, at ground level (heights would skew the direction)
    const [p0, p1] = await O(([a, b]) => [window.__outremer.groundClient(a.x, a.y), window.__outremer.groundClient(b.x, b.y)], [c0, c1]);
    const g = [c1.x - c0.x, c1.y - c0.y], want = [[0, -1], [1, 0], [0, 1], [-1, 0]][cfg.cross[arm]];
    assert(g[0] === want[0] && g[1] === want[1], `${map} ${arm}: grid step ${g} expected ${want}`);
    const sx = Math.sign(p1.x - p0.x), sy = Math.sign(p1.y - p0.y);
    assert(sx === SCREEN[arm][0] && sy === SCREEN[arm][1], `${map} ${arm}: screen direction ${sx},${sy} expected ${SCREEN[arm]}`);
    console.log(`${map} ${arm}: cursor ${c0.x},${c0.y} → ${c1.x},${c1.y} (screen ${sx > 0 ? 'right' : 'left'}-${sy > 0 ? 'down' : 'up'})`);
    await page.tap(`#dpad .lay-map [data-arm="${ARMS[(ARMS.indexOf(arm) + 2) % 4]}"]`); await page.waitForTimeout(80); // back to middle
  }
  // hold-to-repeat: hold ▲ ~900ms from the bottom edge → several tiles
  await settle(); p = await O(([x, y]) => window.__outremer.tileClient(x, y), [mid.x, (await O(() => window.__outremer.state.h)) - 1]); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(150);
  const h0 = (await st()).cursor, ub = await page.locator('#dpad .lay-map [data-arm="up"]').boundingBox();
  // Hold with a touch, not the mouse: after a tap, leftover mouse events are ignored for a short window.
  const hx = ub.x + ub.width / 2, hy = ub.y + ub.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: hx, y: hy }] });
  await page.waitForTimeout(900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const h1 = (await st()).cursor; assert(h0.y - h1.y >= 3 && h1.x === h0.x, `hold ▲ repeats: ${h0.y} → ${h1.y}`);
  if (map === 'ridge') { await page.locator('#dpad .lay-map [data-arm="right"]').tap(); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/outremer-pad-cross-map.png` }); }
  // back to unit, Wait → facing step
  await page.tap('#btnA'); await page.waitForTimeout(250); s = await st(); assert(s.mode === 'menu', 'A returns to menu');
  await page.locator('#cmd [data-id="wait"]').tap(); await page.waitForTimeout(250); s = await st(); assert(s.mode === 'facing' && s.pad === 'facing', 'Wait → facing cross');
  assert((await box()) === b0, 'pad footprint unchanged in facing');
  await settle();
  const u = await O(() => { const a = window.__outremer.state.active; return window.__outremer.tileClient(a.x, a.y); });
  for (const arm of ['right', 'down', 'left', 'up']) {
    await page.tap(`#dpad .lay-face [data-arm="${arm}"]`); await page.waitForTimeout(120);
    s = await st(); assert(s.mode === 'facing' && s.active.facing === cfg.cross[arm], `${map} face ${arm}: facing ${s.active.facing}`);
    const lit = await O(() => [...document.querySelectorAll('#dpad .lay-face .arm.cur')].map((b) => b.dataset.arm).join());
    assert(lit === arm, `${map} pad lights ${lit}, expected ${arm}`);
    const fa = await O((d) => window.__outremer.facingClient(d), s.active.facing);
    const sx = Math.sign(fa.x - u.x), sy = Math.sign(fa.y - u.y);
    assert(sx === SCREEN[arm][0] && sy === SCREEN[arm][1], `${map} face ${arm}: map arrow at screen ${sx},${sy}, expected ${SCREEN[arm]}`);
    console.log(`${map} face ${arm}: facing ${s.active.facing}, on-map arrow ${sx > 0 ? 'right' : 'left'}-${sy > 0 ? 'down' : 'up'}`);
    if (map === 'ridge' && arm === 'right') { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/outremer-pad-cross-facing.png` }); }
  }
  // tapping the lit arm again (or A) confirms
  await page.tap('#btnA'); await page.waitForTimeout(300);
  s = await st(); assert(s.mode !== 'facing', 'A confirms facing');
  const r = await waitPlayer(); assert(r.off || r.s.over, `${map}: pad dimmed during enemy turn`);
  console.log(`${map}: ok`);
}
// keyboard follows the same mapping
await page.goto(base + '?seed=7&map=ridge', { waitUntil: 'networkidle' }); await waitPlayer(); await page.tap('#btnB'); await page.waitForTimeout(200);
const k0 = (await st()).cursor; await page.keyboard.press('ArrowRight'); const k1 = (await st()).cursor;
assert(k1.x === k0.x + 1 || k0.x === (await O(() => window.__outremer.state.w)) - 1, 'ArrowRight = east');
assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
console.log('battle cross pad: ALL OK');
await browser.close();
