// A whole battle, three times: touch only, keyboard only, then a simulated standard gamepad only.
// Victory or defeat both count; the battle has to reach state.over without the other devices.
import { chromium } from 'playwright';
import { PHONE, BASE } from './phone.mjs';
import { fight } from './fight.mjs';

const browser = await chromium.launch({ args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
const errors = [];
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };

async function open(extra = '') {
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '?seed=7&map=ridge' + extra, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__outremer && window.__outremer.state && window.__outremer.state.active, null, { timeout: 20000 });
  return { ctx, page };
}

const gap = 30;
console.log('--- touch only');
{
  const { ctx, page } = await open();
  const t0 = Date.now();
  const act = {
    confirm: async () => { await page.tap('#btnA'); await page.waitForTimeout(gap); },
    menuDown: async () => { await page.tap('#dpad .lay-menu [data-step="1"]'); await page.waitForTimeout(gap); },
    grid: async (d) => { await page.tap(`#dpad .lay-map [data-dir="${d}"]`); await page.waitForTimeout(gap); },
  };
  const r = await fight(page, act);
  console.log('touch', r, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  assert(r.over === 'victory' || r.over === 'defeat', 'touch battle ended ' + r.over);
  assert(r.playerTurns >= 1, 'touch took player turns');
  await ctx.close();
}

console.log('--- keyboard only');
{
  const { ctx, page } = await open();
  const t0 = Date.now();
  const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  const act = {
    confirm: async () => { await page.keyboard.press('KeyZ'); await page.waitForTimeout(gap); },
    menuDown: async () => { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(gap); },
    grid: async (d) => { await page.keyboard.press(keys[d]); await page.waitForTimeout(gap); },
  };
  const r = await fight(page, act);
  console.log('keyboard', r, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  assert(r.over === 'victory' || r.over === 'defeat', 'keyboard battle ended ' + r.over);
  await ctx.close();
}

console.log('--- gamepad only');
{
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    const buttons = () => Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'E2E Gamepad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: buttons(), timestamp: 0 };
    window.__pad = {
      down(i) { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; },
      up(i) { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; },
    };
    const read = () => { pad.timestamp = performance.now(); return [pad]; };
    try { Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: read }); }
    catch { navigator.getGamepads = read; }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '?seed=7&map=ridge', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__pad && window.__outremer && window.__outremer.state.active, null, { timeout: 20000 });
  const GRID = [12, 15, 13, 14]; // standard d-pad: up, right, down, left = pad arms
  const pulse = async (i) => {
    await page.evaluate((n) => window.__pad.down(n), i);
    await page.waitForTimeout(70);
    await page.evaluate((n) => window.__pad.up(n), i);
    await page.waitForTimeout(40);
  };
  const t0 = Date.now();
  const act = { confirm: () => pulse(0), menuDown: () => pulse(13), grid: (d) => pulse(GRID[d]) };
  const r = await fight(page, act);
  console.log('gamepad', r, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  assert(r.over === 'victory' || r.over === 'defeat', 'gamepad battle ended ' + r.over);
  await ctx.close();
}

assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
console.log('devices: ALL OK');
await browser.close();
