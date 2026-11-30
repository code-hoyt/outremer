// Outremer v0.8: mission board + recruitment, touch at iPhone 13.
// create hero → mission board → recruit mission → auto-resolve (test hook) → Accept → companion fights in the next battle;
// Decline path; party persistence; squad cap toggle.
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
const tap = async (sel) => { await page.locator(sel).first().tap(); await page.waitForTimeout(120); };
const yes = async () => { await page.waitForSelector('#confirm-yes'); await page.waitForTimeout(400); await tap('#confirm-yes'); }; // v0.12 "Begin mission?"
const picker = () => O(() => window.__outremer.picker);
const playerMenu = async () => { // wait until a player-controlled unit has its command menu up
  for (let i = 0; i < 400; i++) {
    const s = await O(() => { const o = window.__outremer, a = o.state.active; return { mode: o.mode, over: o.state.over, team: a && a.team, npc: !!(a && a.npc) }; });
    if (s.over) return false;
    if (s.team === 'player' && !s.npc && s.mode === 'menu') return true;
    await page.waitForTimeout(100);
  }
  throw new Error('no player turn');
};
const waitPicker = async (kind) => { for (let i = 0; i < 50; i++) { const p = await picker(); if (p && p.kind === kind) return p; await page.waitForTimeout(100); } throw new Error('picker ' + kind + ' never opened: ' + JSON.stringify(await picker())); };

await page.goto(base + '?seed=11', { waitUntil: 'networkidle' });
await O(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
// --- create a hero (defaults: knight, rolled stats) by touch
await tap('#create-hero'); await tap('[data-por="2"]'); await tap('#cr-next'); await tap('#cr-next'); await tap('#cr-next');
await page.locator('#cr-name').tap(); await page.locator('#cr-name').fill(''); await page.keyboard.type('Brother Hugh');
await tap('#cr-next');
let p = await picker();
assert(p.kind === 'title' && p.items[0] === 'Mission board' && p.index === 0, 'title → Mission board first ' + JSON.stringify(p));
// pad: ▲▼ + A works on the title list (list-screen rule)
assert(await O(() => window.__outremer.padMode) === 'menu', 'pad in list mode on the title');
await tap('#btnA');
p = await waitPicker('missions');
const titles = p.items;
assert(titles.includes('A Templar in Need') && titles.includes('Smoke at the Well') && titles.includes('Thief in the Baggage Train'), 'recruit missions listed ' + titles);
assert(titles.includes('Skirmish: The Ridge') && titles.includes('Skirmish: The Breach'), 'skirmishes listed');
assert(!(await page.textContent('#ov-list')).match(/Renaud|Yusuf|Wren/), 'board does not spoil who it is');
// ▲▼ moves the highlight; B goes back to the title, A re-enters
await tap('[data-step="1"]'); assert((await picker()).index === 1, '▼ moves the highlight');
await tap('#btnB'); assert((await picker()).kind === 'title', 'B → title'); await tap('#btnA'); await waitPicker('missions');

// --- recruit mission 1: A Templar in Need → brief → battle → win → Accept
await tap('#m-templar-in-need');
p = await waitPicker('brief');
assert((await page.textContent('#ov-text')).includes('breach'), 'brief text');
assert(await page.locator('#ov-text .comp-por img').count() === 1 && await page.locator('#ov-text .unknown').count() === 0, 'real portrait on the brief');
assert((await page.textContent('#ov-text')).includes('Brother Renaud'), 'brief names Renaud');
await page.waitForTimeout(300); // let the portrait decode
await page.screenshot({ path: `${SHOTS}/outremer-recruit-brief.png` });
await tap('#begin'); await yes();
await page.waitForTimeout(300);
let npc = await O(() => { const u = window.__outremer.state.units.find((x) => x.npc); return u && { id: u.id, name: u.name, team: u.team, companion: u.companion, unknown: u.unknown, x: u.x, y: u.y }; });
assert(npc && npc.name === 'Brother Renaud' && npc.team === 'player' && npc.companion === 'renaud' && !npc.unknown, 'allied NPC on the field, real name ' + JSON.stringify(npc));
const npcInfo = await O((id) => window.__outremer.infoHtml(id), npc.id);
assert(npcInfo.includes('Brother Renaud') && npcInfo.includes('renaud.jpg') && npcInfo.includes('Under the Rule') && !npcInfo.includes('unknown'), 'info panel: name, portrait, trait for the ally');
assert(await O(() => window.__outremer.state.units.filter((x) => x.team === 'player' && !x.npc).length) === 3, 'squad of 3 + the NPC');
await playerMenu();
const inStrip = await O(() => { const o = window.__outremer; return o.G.previewOrder(o.state).some((u) => u.npc); });
assert(await page.locator('#order .chip.npc').count() === (inStrip ? 1 : 0), 'NPC chip (green) in the turn strip when due');
if (inStrip) assert(await page.locator('#order .chip.npc img[src*="renaud"]').count() === 1 && await page.locator('#order .unknown').count() === 0, 'NPC chip shows Renaud\'s portrait');
assert(await O(() => window.__outremer.forceWin()) === 'victory', 'forceWin');
p = await waitPicker('recruit');
assert((await page.textContent('#ov-title')).includes('RENAUD'), 'join offer reveals Renaud');
assert(await page.locator('#ov-text .comp-por img').count() === 1 && await page.locator('#ov-text .unknown').count() === 0, 'portrait shown on the join offer');
assert(p.items[0] === 'Accept' && p.items[1] === 'Decline', 'Accept / Decline');
await tap('#btnB'); assert((await picker()).kind === 'recruit', 'B does not skip the choice');
await page.waitForTimeout(300); // let the portrait decode
await page.screenshot({ path: `${SHOTS}/outremer-recruit.png` });
await tap('#accept');
p = await waitPicker('missions');
let party = await O(() => window.__outremer.party);
assert(party.companions.renaud && party.companions.renaud.status === 'joined' && party.companions.renaud.active && party.done['templar-in-need'] === 'recruited', 'Renaud joined ' + JSON.stringify(party));
assert(p.items.includes('✓ A Templar in Need'), 'mission shows done');
assert(JSON.parse(await O(() => localStorage.getItem('outremer.party'))).companions.renaud.status === 'joined', 'party in localStorage');
// tapping a done mission does nothing
await tap('#m-templar-in-need'); assert((await picker()).kind === 'missions', 'done mission not replayable');

// --- next battle: Renaud fights with the hero (skirmish)
await tap('#m-skirmish-ridge'); await yes(); await page.waitForTimeout(300);
let pl = await O(() => window.__outremer.state.units.filter((u) => u.team === 'player').map((u) => ({ id: u.id, name: u.name, role: u.role, hero: !!u.hero, comp: u.companion || null, npc: !!u.npc, x: u.x, y: u.y })));
assert(pl.length === 3 && pl.some((u) => u.hero) && pl.some((u) => u.comp === 'renaud' && u.name === 'Brother Renaud' && !u.npc), 'hero + Renaud + 1 Templar ' + JSON.stringify(pl));
const ren = pl.find((u) => u.comp === 'renaud');
assert(ren.role === 'knight', 'Renaud is a knight');
await playerMenu();
const renDue = await O(() => { const o = window.__outremer; return o.G.previewOrder(o.state).some((u) => u.companion === 'renaud'); });
assert(await page.locator('#order .chip.comp img').count() >= (renDue ? 1 : 0), 'Renaud portrait in the turn strip');
console.log('Renaud in the visible turn strip:', renDue);
// look at Renaud: tap his chip → info panel with portrait + trait
await page.locator(`#order [data-uid="${ren.id}"]`).tap(); await page.waitForTimeout(700);
assert(await page.locator('#info .comp-por img').count() === 1 && (await page.textContent('#info')).includes('Under the Rule'), 'Renaud portrait + trait in unit info');
await page.screenshot({ path: `${SHOTS}/outremer-party-battle.png` });
// trait math: +2 DEF next to a Templar
const defs = await O((rid) => { const o = window.__outremer, s = o.state, r = s.units[rid]; const bonus = o.G.traitDefBonus(s, r); return { bonus, adjTemplar: s.units.some((a) => a !== r && a.team === 'player' && a.templar && a.hp > 0 && Math.abs(a.x - r.x) + Math.abs(a.y - r.y) === 1) }; }, ren.id);
assert(defs.bonus === (defs.adjTemplar ? 2 : 0), 'Under the Rule DEF ' + JSON.stringify(defs));

// --- Decline path: Thief in the Baggage Train
await page.goto(base + '?seed=11', { waitUntil: 'networkidle' });
assert((await picker()).kind === 'title' && (await page.textContent('#ov-text')).includes('Renaud'), 'reload: title shows the company');
await tap('#mission-board'); await tap('#m-thief-in-the-baggage'); await waitPicker('brief'); await tap('#begin'); await yes();
await page.waitForTimeout(300);
assert(await O(() => window.__outremer.state.mapId) === 'baggage', 'new map: The Baggage Train');
await playerMenu();
await O(() => window.__outremer.forceWin());
await waitPicker('recruit');
assert((await page.textContent('#ov-title')).includes('WREN'), 'reveals Wren');
await tap('#decline');
p = await waitPicker('missions');
party = await O(() => window.__outremer.party);
assert(party.companions.wren.status === 'declined' && party.done['thief-in-the-baggage'] === 'declined', 'Wren declined ' + JSON.stringify(party));
assert(p.items.includes('✓ Thief in the Baggage Train'), 'declined mission stays done');
await tap('#m-skirmish-breach'); await yes(); await page.waitForTimeout(300);
pl = await O(() => window.__outremer.state.units.filter((u) => u.team === 'player').map((u) => u.companion || (u.hero ? 'hero' : 'T')));
assert(!pl.includes('wren') && pl.includes('renaud') && pl.length === 3, 'Wren does not fight after Decline ' + pl);

// --- Yusuf via the board, then squad cap: hero + 2
await page.goto(base + '?seed=11', { waitUntil: 'networkidle' });
await tap('#mission-board'); await tap('#m-smoke-at-the-well'); await waitPicker('brief'); await tap('#begin'); await yes(); await page.waitForTimeout(300);
await playerMenu();
const it = await O(() => window.__outremer.intents);
console.log('Turncoat\'s Eye intents on Yusuf\'s mission:', JSON.stringify(it));
await O(() => window.__outremer.forceWin()); await waitPicker('recruit'); await tap('#accept'); await waitPicker('missions');
party = await O(() => window.__outremer.party);
assert(party.companions.yusuf.active && party.companions.renaud.active, 'both fielded (2/2)');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/outremer-missions.png` });
await tap('[data-comp="renaud"]'); party = await O(() => window.__outremer.party);
assert(!party.companions.renaud.active && party.companions.yusuf.active, 'tap benches Renaud');
await tap('[data-comp="renaud"]'); party = await O(() => window.__outremer.party);
assert(party.companions.renaud.active, 'tap fields Renaud again');
await tap('#m-skirmish-ridge'); await yes(); await page.waitForTimeout(300);
pl = await O(() => window.__outremer.state.units.filter((u) => u.team === 'player').map((u) => u.companion || (u.hero ? 'hero' : 'T')));
assert(pl.length === 3 && pl.includes('hero') && pl.includes('renaud') && pl.includes('yusuf'), 'hero + Renaud + Yusuf ' + pl);
await playerMenu();
const intents = await O(() => window.__outremer.intents);
console.log('intents with Yusuf in the squad:', JSON.stringify(intents));
// Mercy: Yusuf can't target a foe below 25% HP
const mercy = await O(() => { const o = window.__outremer, s = o.state, y = s.units.find((u) => u.companion === 'yusuf'), e = s.units.find((u) => u.team === 'enemy');
  const keep = { x: e.x, y: e.y, hp: e.hp }; e.x = y.x + (y.x < 7 ? 1 : -1); e.y = y.y; const occ = s.units.find((u) => u !== e && u.hp > 0 && u.x === e.x && u.y === e.y);
  if (occ) { Object.assign(e, keep); return 'skip'; }
  const full = o.G.targetsFrom(s, y).includes(e); e.hp = Math.floor(e.maxHp * 0.2); const low = o.G.targetsFrom(s, y).includes(e); Object.assign(e, keep); return { full, low }; });
assert(mercy === 'skip' || (mercy.full && !mercy.low), 'Mercy ' + JSON.stringify(mercy));
assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
console.log('missions + recruitment: ALL OK');
await browser.close();
