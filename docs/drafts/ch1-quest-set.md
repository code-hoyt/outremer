# Chapter 1 quest set (DRAFT)

**Status: DRAFT, pending Cletus's review.** Not canon. None of these picks are decisions yet; they will be batch-logged only after he approves (D-00228). Drafted from [QUEST-GUIDE.md](../QUEST-GUIDE.md).

Already locked and not up for renaming here: the six side-mission titles and unlock waves (D-00222), Tusks in the Barley and its client "A Frustrated Farmer" (D-00225, D-00226), the missing-patrol plot and forgotten chapel (D-00211–D-00213), the good sword and covenant-fragment *kinds* (D-00216, D-00217), Chapter 1's only mythology hook (D-00221), and the name Vorgath (D-00227).

For each still-open item: a pick and one alternative. Exact numbers go in `src/config.js` later. **Vorgath's look and fight identity are a proposal only** (story-adjacent; his call).

## Missing-patrol quest name

- **Pick:** The Missing Patrol. Plain, readable at a glance, and it already matches how the docs describe the job.
- **Alt:** The Empty Camp. Same register, leans on what you find at leg 1.

## Chapel name

- **Pick:** The Chapel in the Brambles. A forgotten wayside place, named like Wolves on the Mill Road; no saint or founding event.
- **Alt:** The Wayside Chapel. Even plainer, if "brambles" feels like one detail too many.

## Chapel sword (D-00217)

No lore tie, no mythology mechanic. Relative to starting gear, not a mid-chapter shop ceiling.

- **Pick:** Tempered Sword. About one clear tier above the starting sword (enough to feel like a find). No trade-off: just a good sword, as Cletus asked.
- **Alt:** Heavy Broadsword. The same ATK bump, but two-handed (no shield). A minor weight trade-off, still a solid upgrade.

## Covenant fragment (D-00216, D-00221)

Must not hint at an earlier crossing, name later figures, spell out covenant terms, or lock the eighth-day founding. It should give the Ifriti weight and show this world's own deep history.

- **Pick:** A broken stone tablet with a few lines of older script; the survivor has chalked a short reading beside it. Wording: "We, the Ifriti, keep the first covenant with the same God, in the old form, at the living waters." Reveals only that the Ifriti exist and keep an older covenant with the same God. No terms, no crossings, no betrayal.
- **Alt:** A faded plaster fragment still on the chapel wall, untranslated except for a short spoken gloss from the survivor. Wording: "The first covenant is kept at the living waters, with the one God, in the old form." Same limit on what it reveals, but it does not name the Ifriti yet.

## Side missions (one-line objective, map, reward)

Unlock waves stay as locked. Clients are plain descriptors.

1. **Wolves on the Mill Road** (first on the board; town; basic beast fight)
   - **Pick:** Defeat the wolves. Map: a dirt mill road at the treeline. Reward: a little coin and a wolf-pelt cloak (a bit of defense, a bit less move). Client: A Worried Miller.
   - **Alt:** Same fight and map; reward is only coin, no gear, so the first writ stays a clean tutorial payday.

2. **Tusks in the Barley** (after the first story battle; marked-beast hunt)
   - **Pick:** Defeat the marked boar (not the whole field of pests). Map: torn-up barley fields at a village edge. Reward: a little coin and a boar-hide buckler (defense for a slight move penalty). Client: A Frustrated Farmer (locked).
   - **Alt:** Same objective and map; reward is a tusk charm (a small ATK bump, no defense), still a trade-off rather than a second "good sword."

3. **Tithe Thieves** (after the first story battle; abbey; straight fight, no flee-off-the-edge rule)
   - **Pick:** Defeat the thieves. Map: an abbey tithe barn and yard. Reward: recovered tithe coin and a light mailed cap (head defense, a touch less aim). Client: An Abbey Steward.
   - **Alt:** Same fight and map; reward is the recovered tithe coin only, and the gear wait for the follow-up.

4. **The Castellan's Toll** (when the missing-patrol quest opens; rival company at a ford)
   - **Pick:** Defeat the rival company. Map: a river ford on a toll road. Reward: the castellan's purse and a discarded kite shield (solid defense, heavy enough to cost a little move). Client: The Castellan.
   - **Alt:** Same fight and map; reward is coin plus a captured banner-charm (a small leadership-style perk with no extra defense), if a second heavy shield feels like too much armor in one chapter.

5. **Lost Sheep** (when the missing-patrol quest opens; reach points)
   - **Pick:** Reach the marked points (the scattered sheep) before ending the fight; foes are a nuisance, not the goal. Map: a hillside pasture with a few rocky rises. Reward: modest coin and a shepherd's charm (a little resistance, no power). Client: A Shepherd.
   - **Alt:** Same reach-points objective; map is a low stone fold and copse. Reward is modest coin only.

6. **What the Thieves Left Behind** (follow-up; unlocks when Tithe Thieves is cleared)
   - **Pick:** Defeat the bandits at their camp, reached from the sealed letter. Map: a hidden camp in the woods. Reward: a better purse and a stolen mail shirt (a clear defense bump, a little less move). Client: none new; the letter is the hook, still an Abbey Steward job.
   - **Alt:** Same camp fight; the letter also points to a locked chest in the camp, and the mail shirt is in the chest so the follow-up feels like a find, not just a harder rematch.

## Boar (Tusks in the Barley)

A huge wild boar, a mundane beast (D-00223). Tougher than the mill-road wolves. No uncanny or demonic traits.

- **Pick:** One marked boar, high HP, slower than a wolf. A tusk charge that knocks a unit back, and a short frenzy (faster, hits harder) once wounded. No adds.
- **Alt:** Slightly less HP; a gore that can hit two adjacent units, and once bloodied it plants its feet (harder to shove, higher defense). Still no adds.

## Vorgath look and fight (proposal only — Cletus's call)

Story-adjacent. Name and role are locked (D-00227): first true Demon, serves Sulthrane, Act 1 finale at the holy stronghold. Look and fight should be distinct from Sulthrane (no broken crown, torn veil, or counterfeit gold) and from later Demons, and a clear step up from the opening Fiend. Exact stats stay open.

- **Pick, look:** An iron-and-ash war-captain: horned helm, siege spear or a broken standard, still reading at normal unit height. A lieutenant of Sulthrane, not a smaller copy of the last boss.
- **Alt, look:** A gaunt desecrator in scorched vestments, carrying a cracked bell or a mock-censer: blasphemy more than siege.
- **Pick, fight:** Siege pressure. A slam that knocks units, plus one wave of lesser spawn, then a straight fight. No puzzle gimmick.
- **Alt, fight:** He marks one unit and hunts them, bracing until that brace is broken. Fewer adds, more of a duel.

## How to review

Approve, swap to an alternative, or mark a change. Approved items can be batch-logged; anything still in doubt stays open and is not built as final.
