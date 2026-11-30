// Outremer 0.14: Tristan at 60 px art scale — phone + desktop shots, centering proof.
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
import { mkdirSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// no sharp required; crops done via Playwright clip + a later python nn-scale

const OUT = `${SHOTS}/tristan`;
mkdirSync(OUT, { recursive: true });

const HERO = {
  name: 'Tristan', role: 'knight', portrait: 0,
  stats: { mgt: 12, end: 13, fort: 12, agi: 10, aim: 10, res: 12 },
  pool: 0,
};

const errors = [];
const logErr = (page) => {
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
};

const heroInit = async (ctx) => {
  await ctx.addInitScript((hero) => {
    localStorage.setItem('outremer.hero', JSON.stringify(hero));
  }, HERO);
};

async function waitPlayer(page) {
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => {
      const o = window.__outremer; if (!o) return null;
      const a = o.state && o.state.active;
      return { mode: o.mode, team: a && a.team, ready: !!(o.state && o.layout) };
    });
    if (s && s.team === 'player' && s.mode === 'menu') return s;
    await page.waitForTimeout(50);
  }
  throw new Error('timeout waiting for player turn: ' + errors.join(' | '));
}

async function waitTristan(page) {
  for (let i = 0; i < 80; i++) {
    const ok = await page.evaluate(() => {
      const o = window.__outremer;
      const imgs = ['assets/units/tristan/stand.png?v=' + o.CONFIG.version, 'assets/units/tristan/walk.png?v=' + o.CONFIG.version];
      // images are not on window; check layout + a unit flagged hero
      return !!(o && o.layout && o.state.units.some((u) => u.hero));
    });
    if (ok) {
      await page.waitForTimeout(200); // allow image decode + a couple frames
      return;
    }
    await page.waitForTimeout(50);
  }
}

async function layoutInfo(page) {
  return page.evaluate(() => {
    const o = window.__outremer, L = o.layout, s = o.state;
    const hero = s.units.find((u) => u.hero) || s.units.find((u) => u.team === 'player');
    const stage = document.getElementById('cv').getBoundingClientRect();
    return {
      version: o.CONFIG.version,
      s: L.s, dpr: L.dpr, tw: L.tw, k: L.k, hz: L.hz,
      boardW: L.boardW, boardH: L.boardH,
      panX: L.panX, panY: L.panY,
      stageW: stage.width, stageH: stage.height,
      canvasW: document.getElementById('cv').width,
      canvasH: document.getElementById('cv').height,
      hero: hero && { id: hero.id, name: hero.name, role: hero.role, x: hero.x, y: hero.y, facing: hero.facing, isHero: !!hero.hero },
    };
  });
}

function faceName(d) { return ['up-right', 'down-right', 'down-left', 'up-left'][d]; }

async function cropUnit(page, path, { pad = 80, zoom } = {}) {
  const box = await page.evaluate((pad) => {
    const o = window.__outremer;
    const u = o.state.units.find((x) => x.hero) || o.state.units.find((x) => x.team === 'player');
    const r = document.getElementById('cv').getBoundingClientRect();
    const p = o.G ? null : null;
    const t = o.tileClient(u.x, u.y);
    const k = o.layout.k;
    const left = t.x - pad;
    const top = t.y - 70 * k - 16;
    const width = pad * 2;
    const height = 70 * k + 16 + pad * 0.6;
    return { x: Math.max(0, left), y: Math.max(0, top), width, height, tx: t.x, ty: t.y };
  }, pad);
  await page.screenshot({ path, clip: {
    x: Math.max(0, box.x),
    y: Math.max(0, box.y),
    width: Math.min(box.width, 390),
    height: Math.min(box.height, 400),
  }});
  return box;
}

const browser = await chromium.launch();

// -------------------- iPhone 13
const phone = await browser.newContext(PHONE);
await heroInit(phone);
const page = await phone.newPage();
logErr(page);
const url = BASE + '?seed=7&map=ridge';
const res = await page.goto(url, { waitUntil: 'networkidle' });
console.log('phone status', res.status(), url);
await waitPlayer(page);
await waitTristan(page);
const info = await layoutInfo(page);
console.log('PHONE LAYOUT', JSON.stringify(info, null, 2));

await page.screenshot({ path: `${OUT}/phone-board.png`, fullPage: true });
await page.locator('#cv').screenshot({ path: `${OUT}/phone-stage.png` });

// Stand facings + debug overlay close-ups
const heroId = info.hero.id;
const stands = [
  { facing: 1, col: 0, name: 'down-right' },
  { facing: 2, col: 2, name: 'down-left' },
  { facing: 3, col: 4, name: 'up-left' },
  { facing: 0, col: 6, name: 'up-right' },
];
await page.evaluate(() => { window.__outremer.debugAnchor = true; });
for (const f of stands) {
  await page.evaluate(({ id, facing, col }) => {
    window.__outremer.tristanForce(id, { sheet: 'stand', col, row: 0, facing });
  }, { id: heroId, ...f });
  await page.waitForTimeout(80);
  await cropUnit(page, `${OUT}/phone-stand-${f.name}-anchor.png`, { pad: 90 });
  await page.locator('#cv').screenshot({ path: `${OUT}/phone-stand-${f.name}-stage.png` });
}

// Walk frames for down-right (contact + recover)
for (const [col, name] of [[0, 'contact'], [1, 'recover']]) {
  await page.evaluate(({ id, col }) => {
    window.__outremer.tristanForce(id, { sheet: 'walk', col, row: 0, facing: 1 });
  }, { id: heroId, col });
  await page.waitForTimeout(80);
  await cropUnit(page, `${OUT}/phone-walk-down-right-${name}-anchor.png`, { pad: 90 });
}

// Mid-walk: release force, walk one tile via the menu, screenshot mid-move
await page.evaluate((id) => window.__outremer.tristanForce(id, null), heroId);
await page.evaluate(() => { window.__outremer.debugAnchor = false; });
// Move: A is on Move already (default highlight). Confirm Move, cursor to a reachable neighbour, A.
const movePlan = await page.evaluate(() => {
  const o = window.__outremer, s = o.state, u = s.units.find((x) => x.hero);
  const r = o.G.reachable(s, u);
  // prefer a step east (down-right on screen) if possible, else any other tile
  const pref = r.tiles.find((t) => t.x === u.x + 1 && t.y === u.y && (t.x !== u.x || t.y !== u.y));
  const any = r.tiles.find((t) => t.x !== u.x || t.y !== u.y);
  return { from: { x: u.x, y: u.y }, to: pref || any };
});
console.log('MOVE PLAN', movePlan);
if (movePlan.to) {
  await page.tap('#btnA'); // Move
  await page.waitForTimeout(150);
  // move cursor to dest
  await page.evaluate((to) => {
    // use the public cursor by tapping the tile
  }, movePlan.to);
  const dest = await page.evaluate((to) => window.__outremer.tileClient(to.x, to.y), movePlan.to);
  await page.touchscreen.tap(dest.x, dest.y);
  await page.waitForTimeout(80);
  await page.touchscreen.tap(dest.x, dest.y); // second tap confirms
  await page.waitForTimeout(160); // mid 340ms step
  await cropUnit(page, `${OUT}/phone-midwalk.png`, { pad: 100 });
  await page.locator('#cv').screenshot({ path: `${OUT}/phone-midwalk-stage.png` });
  // wait for move to finish
  for (let i = 0; i < 40; i++) {
    const m = await page.evaluate(() => window.__outremer.mode);
    if (m !== 'busy') break;
    await page.waitForTimeout(50);
  }
}

// Occlusion: tall back facing, raised tile in front (higher x+y, closer to camera)
await page.evaluate((id) => {
  const o = window.__outremer, s = o.state;
  const u = s.units.find((x) => x.hero);
  // Place Tristan at (3,4) if on the map, raise the tile in front toward the camera (4,5) or (3,5)/(4,4)
  // Painter: tiles with larger x+y draw later (in front). Raise a neighbour with greater x+y.
  const fx = Math.min(s.w - 1, u.x + 1), fy = Math.min(s.h - 1, u.y + 1);
  s.heights[fy][fx] = Math.max(s.heights[fy][fx], GHeight(s, u.x, u.y) + 2);
  function GHeight(s, x, y) { return s.heights[y][x]; }
  o.tristanForce(id, { sheet: 'stand', col: 6, row: 0, facing: 0 }); // up-right / back-ish; actually back is col 5, we only have diagonals. Use stand up-right (facing 0) — that's a rear 3/4. Also force a true back? Engine only has 4 facings. Up-right is the "back" diagonal.
  window.__outremer.debugAnchor = false;
}, heroId);
// Need to call resize because heights changed? Depth sort uses heights via proj. Tile sides will be taller. layout headroom uses maxH from resize. Call resize via window hook? There's no resize export. Changing heights of one tile may clip if new maxH exceeds reserved headroom. Ridge already has maxH=3, +2 on a mid tile might be 2 or 3. (3,4) height is 0, (4,5) is 0 originally... wait after a move Tristan may not be at 3,6.

await page.evaluate((id) => {
  const o = window.__outremer, s = o.state, u = s.units.find((x) => x.hero);
  // raise the camera-front neighbour
  const nx = Math.min(s.w - 1, u.x + 1), ny = Math.min(s.h - 1, u.y + 1);
  const here = s.heights[u.y][u.x];
  s.heights[ny][nx] = here + 2;
  o.tristanForce(id, { sheet: 'stand', col: 6, row: 0, facing: 0 });
}, heroId);
await page.waitForTimeout(80);
await page.locator('#cv').screenshot({ path: `${OUT}/phone-occlusion-back-raised.png` });
await cropUnit(page, `${OUT}/phone-occlusion-crop.png`, { pad: 120 });

writeFileSync(`${OUT}/phone-layout.json`, JSON.stringify(info, null, 2));

await phone.close();

// -------------------- Desktop (wide stage, DPR 2)
const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await heroInit(desk);
const dpage = await desk.newPage();
logErr(dpage);
const dres = await dpage.goto(url, { waitUntil: 'networkidle' });
console.log('desk status', dres.status());
await waitPlayer(dpage);
await waitTristan(dpage);
const dinfo = await layoutInfo(dpage);
console.log('DESK LAYOUT', JSON.stringify(dinfo, null, 2));
await dpage.screenshot({ path: `${OUT}/desktop-board.png`, fullPage: true });
await dpage.locator('#cv').screenshot({ path: `${OUT}/desktop-stage.png` });
writeFileSync(`${OUT}/desktop-layout.json`, JSON.stringify(dinfo, null, 2));
await desk.close();

await browser.close();
console.log('ERRORS', errors);
if (errors.length) process.exitCode = 1;
console.log('shots written to', OUT);
