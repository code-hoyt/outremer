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

Chapter 1's waves are already locked (D-00222): one opening writ; two after the first story battle; two when the missing-patrol quest opens; the one follow-up when its parent job is cleared, even if that is before the patrol wave.

Story and key chain links stay unmissable. In Chapter 1, every side writ is unmissable, including the follow-up.

## Reward pacing

Prefer trade-off upgrades over pure power. Ordinary loot should be variants and trade-off versions (a bit more defense for a bit less move, and so on). Shops remain the main source of teaching gear; a quest reward can be a modest variant, a little coin, or an occasional found piece, not a strict upgrade over everything in the chapter's shops.

The forgotten chapel is a special case (D-00217): a good sword, a solid upgrade with no lore tie and no mythology mechanic. A minor trade-off on that sword is optional, and should stay minor if used. Exact numbers belong in `src/config.js` later; drafts may use relative language ("one clear tier above the starting sword").

## Lore limits

Mythology is rare. Do not sprinkle covenant language, angelic signs, or later-story names across everyday writs. A marked beast in Chapter 1 stays a mundane beast (D-00223).

Chapter 1's only mythology hook is the chapel's fragment of the Ifriti's older covenant (D-00216, D-00221). A player who skips the 2-node quest may finish the chapter with no mythology, and that is acceptable. There is no second hook at the chapter's end, including the finale.

Never spend reveals. The chapel fragment must not hint at an earlier crossing (that would spend "others crossed before Tristan" too early). It also must not lock covenant terms, the Order's eighth-day founding event, or later names (Vaskar, Simeon, Guérin, Sulthrane). Its job is this world's own deep history, and to give the Ifriti weight before the player meets one.

Writ and board in-world names stay open until locked (D-00215).
