# Outremer docs

Index of the design and research docs. Locked rules live in the living files below. `docs/archive/` is for things we don't need to move forward, kept so we can look back.

## Living
- [DECISIONS.md](DECISIONS.md) — the decision log: every locked decision as a numbered entry (D-00001…), grouped by topic, with what replaced what.
- [GAME-BRIEF.md](GAME-BRIEF.md) — one-page brief, as of Stage 3, with later locks noted there.
- [DESIGN.md](DESIGN.md) — locked system decisions (pillars, kit template, races, combat rules, art scale).
- [TASKS.md](TASKS.md) — open design questions (Now / Next / Waiting / Parking lot).
- [QUEST-GUIDE.md](QUEST-GUIDE.md) — working rules for drafting a chapter's quest set; Cletus reviews the set before it is built (D-00228). The catalog itself, the source of truth for the Quest Index, lives in [`src/quests.ts`](../src/quests.ts).
- [ROADMAP.md](ROADMAP.md) — stages, done-when, and the parking lot for build ideas.
- [SLICE-PLAN.md](SLICE-PLAN.md) — Stage 4 vertical-slice milestones.
- [WORLD.md](WORLD.md) — lore: races, places, culture, look notes.
- [CLASSES.md](CLASSES.md) — class kits and the older class-list draft.
- [STORY.md](STORY.md) — story bible (locked beats and open story questions).
- [CHARACTERS.md](CHARACTERS.md) — character briefs for writing and art.

## Conventions
- **American spelling everywhere**: chat, docs and code (Cletus, 2026-11-19; D-00209).

## Future (not written yet)
- `ITEMS.md` (or `EQUIPMENT.md`) — item lists, once shops and gear tiers are designed. Gear stays simple tiers (D-00233); skill-teaching gear is a rare later-game treat (D-00231). Slot rules live in [DESIGN.md](DESIGN.md) (unit kit template).
- `BESTIARY.md` — enemy kits, once those are designed. The names (Imp, Fiend, Demon, and so on) already live in [DESIGN.md](DESIGN.md) (bestiary terms).

## Research only
Nothing in [research/](research/) is locked. Locked answers live in DESIGN.md and WORLD.md. Dated reports are indexed in [research/README.md](research/README.md).
- [research/2026-11-23-ffta-recruiting.md](research/2026-11-23-ffta-recruiting.md) — how FFTA and FFTA2 recruit clan members (basis for the 2026-11-23 Recruiting lock).
- [research/KIT-SYSTEMS.md](research/KIT-SYSTEMS.md) — FFTA/FFTA2 kit research. Section 6 is out of date; the template was locked in DESIGN.md on 2026-11-18.
- [research/RACES.md](research/RACES.md) — race shortlist for Q9. Locked race decisions are in WORLD.md and DESIGN.md.
- [research/abilities-vs-attack.md](research/abilities-vs-attack.md) — Stage 1 research on why players just attack. Stage 3 picked some of its fixes; see DESIGN.md.

## Historical
Style tests, Stage 2 mockups, and finished pitches. Nice to look back on, not the source of truth.
- [art-test/](art-test/) — style and sprite tests (not used by the game). See [art-test/README.md](art-test/README.md).
- [mockups/](mockups/) — character-creation and campaign-board mockups. See [mockups/README.md](mockups/README.md).
- [companions/](companions/) — Stage 2 companion concept portraits (the pitch names were later set aside).
- [archive/](archive/) — finished pitches and the prototype-as-built write-up:
  - [archive/DESIGN-prototype.md](archive/DESIGN-prototype.md) — Stage 2 prototype as built (campaign board, difficulty sims, two abilities per class, and so on).
  - [archive/campaign-pitch.md](archive/campaign-pitch.md) — Stage 2 mini-campaign pitch (Option B, built in v0.11).
  - [archive/companions-pitch.md](archive/companions-pitch.md) — Stage 2 companion concepts (set aside when the story started from scratch).
  - [archive/stage3-decisions.md](archive/stage3-decisions.md) — the 12 Stage 3 decisions (2026-11-02).
