# Outremer — Roadmap

## Goal
Outremer should one day be a **full, commercial-quality game that Cletus releases**.

Today's builds are **prototypes**. Each one exists to answer design questions, not to become the shipped game, so prototype code can be rough. The questions matter more than the code, and the code may be rewritten later (see Stage 3).

Design pillars and the current rules live in [DESIGN.md](DESIGN.md). The Stage 2 prototype as built is in [archive/DESIGN-prototype.md](archive/DESIGN-prototype.md).
Open design decisions live in [TASKS.md](TASKS.md). Build work lives on the [GitHub issues](https://github.com/code-hoyt/outremer/issues?q=is%3Aissue+label%3Abuild), tracked on the [Outremer Project board](https://github.com/users/code-hoyt/projects/1).

---

## Stage 1 — Combat prototype ✅ (closed into Stage 4)
**Purpose:** prove that one battle feels good on a phone.

**Questions it answers**
- Do FFTA2-style controls (cursor, command menu, A/B, context-aware d-pad) work well with thumbs?
- Does it matter how each class (and later race) moves: move range, jump, terrain?
- Do facing, flanking and height make *where you stand* the interesting decision?
- Do the turn order and the cost of Wait create real choices?

**Scope**
- *In:* a couple of hand-made maps, a small squad on each side, basic attack, the combat formula, enemy AI, the phone UI, tuning in config.
- *Out:* story, meta-progression, real art and sound, saving, menus outside battle.

**Done so far**
- [x] FFTA2-style controls: tile cursor, Move / Action / Wait menu, A confirm / B back, undo move, attack prediction + confirm, explicit facing step, tap shortcuts
- [x] Context-aware d-pad: ▲▼ in menus, a ▲▶▼◀ cross on the map and at turn end (v0.7, replacing the diagonal quadrants; ▲ = up-right), dimmed when there's nothing to steer
- [x] Facing (front/side/back) and flanking bonuses, shown in the prediction
- [x] Height: damage, hit and archer range
- [x] CT turn order with a turn-order strip; Wait costs less CT
- [x] Distinct movement per class: MOV, JUMP, terrain costs
- [x] 3v3 slice (Knight / Sergeant / Archer vs Swordsman / Skirmisher / Bowman) with a scoring AI, live on GitHub Pages, plus a Playwright phone test
- [x] **2 abilities per class** (v0.4): Shield Bash / Shield Wall, Brace / Hook, Pinning / Plunging Shot, Feint / Vault Strike. No cooldowns since v0.13: each costs only a built-in drawback (Pin plants you, Vault can't move after, Wall slows, Plunge exposes). Enemies use them too, and the AI-vs-AI sim is in `tools/sim.ts`. See [DESIGN.md → Abilities](archive/DESIGN-prototype.md#abilities-v04--two-per-class-all-about-position). *Still to do: a playtest of whether positioning stays interesting, and better AI use of Bash/Hook/Pin/Feint.*
- [x] **Second map: The Breach** (v0.5). A ruined keep: height-3 curtain wall with a rubble breach, a sunken flagstone courtyard and a stair tower up to height 4. JUMP decides who can use the walls. Pick it on the title or Victory/Defeat screen, or with `?map=breach` / `?map=2`. Sim: Ridge 0.37, Breach 0.57 Templar wins. See [DESIGN.md → Maps](archive/DESIGN-prototype.md#maps-v05).

**Left in this stage** *(proposals, to be confirmed by Cletus)*
- **Research (shelved for later):** [Why players just attack (and how to fix it)](research/abilities-vs-attack.md). It covers what makes players pick abilities over Attack in other tactics games and gives 5 proposals: frontal riposte, an "attack-plus" retune, map edges and an objective, visible enemy intent, and an Action-menu forecast plus action tally. None of them are built yet. We'll come back to them after playtesting the two maps.
- **Balance pass** from playtests: win rate (sim now 0.37 vs 0.46 before abilities), fight length, whether every class pulls its weight, and AI use of the setup abilities
- **Playtest both maps:** do class movement, facing/flanking, height and abilities hold up on The Breach as well as The Ridge?

**Done when:** a fight is **fun to replay with the same squad**. Cletus wants to play the same battle again and tries different positioning each time.

**Status:** closed by the Stage 2 playtests. The ability fixes Cletus chose (research fix 1, forecast + tally, and fix 4, deadly edges / non-kill goals) moved into the slice ([SLICE-PLAN.md](SLICE-PLAN.md) M9). Fixes 2, 3 and 5 were rejected.

---

## Stage 2 — Core loop prototype ✅ DONE
**Purpose:** prove that making a hero and growing a party around them is fun. Baldur's Gate 1/2 structure (create one main character, set companions join), FFTA-style tactics combat, no D&D rules. See [DESIGN.md → Main character & party](DESIGN.md#main-character--party-baldurs-gate-style-structure). **Superseded 2026-11-23:** set companions were a Stage 2 idea; the real game recruits FFTA2-style ([DESIGN.md](DESIGN.md) Recruiting). This stage is kept as history.

**Loop:** create hero → fight → a set companion joins → next fight.

**Questions it answers**
- Is BG-style creation (rolled stats you can redistribute, class, portrait; fixed background) fun on a phone, and does it make each hero feel different?
- Do rolled stats matter in a fight without overshadowing class movement and positioning?
- Do set companions, with their own class and a few lines of story, make the party feel like *people* rather than units?
- Do trade-off upgrades between battles create real decisions? What carries over (HP, wounds, loot)?

**Scope**
- *In:* a creation screen (one of the [mockups](mockups/) picked by Cletus); 2–3 set companions with names, a fixed class and a short join scene; **3–4 linked battles**, each followed by a companion joining or a simple between-battle screen; tuning in `CONFIG.creation`.
- *Out:* real story, final portraits/art, dialogue trees, a long campaign, platform decisions.

**Progress**
- [x] **Hero creation (v0.6):** mockup B wizard: Portrait → Class → Stats (BG roll, pool, Store/Recall) → Name; all six stats wired (Aim → hit/crit, Resolve → resist); the hero replaces the same-class Templar and is saved on the device.
- [x] **Missions & recruitment (v0.8):** FFTA2-style **mission board** after the title. Three recruit missions with vague titles: *A Templar in Need* (Brother Renaud), *Smoke at the Well* (Yusuf ibn Qasim), *Thief in the Baggage Train* (Wren, on a new map, The Baggage Train). Plus The Ridge / The Breach as skirmishes. The companion-to-be fights beside you as an AI ally who must survive (v0.9: shown by name and portrait from the brief on); win and they offer to join: **Accept / Decline** (the mission stays done either way). The party (hero + up to 2 companions, extras rest in camp) is saved on the device; companions show their portrait in the info panel and turn strip, and each has a simple pro/con trait. See [DESIGN.md → Missions & recruitment](archive/DESIGN-prototype.md#missions--recruitment-v08-revised-v09).
- [x] Set companions (3) with a join scene
- [x] **Easier battles (v0.9):** global difficulty knobs in `CONFIG.difficulty` (raiders ×0.85 HP/ATK + a per-battle trim; raiders mostly ignore the ally you're saving). Basic-attack sim: 41% → 72% wins on average, ally-fell losses ≤ 6%. **Squad of 3 decided** (Mass Effect feel). See [DESIGN.md → Difficulty](archive/DESIGN-prototype.md#difficulty-v09-retuned-v010).
- [x] **Allies in character, softer height, reachable maps (v0.10, from Cletus's v0.9 playtest):** recruit-mission allies get **AI personalities** instead of all hiding. Renaud is aggressive and charges in, Yusuf is wary (fights, falls back on the squad), Wren is evasive (a thief). Renaud now attacks ~0.5×/turn instead of ~0.05. **Height is softer and capped:** +5%/level melee, +3% ranged shooting down, −5% below, ×0.85–1.1, ±2% hit; archers +1 range per 3 levels. **Map rule:** every tile reachable at MOV 2 / JUMP 2 (and JUMP 1), checked by `tools/reach.ts` in the tests. **The Breach got stairs**, so Knights can contest the wall. The AI approaches by walking distance. Difficulty retuned: basic-attack sim mean 73%, worst ally-fell 7%. See [DESIGN.md → Missions & recruitment](archive/DESIGN-prototype.md#missions--recruitment-v08-revised-v09), [Maps](DESIGN.md#map-rule-everywhere-is-reachable-v010), [Difficulty](archive/DESIGN-prototype.md#difficulty-v09-retuned-v010).
- [x] **Linked battles: Option B mini-campaign (v0.11).** Cletus picked Option B of the [pitch](archive/campaign-pitch.md). The three recruit missions are open in any order. Each won mission leaves a **clue**, and the briefs change with the clues you hold. After **2** wins the finale unlocks: **The Chapel Ford** (new map), where the Red Captain holds a stolen reliquary. Beginning it closes the third mission, so that companion is *missed*. Fielded companions pay off (Renaud shakes the Captain, Yusuf sees his intent map-wide, Wren marks the reliquary and finds stepping stones). Missed ones cost something modest (+1 Captain ATK, an extra bow, a raider through the side door). Felling the Captain wins. Then an **ending** (a mystery, with a hint if Wren is there) → a local **Chronicle** of runs → **Roll a new hero** / Back to board. Defeat offers Retry / Back to board. Skirmishes stay on the board. Every sim battle, every squad, and every finale squad lands at 65–74% wins. See [DESIGN.md → Campaign](archive/DESIGN-prototype.md#campaign-v011-open-board-finale-after-2).
- [x] **What carries over (v0.11, default chosen by the dev; revisit):** the party and story flags only (joined / declined / missed, win order). Full HP every battle, no wounds, no loot.
- [x] **Board fixes from Cletus's v0.11 playtest (v0.12):** scrolling the board can't start a mission (a tap is a release without dragging), and every battle start asks **"Begin mission?"** Yes / No. It works with tap, pad A/B and Enter/Escape, so it carries over to a controller. The finale's confirm repeats the "third mission closes" warning.
- [x] **No ability cooldowns (v0.13, Cletus):** abilities are usable every turn and cost only a drawback built into them. Magic + MP parked for later. See [DESIGN.md → Abilities](archive/DESIGN-prototype.md#abilities-v04--two-per-class-all-about-position).
- [x] **Playtest the full run** (Cletus, 2026-11-02): he played **2 full runs on different classes**: "Feels pretty good and different on a different class."

**Done when:** **two different heroes play noticeably differently**, the companions are remembered by name, and at the end Cletus **wants to roll a new hero**.

**Status: ✅ done (2026-11-02).** The whole loop exists end to end, and Cletus played two runs on different classes and said it feels good and different.

---

## Stage 3 — Decide the real game ✅ DONE
**Purpose:** use what Stages 1–2 taught us to commit to what the actual game is. **Nothing here gets locked earlier.**

**Decisions made here**
- **Scope:** campaign length; run-based vs story-based (or a hybrid)
- **Platform(s):** phone, PC, Switch, …
- **Engine/tech:** grow this codebase, or rebuild in an engine
- **Story and setting:** the Crusades and the Templars as the base, with room for mythology (relics, legends, the uncanny)
- Rough budget/timeline, and what "commercial quality" means for this game

**Done when:** a short written game brief (scope, platform, tech, story premise) is agreed and the vertical slice is planned against it.

**Status: ✅ done (2026-11-02).** Cletus decided all 12 topics: [stage3-decisions.md](archive/stage3-decisions.md). The one-page brief is [GAME-BRIEF.md](GAME-BRIEF.md), and the slice is planned in [SLICE-PLAN.md](SLICE-PLAN.md). The story premise is left to a dedicated story session (a Stage 4 item, before Ch.1 content).

---

## Stage 4 — Vertical slice ← **NEXT**
**Purpose:** one polished chapter, built the way the full game will be built.

**Plan:** [SLICE-PLAN.md](SLICE-PLAN.md): 12 milestones in build order, each with a done-when, plus the big unknowns (stat rescale to 1–100 / level 50, building the world map (M7; structure locked as D-00210), the mission tree format, the TypeScript + renderer migration (M1 done in v0.15.0; M2 builds our own WebGL2 renderer, D-00241), the art pipeline, the audio trial).

**Scope**
- *In:* a polished **Chapter 1 (~2 hours)**: ~~hero creation (final UI, 8–12 portraits)~~ (**Superseded 2026-11-23:** no hero creation; you play as Tristan, D-00202), a small Option A world map with a town and travel (fixed nodes, built so Option B layers on from Chapter 2, D-00210), a Ch.1 mission tree (castle prologue, the rescue fight where Dismas's company becomes the clan (D-00214), branching side missions, one 2-node multi-part mission tracing a missing Eighth Day patrol that unlocks a hidden forgotten chapel (rare trade-off gear and a mythology clue; D-00211, D-00212, D-00213), a finale), leveling, stat gear + one rare ability-teaching piece, ~~one class-branch pick~~ (cut: no class branches, D-00152), a borrowed skill set if it fits, wounds, forecast + tally, one deadly-edge or non-kill map, a real mythology hook, in-engine story scenes, final art (2D sprites on iso tiles, FF-based, FFTA2-style portraits; by Guilhem · Illuminator), sound and music (Tancred trial), saves, touch + controller + keyboard, onboarding without tutorial popups. Built in TypeScript + ~~a renderer~~ **Superseded 2026-11-30 (D-00241):** our own engine and WebGL2 renderer, for phone (Capacitor) and Steam (~~Tauri/Electron~~ **Superseded 2026-11-30 (D-00241):** Electron; Steam Deck too).
- *Out:* the remaining content.

**Done when:** the chapter is good enough to show people (playtesters, potential partners or publishers) as "this is the game," and building more of it is mostly content work.

---

## Stage 5 — Production
**Purpose:** build the rest of the game, then polish, test, and release.

**Done when:** it ships.

---

## Working rules
- **Every feature serves the current stage's "Done when."** Anything else goes to the Parking lot.
- **Design pillars** (full text in [DESIGN.md](DESIGN.md#design-pillars-from-cletus)):
  - Customization, and every playthrough feels different.
  - Trade-off upgrades over pure power.
- **Phone-first playtesting** through GitHub Pages: every change goes live at https://code-hoyt.github.io/outremer/ so Cletus can play it on his phone.
- **Tuning lives in [`src/config.ts`](../src/config.ts)**, so balance changes don't require code changes.
- **Map rule (Cletus, v0.10):** every tile on every map is reachable by a MOV 2 / JUMP 2 unit (we also hold JUMP 1). `npm run reach` (and CI) must pass before a map ships ([DESIGN.md → Maps](DESIGN.md#map-rule-everywhere-is-reachable-v010)).
- **Allies stay in character:** a companion flees or hides only if that's their story or the battle's design ([DESIGN.md → Missions & recruitment](DESIGN.md#allies-in-character)).
- Record locked decisions in [DESIGN.md](DESIGN.md) as they happen, and open design questions in [TASKS.md](TASKS.md).

---

## Parking lot
Build-adjacent ideas that come up outside the current stage. Open **design** questions live in [TASKS.md](TASKS.md). Add freely; review at each stage boundary.
- ~~Mythology layer~~ → decided: central from the start (Stage 3 #10); story decisions are in [STORY.md](STORY.md)
- ~~Permadeath vs wounds~~ → decided: wounds; the hero falling = battle lost (Stage 3 #5)
- ~~Reactions~~ → decided 2026-11-18: 1 reaction + 1 passive per unit ([DESIGN.md](DESIGN.md) kit template). Zones of control are still open as a design question in [TASKS.md](TASKS.md) (Brace is the prototype's only auto-resolved zone).
- ~~Possible winged race / no race movement modifiers~~ → decided: races have a movement quirk ([DESIGN.md](DESIGN.md) Q13, 2026-11-11). Peri wing hop (and later glide and flight) and Hoopoe-kin flutter-hop are in [WORLD.md](WORLD.md).
- ~~How you win decides recruitment~~ → moved to [TASKS.md](TASKS.md) Parking lot (open design question).
- ~~Re-recruiting a declined companion later?~~ → moved to [TASKS.md](TASKS.md) Parking lot.
- ~~Magic & MP later~~ → moved to [TASKS.md](TASKS.md) Parking lot.
- Procedural maps, random events, relic drafts for run variety
- Shields blocking some front damage, to make flanking even more decisive
- Terrain beyond movement: cover, defensive high ground, water/marsh (the prototype already has shallows and stairs; see [archive/DESIGN-prototype.md](archive/DESIGN-prototype.md#maps-v05))
- A unit placement phase before battle (FFTA2-style)
- L/R next/previous unit buttons
- Whether the end-of-turn facing step is worth keeping
- Switch port: a stretch at most (Stage 3 #8)
- Publishers: decide after the slice (Stage 3 #12)
