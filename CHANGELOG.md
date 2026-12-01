# Changelog

Versions follow `CONFIG.version` in [`src/config.ts`](src/config.ts) and `package.json`. Earlier versions (v0.1–v0.14.2) are described in the git history and in [docs/archive/DESIGN-prototype.md](docs/archive/DESIGN-prototype.md).

## v0.16.1 · 2026-11-30 · No automatic Canvas2D fallback (D-00242)

If WebGL2 is unavailable or fails (init, shader or program link, or a context loss that does not restore), the game shows a readable on-screen error with the reason and, when known, the GPU or renderer string, and logs the same to the console. Canvas2D is no longer swapped in automatically. It stays available only when the URL asks for it with `?renderer=canvas`. A temporary context loss may still restore in place.

Playwright covers the forced-failure case at 390×844 (stub `getContext('webgl2')`, assert the error screen, and assert the backend is not Canvas2D) and still covers the opt-in canvas path.

## v0.16.0 · 2026-11-30 · WebGL2 renderer and one input layer (slice M2)

The battles play the same. What draws them, and what steers them, is new. No balance numbers changed.

**Renderer.** Our own WebGL2 batch replaces the hand-drawn canvas: one texture atlas (sprites, text, and a white texel for solid fills), one draw call, painter's order from the iso sort. Tiles keep their height and depth. DPR is capped at 3 and the canvas resizes with the stage. If WebGL2 cannot be created, or the context is lost and does not come back within `render.contextRestoreMs`, the same `Renderer` interface is filled by a Canvas2D backend. `?renderer=canvas` selects that backend directly. `?debug=fps` prints frames per second and average frame time. Integer art scale is unchanged; pinch, the triggers, and -/= step it by whole device pixels (`view.zoomMinScale` … `zoomMaxScale`).

**Input.** `src/engine/input.ts` is the only battle input path. Touch (the on-screen pad, taps, drag-to-pan, pinch), the keyboard, and a standard gamepad all emit the same actions. Pad arms still go through `controls.padCross`, so the iso cursor cannot disagree between devices. The battle runs as a scene (`src/battle/scene.ts`) on the existing scene contract: camera easing, actions, and taps.

**Phone-viewport profile** (390×844, DPR 3, SwiftShader — this machine has no physical GPU; details in [docs/research/2026-11-30-m2-renderer-profile.md](docs/research/2026-11-30-m2-renderer-profile.md)):

| | fps | avg frame |
|---|---:|---:|
| No extra CPU throttle | 60.4 | 16.6 ms |
| CPU 4× (Chrome's mid-tier slowdown, on SwiftShader) | 43.2 | 23.4 ms |
| CPU 6× (low-end slowdown, on SwiftShader) | 31.2 | 32.2 ms |

60 fps holds on the phone viewport. The 4× number is a floor: Chrome has no GPU-throttle CDP here, and SwiftShader plus a CPU slowdown is harsher than a mid-range phone GPU drawing ~1,900 triangles once. The Canvas2D fallback is the weak-GPU path.

**Tests.** Golden logs and sim parity are untouched. Playwright still runs at 390×844, DPR 3, touch, and now also plays a whole Ridge battle with only touch, only the keyboard, and only a simulated gamepad, and checks the canvas backend, the fps readout, and WebGL context loss/restore.

## v0.15.0 · 2026-11-30 · TypeScript foundation (slice M1)

The game plays the same as v0.14.2. Everything under it changed.

**Decision.** D-00241 (Cletus, 2026-11-30, after the [engine and language review](docs/research/2026-11-30-engine-language-review.md)): TypeScript with our own engine layer and a fully homemade WebGL2 renderer (no PixiJS); Electron for Steam; Steam and Steam Deck are the main desktop targets; consoles are a maybe, by a later port, against golden battle logs. It refines D-00030 in part.

**Code**
- All of `src/` is TypeScript with strict type checks. Shared types are in `src/types.ts`. The rules modules (config, maps, missions, game, ai, hero, party, quests) never touch the DOM: they save through `src/store.ts` (localStorage in the browser, memory in Node) and take randomness from `src/rng.ts`. A unit test enforces this.
- Engine and renderer contracts: `src/engine/loop.ts` (the frame loop the game now runs on), `src/engine/input.ts`, `src/engine/scene.ts`, and `src/render/Renderer.ts`. The v0.14 hand-drawn Canvas2D UI is ported as-is and sits behind the interface as the `canvas2d-legacy` backend. M2 replaces it.
- Build: Vite (`npm run build` → `dist/`, relative URLs for Pages). Art moved to `public/assets/`; the verse feel-test is now `public/verse-test/`. Bundles get content hashes, so the `?v=` cache-busting on imports is gone.
- `tools/sim.mjs` → `tools/sim.ts`, with the same knobs plus `SIM_JSON=1`. `tools/reach.mjs` → `tools/reach.ts`.

**Tests and CI**
- Golden battle logs (`tests/golden/`): 11 seeded battles (skirmishes, recruit missions, both finale variants, a defeat, brace intercepts) recorded from the pre-port JavaScript rules. The TypeScript rules replay every input exactly, and the AI re-records identical logs.
- Sim parity (`npm run sim:parity`): all 35 tuned cells at N 2000 match the pre-port JS sim. The largest difference is 0.05 points, which is only the 3-decimal rounding of the stored baseline. The limit is ±1.5 points.
- The Playwright suite moved into the repo (`tests/e2e/`) and runs against the production build on a 390x844, DPR 3, touch phone. All 9 scripts pass: smoke, battle, pad, confirm, breach, create, missions, campaign, tristan.
- GitHub Actions (`.github/workflows/ci.yml`) runs on every push and PR: typecheck, unit tests, golden logs, sim parity, build, and Playwright. On `main` it then deploys `dist/` to GitHub Pages. Pages is now built by Actions; it used to serve the repo root.

**Found while porting.** Since 42669cc (2026-11-11), the JS sim's imports carried `?v=` query strings. Node loaded a second copy of config, game and ai under them, so the sim's knobs (COMP, MISSED, HERO, BYSQUAD, and so on) changed a copy the rules never read. The v0.14.x sim numbers were therefore wrong: 15 of 35 cells printed outside 65–75%. The parity baseline uses the fixed JS sim, which matches the v0.13.0 sim on every cell. On those numbers, 5 cells are outside the 65–75% band: wren+yusuf in Templar in Need (34.6%), The Ridge (59.2%) and The Breach (26.0%), and two Chapel Ford squads (75.6%, 76.0%). This is a balance follow-up; the port does not change any tuning. Both baselines are in `tests/fixtures/`.
