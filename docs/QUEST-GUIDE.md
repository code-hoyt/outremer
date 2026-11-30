# Quest guide

Short working rules for drafting a chapter's quest set. Locked facts live in [DECISIONS.md](DECISIONS.md). This guide does not lock names or designs; Cletus reviews each set before anything is built or logged. American spelling everywhere (D-00209).

Research that informed the Chapter 1 type and pacing rules: [research/2026-11-24-ffta-quest-catalog.md](research/2026-11-24-ffta-quest-catalog.md). Nothing in a research report is itself a lock.

## Workflow and approval (D-00228)

An agent drafts each chapter's full quest set from this guide, as one review file. Cletus reviews that set before any of it is built, and before the picks are batch-logged as decisions.

He keeps the calls on story beats, main characters, and reveals. Quest names, everyday writs, maps, modest rewards, and similar design fill can be drafted with this guidance. If an item is story-adjacent (a boss look, a fight identity, a line that might spend a reveal), flag it as a proposal for his call.

Do not log draft picks as decisions until he approves. If he rejects or changes items, revise those and resubmit; do not treat a draft file as canon.

## Naming

Titles should be plain and readable at a glance, in the register of **Tusks in the Barley**, **Wolves on the Mill Road**, **Lost Sheep**, and **Tithe Thieves**. A short everyday phrase, or a clear job plus a place, is enough. Avoid riddles, invented proper nouns that have to be explained, and titles that sound like lore reveals.

Story quests can sit a little more formally (**Saint-Caller Calling for Aid**), but they should still say what the job is.

## Client labels

Use a plain descriptor when a proper noun could confuse players. Cletus locked **A Frustrated Farmer** on Tusks in the Barley because a village name like "Casal Imbert" could read as a person (D-00226). Prefer **A Shepherd**, **The Castellan**, **An Abbey Steward**, and the like, unless a name is already locked and clearly a person or institution.

## Mission types by chapter

- **Chapter 1:** everyday writ-board jobs (road-clearing, a marked-beast hunt, stolen goods, a rival company, reach-points). Exactly one follow-up, counted within the six (D-00219, D-00222). **No escorts, no dispatch, no expiry** (D-00220, D-00222). No side-character join missions (D-00198). Win conditions stay simple: defeat foes, defeat a mark, or reach points.
- **Chapter 2 on:** escorts, dispatch, and expiring writs start here. Add one new win rule at a time. How writs expire (timer, story beats, or flagging) is still open. A finale may close marked time-sensitive branches from Chapter 2 (D-00196); companions are never closed off.

## Writ-board unlock pacing

Post jobs on the Eighth Day writ-board (D-00215) and unlock a few at a time, the way FFTA2's opening area (Targ Wood) works (D-00218). The board opens with a single job and fills up as the story advances; do not dump a chapter's full list on day one.

Chapter 1's waves are already locked (D-00222, D-00240): one opening writ (Wolves on the Mill Road); two after Wolves is cleared (Tusks in the Barley and Tithe Thieves); two when the missing-patrol quest opens; the one follow-up when its parent job is cleared, even if that is before the patrol wave.

Story and key chain links stay unmissable. In Chapter 1, every side writ is unmissable, including the follow-up.

## Reward pacing

Winning a battle rewards coin and AP, at least for now (D-00229). There is no bits-and-bobs, materials, or loot economy. Do not pay writs in ordinary gear, crafting scraps, or trade-off loot variants.

Unique authored items can still be quest rewards when they fit the quest. The Chapter 1 example is the chapel Tempered Sword: one tier above starting gear, no trade-off, teaches nothing (D-00217, D-00232). These are rare and intentional, not a regular payout. Skill-teaching gear is not a Chapter 1 reward (D-00231).

Shops sell simple gear tiers that players churn through, FFTA2-style, with no weapon-customization rows (D-00233). Skills are learned by spending AP in a per-unit, per-class tree (D-00230, D-00235, D-00236); AP from battle goes to the class fought as (D-00237). Tree shape is locked; AP costs per skill stay open. Exact coin and AP numbers belong in `src/config.ts` later; drafts may use relative language ("a modest purse").

## Lore limits

Mythology is rare. Do not sprinkle covenant language, angelic signs, or later-story names across everyday writs. A marked beast in Chapter 1 stays a mundane beast (D-00223).

Chapter 1's only mythology hook is the chapel's fragment of the Ifriti's older covenant (D-00216, D-00221). A player who skips the 2-node quest may finish the chapter with no mythology, and that is acceptable. There is no second hook at the chapter's end, including the finale.

Never spend reveals. The chapel fragment must not hint at an earlier crossing (that would spend "others crossed before Tristan" too early). It also must not lock covenant terms, the Order's eighth-day founding event, or later names (Vaskar, Simeon, Guérin, Sulthrane). Its job is this world's own deep history, and to give the Ifriti weight before the player meets one.

Writ and board in-world names stay open until locked (D-00215).

## Quest index (source of truth)

The quest catalog is [`src/quests.ts`](../src/quests.ts). That file is the source of truth for approved and drafted quests. The searchable Quest Index Page is generated from it, and is a view of the file, not a second list. The live prototype still reads [`src/missions.ts`](../src/missions.ts) and does not import this catalog yet.

### How to add a quest

1. Draft the chapter's full set in `docs/drafts/`, following this guide (D-00228).
2. Wait for Cletus to review and approve the set. Do not add unapproved picks to the catalog, and do not treat a draft file as canon.
3. After approval, add one entry per quest to `src/quests.ts`. Use `status: "approved"`. Include `id`, `name`, `chapter`, `type`, `client`, `objective`, `unlock`, `rewards`, `status`, `decisions`, and `notes`. Add `map` or `follows` when they are known.
4. Leave exact coin and AP amounts as `"TBD"` until they are set in `src/config.ts`. Do not invent numbers. Unique authored items (like the Tempered Sword) go in `rewards.items`.
5. Batch-log the approved picks in [DECISIONS.md](DECISIONS.md) in the same pass as other locked answers for that set.
6. Refresh the Quest Index Page from the updated file.

When a quest is implemented in the game, set `status: "built"`. Import from this module rather than forking a second list.
