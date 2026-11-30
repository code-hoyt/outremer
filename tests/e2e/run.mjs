// Runs every e2e script against the production build (dist/), served by `vite preview`.
// Usage: npm run e2e            (builds first if dist/ is missing)
//        node tests/e2e/run.mjs https://code-hoyt.github.io/outremer/   (against a live URL)
//        E2E_ONLY=smoke,battle npm run e2e
import { spawn, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const SCRIPTS = ['smoke', 'battle', 'pad', 'confirm', 'breach', 'create', 'missions', 'campaign', 'tristan', 'renderer', 'devices'];
const only = process.env.E2E_ONLY ? process.env.E2E_ONLY.split(',') : null;
let base = process.argv[2];
let server = null;
if (!base) {
  if (!existsSync(path.join(root, 'dist/index.html'))) execSync('npx vite build', { cwd: root, stdio: 'inherit' });
  const { preview } = await import('vite');
  const port = Number(process.env.E2E_PORT || 4173);
  server = await preview({ root, preview: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'warn' });
  base = `http://127.0.0.1:${port}/`;
}
console.log(`e2e against ${base}`);
const run = (name) => new Promise((resolve) => {
  const t0 = Date.now();
  const p = spawn(process.execPath, [path.join(here, name + '.mjs'), base], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => resolve({ name, code, out, s: ((Date.now() - t0) / 1000).toFixed(1) }));
});
const results = [];
for (const name of SCRIPTS.filter((n) => !only || only.includes(n))) {
  const r = await run(name);
  results.push(r);
  const tail = r.out.trim().split('\n').slice(-2).join(' | ');
  console.log(`${r.code === 0 ? 'PASS' : 'FAIL'} ${name} (${r.s}s)  ${tail.slice(0, 200)}`);
  if (r.code !== 0) console.log(r.out);
}
if (server) await new Promise((res) => server.httpServer.close(res));
const failed = results.filter((r) => r.code !== 0);
console.log(`\ne2e: ${results.length - failed.length}/${results.length} scripts passed`);
process.exit(failed.length ? 1 : 0);
