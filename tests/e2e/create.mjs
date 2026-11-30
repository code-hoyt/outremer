// Outremer v0.6: character creation wizard driven by touch at iPhone 13, then a fight with the hero.
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const O = (f, a) => page.evaluate(f, a);
const cr = () => O(() => window.__outremer.creator);
const tap = async (sel) => { await page.locator(sel).first().tap(); await page.waitForTimeout(90); };
const yes = async () => { await page.waitForSelector('#confirm-yes'); await page.waitForTimeout(400); await tap('#confirm-yes'); }; // v0.12 "Begin mission?"
await page.goto(base + '?seed=7', { waitUntil: 'networkidle' });
await O(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
let p = await O(() => window.__outremer.picker);
assert(p.items[0] === 'Create your hero' && p.index === 0, 'title offers Create your hero first ' + JSON.stringify(p));
await tap('#create-hero');
let c = await cr(); assert(c && c.step === 0, 'wizard opened on Portrait');
assert(await page.isHidden('#create.hidden') && await page.isVisible('#create'), 'wizard visible');
// per-screen pad decision: battle pad not visible/usable under the wizard
const padOff = await O(() => window.__outremer.padMode); assert(padOff === 'off', 'battle pad off during creation');
// Step 1: portrait (touch-only)
await tap('[data-por="5"]'); c = await cr(); assert(c.portrait === 5, 'tap picks portrait 5');
assert(!(await page.locator('#create .xpad').count()), 'no pad on the Portrait step');
await page.screenshot({ path: `${SHOTS}/outremer-create-portrait.png` });
await tap('#cr-next'); c = await cr(); assert(c.step === 1, 'Next → Class');
// back and forth
await tap('#cr-back'); c = await cr(); assert(c.step === 0 && c.portrait === 5, 'Back → Portrait keeps choice');
await tap('#cr-next');
// Step 2: class — arrow, swipe, dot
await tap('[data-cls="1"]'); c = await cr(); assert(c.role === 'sergeant', '▶ arrow → Sergeant');
const box = await page.locator('#cr-card').boundingBox();
const swipe = async (dx) => { // touch swipe on the card via CDP touch events
  const cdp = await ctx.newCDPSession(page); const y = box.y + box.height * 0.3, x0 = box.x + box.width / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / 5, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach(); await page.waitForTimeout(500);
};
await swipe(-110); c = await cr(); assert(c.role === 'archer', 'swipe left → Archer, got ' + c.role);
await swipe(110); c = await cr(); assert(c.role === 'sergeant', 'swipe right → Sergeant, got ' + c.role);
await tap('[data-setcls="skirmisher"]'); c = await cr(); assert(c.role === 'skirmisher', 'dot → Scout, got ' + c.role + ' ' + JSON.stringify(await page.locator('[data-setcls="skirmisher"]').boundingBox()));
await tap('[data-setcls="knight"]'); c = await cr(); assert(c.role === 'knight', 'dot → Knight');
assert(await page.locator('#cr-card svg polygon').count() > 100, 'iso preview drawn');
await page.screenshot({ path: `${SHOTS}/outremer-create-class.png` });
await tap('#cr-next'); c = await cr(); assert(c.step === 2, 'Next → Stats');
// Step 3: stats — BG rules
const CRE = await O(() => window.__outremer.CONFIG.creation);
const keys = CRE.stats.map((s) => s.key);
const minOf = (k) => Math.max(CRE.floor, (CRE.classMin.knight || {})[k] || 0);
for (const k of keys) assert(c.stats[k] >= minOf(k) && c.stats[k] <= CRE.cap, `rolled ${k}=${c.stats[k]} in range`);
assert(c.pool === 0, 'pool starts at 0');
assert(await page.locator('#create .xpad').count() === 1, '4-way cross shown on the Stats step');
// reroll until there's a stat we can lower twice and another we can raise twice
for (let i = 0; i < 40; i++) {
  c = await cr();
  const lo = keys.find((k) => c.stats[k] - 2 >= minOf(k) && k !== 'mgt'), ok = c.stats.mgt <= CRE.cap - 2;
  if (lo && ok) break; await tap('#cr-reroll');
}
c = await cr(); const lo = keys.find((k) => c.stats[k] - 2 >= minOf(k) && k !== 'mgt'); const before = { ...c.stats };
await tap(`[data-lo="${lo}"]`); await tap(`[data-lo="${lo}"]`);
c = await cr(); assert(c.stats[lo] === before[lo] - 2 && c.pool === 2, `− twice on ${lo} → pool 2`);
await tap('[data-hi="mgt"]'); c = await cr(); assert(c.stats.mgt === before.mgt + 1 && c.pool === 1, '+ on Might spends a point');
// pad: ▲▼ rows, ▶ spends, ◀ frees
await tap('[data-pad="up"]'); c = await cr(); assert(c.row === 5, '▲ from Might wraps to Resolve, row ' + c.row);
await tap('[data-pad="down"]'); await tap('[data-pad="down"]'); c = await cr(); assert(c.row === 1, '▼▼ → Endurance');
const end0 = c.stats.end; await tap('[data-pad="right"]'); c = await cr();
assert(c.pool === 0 && c.stats.end === Math.min(CRE.cap, end0 + 1), 'pad ▶ spends the last point on Endurance');
await tap('[data-pad="right"]'); c = await cr(); assert(c.pool === 0, 'pad ▶ with empty pool does nothing');
// floor: lower Endurance to its class minimum, can't go below
for (let i = 0; i < 20; i++) await tap('[data-pad="left"]');
c = await cr(); assert(c.stats.end === minOf('end'), `◀ stops at class minimum (${minOf('end')}), got ${c.stats.end}`);
assert(await page.locator('[data-lo="end"]').isDisabled(), '− disabled at floor');
// store / reroll / recall
const kept = { ...c.stats }, keptPool = c.pool;
await tap('#cr-store'); await tap('#cr-reroll'); c = await cr(); assert(c.pool === 0, 'reroll resets pool');
await tap('#cr-recall'); c = await cr();
assert(JSON.stringify(c.stats) === JSON.stringify(kept) && c.pool === keptPool, 'recall restores the stored roll');
// leave a sensible sheet: put the freed points back into Might/Endurance
while ((await cr()).pool > 0) { const s = await cr(); await tap(s.stats.mgt < CRE.cap ? '[data-hi="mgt"]' : '[data-hi="end"]'); }
await tap('[data-row="0"] .nm');
await page.screenshot({ path: `${SHOTS}/outremer-create-stats.png` });
const finalStats = (await cr()).stats;
await tap('#cr-next'); c = await cr(); assert(c.step === 3, 'Next → Name');
// Step 4: name via the phone keyboard
await page.locator('#cr-name').tap(); await page.locator('#cr-name').fill(''); await page.keyboard.type('Brother Tancred');
assert((await page.textContent('#cr-sumname')) === 'Brother Tancred', 'summary follows typed name');
await page.screenshot({ path: `${SHOTS}/outremer-create-name.png` });
await tap('#cr-back'); c = await cr(); assert(c.step === 2 && JSON.stringify(c.stats) === JSON.stringify(finalStats), 'Back to Stats keeps the sheet');
await tap('#cr-next'); c = await cr(); assert(c.name === 'Brother Tancred', 'name kept across Back');
await tap('#cr-next'); // Begin
const hero = await O(() => window.__outremer.hero);
assert(hero && hero.name === 'Brother Tancred' && hero.role === 'knight' && hero.portrait === 5, 'hero saved ' + JSON.stringify(hero));
assert(JSON.parse(await O(() => localStorage.getItem('outremer.hero'))).name === 'Brother Tancred', 'hero in localStorage');
p = await O(() => window.__outremer.picker);
assert(p.kind === 'title' && p.items.includes('New hero') && p.items[0] === 'Mission board' && p.index === 0, 'title now: Mission board + New hero ' + JSON.stringify(p));
assert((await page.textContent('#ov-text')).includes('Brother Tancred'), 'title shows the hero');
await page.screenshot({ path: `${SHOTS}/outremer-create-title.png` });
await page.locator('#mission-board').tap(); await page.waitForTimeout(150);
await page.locator('#m-skirmish-ridge').tap(); await yes(); await page.waitForTimeout(400);
// the hero is in the squad, in the knight's slot, with stats from the formula
const expect = (await O(() => { const C = window.__outremer.CONFIG; return { r: C.roles.knight, b: C.teams.player.statBonus, cr: C.creation }; }));
const tz = (v) => (v < 0 ? Math.ceil(v) : Math.floor(v)), m = (k, f) => tz((finalStats[k] - 10) * expect.cr.perPoint[k][f]);
const want = { hp: expect.r.hp + (expect.b.hp || 0) + m('end', 'hp'), atk: expect.r.atk + (expect.b.atk || 0) + m('mgt', 'atk'),
  def: expect.r.def + (expect.b.def || 0) + m('fort', 'def'), spd: Math.max(3, expect.r.spd + (expect.b.spd || 0) + m('agi', 'spd')),
  hitBonus: m('aim', 'hit'), resist: Math.max(0, m('res', 'resist')) };
const hu = await O(() => { const u = window.__outremer.state.units.find((x) => x.hero); return u && { id: u.id, name: u.name, role: u.role, x: u.x, y: u.y, hp: u.maxHp, atk: u.atk, def: u.def, spd: u.spd, hitBonus: u.hitBonus, resist: u.resist, n: window.__outremer.state.units.filter((x) => x.team === 'player').length }; });
assert(hu && hu.name === 'Brother Tancred' && hu.role === 'knight' && hu.x === 3 && hu.y === 6 && hu.n === 3, 'hero in the knight slot ' + JSON.stringify(hu));
for (const k of Object.keys(want)) assert(hu[k] === want[k], `hero ${k} ${hu[k]} = formula ${want[k]}`);
console.log('hero stats applied:', JSON.stringify(hu), 'rolled', JSON.stringify(finalStats));
// hit bonus shows in a real prediction
const pvHit = await O((id) => { const o = window.__outremer, s = o.state, u = s.units[id], t = s.units.find((x) => x.team !== 'player'); return [o.G.preview(s, u, t).hit, o.G.preview(s, { ...u, hitBonus: 0 }, t).hit]; }, hu.id);
assert(pvHit[0] === Math.max(5, Math.min(100, pvHit[1] + want.hitBonus)), 'Aim feeds hit chance ' + pvHit);
// play until it's the hero's turn (other units Wait), screenshot with the portrait in the info panel
const st = () => O(() => { const o = window.__outremer, a = o.state.active; return { mode: o.mode, over: o.state.over, team: a && a.team, hero: !!(a && a.hero) }; });
let shot = false;
for (let i = 0; i < 40 && !shot; i++) {
  let s = await st();
  for (let j = 0; j < 300 && !(s.over || (s.team === 'player' && s.mode === 'menu')); j++) { await page.waitForTimeout(100); s = await st(); }
  if (s.over) break;
  if (s.hero) {
    await page.waitForTimeout(900);
    assert(await page.locator('#info .hero-por svg').count() === 1, 'hero portrait in unit info');
    await page.screenshot({ path: `${SHOTS}/outremer-create-battle.png` }); shot = true; break;
  }
  await page.locator('#cmd [data-id="wait"]').tap(); await page.waitForTimeout(150); await page.tap('#btnA'); await page.waitForTimeout(300);
}
assert(shot, 'reached the hero\'s turn');
assert(await page.locator('#order .chip.hero').count() >= 1, 'hero marked in the turn strip');
// Play again / reload keeps the hero
await page.goto(base + '?seed=7&map=breach', { waitUntil: 'networkidle' });
const h2 = await O(() => window.__outremer.state.units.find((u) => u.hero));
assert(h2 && h2.name === 'Brother Tancred' && h2.maxHp === want.hp, 'hero persists across reload into The Breach');
// New hero from the title, then Back on step 1 cancels to the title without losing the hero
await page.goto(base + '?seed=7', { waitUntil: 'networkidle' });
await tap('#new-hero'); c = await cr(); assert(c && c.step === 0, 'New hero opens the wizard');
await tap('#cr-back'); assert(!(await cr()) && (await O(() => window.__outremer.picker)).kind === 'title', 'Back on Portrait → title');
assert((await O(() => window.__outremer.hero)).name === 'Brother Tancred', 'cancel keeps the old hero');
assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
console.log('creation wizard + hero battle: ALL OK');
await browser.close();
