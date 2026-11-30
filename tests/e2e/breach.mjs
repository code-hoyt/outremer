// Outremer v0.10: The Breach has stairs. A JUMP-1 knight standing at the foot of the west stair can climb onto
// the wall in one move; screenshot shows the move range running up the stair onto the wall (iPhone 13 touch).
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const shot = process.argv[3] || `${SHOTS}/outremer-breach-v10.png`;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const O = (f, a) => page.evaluate(f, a);
await page.goto(base + '?seed=7&map=breach', { waitUntil: 'networkidle' });
for (let i = 0; i < 300; i++) { if (await O(() => { const o = window.__outremer, a = o.state.active; return a && a.team === 'player' && o.mode === 'menu'; })) break; await page.waitForTimeout(100); }
const v = await O(() => window.__outremer.CONFIG.version); assert(/^0.(1[0-9])./.test(v), 'version ' + v);
const info = await O(() => { const s = window.__outremer.state; return { t: s.terrain.join(''), stairs: s.terrain.join('').split('t').length - 1 }; });
assert(info.stairs >= 6, 'stair tiles on the Breach: ' + info.stairs);
// put the active unit at the foot of the west stair as a knight (MOV 3, JUMP 1) and open Move
const r = await O(() => { const o = window.__outremer, s = o.state, G = o.G;
  const u = s.units.find((x) => x.team === 'player' && x.role === 'knight'); // the squad's own JUMP-1 knight
  if (s.active !== u) { u.ct = s.active.ct; s.active = u; } // hand it this turn (test only)
  u.x = 3; u.y = 2;
  const tiles = G.reachable(s, u).tiles; const wall = tiles.filter((t) => G.heightAt(s, t.x, t.y) >= 3);
  return { name: u.name, mov: u.move, jump: u.jump, wall: wall.map((t) => `${t.x},${t.y}`) }; });
assert(r.jump === 1, 'knight JUMP ' + r.jump);
console.log(r.name, `MOV ${r.mov} JUMP ${r.jump}`, 'at the west stair foot (3,2) reaches wall tiles:', r.wall.join(' '));
assert(r.wall.length > 0, 'knight can reach the wall from the stairs');
await page.locator('#btnA').tap(); await page.waitForTimeout(200);
assert((await O(() => window.__outremer.mode)) === 'move', 'Move mode shown');
for (let i = 0; i < 50; i++) { if (await O(() => window.__outremer.camSettled)) break; await page.waitForTimeout(40); }
await page.waitForTimeout(300);
await page.screenshot({ path: shot });
console.log('screenshot', shot);
assert(!errors.length, 'console errors: ' + errors.join(' | '));
console.log('breach stairs: ALL OK');
await browser.close();
