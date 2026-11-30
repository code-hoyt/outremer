// Sim parity: runs the TypeScript sim (tools/sim.ts) on every tuned cell and checks each win rate is within
// ±1.5 points of the pre-port JS baseline (tests/fixtures/sim-baseline-v0.14.2.json).
//   npm run sim:parity            (N = 2000, all cells, one worker per CPU)
//   SIM_N=500 npm run sim:parity  (quicker, looser: still ±1.5 points, so expect drift at small N only if rules changed)
// Writes test-results/sim-parity.json. Exit code 1 if any cell is out of tolerance.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { SimResult } from './sim';

interface Cell { map: string; comp: string; missed?: string; win: number; loss: number; turns: number }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/sim-baseline-v0.14.2.json'), 'utf8')) as { N: number; cells: Cell[] };
const N = Number(process.env.SIM_N || base.N);
const TOL = Number(process.env.SIM_TOL || 0.015);
const only = process.env.SIM_ONLY; // e.g. "ridge" or "chapel-ford"
const cells = base.cells.filter((c) => !only || c.map === only);
const workers = Math.max(1, Number(process.env.SIM_WORKERS || cpus().length));

function runCell(c: Cell): Promise<SimResult> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, HUMAN: '1', HERO: 'avg', SIM_JSON: '1', COMP: c.comp.replace(/\+/g, ','), MISSED: (c.missed || '').replace(/\+/g, ',') };
    const p = spawn(process.execPath, ['--import', 'tsx', path.join(root, 'tools/sim.ts'), String(N), c.map], { env, cwd: root });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => code === 0 ? resolve(JSON.parse(out.trim().split('\n').pop()!) as SimResult) : reject(new Error(`${c.map} ${c.comp}: ${err}`)));
  });
}

const t0 = Date.now();
const results: { cell: Cell; got: SimResult }[] = [];
let next = 0;
await Promise.all(Array.from({ length: Math.min(workers, cells.length) }, async () => {
  while (next < cells.length) { const c = cells[next++]; results.push({ cell: c, got: await runCell(c) }); }
}));
results.sort((a, b) => cells.indexOf(a.cell) - cells.indexOf(b.cell));
const rows = results.map(({ cell, got }) => ({ map: cell.map, squad: cell.comp + (cell.missed ? '/' + cell.missed : ''), baseline: cell.win, ts: got.win,
  diffPts: +((got.win - cell.win) * 100).toFixed(2), ok: Math.abs(got.win - cell.win) <= TOL + 1e-9 }));
let maxAbs = 0;
for (const r of rows) {
  maxAbs = Math.max(maxAbs, Math.abs(r.diffPts));
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.map.padEnd(22)} ${(r.squad || '(none)').padEnd(24)} JS ${r.baseline.toFixed(3)}  TS ${r.ts.toFixed(3)}  ${r.diffPts >= 0 ? '+' : ''}${r.diffPts.toFixed(2)} pts`);
}
const failed = rows.filter((r) => !r.ok);
const summary = { N, tolerancePts: TOL * 100, cells: rows.length, failed: failed.length, maxAbsDiffPts: maxAbs, seconds: Math.round((Date.now() - t0) / 1000), rows };
mkdirSync(path.join(root, 'test-results'), { recursive: true });
writeFileSync(path.join(root, 'test-results/sim-parity.json'), JSON.stringify(summary, null, 1));
console.log(`\nsim parity: ${rows.length - failed.length}/${rows.length} cells within ±${TOL * 100} pts (N ${N}, max |diff| ${maxAbs.toFixed(2)} pts, ${summary.seconds}s)`);
process.exit(failed.length ? 1 : 0);
