# Outremer (working title)

An isometric tactics prototype in the spirit of *Final Fantasy Tactics A2*, themed on the Knights Templar. The story starts in the Crusader states and crosses into another world; story decisions live in [`docs/STORY.md`](docs/STORY.md).

**Play:** https://code-hoyt.github.io/outremer/ (phone portrait or desktop)

**Controls (FFTA2-style):** touch, keyboard, and a standard gamepad all emit the same actions. The on-screen ▲▶▼◀ cross moves the cursor along the iso axes (▲ = up-right on the map, then clockwise); A confirms, B cancels or goes back. The pad changes with context: ▲▼ in menus, the cross on the map and for facing at turn end, dimmed otherwise. Each turn: command menu (Move / Action / Wait), then choose a facing. Taps work too: tap once to place the cursor, tap again to confirm. Drag the field to pan; pinch steps the integer art-scale zoom. Keyboard: arrows/WASD, Z/Enter/Space = A, X/Esc/Backspace = B, Q/E cycle units, I/J/K/L pan, -/= zoom, M opens the command menu from free look. A gamepad uses the d-pad or left stick for the same cross, A/B (or Cross/Circle) to confirm and cancel, LB/RB to cycle units, the right stick to pan, and the triggers to zoom.

- **TypeScript** (strict) with our own engine layer and renderer (D-00241); Vite builds `dist/`, and GitHub Actions deploys it to Pages from `main` after CI passes. Battle drawing is our WebGL2 batch (one atlas, one draw call) behind `src/render/Renderer.ts`. Canvas2D of the same interface is available only with `?renderer=canvas` (D-00242); a WebGL failure shows an on-screen error instead of switching automatically. `?debug=fps` shows frame time. Changes: [`CHANGELOG.md`](CHANGELOG.md).
- All tuning lives in [`src/config.ts`](src/config.ts).
- **Docs index:** [`docs/README.md`](docs/README.md). Roadmap: [`docs/ROADMAP.md`](docs/ROADMAP.md) (Stages 1–3 done; **now Stage 4**, the vertical slice). Locked rules: [`docs/DESIGN.md`](docs/DESIGN.md). Open design questions: [`docs/TASKS.md`](docs/TASKS.md). The live GitHub Pages build is still the Stage 2 prototype (hero → open mission board → recruits → *The Chapel Ford* finale → Chronicle); the as-built write-up is in [`docs/archive/DESIGN-prototype.md`](docs/archive/DESIGN-prototype.md).

Run locally (Node 22+): `npm ci`, then `npm run dev` and open http://localhost:8765. Add `?seed=7` for a deterministic run.

| Command | What |
|---|---|
| `npm run dev` / `npm run build` / `npm run preview` | Dev server, production build to `dist/`, serve the build on :8765 |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest: unit tests (`tests/unit/`) + golden battle logs (`tests/golden/`) |
| `npm run sim:parity` | Sim on all 35 tuned cells (N 2000) vs the pre-port JS baseline, ±1.5 points per cell |
| `npm run e2e` | Playwright scripts (`tests/e2e/`) against the built game at 390x844, DPR 3, touch. `node tests/e2e/run.mjs <url>` runs them against a live URL |
| `npm run sim -- 2000 ridge` | Balance sim (knobs below) |
| `npm run ci` | Everything CI runs, in order |

## Files
| File | What |
|---|---|
| `index.html`, `style.css` | Shell + portrait mobile layout (Vite entry) |
| `src/maps.ts` | Map layouts: heights, terrain, deployment (The Ridge, The Breach, and the mission-only Baggage Train and Chapel Ford). Pick with `?map=` or the title/end-screen picker |
| `src/missions.ts` | Mission board data: 3 recruit missions (vague title, map, enemy layout, where the stranger stands, brief and join text, the clue each leaves) + the finale *The Chapel Ford* (payoff / missed lines, ending) + 2 skirmishes. `?mission=<id>` starts one directly (needs a hero) |
| `src/party.ts` | Companions and party: recruit/decline, field/rest (squad cap), save/load (`outremer.party`), turning a unit into a companion; campaign progress (wins, clues, finale unlock, missed companions) and the Chronicle (`outremer.chronicle`) (node-safe) |
| `public/assets/` | Art served as-is: companion portraits, Tristan's sheets, the `?art=test` sprites. `public/verse-test/` is the verse feel-test page |
| `src/config.ts` | Every tuning number: stats, terrain, CT costs, combat formula, AI weights, difficulty (incl. per-squad trims), campaign (finale unlock, Captain, payoffs, missed effects), animation timing, palette |
| `src/types.ts` | Shared types: units, battle state, maps, missions, party |
| `src/rng.ts`, `src/store.ts` | Seeded RNG (mulberry32) and the key-value store the rules save through (localStorage in the browser, memory in Node) |
| `src/game.ts` | Rules: CT turn order, movement (terrain/jump), facing, flanking, damage |
| `src/ai.ts` | Scoring AI (enemies and the allied stranger in recruit missions), plus Yusuf's intent preview |
| `src/hero.ts` | Hero rules: 3d6 rolls, pool redistribution, stat → battle formula, save/load, placeholder portraits, iso move preview (node-safe; the sim uses it) |
| `src/create.ts` | Hero creation wizard UI (Portrait → Class → Stats → Name) |
| `src/main.ts` | Battle shell: turn flow, HUD, list screens (title, board, briefs, "Begin mission?"). Drawing and device input go through the renderer and `src/engine/input.ts` |
| `src/engine/` | Frame loop (pause, fixed step), the one input layer (touch, keyboard, gamepad → the same actions), and the scene contract. The battle is the active scene |
| `src/render/` | Homemade WebGL2 renderer and the opt-in Canvas2D backend (`?renderer=canvas`). The battle paints through `Gfx`; neither backend is visible to the rules |
| `src/battle/scene.ts` | Battle scene: iso camera easing and the pad-arm → grid-direction mapping (`controls.padCross`) |
| `src/tap.ts` | Tap vs scroll for list screens: acts on release, only if the touch didn't move past `controls.tapSlopPx` or scroll the list |
| `tools/sim.ts` | Balance sim: `HUMAN=1 HERO=avg COMP=renaud,yusuf npx tsx tools/sim.ts 2000 <map\|mission\|chapel-ford\|all\|missions>` (win rate, ally-fell, Captain fell, companion down, how the ally fights). Campaign knobs: `MISSED=wren` (not in your company), `WINS=2` (difficulty step), `HKMUL=` (enemy HP ×), `BYSQUAD='{…}'`, `STEP='[…]'`, `DEATHS=1`, `SIM_JSON=1` |
| `tools/sim-parity.ts` | Sim parity gate against `tests/fixtures/sim-baseline-v0.14.2.json` |
| `tools/reach.ts` | Map reachability validator: every tile reachable at MOV 2 / JUMP 2 and JUMP 1 and for every class (`CONFIG.mapRules`); exits 1 on a cut-off tile. Stairs (`t`) are how maps climb more than 1 level |
| `tests/golden/` | Golden battle logs: 11 seeded battles recorded from the pre-port JS rules; the TS rules must replay them exactly (`GOLDEN_UPDATE=1 npm run golden:record` re-records, only for an intended rules change) |
| `tests/e2e/` | Playwright scripts + runner (`run.mjs`) |
| `.github/workflows/ci.yml` | CI: typecheck, tests, sim parity, build, Playwright; Pages deploy on `main` |
