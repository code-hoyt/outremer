// Outremer v0.11: the campaign (Option B), touch at iPhone 13.
// create hero → two recruit missions (any order) → finale unlocks → Begin closes the third (missed) →
// finale with Wren's payoffs + the missed-Yusuf archer → loss → Retry → win → ending → chronicle → roll a new hero.
// Also: a recruit-mission loss → Retry / Back to board (no penalty, mission stays open); clue lines in briefs.
// usage: node campaign.mjs [base] [shotDir]
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const shots = SHOTS;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const O = (f, a) => page.evaluate(f, a);
const tap = async (sel) => { await page.locator(sel).first().tap(); await page.waitForTimeout(120); };
const yes = async () => { await page.waitForSelector('#confirm-yes'); await page.waitForTimeout(400); await tap('#confirm-yes'); }; // v0.12 "Begin mission?"
const picker = () => O(() => window.__outremer.picker);
const text = () => page.textContent('#ov-text');
const waitPicker = async (kind) => { for (let i = 0; i < 60; i++) { const p = await picker(); if (p && p.kind === kind) return p; await page.waitForTimeout(100); } throw new Error('picker ' + kind + ' never opened: ' + JSON.stringify(await picker())); };
const playerMenu = async () => {
  for (let i = 0; i < 400; i++) {
    const s = await O(() => { const o = window.__outremer, a = o.state.active; return { mode: o.mode, over: o.state.over, team: a && a.team, npc: !!(a && a.npc) }; });
    if (s.over) return false;
    if (s.team === 'player' && !s.npc && s.mode === 'menu') return true;
    await page.waitForTimeout(100);
  }
  throw new Error('no player turn');
};
const party = () => O(() => window.__outremer.party);
const createHero = async (name, por) => {
  await tap(por); await tap('#cr-next'); await tap('#cr-next'); await tap('#cr-next');
  await page.locator('#cr-name').tap(); await page.locator('#cr-name').fill(''); await page.keyboard.type(name);
  await tap('#cr-next');
};
const win = async () => { await playerMenu(); assert(await O(() => window.__outremer.forceWin()) === 'victory', 'forceWin'); };

await page.goto(base + '?seed=7', { waitUntil: 'networkidle' });
await O(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
await tap('#create-hero'); await createHero('Sister Agnes', '[data-por="1"]');
await waitPicker('title'); await tap('#mission-board');
let p = await waitPicker('missions');
assert(p.items.some((l) => l.startsWith('🔒 The Chapel Ford')), 'finale on the board, locked ' + p.items);
assert((await page.textContent('#m-chapel-ford')).includes('Win 2 more'), 'locked: 2 more');
await tap('#m-chapel-ford'); assert((await picker()).kind === 'missions', 'locked finale does nothing');
assert(p.items.includes('Skirmish: The Ridge') && p.items.includes('Skirmish: The Breach'), 'skirmishes on the board');

// --- recruit 1: the baggage train (Wren). Lose first: Retry / Back to board, no penalty.
await tap('#m-thief-in-the-baggage'); await waitPicker('brief');
assert(!(await text()).includes('coast road with the carts'), 'no clue lines before any mission is won');
await tap('#begin'); await yes(); await playerMenu();
assert(await O(() => window.__outremer.forceLose()) === 'defeat', 'forceLose');
p = await waitPicker('end');
assert((await page.textContent('#ov-title')) === 'DEFEAT' && p.items[0] === 'Retry' && p.items[1] === 'Back to board', 'loss: Retry / Back to board ' + p.items);
assert((await party()).losses === 1 && !(await party()).done['thief-in-the-baggage'], 'loss counted, mission still open');
await tap('#to-board'); p = await waitPicker('missions');
assert(p.items.includes('Thief in the Baggage Train'), 'mission still open after a loss');
await tap('#m-thief-in-the-baggage'); await waitPicker('brief'); await tap('#begin'); await yes();
await playerMenu(); await O(() => window.__outremer.forceLose()); await waitPicker('end');
await tap('#restart'); // Retry: same mission, fresh battle
assert(await O(() => window.__outremer.mission) === 'thief-in-the-baggage' && !(await O(() => window.__outremer.state.over)), 'Retry starts the same mission');
await win(); await waitPicker('recruit'); await tap('#accept');
p = await waitPicker('missions');
assert((await page.textContent('#m-chapel-ford')).includes('Win 1 more'), 'finale: 1 more');
assert((await page.textContent('#m-thief-in-the-baggage')).includes('Clue:'), 'done mission shows its clue');

// --- recruit 2: A Templar in Need; its brief has the Baggage clue line
await tap('#m-templar-in-need'); await waitPicker('brief');
assert((await text()).includes('one knight stayed behind'), 'brief varies by clues: ' + (await text()));
await tap('#begin'); await yes(); await win(); await waitPicker('recruit'); await tap('#accept');
p = await waitPicker('missions');
assert(p.items.includes('★ The Chapel Ford'), 'finale unlocked after 2 wins ' + p.items);
assert(p.items.includes('Smoke at the Well'), 'third recruit still open before the finale');
await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/outremer-board-b.png` });

// --- finale brief: clues, payoffs of the fielded two, the cost of the one you'll miss
await tap('#m-chapel-ford'); await waitPicker('brief');
let t = await text();
assert(t.includes('coast road') && t.includes('hums louder east'), 'finale brief: both clues');
assert(t.includes('Shaken') && t.includes('stepping stones'), 'finale brief: Renaud + Wren payoffs');
assert(t.includes('one more bow') && t.includes('Yusuf will be missed'), 'finale brief: missing Yusuf, closes Smoke');
await tap('#begin'); await yes();
let pt = await party();
assert(pt.done['smoke-at-the-well'] === 'missed' && pt.companions.yusuf.status === 'missed' && pt.finale === 'started', 'Begin closed Smoke: Yusuf missed ' + JSON.stringify(pt));
let st = await O(() => { const s = window.__outremer.state; return { cap: s.units.filter((u) => u.captain).map((u) => ({ name: u.name, hp: u.maxHp })), enemies: s.units.filter((u) => u.team === 'enemy').length,
  squad: s.units.filter((u) => u.companion).map((u) => u.companion).sort(), rel: s.reliquary, t31: s.terrain[1][3], reserve: !!s.reserve, mapId: s.mapId }; });
assert(st.mapId === 'ford' && st.cap.length === 1 && st.cap[0].name === 'The Red Captain', 'the Red Captain on the Chapel Ford ' + JSON.stringify(st));
assert(st.enemies === 5, 'missed Yusuf: one extra archer (5 raiders) ' + st.enemies);
assert(st.squad.join() === 'renaud,wren' && st.rel && st.rel.x === 7 && st.t31 === 't' && !st.reserve, 'Wren: reliquary marked + stepping stones, no side-door raider ' + JSON.stringify(st));
await playerMenu();
const capId = await O(() => window.__outremer.state.units.find((u) => u.captain).id);
assert((await O((id) => window.__outremer.infoHtml(id), capId)).includes('Captain'), 'Captain status in the info panel');
await page.waitForTimeout(1500); // banner gone
await tap('#btnB'); // look around: the menu steps aside
for (const [x, y] of [[4, 2], [6, 2]]) { const c = await O(([x, y]) => window.__outremer.tileClient(x, y), [x, y]); await page.touchscreen.tap(c.x, c.y); await page.waitForTimeout(500); }
await page.waitForTimeout(600);
await page.screenshot({ path: `${shots}/outremer-finale.png` });
await tap('#btnB'); await tap('#btnB');
// Renaud next to the Captain: Shaken (−hit) in the Captain's strike preview
const shaken = await O(() => { const o = window.__outremer, s = o.state, c = s.units.find((u) => u.captain), r = s.units.find((u) => u.companion === 'renaud');
  const before = o.G.preview(s, c, r).hit; const ox = r.x, oy = r.y; r.x = c.x - 1; r.y = c.y; const after = o.G.preview(s, c, r); r.x = ox; r.y = oy; return { before, hit: after.hit, shaken: after.shaken }; });
assert(shaken.shaken && shaken.hit < shaken.before, 'Shaken lowers the Captain\'s hit ' + JSON.stringify(shaken));
// finale loss → Retry with the same squad
assert(await O(() => window.__outremer.forceLose()) === 'defeat', 'finale loss');
p = await waitPicker('end');
assert(p.items[0] === 'Retry' && p.items[1] === 'Back to board', 'finale loss: Retry / Back to board');
await tap('#restart');
assert(await O(() => window.__outremer.mission) === 'chapel-ford', 'Retry the finale');
await playerMenu();
// win: the Captain falls → ending card (mystery + Wren's hint) → chronicle
await O(() => { const o = window.__outremer; o.state.units.find((u) => u.captain).hp = 0; o.G.checkOver(o.state); });
assert(await O(() => window.__outremer.state.over) === 'victory' && await O(() => window.__outremer.state.captainFell), 'the Captain falling wins the finale');
await O(() => { const o = window.__outremer; o.state.over = null; o.state.captainFell = false; o.state.units.find((u) => u.captain).hp = 1; }); // undo the probe
await O(() => window.__outremer.forceWin()); // end the battle through the normal finish flow
p = await waitPicker('ending');
t = await text();
assert((await page.textContent('#ov-title')) === 'THE RELIQUARY' && t.includes('empty, but warm') && t.includes('hums back'), 'ending: mystery + Wren hint ' + t);
assert(t.includes('Renaud:') && t.includes('It wasn\'t empty'), 'ending: a line from each companion brought');
await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/outremer-ending.png` });
await tap('#to-chronicle'); p = await waitPicker('chronicle');
t = await text();
assert(t.includes('Sister Agnes') && t.includes('Yusuf · missed') && t.includes('Wren · joined') && t.includes('battles lost: 3'), 'chronicle: hero, companions, losses ' + t);
assert(t.includes('Thief in the Baggage Train → A Templar in Need → The Chapel Ford'), 'chronicle: mission order ' + t);
assert(p.items[0] === 'Roll a new hero' && p.items[1] === 'Back to board', 'chronicle buttons ' + p.items);
const chr = JSON.parse(await O(() => localStorage.getItem('outremer.chronicle')));
assert(chr.length === 1 && chr[0].hero.name === 'Sister Agnes' && chr[0].squad.slice().sort().join() === 'renaud,wren', 'chronicle saved locally');
await page.screenshot({ path: '/tmp/outremer-chronicle.png' });
// Back to board: skirmishes stay, finale done
await tap('#to-board'); p = await waitPicker('missions');
assert(p.items.includes('✓ The Chapel Ford') && p.items.includes('Skirmish: The Ridge') && p.items.includes('✗ Smoke at the Well'), 'after the finale: board ' + p.items);
await tap('#back-title'); p = await waitPicker('title');
assert(p.items.includes('Chronicle'), 'title: Chronicle');
await tap('#chronicle'); await waitPicker('chronicle'); assert((await text()).includes('Sister Agnes'), 'chronicle from the title');
await tap('#back-title'); await waitPicker('title');
// roll a new hero: party + campaign wiped, chronicle kept
await tap('#new-hero'); await createHero('Brother Odo', '[data-por="3"]');
await waitPicker('title');
pt = await party();
assert(!Object.keys(pt.companions).length && !pt.order.length && !pt.finale && !pt.losses, 'new hero: fresh campaign ' + JSON.stringify(pt));
assert(JSON.parse(await O(() => localStorage.getItem('outremer.chronicle'))).length === 1, 'chronicle kept');
await tap('#mission-board'); p = await waitPicker('missions');
assert(p.items.some((l) => l.startsWith('🔒 The Chapel Ford')) && p.items.includes('Smoke at the Well'), 'fresh board');
assert(!errors.length, 'console errors: ' + errors.join(' | '));
console.log('campaign (Option B): ALL OK');
await browser.close();
