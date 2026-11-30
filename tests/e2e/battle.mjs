// Outremer phone test: drives full turns with the on-screen d-pad/A/B, then with taps.
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const url = base + '?seed=7&map=ridge';
const MAP2_SHOT = `${SHOTS}/outremer-map2.png`;
const shot = process.argv[3] || `${SHOTS}/outremer-shot.png`;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const res = await page.goto(url, { waitUntil: 'networkidle' });
console.log('status', res.status());
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const st = () => page.evaluate(() => { const o = window.__outremer, s = o.state, a = s.active;
  return { mode: o.mode, cursor: o.cursor, menuIndex: o.menuIndex, over: s.over, moved: s.moved, acted: s.acted, turn: s.turnCount,
    active: a && { id: a.id, team: a.team, name: a.name, x: a.x, y: a.y, facing: a.facing } }; });
let sawEnemyOff = false;
const waitPlayer = async () => { for (let i = 0; i < 300; i++) { const s = await st(); if (s.over || (s.active && s.active.team === 'player' && s.mode === 'menu')) return s;
  if (!sawEnemyOff && s.active && s.active.team === 'enemy') { const m = await page.evaluate(() => [window.__outremer.padMode, document.getElementById('dpad').classList.contains('off')]); if (m[0] === 'off' && m[1]) sawEnemyOff = true; }
  await page.waitForTimeout(100); } throw new Error('timeout waiting for player turn ' + JSON.stringify(await st()) + ' ' + errors.join(' | ')); };
const waitMode = async (m) => { for (let i = 0; i < 60; i++) { const s = await st(); if (s.mode === m || s.over) return s; await page.waitForTimeout(100); } throw new Error('timeout waiting for mode ' + m + ' got ' + (await st()).mode); };
const settle = async () => { for (let i = 0; i < 50; i++) { if (await page.evaluate(() => window.__outremer.camSettled)) return; await page.waitForTimeout(40); } };
const MORPH = await page.evaluate(() => window.__outremer.CONFIG.controls.padMorphMs);
const dpad = async (d) => { await page.tap(`#dpad .lay-map [data-dir="${d}"]`); await page.waitForTimeout(60); };   // map cross arm (data-dir set from CONFIG.controls.padCross)
const vpad = async (step) => { await page.tap(`#dpad .lay-menu [data-step="${step}"]`); await page.waitForTimeout(60); }; // menu ▲▼
const fpad = async (d) => { await page.tap(`#dpad .lay-face [data-face="${d}"]`); await page.waitForTimeout(60); };  // facing cross arm
const LAYER = { menu: 'lay-menu', map: 'lay-map', facing: 'lay-face' };
let padBox = null; const padChecks = {};
const padIs = async (m, why) => { // pad mode in state + DOM, the right layer shown, footprint unchanged
  await page.waitForTimeout(MORPH + 40);
  const r = await page.evaluate(() => { const el = document.getElementById('dpad'); const on = [...el.querySelectorAll('.lay.on')].map((l) => l.className);
    const box = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(','); };
    return { mode: window.__outremer.padMode, dom: el.dataset.mode, off: el.classList.contains('off'), on, op: getComputedStyle(el).opacity, box: box('dpad') + '|' + box('btnA') + '|' + box('btnB') }; });
  assert(r.mode === m && r.dom === m, `${why}: pad mode ${r.mode}/${r.dom}, expected ${m}`);
  if (m === 'off') assert(r.off && Number(r.op) < 0.6, `${why}: pad should be dimmed (opacity ${r.op})`);
  else assert(!r.off && r.on.length === 1 && r.on[0].includes(LAYER[m]) && Number(r.op) > 0.95, `${why}: layer ${r.on} for ${m}`);
  if (padBox) assert(r.box === padBox, `${why}: pad/AB footprint moved ${r.box} vs ${padBox}`); else padBox = r.box;
  padChecks[m] = (padChecks[m] || 0) + 1;
};
const A = async () => { await page.tap('#btnA'); await page.waitForTimeout(120); };
const B = async () => { await page.tap('#btnB'); await page.waitForTimeout(120); };
const cursorTo = async (x, y) => { // N=-y(0) E=+x(1) S=+y(2) W=-x(3)
  let c = (await st()).cursor;
  while (c.x < x) { await dpad(1); c.x++; } while (c.x > x) { await dpad(3); c.x--; }
  while (c.y < y) { await dpad(2); c.y++; } while (c.y > y) { await dpad(0); c.y--; }
  const now = (await st()).cursor; assert(now.x === x && now.y === y, `cursor at ${JSON.stringify(now)} expected ${x},${y}`);
};
const tapTile = async (x, y) => { await settle(); const p = await page.evaluate(([x, y]) => window.__outremer.tileClient(x, y), [x, y]); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(120); };
const tapUnit = async (id) => { await settle(); const p = await page.evaluate((id) => window.__outremer.unitClient(id), id); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(150); };
const tapMenu = async (label) => { await page.locator('#cmd .cmd-item', { hasText: label }).tap(); await page.waitForTimeout(150); };
const tapFacing = async (d) => { await settle(); const p = await page.evaluate((d) => window.__outremer.facingClient(d), d); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(120); };
// plan: a tile from which the active unit can attack (or closest approach)
const plan = () => page.evaluate(() => { const o = window.__outremer, s = o.state, u = s.active, r = o.G.reachable(s, u);
  for (const t of r.tiles) { const tg = o.G.targetsFrom(s, u, t.x, t.y); if (tg.length && !(t.x === u.x && t.y === u.y)) return { tile: t, target: { id: tg[0].id, x: tg[0].x, y: tg[0].y } }; }
  const foes = s.units.filter((f) => f.team !== u.team && f.hp > 0); const d = (a) => Math.min(...foes.map((f) => Math.abs(f.x - a.x) + Math.abs(f.y - a.y)));
  const best = r.tiles.filter((t) => t.x !== u.x || t.y !== u.y).sort((a, b) => d(a) - d(b))[0]; return { tile: best, target: null }; });

// abilities: a reachable tile + a ready targeted ability usable from it (prefer displacement/status ones)
const abilityPlan = () => page.evaluate(() => { const o = window.__outremer, G = o.G, s = o.state, u = s.active, r = G.reachable(s, u);
  const pref = ['shieldBash', 'hook', 'pinningShot', 'feint', 'vaultStrike', 'plungingShot'];
  const abs = G.abilitiesOf(u).filter((a) => a.kind !== 'self' && G.abilityReady(s, u, a.id)).sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id));
  for (const a of abs) for (const t of a.noMoveBefore ? [{ x: u.x, y: u.y }] : [{ x: u.x, y: u.y }, ...r.tiles]) { // Pin: planted
    const tg = s.units.filter((f) => f.hp > 0 && G.abilityCanTarget(s, u, a.id, f, t.x, t.y));
    if (tg.length) return { id: a.id, name: a.name, tile: t, stay: t.x === u.x && t.y === u.y, target: { id: tg[0].id, x: tg[0].x, y: tg[0].y } };
  }
  return null; });
const menuLabels = () => page.$$eval('#cmd .cmd-item', (b) => b.map((x) => x.childNodes[0].textContent));
let abilityUsed = null;
async function endTurnViaPad() {
  let s = await st();
  for (let i = 0; i < 40 && s.mode === 'busy'; i++) { await page.waitForTimeout(100); s = await st(); }
  if (s.over) return;
  if (s.mode === 'menu') { const labels = await menuLabels(); while (labels[(await st()).menuIndex] !== 'Wait') await vpad(1); await A(); }
  s = await waitMode('facing'); if (s.over) return; await padIs('facing', 'facing after ability'); await A(); await page.waitForTimeout(300);
}
async function abilityTurn() {
  let s = await waitPlayer(); if (s.over) return;
  const p = await abilityPlan();
  if (!p) { await tapMenu('Wait'); await A(); return; } // nothing usable this turn
  if (!p.stay) { await A(); await waitMode('move'); await cursorTo(p.tile.x, p.tile.y); await A(); s = await waitMode('menu'); }
  // Action -> submenu (vertical pad), ▼ down to the ability
  const labels0 = await menuLabels(); while (labels0[(await st()).menuIndex] !== 'Action') await vpad(1);
  await A(); s = await st(); assert(s.mode === 'actmenu', 'Action -> submenu'); await padIs('menu', 'ability submenu');
  const labels = await menuLabels(); assert(labels[0] === 'Attack' && labels.includes(p.name), 'submenu lists Attack + abilities: ' + labels);
  while (labels[(await st()).menuIndex] !== p.name) await vpad(1);
  const cmdText = (await page.textContent('#cmd')).replace(/\s+/g, ' ');
  assert(!/\bCD\b/.test(cmdText), 'v0.13: no cooldown notes in the ability menu: ' + cmdText);
  await settle(); await page.screenshot({ path: `${SHOTS}/outremer-ability-menu.png` });
  await A(); s = await st(); assert(s.mode === 'target' && (await page.evaluate(() => window.__outremer.ability)) === p.id, 'ability -> targeting');
  await padIs('map', 'ability targeting');
  await cursorTo(p.target.x, p.target.y);
  const pvText = (await page.textContent('#pv')).replace(/\s+/g, ' ').trim();
  assert(await page.isVisible('#pv:not(.hidden)') && pvText.includes(p.name), 'ability prediction shown: ' + pvText);
  await A(); s = await st(); assert(s.mode === 'confirm', 'A -> confirm'); await padIs('off', 'ability confirm');
  await settle(); await page.screenshot({ path: `${SHOTS}/outremer-ability.png` });
  console.log('ability prediction:', (await page.textContent('#pv')).replace(/\s+/g, ' ').trim());
  const pre = await page.evaluate(([uid, id, tid]) => { const pv = window.__outremer.abilityPreview(uid, id, tid); const t = window.__outremer.state.units[tid];
    return { dest: pv.dest, kind: pv.disp && pv.disp.kind, extra: pv.extra, hp: t.hp, facing: t.facing }; }, [s.active.id, p.id, p.target.id]);
  const uid = s.active.id;
  await A();
  for (let i = 0; i < 60 && (await st()).mode === 'busy'; i++) await page.waitForTimeout(100);
  const r = await page.evaluate(() => window.__outremer.lastResult);
  const t = await page.evaluate((id) => { const t = window.__outremer.state.units[id]; return { x: t.x, y: t.y, hp: t.hp, status: Object.keys(t.status), facing: t.facing }; }, p.target.id);
  const me = await page.evaluate(([id, ab]) => { const o = window.__outremer, u = o.state.units[id], a = o.G.abilitiesOf(u).find((x) => x.id === ab);
    return { x: u.x, y: u.y, status: Object.keys(u.status), cd: u.cd, ready: o.G.abilityReady(o.state, u, ab, false), rooted: o.state.rooted, drawback: !!(a.noMoveBefore || a.noMoveAfter) }; }, [uid, p.id]);
  assert(r && r.id === p.id, 'lastResult is the ability');
  assert(me.cd === undefined && me.ready, 'v0.13: no cooldown, the ability is ready again next turn');
  if (me.drawback && !(await st()).over) assert(me.rooted, 'drawback: no move after ' + p.name);
  let effect = null;
  if (!r.miss && t.hp > 0) {
    if (p.id === 'shieldBash' || p.id === 'hook') {
      if (pre.kind === 'move') { assert(t.x === pre.dest.x && t.y === pre.dest.y, `displaced to ${JSON.stringify(pre.dest)}, got ${t.x},${t.y}`); effect = `displaced to (${t.x},${t.y})`; }
      else { assert(t.x === p.target.x && t.y === p.target.y, 'blocked displacement keeps target in place'); effect = `${pre.kind}, extra ${r.extra}`; }
    } else if (p.id === 'pinningShot') { assert(t.status.includes('pinned'), 'target pinned'); effect = 'Pinned'; }
    else if (p.id === 'plungingShot') { assert(me.status.includes('exposed'), 'archer exposed'); effect = 'archer Exposed'; }
    else if (p.id === 'vaultStrike') { assert(me.x !== s.active.x || me.y !== s.active.y, 'skirmisher landed behind'); effect = `vaulted to (${me.x},${me.y})`; }
    else if (p.id === 'feint') { effect = `target facing ${pre.facing}->${t.facing}`; }
    // status is visible in the unit info line when the cursor rests on the target
  }
  console.log('ability result:', p.name, r.miss ? 'MISS' : `${r.amount} dmg +${r.extra || 0}`, effect || '');
  if (effect) abilityUsed = { name: p.name, effect };
  await endTurnViaPad();
}
// stance via the pad on a later turn: Shield Wall / Brace show their status pip/text
let stanceUsed = null;
async function stanceTurn() {
  let s = await waitPlayer(); if (s.over) return;
  const ab = await page.evaluate(() => { const o = window.__outremer, u = o.state.active; const a = o.G.abilitiesOf(u).find((a) => a.kind === 'self' && o.G.abilityReady(o.state, u, a.id)); return a ? { id: a.id, name: a.name } : null; });
  if (!ab) { await tapMenu('Wait'); await A(); return; }
  await tapMenu('Action'); await tapMenu(ab.name); s = await st(); assert(s.mode === 'target', 'tap stance -> targeting self');
  await tapUnit(s.active.id); s = await st(); assert(s.mode === 'confirm', 'tap self -> confirm');
  await tapUnit(s.active.id);
  for (let i = 0; i < 40 && (await st()).mode === 'busy'; i++) await page.waitForTimeout(100);
  const key = ab.id === 'shieldWall' ? 'wall' : 'brace';
  const has = await page.evaluate(([id, k]) => !!window.__outremer.state.units[id].status[k], [s.active.id, key]);
  assert(has, ab.name + ' status applied');
  const info = await page.textContent('#info'); assert(/Shield Wall|Braced/.test(info), 'status shown in unit info: ' + info);
  stanceUsed = ab.name; console.log('stance via taps:', ab.name, 'status shown');
  await endTurnViaPad();
}

let menuShot = false, mapShot = false, facingShot = false;
let dpadAttack = false, tapAttack = false, dpadTurns = 0, tapTurns = 0, shotTaken = false, undoTested = false;

async function dpadTurn() {
  let s = await waitPlayer(); if (s.over) return;
  assert(s.mode === 'menu' && s.menuIndex === 0, 'turn starts with command menu, Move highlighted (not auto-entered)');
  assert(s.cursor.x === s.active.x && s.cursor.y === s.active.y, 'cursor starts on active unit');
  await padIs('menu', 'turn start menu');
  if (!menuShot) { await settle(); await page.screenshot({ path: `${SHOTS}/outremer-pad-menu.png` }); menuShot = true; }
  // vertical pad walks the menu: ▼ -> Action, ▲ -> Move
  await vpad(1); s = await st(); assert(s.menuIndex === 1, 'menu ▼ -> Action'); await vpad(-1); s = await st(); assert(s.menuIndex === 0, 'menu ▲ -> Move');
  const p = await plan();
  const start = { ...s.active };
  await A(); s = await st(); assert(s.mode === 'move', 'A on Move -> move mode');
  await padIs('map', 'move mode');
  await cursorTo(p.tile.x, p.tile.y);
  if (!mapShot) { await settle(); await page.screenshot({ path: `${SHOTS}/outremer-pad-map.png` }); mapShot = true; }
  await A();
  s = await waitMode('menu'); assert(s.moved && s.active.x === p.tile.x && s.active.y === p.tile.y, 'moved via d-pad + A');
  assert(s.menuIndex === 1, 'after move, Action is highlighted');
  if (!undoTested) { // FFTA2: B after moving (before acting) undoes the move
    await B(); s = await st(); assert(!s.moved && s.active.x === start.x && s.active.y === start.y, 'B undid move'); undoTested = true;
    console.log('undo move with B: ok');
    await A(); await cursorTo(p.tile.x, p.tile.y); await A(); s = await waitMode('menu');
  }
  if (p.target) {
    await A(); s = await st(); assert(s.mode === 'actmenu', 'Action -> submenu'); await padIs('menu', 'action submenu');
    await A(); s = await st(); assert(s.mode === 'target', 'Attack -> targeting'); await padIs('map', 'targeting');
    await cursorTo(p.target.x, p.target.y);
    assert(await page.isVisible('#pv:not(.hidden)'), 'prediction shown while hovering target');
    if (!shotTaken) { await settle(); await page.screenshot({ path: shot }); shotTaken = true; }
    await A(); s = await st(); assert(s.mode === 'confirm', 'A -> confirm'); await padIs('off', 'confirm (A/B only)');
    console.log('prediction:', (await page.textContent('#pv')).replace(/\s+/g, ' ').trim());
    await B(); s = await st(); assert(s.mode === 'target', 'B from confirm -> back to targeting');
    await A(); await A();
    for (let i = 0; i < 40 && (await st()).mode === 'busy'; i++) await page.waitForTimeout(100);
    const r = await page.evaluate(() => window.__outremer.lastResult); console.log('d-pad attack result:', r && (r.miss ? 'MISS' : r.amount + ' dmg ' + r.side));
    dpadAttack = true;
    s = await st(); if (s.over) return;
    assert(s.mode === 'facing', 'moved+acted -> facing');
  } else {
    await vpad(1); await vpad(1); // ▼▼ to Wait
    s = await st(); const items = await page.$$eval('#cmd .cmd-item', (b) => b.map((x) => x.textContent));
    assert(items[s.menuIndex] === 'Wait', 'Wait highlighted, got ' + items[s.menuIndex]);
    await A(); s = await st(); assert(s.mode === 'facing', 'Wait -> facing');
  }
  if (!shotTaken) { await settle(); await page.screenshot({ path: shot }); shotTaken = true; }
  await padIs('facing', 'facing step');
  if (!facingShot) { await page.screenshot({ path: `${SHOTS}/outremer-pad-facing.png` }); facingShot = true; }
  await fpad(1); s = await st(); assert(s.active.facing === 1, 'facing pad sets facing');
  assert(await page.evaluate(() => document.querySelector('#dpad .lay-face [data-face="1"]').classList.contains('cur')), 'current facing lit on pad');
  const id = s.active.id; await A();
  await page.waitForTimeout(300);
  const f = await page.evaluate((id) => window.__outremer.state.units[id].facing, id); assert(f === 1, 'facing kept after turn end (no auto-face)');
  dpadTurns++;
}

async function tapTurn() {
  let s = await waitPlayer(); if (s.over) return;
  const p = await plan();
  await padIs('menu', 'tap turn menu');
  await tapMenu('Move'); s = await st(); assert(s.mode === 'move', 'tap Move'); await padIs('map', 'tap move');
  await tapTile(p.tile.x, p.tile.y); s = await st(); assert(s.cursor.x === p.tile.x && s.cursor.y === p.tile.y && !s.moved, 'first tap moves cursor only');
  await tapTile(p.tile.x, p.tile.y); s = await waitMode('menu'); assert(s.moved && s.active.x === p.tile.x, 'second tap confirms move');
  if (p.target) {
    await tapMenu('Action'); await tapMenu('Attack'); s = await st(); assert(s.mode === 'target', 'tap Action > Attack'); await padIs('map', 'tap targeting');
    await tapUnit(p.target.id); s = await st(); assert(s.mode === 'confirm', 'tap target -> confirm');
    await tapUnit(p.target.id);
    for (let i = 0; i < 40 && (await st()).mode === 'busy'; i++) await page.waitForTimeout(100);
    const r = await page.evaluate(() => window.__outremer.lastResult); console.log('tap attack result:', r && (r.miss ? 'MISS' : r.amount + ' dmg ' + r.side));
    tapAttack = true;
    s = await st(); if (s.over) return;
  } else { await tapMenu('Wait'); }
  s = await waitMode('facing'); assert(s.mode === 'facing', 'facing step'); await padIs('facing', 'tap facing step');
  const id = s.active.id;
  const want = (s.active.facing + 2) % 4;
  await tapFacing(want); s = await st(); assert(s.mode === 'facing' && s.active.facing === want, 'tap arrow sets facing');
  await tapFacing(want); await page.waitForTimeout(300);
  const f = await page.evaluate((id) => window.__outremer.state.units[id].facing, id); assert(f === want, 'tap facing confirmed');
  tapTurns++;
}

// ---- title screen picker (no ?map=): pad ▼ + A picks map 2; then reload and pick by tap
const pk = () => page.evaluate(() => window.__outremer.picker);
const mapNow = () => page.evaluate(() => [window.__outremer.mapId, window.__outremer.state.mapName, document.querySelector('#title span').textContent]);
{
  const r0 = await page.goto(base + '?seed=7', { waitUntil: 'networkidle' }); console.log('status (title)', r0.status());
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
  let p = await pk(); assert(p && p.kind === 'title' && p.items.length >= 2 && p.index === 0, 'title picker shown with maps, map 1 preselected: ' + JSON.stringify(p));
  assert(await page.isVisible('#overlay:not(.hidden)'), 'title overlay visible');
  await page.waitForTimeout(300);
  const pm = await page.evaluate(() => [window.__outremer.padMode, document.getElementById('dpad').dataset.mode, document.querySelector('#dpad .lay-menu').classList.contains('on'), document.getElementById('ab').classList.contains('off')]);
  assert(pm[0] === 'menu' && pm[1] === 'menu' && pm[2] && !pm[3], 'pad shows up/down + A/B live on the title picker: ' + pm);
  await page.screenshot({ path: `${SHOTS}/outremer-title.png` });
  assert(p.items[0] === 'Create your hero', 'first visit: Create your hero is first and preselected');
  await page.tap('#dpad .lay-menu [data-step="1"]'); await page.waitForTimeout(80);
  await page.tap('#dpad .lay-menu [data-step="1"]'); await page.waitForTimeout(80);
  p = await pk(); assert(p.index === 2, 'pad ▼▼ moves picker to map 2');
  assert(await page.evaluate(() => document.querySelector('#ov-list [data-pick="2"]').classList.contains('sel')), 'map 2 highlighted');
  // Two A presses in one turn of the page (no Playwright round-trip between them).
  // A locator.tap() pair can land the second press after confirmDebounceMs on a busy CI runner.
  const debounce = await page.evaluate(() => window.__outremer.CONFIG.controls.confirmDebounceMs);
  const pair = await page.evaluate(() => {
    const fireA = (id) => {
      const el = document.getElementById('btnA');
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, pointerType: 'touch', clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: id, isPrimary: true };
      el.dispatchEvent(new PointerEvent('pointerdown', o));
      el.dispatchEvent(new PointerEvent('pointerup', o));
    };
    fireA(1);
    const opened = window.__outremer.picker && window.__outremer.picker.kind;
    fireA(2);
    const after = window.__outremer.picker && window.__outremer.picker.kind;
    return { opened, after };
  });
  assert(pair.opened === 'confirm', 'A on a map opens "Begin mission?": ' + JSON.stringify(pair));
  assert(pair.after === 'confirm', 'a fast second A is swallowed by the debounce: ' + JSON.stringify(pair));
  await page.waitForTimeout(debounce + 80);
  await page.locator('#btnA').tap({ force: true }); await page.waitForTimeout(400);
  let m = await mapNow(); assert(m[0] === 'breach' && m[2] === 'The Breach' && !(await pk()), 'A on picker starts The Breach: ' + m);
  assert(await page.evaluate(() => document.getElementById('overlay').classList.contains('hidden')), 'overlay hidden after pick');
  console.log('title picker via pad: ok', m);
  // reload: last map remembered and preselected; tap map 1 then check ?map=2 / ?map=breach
  await page.reload({ waitUntil: 'networkidle' }); p = await pk(); assert(p.index === 2, 'last map remembered on title');
  await page.locator('#ov-list [data-pick="1"]').tap(); await page.waitForTimeout(400); await page.locator('#confirm-yes').tap(); await page.waitForTimeout(400);
  m = await mapNow(); assert(m[0] === 'ridge', 'tap picks The Ridge'); console.log('title picker via tap: ok', m);
  for (const q of ['2', 'breach']) {
    await page.goto(base + '?seed=7&map=' + q, { waitUntil: 'networkidle' });
    m = await mapNow(); assert(m[0] === 'breach' && !(await pk()), `?map=${q} starts The Breach directly`);
    const s0 = await page.evaluate(() => { const s = window.__outremer.state; return { w: s.w, h: s.h, max: Math.max(...s.heights.flat()), t: s.terrain.join('') }; });
    assert(s0.w === 8 && s0.h === 8 && s0.max === 4 && s0.t.includes('b') && s0.t.includes('w'), 'breach map data loaded ' + JSON.stringify(s0));
    console.log(`?map=${q}: ok`);
  }
}
await page.goto(url, { waitUntil: 'networkidle' });
for (let i = 0; i < 6 && !abilityUsed; i++) { if ((await st()).over) break; await abilityTurn(); }
assert(abilityUsed, 'an ability was used via the pad with a verified effect');
for (let i = 0; i < 4 && !stanceUsed; i++) { if ((await st()).over) break; await stanceTurn(); }
for (let i = 0; i < 12 && !(dpadAttack && tapAttack); i++) {
  if ((await st()).over) break;
  if (!dpadAttack || (dpadAttack && tapAttack)) await dpadTurn(); else await tapTurn();
}
console.log({ abilityUsed, stanceUsed, dpadTurns, tapTurns, dpadAttack, tapAttack, undoTested, padChecks, sawEnemyOff });
assert(sawEnemyOff, 'pad dimmed during enemy turn');
assert(dpadAttack, 'd-pad attack happened'); assert(tapAttack || (await st()).over, 'tap attack happened');
// finish the battle quickly with Wait + facing to check the end screen
for (let i = 0; i < 150; i++) { const s = await waitPlayer(); if (s.over) break; await tapMenu('Wait'); await A(); }
await page.waitForTimeout(2500);
const endOver = (await st()).over;
if (endOver) await padIs('menu', 'end screen picker');
console.log('final', endOver, 'overlay visible', await page.evaluate(() => !document.getElementById('overlay').classList.contains('hidden')));
// ---- end screen: Play again / Next map / Choose map; pad ▼ + A -> Next map: The Breach
if (endOver) {
  let p = await pk(); assert(p && p.kind === 'end' && p.items[0] === 'Play again' && p.items[1].startsWith('Next map: The Breach'), 'end picker items ' + JSON.stringify(p));
  assert(await page.isVisible('#restart'), 'Play again button visible');
  await page.screenshot({ path: `${SHOTS}/outremer-end.png` });
  await page.tap('#dpad .lay-menu [data-step="1"]'); await page.waitForTimeout(80); assert((await pk()).index === 1, 'end picker ▼ -> Next map');
  await page.tap('#btnA'); await page.waitForTimeout(400);
  const m = await mapNow(); assert(m[0] === 'breach', 'Next map loads The Breach'); console.log('end screen Next map via pad: ok');
} else {
  await page.goto(base + '?seed=7&map=breach', { waitUntil: 'networkidle' });
}
// ---- play The Breach: one turn with the pad, one with taps
dpadAttack = tapAttack = false; let map2Pad = 0, map2Tap = 0;
for (let i = 0; i < 8 && !(map2Pad && map2Tap); i++) {
  const s = await waitPlayer(); if (s.over) break;
  if (!map2Pad) { const before = dpadTurns; await dpadTurn(); map2Pad = dpadTurns - before; }
  else { const before = tapTurns; await tapTurn(); map2Tap = tapTurns - before; }
}
console.log('breach turns', { map2Pad, map2Tap });
assert(map2Pad >= 1 && map2Tap >= 1, 'completed a pad turn and a tap turn on The Breach');
{ let s = await waitPlayer(); await page.waitForTimeout(1600); if (!s.over) { await B(); s = await st(); } await settle(); await page.screenshot({ path: MAP2_SHOT }); console.log('map 2 screenshot', MAP2_SHOT, 'mode', s.mode); }
console.log('console errors:', errors);
await browser.close();
if (errors.length) process.exit(1);
