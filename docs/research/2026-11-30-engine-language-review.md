# Engine and language review (before M1)

*Research report, 2026-11-30. Page: [Outremer engine and language review](https://cursor.com/canvas/store-77423492-0240-4ade-b23c-c31d2a9643f0/b3735269-ff84-4d99-ac5a-c64dc27ceda5). Status: ~~pending review~~ **Reviewed 2026-11-30, applied as D-00241:** Cletus chose TypeScript with our own engine layer and a fully homemade WebGL2 renderer (not PixiJS), Electron for Steam, Steam and Steam Deck as the main desktop targets, consoles a maybe by a later port. D-00030 is refined in part; D-00029 stands. See [README.md](README.md) and [DECISIONS.md → D-00241](../DECISIONS.md#d-00241--typescript-with-our-own-engine-and-webgl2-renderer-electron-for-steam). Where this report says PixiJS, read our own WebGL2 renderer.*

Cletus asked, before M1 (TypeScript foundation) starts, whether TypeScript is really the best choice, whether a different language would help, and whether we should build more of the engine ourselves. His constraints: he will not use any engine's editor or GUI (except tools we make), almost all code is written by the AI assistant through the shell, git and headless tests, and anything designed mainly for a human clicking in an editor is of little interest. The slice is built the way the full game will be built, so production grows out of this choice.

## Bottom line

- **Recommendation: TypeScript, with our own engine layer and PixiJS as the first drawing backend.** D-00030 should stand, with three amendments (below). This keeps the balance sim, the phone-browser playtests and the Playwright suite, and it is the stack the assistant builds in most reliably. "Make everything ourselves" is met by owning the engine layer (loop, scenes, iso camera and depth sort, input, UI, story-scene runner, save system, data formats) behind our own interfaces, with PixiJS only drawing sprites. Swapping PixiJS for a homemade WebGL2 renderer later is a contained job, not a rewrite.
- **Runner-up: C++ (C++20) with SDL3, our own engine, compiled to WebAssembly for the browser.** It is the strongest fully homemade stack that also has a real console path (SDL3's free NDA console ports). It wins if consoles become a near-term must. The cost is a full rewrite of the rules, sim and tests, slower iteration, and memory-safety risk.
- **Consoles:** no web wrapper (Capacitor, Electron, Tauri) runs on Switch, PlayStation or Xbox. Every console needs platform-holder approval, an NDA and dev kits, whatever the engine. A TypeScript game reaches consoles only by a port: precedents are Vampire Survivors (Phaser/JavaScript, rebuilt in Unity for console and mobile) and CrossCode (HTML5/JavaScript, converted to Haxe and compiled to C++ for Switch and PS4). Switch 2 development access is currently closed to new requests. Our mitigation: keep the rules engine-agnostic and deterministic, and record golden battle logs a future port must reproduce.

## How options were scored

Each criterion is 1 (poor) to 5 (strong) for Outremer specifically. Weighted total out of 100 uses: AI buildability ×2, phone-browser playtesting ×2, native mobile and Steam ×1.5, console path ×1, performance ×1, homemade fit and ownership ×1, migration cost ×1.5 (5 = cheapest), risk ×1 (5 = lowest risk). Sensitivity: with the console weight tripled, C++/SDL3 (75) edges ahead of TypeScript + PixiJS (73) and MonoGame (73).

| Option | AI build | Phone web | Native + Steam | Console | Perf | Homemade | Migration | Risk | Total |
|---|---|---|---|---|---|---|---|---|---|
| TypeScript + PixiJS (current plan; recommended form) | 5 | 5 | 4 | 1 | 4 | 3 | 5 | 4 | 83 |
| TypeScript + our own WebGL2 renderer | 5 | 5 | 4 | 1 | 4 | 5 | 4 | 3 | 82 |
| TypeScript + Phaser 4 | 5 | 5 | 4 | 1 | 4 | 2 | 3 | 4 | 75 |
| C++ + SDL3 (or raylib), own engine (runner-up) | 4 | 4 | 4 | 4 | 5 | 5 | 1 | 3 | 74 |
| C# + MonoGame / FNA (or raylib-cs) | 4 | 2 | 5 | 4 | 5 | 4 | 2 | 4 | 72 |
| Defold (Lua) | 2 | 5 | 5 | 4 | 5 | 2 | 1 | 3 | 67 |
| Rust, own engine (macroquad / wgpu) | 3 | 4 | 3 | 2 | 5 | 5 | 1 | 3 | 64 |
| Odin or Zig + raylib / SDL3 | 2 | 4 | 4 | 2 | 5 | 5 | 1 | 2 | 61 |
| Haxe + Heaps | 2 | 4 | 3 | 4 | 4 | 4 | 2 | 2 | 61 |
| Godot 4, driven code-only | 3 | 2 | 5 | 4 | 4 | 2 | 1 | 3 | 58 |
| Rust + Bevy | 3 | 3 | 4 | 2 | 5 | 3 | 1 | 2 | 57 |
| LÖVE (Lua) | 3 | 2 | 3 | 3 | 4 | 4 | 1 | 3 | 55 |
| Unity | 2 | 2 | 5 | 5 | 4 | 1 | 1 | 3 | 55 |

Scores are judgment calls grounded in the sources below, not measurements. Performance assumes a 2D iso sprite game with about 12 units, a few hundred tiles and UI on a mid-range phone; every option here can hit 60 fps for that load if built sensibly, so the spread is small.

## What we have today (migration baseline)

- About 3,600 lines of plain JavaScript in `src/` (rules in `game.js`, `ai.js`, `config.js`, `maps.js`, `missions.js`, `hero.js`, `party.js`, `quests.js`; rendering and input mostly in `main.js`), ES modules, no build step, deployed to GitHub Pages.
- `tools/sim.mjs` imports the rules modules directly and runs AI-vs-AI battles in Node; 300 battles take under a second on the box. The 65–75% gate depends on it.
- Playwright scripts drive the game at the iPhone 13 profile (390x844, touch) through `window.__outremer`. They currently live outside the repo in `/workspace/outremer-test`, which M1 should fix.
- The rules modules already have no rendering in them (`game.js`: "No rendering here."), which is what makes every TypeScript option cheap and every other language expensive.

## Per-option notes

### TypeScript + PixiJS (current plan), done as our own engine
- AI buildability: the best of any option. TypeScript became the most-used language on GitHub in August 2025, and GitHub ties the rise to AI-assisted coding because types catch generated mistakes ([Octoverse 2025](https://github.blog/news-insights/octoverse/octoverse-a-new-developer-joins-github-every-second-as-ai-leads-typescript-to-1/)). Everything is text, runs headless in Node, and is testable with Playwright.
- Phone web: native territory. PixiJS v8 supports WebGL and WebGPU; a typical sprite-and-text app measured about 166 KB gzipped ([bundle size comparison](https://www.indiecore.net/blog/phaser-tree-shaking-vs-pixijs-bundle-size/), [PixiJS v8 launch](https://pixijs.com/blog/pixi-v8-launches), [v8.23.0 release](https://github.com/pixijs/pixijs/releases/tag/v8.23.0)).
- Native: Capacitor wraps the same build for iOS (WKWebView) and Android (Chrome WebView); watch iOS memory pressure and WebGL context loss ([Capacitor games guide](https://capacitorjs.com/docs/v7/guides/games)). For Steam, Electron with steamworks.js gives achievements and the overlay and ships a Linux x64 build for Steam Deck ([steamworks.js](https://github.com/ceifa/steamworks.js/)). Tauri on Linux uses WebKitGTK, which one developer measured at 10–20 fps on Steam Deck versus 120 fps in Electron ([report](https://www.reddit.com/r/IndieDev/comments/1uztqcu/swapped_out_tauri_for_electron_to_get_decent/), [Tauri Linux graphics notes](https://v2.tauri.app/develop/debug/linux-graphics/)). So: Electron, not Tauri.
- Console: none directly; see the console section.
- Homemade fit: medium as PixiJS-only, high if we own the engine layer and keep PixiJS behind our own `Renderer` interface. PixiJS is MIT.
- Migration: the cheapest. Rename, add types, add a build step; the sim keeps running in Node through `tsx` or a compiled build.
- Risks: browser and WebView quirks (iOS Safari memory, context loss), Electron app size (around 100 MB+), and the console gap.

### TypeScript + our own WebGL2 renderer (fully homemade)
- Same language benefits as above. A 2D iso sprite renderer is a modest job: a texture atlas loader, a batched sprite shader, depth sorting, a camera, bitmap-font text, and context-loss recovery.
- What we give up versus PixiJS: years of mobile-GPU and Safari bug fixes, text rendering, filters, and resolution handling. Those are exactly the things that cost time on phones.
- Verdict: a great second step, not the first. Building our engine layer on a renderer interface makes this a later swap if PixiJS ever gets in the way.

### TypeScript + Phaser 4
- Phaser 4.0.0 shipped on April 10, 2026 with bundled TypeScript types ([changelog](https://github.com/phaserjs/phaser/blob/HEAD/changelog/v4/4.0/CHANGELOG-v4.0.0.md)). Strong for AI, web and Capacitor.
- It is a full framework that wants to own scenes, the loop and input, which is the opposite of "make everything ourselves" and means more restructuring than PixiJS. Vampire Survivors was Phaser and had to be rebuilt for consoles ([Xbox Wire](https://news.xbox.com/en-us/2023/04/13/vampire-survivors-dlc-2-launch/)).

### C++ (C++20) + SDL3 or raylib, own engine (runner-up)
- AI buildability: good. C++ has huge training data; builds and tests run headless with CMake. More time goes to build systems, memory bugs and Emscripten flags than in TypeScript.
- Phone web: Emscripten builds of SDL3 or raylib run well in mobile browsers; expect about 1–3 MB of WASM before assets. raylib 5.5 supports web and Android, and it is zlib-licensed ([raylib 5.5](https://github.com/raysan5/raylib/releases/tag/5.5), [license](https://www.raylib.com/license.html)).
- Native and Steam: first-class native builds; Steamworks is a C++ SDK; Steam Deck and controllers are SDL's home turf.
- Console: the best homemade path. SDL3 has Switch, Switch 2, PS4 and PS5 ports in NDA repositories, free to licensed developers, and Xbox support is public but needs the licensed GDKX ([SDL3 Switch](https://wiki.libsdl.org/SDL3/README-switch), [PS5](https://wiki.libsdl.org/SDL3/README-ps5), [GDK](https://wiki.libsdl.org/SDL3/README-gdk)). LÖVE games such as Balatro reached consoles through SDL-based ports ([nxnative entry](https://nxnative.dev/games/balatro)).
- Migration: a full rewrite of the rules, the sim (rewritten as a native CLI) and the tests (Playwright still works on the WASM build, but state hooks have to be re-exposed).
- Risks: slower iteration, crashes and undefined behavior, and more for the assistant to get wrong without a type checker as forgiving as TypeScript's.

### C# + MonoGame / FNA (or raylib-cs)
- AI buildability: good (C# is large in training data; code-only; `dotnet` CLI runs headless).
- Native, Steam and consoles: excellent. MonoGame supports PS4, PS5, Xbox, Switch and Switch 2 through private repos that open once the platform holder approves you ([console access](https://docs.monogame.net/articles/console_access.html), [platforms](https://docs.monogame.net/articles/getting_started/platforms.html)). Consoles use NativeAOT, so no runtime reflection ([preparing for consoles](https://docs.monogame.net/articles/getting_started/preparing_for_consoles.html)).
- Phone web: the weak spot. There is no official browser target; FNA-on-WASM and KNI exist as community paths with build friction ([FNA WASM sample](https://github.com/redmike/fna.wasm.sample), [Celeste WASM write-up](https://velzie.rip/blog/celeste-wasm)). That breaks our phone-browser playtest loop.
- Migration: full rewrite into C#.

### Defold (Lua)
- Free, tiny web builds, strong mobile, and official Switch and PS4/PS5 support for approved developers through a console-enabled `bob.jar` ([Switch](https://defold.com/de/manuals/nintendo-switch/), [PlayStation](https://defold.com/manuals/sony-playstation/), [bob](https://defold.com/manuals/bob/)).
- It is editor-centric: collections and game objects are protobuf text files meant to be edited in the editor; a code-only workflow means generating them with tools ([forum](https://forum.defold.com/t/whats-the-text-format-used-to-serialize-collections/72707)). The license is Apache-derived and source-available ([Defold License](https://defold.com/license/)).
- Full rewrite into Lua. Fails Cletus's "not designed mainly for a human editor" test.

### Rust, own engine (macroquad, miniquad or wgpu)
- macroquad builds small WASM (about 0.5–0.6 MB for a small game) and supports Android and iOS ([macroquad](https://github.com/not-fl3/macroquad/), [web build guide](https://mq.agical.se/release-web.html)).
- Rust is a strong language for correctness, but AI agents spend more turns fighting the borrow checker, and the game ecosystem churns.
- Consoles: possible only privately; there is no public, approved Rust console toolchain, and vendors typically require their own toolchains ([Bevy console issue](https://github.com/bevyengine/bevy/issues/8161)).
- Full rewrite.

### Odin or Zig + raylib / SDL3
- Both fit "make everything ourselves" and compile to WASM. Neither is 1.0: Zig's current stable is 0.17.1 with breaking changes expected ([Zig 0.17.1](https://ziglang.org/news/0.17.1-released/)); Odin is heading to a release candidate around the end of 2026 ([Odin 1.0 announcement discussion](https://lobste.rs/s/5rvgim/odin_1_0_announcement)).
- Training data is thin, so the assistant would be slower and less reliable here than in C++. Consoles would go through SDL3 like C++, but with more glue. Full rewrite.

### Haxe + Heaps
- The one stack with a proven web-and-console story from a single codebase: Haxe compiles to JavaScript for the browser and, through HashLink/C, to Switch, PS4 and Xbox for Shiro Games' Northgard ([Shiro stack](https://heaps.io/documentation/fullstack.html), [Haxe blog](https://haxe.org/blog/shirogames-stack/)). CrossCode's console port went JavaScript → Haxe → C++ ([Radical Fish](https://www.radicalfishgames.com/?p=6946), [Siliconera](https://www.siliconera.com/crosscode-interview-radical-fish-games-on-console-ports-and-whats-next/)).
- Niche: small community and thin training data, so the assistant would be noticeably less reliable. Mobile tooling is less documented. Full rewrite (although Haxe's syntax is close to TypeScript).

### Godot 4, driven code-only
- Can be driven from the shell: scenes are text `.tscn` files, scripts are text, and `godot --headless --export-release` builds without the editor ([command line docs](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html)). In practice the engine expects scenes and resources authored in the editor, and generated `.tscn` files are fragile.
- AI agents often write Godot 3 GDScript by mistake because older tutorials dominate training data ([analysis](https://renderedverdict.com/posts/why-most-ai-coding-assistants-fail-gdscript-correction-tests-and-one-that-does-n), [another](https://nebelwolfi.xyz/blog/2026-03-17-when-the-training-data-isn-t-there-engineering-an-llm-pipeline-for-gdscript/)).
- Web: the engine WASM is about 38–39 MB uncompressed (about 7–10 MB compressed) before game data, single-threaded export recommended for iOS Safari ([web export docs](https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html), [size write-up](https://obstudio.org/blog/godot-web-export-size/)). C# projects still cannot export to the web in Godot 4 ([issue #70796](https://github.com/godotengine/godot/issues/70796)).
- Consoles: through W4 Consoles (Switch, PS5, Xbox Series; $800 per platform per year on the Starter tier for companies under $300K) or porting houses ([W4 Consoles](https://www.w4games.com/w4consoles), [Godot and consoles](https://godotengine.org/article/godot-consoles-all-you-need-know/)).
- The original rejection reason still holds: the JavaScript sim would have to be ported to GDScript.

### Rust + Bevy
- Code-first ECS with good WASM support, but Bevy is still pre-1.0 with breaking releases every few months (0.17 in September 2025, 0.18 in January 2026) ([Bevy 0.17](https://bevy.org/news/bevy-0-17/), [Bevy 0.18](https://bevy.org/news/bevy-0-18/)). Fast-moving APIs are where AI agents hallucinate most.
- No public console support ([issue #8161](https://github.com/bevyengine/bevy/issues/8161)). Full rewrite.

### LÖVE (Lua)
- Lovely code-only framework (zlib license), but web export is unofficial: love.js for LÖVE 11.5 and an experimental builder for the unreleased LÖVE 12 ([love.js](https://github.com/Davidobot/love.js/), [LÖVE 12](https://www.love2d.org/wiki/12.0)). That weakens phone-browser playtests.
- Balatro proves consoles are reachable through porting partners with custom runtimes ([r/gamedev thread](https://www.reddit.com/r/gamedev/comments/1hjrv37/how_were_games_like_balatro_released_on_so_many/)). Full rewrite.

### Unity (for completeness)
- The strongest console story of all, and the runtime fee is canceled; Personal is free under $200K revenue and funding ([pricing](https://unity.com/products/pricing-updates), [runtime fee canceled](https://unity.com/blog/unity-is-canceling-the-runtime-fee)).
- It is built around the editor: scenes and prefabs are editor-authored YAML, and even batchmode builds need license activation ([command-line builds](https://docs.unity.com/en-us/engine/6000.0/manual/building-and-publishing/build-command-line), [license CLI](https://docs.unity.com/en-us/engine/6000.6/manual/get-started/install-and-upgrade/licenses-and-activation/managing-your-unity-license)). Web builds work on mobile but low-RAM iPhones struggle with larger builds ([browser compatibility](https://docs.unity.com/en-us/engine/6000.0/manual/platform-specific/webgl/intro/browsercompatibility)). Lowest homemade fit, full rewrite.

## The console question, honestly

1. **Nobody downloads console support.** Every console engine port (Unity, Godot via W4, MonoGame, Defold, SDL3) is gated behind platform-holder approval and an NDA ([Godot on consoles](https://godotengine.org/article/godot-consoles-all-you-need-know/), [MonoGame console access](https://docs.monogame.net/articles/console_access.html)). Native Switch work also needs a dev kit, available after approval ([Nintendo developer FAQ](https://developer.nintendo.com/faq)). Nintendo is not accepting new Switch 2 development requests right now ([Switch 2 page](https://developer.nintendo.com/home/developing-for-switch2)).
2. **Web wrappers do not run on consoles.** Capacitor, Electron and Tauri all depend on a browser engine the consoles do not offer to games. A browser-tech game reaches consoles by being ported: Vampire Survivors rebuilt its Phaser game in Unity for Xbox, mobile and later Switch and PlayStation ([Windows Central](https://www.windowscentral.com/gaming/vampire-survivors-was-rebuilt-just-to-run-well-on-xbox-consoles), [wiki](https://vampire.survivors.wiki/w/Updates/Version_1.6:_New_engine_%26_Local_co-op)); CrossCode converted its JavaScript to Haxe and compiled to C++ for Switch and PS4.
3. **Most small studios use porting partners anyway**, whatever the engine, because console certification and platform features are a job of their own (same Godot article).
4. **So the honest trade:** choosing C++, C#, Haxe or Godot today buys an easier console port later, at the cost of the phone-browser loop, the sim and the assistant's best language now. Consoles are a long-term wish and Switch was already deferred (D-00029). The rules layer is about 1,500 lines of engine-agnostic logic plus data; porting that later, against golden logs, is a bounded job.
5. **How we keep the door open:** deterministic, seeded rules with no DOM access; all content as JSON data; golden battle logs (seed + inputs + expected outcome) that any future port must reproduce; no reliance on browser-only APIs inside the rules.

## Recommendation and what M1 looks like

**Keep TypeScript (D-00030 stands), amended:**
1. Steam wrapper: Electron, not Tauri (Steam Deck WebKitGTK performance).
2. Architecture: our own engine layer (`src/engine`: loop, scenes, iso camera and depth sort, input, UI, story-scene runner, saves) talking to a small `Renderer` interface; PixiJS is the first implementation (`src/render-pixi`). A homemade WebGL2 renderer can replace it later without touching rules or engine code.
3. Console path: no engine change for consoles now; keep rules deterministic and portable, and record golden battle logs so a future port (in-house to C++/SDL3, or by a porting partner) has an exact spec.

**M1 under this recommendation** (same scope and done-when as the slice plan, plus three small items):
- Add `package.json`, strict `tsconfig`, Vite for the browser build, `tsx` for Node scripts, Vitest for unit tests.
- Port the rules modules (`game`, `ai`, `config`, `maps`, `missions`, `hero`, `party`, `quests`) to `src/rules/*.ts` with no DOM imports; port `tools/sim.mjs` to `tools/sim.ts`.
- Move the Playwright suite into the repo (`tests/`) at the iPhone 13 profile (390x844, touch), and run it against the built output.
- GitHub Actions: typecheck, unit tests, sim parity gate (±1.5 points per cell against v0.13 numbers), Playwright, then deploy the built site to Pages.
- New: record golden battle logs for a fixed set of seeds and maps, and test that the TypeScript rules reproduce them exactly.
- New: stub the `src/engine` and `Renderer` interfaces so M2 builds into them; `main.js` stays the v0.14 renderer until M2.
- Done when: typecheck clean, sim within ±1.5 points per cell, golden logs match, all Playwright tests pass on the TypeScript build, Pages deploys from CI.

**Runner-up (if consoles become a near-term priority): C++20 + SDL3, own engine.** M1 would become a rewrite: CMake project, the rules in C++ with a native sim CLI matched against JavaScript golden logs, an Emscripten build deployed to Pages, and Playwright re-pointed at the WASM build. Expect several times the effort of the TypeScript M1.

## One-line verdicts

- TypeScript + PixiJS: recommended, as our own engine with PixiJS behind an interface.
- TypeScript + own WebGL2 renderer: a good later swap, not worth the phone-GPU risk at M2.
- Phaser 4: good, but owns too much of the structure for "make it ourselves".
- C++ + SDL3: runner-up; the best homemade console path, at the cost of a full rewrite.
- C# + MonoGame/FNA: best turnkey code-first console path, but no solid browser target for phone playtests.
- Defold: great platforms, but editor-centric files and a Lua rewrite.
- Rust own engine: strong tech, slower for the assistant, no public console path.
- Odin / Zig: pre-1.0 and thin training data; fun, not wise for production.
- Haxe + Heaps: the dark horse for web plus consoles, held back by a tiny ecosystem.
- Godot 4 code-only: viable headless, but heavy web builds, version-confused AI output, and the sim would be lost.
- Rust + Bevy: API churn and no consoles.
- LÖVE: charming, but the web export is unofficial.
- Unity: best consoles, worst fit for a code-only, assistant-built workflow.
