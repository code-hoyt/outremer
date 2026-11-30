// Outremer v0.12: the board never starts a battle by accident (iPhone 13 touch + pad + keyboard).
// - a drag/scroll on the board (or on the creator's stat list) never counts as a tap
// - every battle start asks "Begin mission?" (Yes / No); the dialog ignores input for confirmDebounceMs
// - B / No / Escape go back; the finale's confirm repeats the "third mission will close" warning
// usage: node confirm.mjs [base] [shotPath]
import { chromium, devices } from 'playwright';
import { PHONE, BASE, SHOTS } from './phone.mjs';
const base = BASE;
const shot = process.argv[3] || `${SHOTS}/outremer-confirm.png`;
const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const O = (f, a) => page.evaluate(f, a);
const tap = async (sel) => { await page.locator(sel).first().tap(); await page.waitForTimeout(120); };
const picker = () => O(() => window.__outremer.picker);
const kind = async () => { const p = await picker(); return p && p.kind; };
const waitPicker = async (k) => { for (let i = 0; i < 60; i++) { if ((await kind()) === k) return picker(); await page.waitForTimeout(100); } throw new Error('picker ' + k + ' never opened: ' + JSON.stringify(await picker())); };
const debounce = await (async () => { await page.goto(base + '?seed=7', { waitUntil: 'networkidle' }); return O(() => window.__outremer.CONFIG.controls.confirmDebounceMs); })();
const settle = () => page.waitForTimeout(debounce + 80);
// a real touch drag (CDP touch events, like a finger): start on an element, move dy px in steps, lift
const drag = async (sel, dy, dx = 0) => {
  const b = await page.locator(sel).first().boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250);
};
const playerMenu = async () => { for (let i = 0; i < 400; i++) { const s = await O(() => { const o = window.__outremer, a = o.state.active; return { mode: o.mode, over: o.state.over, team: a && a.team, npc: !!(a && a.npc) }; }); if (s.team === 'player' && !s.npc && s.mode === 'menu') return; await page.waitForTimeout(100); } throw new Error('no player turn'); };
const inBattle = async () => !(await picker()) && (await O(() => !window.__outremer.state.over));

await O(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
// --- creator: dragging across a stat's − / ＋ button changes nothing; a tap does
await tap('#create-hero'); await tap('[data-por="1"]'); await tap('#cr-next'); await tap('#cr-next');
// the roll is random (Math.random): use the first stat that is above its minimum, so − is enabled
const st = await O(() => document.querySelector('#create [data-lo]:not([disabled])').dataset.lo);
const val = () => page.textContent(`#create [data-val="${st}"]`);
const v0 = await val();
await drag(`#create [data-lo="${st}"]`, -60); assert((await val()) === v0, `drag over − ${st} changes nothing`);
await tap(`#create [data-lo="${st}"]`); await page.waitForTimeout(100); assert(Number(await val()) === Number(v0) - 1, `tap − ${st} lowers it by 1`);
console.log('creator: drag ignored, tap works');
await tap('#cr-next'); await page.locator('#cr-name').tap(); await page.locator('#cr-name').fill(''); await page.keyboard.type('Sister Clare'); await tap('#cr-next');
await waitPicker('title'); await tap('#mission-board'); await waitPicker('missions');

// --- board: drag on a mission (scroll gesture) never opens or starts it
const scrollable = await O(() => { const c = document.querySelector('#overlay .card'); return c.scrollHeight > c.clientHeight; });
const top0 = await O(() => document.querySelector('#overlay .card').scrollTop);
await drag('#m-skirmish-ridge', -120); assert((await kind()) === 'missions', 'drag up on a skirmish: still on the board, nothing started');
await drag('#m-templar-in-need', 80); assert((await kind()) === 'missions', 'drag down on a recruit mission: still on the board');
await drag('#m-thief-in-the-baggage', 0, 40); assert((await kind()) === 'missions', 'sideways drag: still on the board');
const top1 = await O(() => document.querySelector('#overlay .card').scrollTop);
console.log(`board drags ignored (card scrollable: ${scrollable}, scrollTop ${top0} → ${top1})`);

// --- skirmish: tap → confirm (not a battle); a fast second tap is swallowed; B goes back to the board on that item
// Two presses in one turn of the page. Opening the dialog replaces the row that was hit, and
// a Playwright round-trip between the two taps can land the second one after confirmDebounceMs.
const pair = await page.evaluate(() => {
  const fire = (sel, id) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, pointerType: 'touch', clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: id, isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
  };
  fire('#m-skirmish-ridge', 1);
  const opened = window.__outremer.picker && window.__outremer.picker.kind;
  fire('#confirm-yes', 2);
  const after = window.__outremer.picker && window.__outremer.picker.kind;
  return { opened, after, age: window.__outremer.picker && window.__outremer.picker.age };
});
assert(pair.opened === 'confirm', 'skirmish tap opens "Begin mission?": ' + JSON.stringify(pair));
assert(pair.after === 'confirm', 'a tap inside the debounce does nothing (double tap can\'t pass through): ' + JSON.stringify(pair));
assert((await page.textContent('#ov-title')) === 'BEGIN MISSION?' && (await page.textContent('#ov-text')).includes('Skirmish: The Ridge'), 'confirm names the battle');
let p = await picker(); assert(p.items[0].startsWith('Yes') && p.items[1] === 'No' && p.index === 0, 'Yes / No, Yes highlighted ' + JSON.stringify(p));
await settle(); await tap('#btnB'); p = await picker();
assert(p.kind === 'missions' && p.items[p.index] === 'Skirmish: The Ridge', 'B: back to the board, skirmish still highlighted');
// pad: ▼ to No, A = back; then ▲ Yes, A = begin
await tap('#m-skirmish-breach'); await waitPicker('confirm'); await settle();
await tap('#dpad .lay-menu [data-step="1"]'); assert((await picker()).index === 1, 'pad ▼ highlights No');
await tap('#btnA'); assert((await kind()) === 'missions', 'A on No: back to the board');
await tap('#m-skirmish-breach'); await waitPicker('confirm'); await settle();
await tap('#dpad .lay-menu [data-step="-1"]'); await tap('#dpad .lay-menu [data-step="-1"]'); assert((await picker()).index === 0, 'pad wraps back to Yes');
await tap('#btnA'); await page.waitForTimeout(300);
assert((await inBattle()) && (await O(() => window.__outremer.mapId)) === 'breach', 'Yes via pad A starts The Breach');
console.log('skirmish confirm: tap / debounce / B / pad ok');

// --- keyboard: Enter/Escape through board → brief → confirm (recruit mission)
await page.goto(base + '?seed=7', { waitUntil: 'networkidle' }); await waitPicker('title');
await page.keyboard.press('Enter'); await waitPicker('missions');
p = await picker(); assert(p.items[p.index] === 'A Templar in Need', 'board preselects the first open mission ' + JSON.stringify(p));
await page.keyboard.press('Enter'); await waitPicker('brief');
await page.keyboard.press('Enter'); await waitPicker('confirm');
await page.keyboard.press('Enter'); await page.waitForTimeout(60); assert((await kind()) === 'confirm', 'Enter inside the debounce is ignored');
await settle(); await page.keyboard.press('Escape'); await waitPicker('brief');
await page.keyboard.press('Enter'); await waitPicker('confirm'); await settle();
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await waitPicker('brief');
await page.keyboard.press('Enter'); await waitPicker('confirm'); await settle();
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
assert((await inBattle()) && (await O(() => window.__outremer.mission)) === 'templar-in-need', 'Enter on Yes starts the mission');
await playerMenu(); await O(() => window.__outremer.forceWin()); await waitPicker('recruit'); await tap('#accept');
console.log('keyboard confirm: Enter / Escape / ↓ ok');

// --- second recruit win (touch), then the finale confirm repeats the warning
await waitPicker('missions'); await tap('#m-thief-in-the-baggage'); await waitPicker('brief'); await tap('#begin'); await waitPicker('confirm');
assert((await page.textContent('#ov-text')).includes('Wren'), 'recruit confirm names who you save'); await settle(); await tap('#confirm-yes');
await playerMenu(); await O(() => window.__outremer.forceWin()); await waitPicker('recruit'); await tap('#accept');
await waitPicker('missions'); await tap('#m-chapel-ford'); await waitPicker('brief'); await tap('#begin'); await waitPicker('confirm');
const t = await page.textContent('#ov-text');
assert(t.includes('The Chapel Ford') && t.includes('Smoke at the Well') && t.includes('Yusuf will be missed'), 'finale confirm repeats the warning: ' + t);
await settle(); await page.screenshot({ path: shot });
await tap('#btnB'); await waitPicker('brief');
let pt = await O(() => window.__outremer.party);
assert(pt.finale == null && !pt.done['smoke-at-the-well'], 'No/B on the finale confirm: nothing closed ' + JSON.stringify({ f: pt.finale, d: pt.done }));
await tap('#begin'); await waitPicker('confirm'); await settle(); await tap('#confirm-yes'); await page.waitForTimeout(300);
pt = await O(() => window.__outremer.party);
assert(pt.finale === 'started' && pt.done['smoke-at-the-well'] === 'missed' && (await inBattle()), 'Yes on the finale: Smoke closed, finale started');
assert(!errors.length, 'console errors: ' + errors.join(' | '));
console.log('screenshot', shot);
console.log('confirm + tap-vs-scroll (v0.12): ALL OK');
await browser.close();
