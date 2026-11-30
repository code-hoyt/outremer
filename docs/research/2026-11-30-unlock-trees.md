# Point-spend unlock trees (and hidden unlocks)

*Research report, 2026-11-30. Page: [Unlock trees for Outremer gear](https://cursor.com/canvas/store-77423492-0240-4ade-b23c-c31d2a9643f0/4b07c4b4-da02-411d-9df5-f0ca1867356d). Status: reviewed 2026-11-30; recommendation not adopted (D-00233, D-00230). Gear stays simple, with no Deep Rock-style tuning; customization lives in AP skill trees. Findings unchanged. See [README.md](README.md). Nothing here is locked for Outremer. This file does not change the 2026-11-24 quest catalog or any decision.*

Cletus asked, after playing Deep Rock Galactic, about live-service unlock trees you spend special points on, including systems that do not let you see what you are buying, and how a gear unlock tree might work in Outremer. This report covers how those systems work, what players actually say about them, the visible-versus-hidden question, and four concrete options for Outremer.

## Scope and method

Deep Rock Galactic mechanics come from the official wiki at deeprockgalactic.wiki.gg (weapon page for the Deepcore GK2, Weapon Overclocks, Matrix Core, The Forge, Promotion, and Performance Pass), checked on 2026-11-30. Player sentiment comes from fetched Reddit threads (via Arctic Shift) and one Steam Community thread. Hades Mirror of Night mechanics come from the fetched Fextralife and Neoseeker pages. Slay the Spire unlock math comes from the fetched GameSaveLab guide, checked there against STS 2.3.4 (18 November 2026). Comparison sentiment for Final Fantasy XII, Path of Exile, Monster Hunter, and Risk of Rain 2 comes from fetched Reddit threads.

I did not invent quotes. Every quotation below is copied from a page or JSON file I actually fetched. Dev remarks about Deep Rock's Update 19 modification system are quoted as they appear in a 2018 Reddit thread, where u/FlipFTW attributes them to Fran (design) and Amimoller (coder); I did not fetch the original official forum post. I did not find a usable GDC transcript for these systems, so none is cited. Some comparison games on the original brief (Darkest Dungeon town upgrades, XCOM Proving Grounds and Guerrilla Tactics School, Warframe and Destiny mastery, Grim Dawn devotion, Fell Seal, Battle Brothers) did not yield a solid fetched mechanics-plus-reception source in this pass; they are marked thin rather than filled in from memory.

American spelling is used in the report's own prose. Quoted British or wiki spellings (for example "greyed") are left as found.

## Verdict

Visible trees are the ones players praise when they want to plan a build. Hidden or blind unlocks feel exciting when the surprise is a bonus (a drop, a cosmetic, a weekly toy you did not pick). They feel frustrating when a slow, often weekly, random roll stands between the player and a specific gameplay piece they already know they want.

The cleanest Deep Rock contrast is inside one game. Weapon modifications are a visible five-tier tree: you see every option and cost, you spend credits plus minerals, you may buy every option, and you freely swap the one equipped choice per tier. Players welcomed that as customization rather than a grind. The Performance Pass cosmetic tree is also visible and plannable, and at least one Steam poster called it clearly better than weekly randomized cores for that reason. Overclocks, by contrast, are crafted from infused matrix cores whose contents are rolled when you collect the core. You can later preview the result at the Forge, but you do not choose which overclock you get. That system has defenders who treat it as a random toy box with no duplicates, and vocal critics who, after hundreds of hours, still cannot target a specific overclock. The strongest consistent complaint is not "I opened a box and was surprised." It is "I cannot ever point the system at the one upgrade I want, and the faucet is weekly."

For Outremer, that points away from a blind forge on teaching gear or class access, and toward a short, readable, phone-scale tree of trade-off choices on shop-sold teaching gear, paid with coin and the bits and bobs writs already pay, with free swaps after purchase and unique authored prizes (the chapel Tempered Sword) kept off the tree.

## Deep Rock Galactic

Deep Rock Galactic layers several unlock systems. They are easy to flatten into "the tree," but players react differently to each layer. The layers that matter for this report are weapon modifications, overclocks and the Forge, the Performance Pass and its scrip tree, promotions, and cosmetics.

### Weapon modifications: a visible tree with free swaps

On a typical weapon such as the Scout's Deepcore GK2, the official wiki says: "There are five tiers of modifications and each tier has two to three upgrades. Only one modification can be equipped per tier." Tiers open with class level (on the GK2, Tier 2 is marked 4, Tier 3 is 8, Tier 4 is 12, and Tier 5 is 16). Each upgrade has a listed credit cost plus a short mineral bill (for example a Tier 1 GK2 mod is 1,200 credits and 25 of one mineral; later tiers climb to 4,800 credits and mixed minerals). Buying a mod spends those materials. There are no refunds. Mastery paintjobs arrive at three modifications, seven modifications, and all thirteen on the GK2.

The important design choice, stated by the developers when Update 19 replaced the older upgrade system, is that purchase and loadout are separate. In the official sneak-peek thread, u/FlipFTW quoted Fran (design dev): "Once that you purchase a mod, you can freely change the equipped mods," and "You can buy all of them and then equip one per row to customize your build." The same thread, answering a new player years later, still describes that rule in plain language. u/TriggerHappyBro wrote: "You can buy all the upgrades on a tier and freely switch between any upgrade you've purchased. No refunds, though."

Reception of this layer is strongly positive, especially at the moment it was announced. The sneak-peek post itself sits at 252 upvotes. u/canada432 (39 upvotes) wrote: "Now this I like. Customization, not just a grind to unlock everything." That line is the best short statement of why a visible, swappable tree works: the spend unlocks options, and the player keeps authoring the loadout.

A secondary, milder complaint in the same thread is about readability of the numbers, not about hiding the options. u/FlipFTW (19) wanted "a consistent format," because mixing "+2 damage," "+15% more damage," and vague phrases like "increased accuracy" made comparisons harder. For Outremer, that is an argument for writing trade-offs in the same units on a given tier.

### Overclocks and the Forge: a blind-ish roll, then a visible craft

Overclocks unlock after the first Promotion. The official Weapon Overclocks page describes them as "a special endgame modification that can be equipped to further increase the capabilities of a weapon," and notes that many "adding entirely new mechanics, or drastically changing the weapons stats." To equip one, at least one modification must already be purchased in each of that weapon's tiers. There are three types:

- Clean (green triangle): "a boost with no explicit penalty, and are essentially an extra modification tier."
- Balanced (yellow hexagon): "a larger boost, usually alongside an equal penalty."
- Unstable (red square): "the largest boosts, often with heavy penalties. These are typically the most transformative Overclocks."

You do not buy an overclock off a visible list. You obtain an Overclock Infused Matrix Core, then spend credits and minerals at the Forge to craft whatever is inside that core. The official Matrix Core page is explicit about when the mystery is resolved: "The contents of an Infused Matrix Core is randomly determined when the player collects it." After that, "the player can preview and craft the contents at the Forge." So the Forge itself is not a complete blind box at the moment of spending minerals; the blindness sits one step earlier, when the core is awarded.

How much agency you have depends on the source:

- Forge Mastery and the Core Infuser (after a successful Machine Event, spending a Blank Matrix Core) "will allow the player to select the class the contents will be for, but not the contents themselves."
- "Assignments and promotions randomize both the contents and the class it will be for."
- "Players will never be given an Infused Core they already own or have already crafted."

Typical sources, once promotions have opened the endgame, include the Weekly Core Hunt, stage 2 of the weekly Deep Dive and Elite Deep Dive (overclock cores; stage 3 is cosmetic cores; stage 1 is blank cores), subsequent promotions, special assignments such as Breach The Core, Forge Mastery (an infused core every five crafts, alternating overclock and cosmetic), and Machine Event infusers. The official wiki currently lists 160 available weapon overclocks.

This is the system Cletus is pointing at when he says some games do not let you see what you are buying. You can see the Forge queue once a core has dropped. You cannot see, or choose, which overclock that core will be at the moment the weekly assignment or Deep Dive pays you.

### Promotions, blanks, and cosmetics

A class stops gaining XP at level 25 and can then take a Promotion Assignment. "Once it is completed, that class can pay a fee to be promoted, resetting it to 1. Previously unlocked items and upgrades are not reset." The first account-wide promotion unlocks Machine Events, the Forge, Breach The Core, and the Weekly Core Hunt. The first promotion of a given class also unlocks Deep Dives and an extra perk slot for that class. Later promotions of any class pay a blank core, an overclock-infused core, and a cosmetic-infused core, plus an honor badge. Promotion is prestige, not a respec of the modification tree.

Matrix Core cosmetics (paintjobs, victory moves, headwear, beards, and so on) use the same infused-core pipeline as overclocks. The official page counts 348 cosmetics from cosmetic cores. These are the main reason some player "overclock counts" balloon: a 2022 post (quoted below) added 84 cosmetic cores per class to 148 weapon overclocks and arrived at 484 "overclocks." The official weapon-overclock count has also moved since 2022 (the wiki now lists 160). The poster's arithmetic is his own; the sentiment does not depend on the exact total.

### The Performance Pass and the scrip tree: a visible cosmetic tree

The Performance Pass is a seasonal, visible rank track. Players "can then increase their rank to gain rewards. Upon increasing their rank in a given seasons Progression Track players will either receive a cosmetic item, 1-3 scrip, or some amount of currency (such as crafting minerals or credits). Players have completed a progression Track once they reach rank 100." Performance Points advance that track. Scrip is the currency for the separate cosmetic tree.

The official wiki describes that tree in language that is almost a design brief for "let the player see what they are buying":

> The cosmetic tree offers some flexibility in how the player prioritizes their rewards. Scrip can be used to purchase items on the cosmetic tree. Scrip may only be used in the season in which it was earned. […] The path of unlocked items is marked in yellow liners/borders, while items that can be unlocked with the next Scrip have a shining outline. Inaccessible items are greyed out. Each node (including the connection points) requires 1 [scrip] to unlock.

Season totals are designed so that earnable scrip roughly matches the number of nodes (the wiki gives exact per-season figures, for example Season 5 requiring 90 scrip and listing sources that total 90). This is a planned, visible spend. It is not the overclock forge.

### What players love and hate

The modification tree and the scrip tree are widely liked for planning and customization. The overclock faucet is the flashpoint, and the sentiment is mixed rather than a single pile-on.

The most upvoted "how do you feel about the overclock system?" thread in the fetched set is [u/trashwithnanes, 131 upvotes, December 2021](https://www.reddit.com/r/DeepRockGalactic/comments/ruencc/how_do_you_guys_feel_about_the_overclock_system/). The original post is moderate in tone and still lands the core complaint:

> I kinda feel like its a bit too random. I have like 200+ hours in the game and i have yet to unlock more than one plasma rifle overclock for the scout. […] It just feels a little "too" rng considering there are so many and they will just add more.

The top replies split in a useful way. u/Asian_Jake_Paul1 (93) accepted the studio's likely goal and still wanted a targeted spend:

> I imagine it's set up the way it is to encourage you to try out other classes and weapons. At the same time, I think there should be a way to guarantee you get a specific overclock or Overclocks for a specific weapon. Maybe you have to spend a large number of crafting materials and credits to just unlock an Overclock.

u/WanderingFlumph (83) liked the no-duplicate rule: "Because there are no duplicates your odds of getting a perticular overclock starts low but gets higher every time you don't get it." At about 350 hours they already had most overclocks. u/NameLess_YT (28) had them all at around 500 hours, and argued that "if they made it so you could blitz through them, people would get bored and leave."

A later, more hostile post, [u/Crack_Dangus, "The Overclock System is Bad," score 0, 2022](https://www.reddit.com/r/DeepRockGalactic/comments/vzvxdx/the_overclock_system_is_bad/), is not community consensus (the post itself did not score well), but it states the chase-frustration clearly, from a 500-hour regular who still lacked wanted items:

> This plays like a free-to-play game that would have lootbox microtransaction garbage in it.

And: "You have very little control over what Overclocks you receive." Defenders in that thread, led by u/Derpykat5 (33), argued that the poster had turned a random distribution into a grind for one name:

> 90% of the problems people have with the overclock system comes from them wanting one specific overclock, and then turning what is meant to be a random distribution of things to play with into a grind for that *one* thing you need […] Stop thinking about it as a grind. […] It's meant to be a random distribution of things to play with.

That is a real and coherent defense. It is also a warning for Outremer: if the tree is how a player gets a specific teaching weapon or a class-defining kit, they will not accept "stop thinking about it as a grind." If the roll is a bonus mutation on top of a kit they already have, the same players may enjoy the surprise.

The Steam thread [Great matrix core system as always](https://steamcommunity.com/app/548430/discussions/1/3205995441640585639/) (Dr. Albert Meоwsker, 20 November 2021) draws the visible-versus-hidden contrast in one paragraph, including the cosmetic tree:

> Even the cosmetic tree is much better, at least there you can see what you're getting and can plan ahead what you'll get next. And that's for a currency that is not tied to weekly challenges, you can earn it freely. So I don't understand why something that is available only once a week has any random factor in it at all.

The same poster called "The random factor […] beyond dumb," after a stretch of cores that missed a wanted Hurricane overclock. That is one voice, not a review score, but it is the exact comparison Cletus is asking about, from a player who has used both the visible scrip tree and the randomized cores.

A smaller, more hopeful note comes from [u/Suikanen on blank cores after Update 26](https://www.reddit.com/r/DeepRockGalactic/comments/e0fxw5/blank_matrix_cores_from_forge_mastery/) (29 upvotes). Letting the infuser present a class choice "always carries with it a sense of excitement for a potentially useful reward." Partial agency made the mystery feel like a hunt instead of a dump. Even then, "getting only three cores a week is a bit of a buzzkill," and players still asked for a cancel-if-the-three-options-are-bad rule. Excitement and frustration can live in the same system; the weekly cap and the inability to name the reward are what tip it.

## Visible trees in other games

### Final Fantasy X's Sphere Grid

The Sphere Grid is a large, visible board. Characters start on recommended paths, spend spheres to move and activate nodes, and can later branch or (on the Expert Grid) start with more freedom. I did not get a clean dedicated mechanics page past a Cloudflare wall on Fandom, so this paragraph stays high-level and leans on player comparison rather than a wiki paraphrase.

In a [Final Fantasy thread comparing the Sphere Grid to XII's original License Board](https://www.reddit.com/r/FinalFantasy/comments/s1g22g/people_give_too_much_crap_on_ff12s_og_license/) (39 upvotes), the defense of X is that the visible recommended paths do most of the work of keeping people distinct until the late game. u/LagomorphicEntity (15) wrote that X "gives you the option to split off of people's predefined paths to customize your character which, yes, if taken to an extreme, makes everyone borderline identical. But you have to go out of your way to do that and the point where it becomes practical isn't until endgame superbosses." u/Spell-of-Destruction (17), who hated XII's original board, made the same point from the other direction: "for most the entire main story my characters had roles (OG grid) which made party composition more entertaining for me."

The lesson is not "big visible boards are always good." It is that a visible tree can guide without removing choice, and that guidance is what keeps a party from collapsing into identical kits.

### Final Fantasy XII's License Board

The original License Board is a shared, visible grid. Characters spend LP to buy licenses for equipment and abilities. Because the board is shared, every character can, given enough LP, buy nearly everything. The Zodiac Age job system later split that into specialized boards (with a Classic Mode mod on the Steam version for people who want the old board back).

Reception is polarized, and in the fetched threads the "I hated the original board" side is no longer a fringe. In [Anyone else like the original shared license board?](https://www.reddit.com/r/FinalFantasyXII/comments/1g4t1gr/anyone_else_like_the_original_shared_license_board/) (76 upvotes), the original poster liked the freedom to put anyone in any role. Replies pushed back. u/BlackMageIsBestMage wrote that "letting everyone become generalists by end game really neutered buildability. […] Izjs/za letting you specialize in a class sure makes things easier, but it's also makes it far more interesting." In the comparison thread above, u/Spell-of-Destruction was blunt: "I hated the OG License Board. HATED IT. By the end of the game I only ever used 3 characters, all of whom were the same." A minority still prefers the long shared grind; one [Unpopular Opinion](https://www.reddit.com/r/FinalFantasyXII/comments/i06rbs/unpopular_opinion_full_license_boards_job_system/) poster (9 upvotes) enjoyed filling the original board and found Zodiac's finished boards unrewarding once licenses ran out.

The design warning for Outremer is direct: a visible tree that eventually sells every node to every unit will flatten the party, even if the spend itself feels satisfying. Specialization, or at least loadout exclusivity (one choice equipped per tier), has to do some of the work the board will not.

### Path of Exile's passive tree

Path of Exile's passive tree is the extreme visible board: huge, fully shown, and the fantasy of the game for a lot of players. The hate that showed up in the fetched threads is not "I cannot see the nodes." It is the cost of changing your mind, especially after a patch, and the intimidation of a tree that large.

A December 2024 post, [GGG, We Need a Better Way to Handle Respeccing After Patches](https://www.reddit.com/r/pathofexile/comments/1hcb7fa/ggg_we_need_a_better_way_to_handle_respeccing/) (427 upvotes), described "staring at a bricked build, unsure how to proceed without a massive investment of regrets, currency, or time—sometimes all three." Even a much smaller, older new-player thread, [As a new player, where do I even start](https://www.reddit.com/r/pathofexile/comments/eb09si/as_a_new_player_where_do_i_even_start_with/) (score 4), put the fear in one sentence: "the PoE passive tree feels very limiting. I always feel like if I take one or two wrong passives (or noob trap passives) my character could be ruined."

A thousand-node tree is also a poor phone fit. Outremer should not copy the scale. If it copies anything from PoE, it is the honesty of a visible graph, plus a cheaper or free way to re-equip after the player has already paid to unlock a node.

### Hades: Mirror of Night

The Mirror of Night is a compact, fully visible between-run talent board. Fextralife (page last edited 26 June 2026) describes "various passive bonuses that are available for players to unlock permanently," paid with Darkness, with later rows unlocked in batches by spending Chthonic Keys. "Unlike Boons and other randomized features of the player's runs, passive bonuses brought about through the Mirror of Night will persist cross all of the player's runs." Each talent has an alternate version. "You cannot use both a Talent and its alternate version." Ranks on the two sides progress independently. Neoseeker adds the swap rule in one line: "You can swap between active abilities anytime by pressing the button to the left of the ability's name. For instance, only one of Shadow Presence or Fiery Presence can be active at any given time." After the first four free talents, later batches cost 5, then 10, 20, and 30 keys; "A total of 65 keys will unlock all upgrades."

This is structurally close to Deep Rock's modification rows: a visible list, mutually exclusive A/B choices, spend to unlock, swap freely afterward. The spend is a persistent currency (Darkness, plus keys to open later rows), not a random box. I did not fetch a large "players hate the Mirror" thread; the system is generally treated as the respectable, plannable half of Hades, sitting beside the randomized boons that provide per-run variety. I also did not get a solid fetched source on "unknown" keepsakes as a hidden spend, so I am not treating Hades keepsakes as a hidden shop in this report.

### Monster Hunter: a visible tree that hides the far end

Monster Hunter shows a weapon tree, but historically hides late branches or the materials for them until you have a reason to see them (often, until you have fought the monster). That is partial visibility, not a point-spend mystery box. Players who already know they want a specific end-of-branch weapon find the fog annoying. In [Nearly Perfect New Weapon Crafting System... Nearly](https://www.reddit.com/r/MonsterHunter/comments/72rf9b/nearly_perfect_new_weapon_crafting_system_nearly/) (score 8), the original poster wrote: "You should be able to preview the END of the weapon tree branches before you can logically make your base weapon commitment. No one likes to guess-and-test which weapon comes from each base weapon." They expected optimized players to keep using wikis. A World-era reply, u/GattelGun (43), softened the lock-in: "You can revert a weapon upgrade and get all the materials back, so this won't be a problem." In an earlier thread, [Weapon Level Up System Thoughts](https://www.reddit.com/r/MonsterHunter/comments/4ts4dg/weapon_level_up_system_thoughts/) (score 3), the poster disliked having to level a weapon "in order to even view what sort of 'upgrade' paths are available."

The pattern: hiding the far end is tolerated when the reason is spoiler control (unannounced monsters), and much easier to live with when revert refunds the materials. It is a poor fit for everyday teaching gear whose whole point is that the shop is readable.

### Other visible systems (thin in this pass)

I did not get a fetched mechanics-plus-reception package I trust for Darkest Dungeon's Hamlet upgrades, XCOM's Proving Grounds or Guerrilla Tactics School, Warframe or Destiny mastery and seasonal artifact boards, Grim Dawn's devotion constellations, or Fell Seal's job boards. Broadly, those are visible spends (town currencies, soldier training slots, mastery ranks, constellation points). I am not going to invent player quotes for them. If we need them later, they can be a short follow-up. Nothing I skipped here contradicts the visible-versus-hidden verdict above.

## Hidden, blind, or only partly visible unlocks

### Slay the Spire: hidden bundles, paid with run score

Slay the Spire does not sell a visible card from a tree. Each character has a progress bar filled by end-of-run score. GameSaveLab, checked against version 2.3.4 (18 November 2026), describes five bundles of three cards or relics per character, costing 300, 750, 1,000, 1,500, and 2,000 score (5,550 in all). "The bar can only fill once per run," so a character needs at least five runs. "A locked card or relic does not appear in card rewards, shops, chests or events until its bundle is unlocked." The bundles themselves are fixed and now widely listed in guides, but the in-game unlock is a score gate, not a shop where you pick the next card.

I did not find, in this pass, a strong fetched comment whose point was "I hate that I cannot see the bundle before it unlocks." Players who already use guides can see the list; players who do not are surprised when a new card appears in the reward pool. That is closer to a metaprogression faucet than to Deep Rock's weekly named-item lottery. I am not going to invent a hatred that I did not fetch. The mechanical lesson still stands: hiding the next three cards is tolerable because a run is short, the locked cards were never the only way to play the character, and nothing as large as a class is gated on a random bundle.

### Risk of Rain 2: visible challenges, mixed fun

Risk of Rain 2's unlocks are mostly a visible challenge list in the logbook, not a hidden shop. The complaint in the small fetched thread [Complaint about unlock challenges](https://www.reddit.com/r/ror2/comments/1m9jvck/complaint_about_unlock_challenges/) (score 4) is about tedium, not opacity: "some of the unlock challenges are more than a little annoying. It's not even that they're hard per se, just tedious (mostly)." The poster liked "the fun ones that take like maybe 5 minutes tops and just require a moderate amount of skill" and disliked challenges that need "a hyper specific build or a crazy amount of time." Sample size is small. The lesson is modest: a visible unlock can still feel bad if the task is a chore.

### Dark Souls and Elden Ring

The "?" on an unidentified item, or a required material you have not found yet, is not a point-spend unlock tree. Those games hide information as part of world discovery, not as a shop SKU. I am not treating them as a model for an Outremer gear tree. If Outremer wants discovery, unique authored pieces (the chapel sword) and world clues already do that job.

### Battle Brothers, gacha, and other mystery boxes

I did not get a fetched Battle Brothers thread that maps cleanly onto a point-spend tree (events and shop restocks are a different shape). Gacha and cosmetic mystery boxes sit in the same family as Deep Rock's randomized cores, with the added sting of real-money purchase. I am not going to pad this section with unfetched review quotes. The already-fetched Deep Rock and Steam voices are enough: randomness on a bonus cosmetic can be a treat; randomness on a wanted gameplay unlock, especially when the currency is rare and time-gated, reads as a loot box even when no one is spending cash.

## Cross-cutting questions

### When does mystery feel exciting, and when is it frustrating?

Excitement shows up when the player is opening a bonus, not unlocking a plan. u/Suikanen found Update 26's class-choice infuser exciting because a blank core "always carries with it a sense of excitement for a potentially useful reward." u/Derpykat5's defense of overclocks only works if you treat each weekly core as "A, B, and C and trying them out," not as a failed attempt to roll Supercooling Chamber. Frustration shows up when the player already has a name in mind, the faucet is slow, and there is no way to point the spend at that name. That is the Steam poster's "you can see what you're getting" praise for the scrip tree, and the 200-hour scout who still has one plasma-rifle overclock. Mystery as a drop is a gift. Mystery as the only road to a planned kit is a gate.

### Currency-gated versus material-gated

Deep Rock modifications and overclock crafts are both hybrid: credits plus minerals. The Performance Pass tree is a pure seasonal currency (scrip). Hades is Darkness, with keys to open later rows. Path of Exile is passive points as you level, with a separate refund currency. Slay the Spire is run score. Material gates (minerals, monster parts, Outremer's bits and bobs) create a reason to take particular jobs, and they create per-playthrough variety if different writs pay different scraps. They become hostile when the recipe is opaque or when a rare drop is the only way to start a class, two patterns the earlier reception pass already flagged. Currency gates are cleaner to read and easier on a phone, but they do less to make two playthroughs feel different unless the currency arrives at different times or from different jobs. A hybrid, with readable costs, is the Deep Rock modification model and the one that best matches "writs pay coin and bits and bobs that unlock shop gear."

### Respec and refunds

There is a consistent pattern. Players accept "no material refund" when they can still freely swap anything they have already bought (Deep Rock mods, Hades A/B talents). They welcome a full material refund when the tree was fogged or the investment was a one-way craft (Monster Hunter World: "You can revert a weapon upgrade and get all the materials back"). They hate a visible tree whose refund is slow or expensive after the rules change or after a honest early mistake (Path of Exile's "bricked build"). Deep Rock promotions are not a respec; they reset XP and leave upgrades in place, which players treat as prestige, not punishment. For Outremer, the low-pain version is: pay once to unlock a node, no scrap refund, freely re-equip among unlocked nodes on that item, and never hide a class behind a spent node the player cannot undo.

### Branching exclusivity, and what "choose A or B" should mean

Deep Rock's per-tier rule is the useful one: only one upgrade is equipped per tier, but you may buy every upgrade and swap at will. Hades uses the same idea on each talent pair. That is exclusive in the loadout, not exclusive in the collection. The Final Fantasy XII original board is the opposite failure mode: nothing is exclusive, so everyone eventually buys the whole board. A hard "you may only ever own A or B" can create playthrough variety, but it also creates regret and missable-feeling choices, which Cletus already asked us not to repeat. Free swap after purchase gives variety per fight and per playthrough (which options you can afford first; which you actually equip) without a locked wrong turn.

### How trees create per-playthrough variety

A tree can vary a run in at least four honest ways, without a lottery:

1. Arrival order of materials, so two playthroughs buy different early nodes.
2. Which branches the player funds first, when they cannot afford the whole row yet.
3. Which purchased option is equipped for a given fight.
4. Unique authored prizes that sit off the tree entirely.

A fifth way, random cores, varies the run by withholding a named piece. That is variety only in the sense that the kit is incomplete. It is a poor match for "each playthrough feels different" if the difference is "this time I still do not have the blade I wanted."

## How this could work in Outremer

The candidate reward direction from the earlier catalog and reception pass stays in force: writs pay coin and bits and bobs; those materials unlock shop gear, and the player still buys it; recipes and costs stay readable; unique authored items such as the chapel Tempered Sword stay separate; shops remain the place that sell teaching gear. Cletus wants customization, playthroughs that feel different, and trade-off upgrades rather than raw power. The interface has to work on a phone. The hated patterns from the reception pass (opaque recipes, random loot gating classes, missable exclusive items) are out of bounds.

A gear unlock tree should sit on top of that loop, not replace it. The tree is how a shop-sold teaching piece grows into a set of trade-off loadouts. It is not how a class is randomly awarded, and it is not a second place to hide the chapel sword.

### Option A (recommended). Visible Deep Rock-style tiers on shop teaching gear

Each shop-sold teaching weapon or tool has a short, fully visible tree of four or five tiers. Each tier lists two or three trade-off choices (reach or heft; temper or binding; and so on). Costs are written in coin plus named scraps. Buying a node unlocks it. Only one choice is equipped per tier. After purchase, the player swaps freely among unlocked choices on that item. There is no scrap refund, matching Deep Rock modifications. Later tiers can ask for rarer bits so that particular writs matter. The chapel Tempered Sword, and any other unique authored prize, is not a node on this tree.

Pros:

- Matches the modification layer players actually praised in Deep Rock: "Customization, not just a grind to unlock everything."
- Readable on a phone: a handful of cards per tier, not a thousand-node graph.
- Fits the FFTA2 shop loop: writs pay the bits, the shop (or an adjacent smithy screen) is where you spend them, teaching gear stays shop-sold.
- Trade-offs, not pure power, can be authored per tier, which is what QUEST-GUIDE already prefers.
- Playthrough variety comes from material arrival, spend order, and per-fight swaps, not from a lottery.
- No missable exclusive branch, no random class gate, no opaque recipe.

Cons:

- If every unit can eventually buy every node on every item, late-game kits may converge, the XII original-board problem. The equipped-one-per-tier rule fights that; authoring some items as situational, and keeping unique prizes off the tree, has to do the rest.
- No refunds means an early spend still "costs," even if the player can later swap. Costs should stay modest on early tiers so a wrong first buy is not a punishment.
- A tree on every item could still get noisy. It should appear on a small set of teaching pieces, not on every trinket.

This is the option the mockup shows, including one optional late silhouette that really belongs to Option D.

### Option B. A full visible point-spend board

A Sphere Grid, License Board, or Mirror of Night for the company or for each unit: a shared or per-unit board of licenses or talents, paid with a special point currency earned from writs and battles.

Pros:

- Very clear "spend points on a tree" fantasy, and fully visible.
- Hades shows that a compact A/B board with free swaps can feel great.
- A single board can hold both gear licenses and small talents if we want one screen.

Cons:

- A large shared board invites the XII homogenization problem, or the PoE "one wrong node and I am ruined" fear, or both.
- A large board is a poor phone fit. Hades works because it is a short list of pairs, not a sprawling grid.
- It sits awkwardly next to "shops sell teaching gear." If the board is where gear becomes usable, the shop is demoted, and the locked shop-teaching rule gets harder to explain.
- Playthrough variety is weaker unless boards or starting positions differ, which starts to look like Zodiac jobs (a bigger design change than this report is asking for).

A compact Hades-like talent mirror could be a later add-on for company doctrines or chaplain blessings. It should not be the gear unlock itself.

### Option C. A blind forge for gameplay gear (not recommended)

Writs, promotions, or a weekly assignment pay unidentified cores or sealed writs. The player spends coin and scraps at a Forge-like bench and only then learns which upgrade, or which shop piece, they received. No duplicates. Maybe a late "blank" that lets them pick a class or a slot, but not the exact item.

Pros:

- Recreates the excitement some Deep Rock players feel when a core is a bonus toy.
- Easy to talk about as "the Deep Rock system."
- Can stretch collection play if the roster of overclock-like mutations is large.

Cons:

- This is the layer Deep Rock players complain about when it gates a wanted build, especially on a slow faucet.
- It collides with the reception-pass bans: random loot should not gate classes, and recipes should not be opaque. A blind forge on teaching gear is both.
- "Each playthrough feels different" becomes "this playthrough is missing the piece I planned," which is the wrong kind of difference.
- Weekly or assignment-time gates feel live-service even in a single-player tactics game.

If a forge exists at all, it should be for optional cosmetic flair or for a bonus mutation on a weapon the player already owns and can already use, never for the teaching item itself.

### Option D. Partial visibility: silhouettes and hints on late optional nodes

Most of the tree is fully visible, as in Option A. A few late, optional nodes show as a silhouette with a short hint ("a trade-off named after a found spur") until the related scrap or clue is in hand, at which point the node writes its full effect and cost. This is the Monster Hunter pattern, used sparingly, and only where a spoiler or a world discovery is the point.

Pros:

- Preserves planning for everyday gear.
- Lets a late optional node feel like a discovery without being a loot box.
- Pairs cleanly with Option A (the mockup's Tier 4 is this idea).

Cons:

- If used on early teaching gear, it becomes the "guess-and-test" complaint from Monster Hunter, and players will open a wiki.
- Without a clear reveal condition, it is just an opaque recipe under another name.
- Should never hide a class, a required story piece, or the only good option on a tier.

Used only on late optional flavor nodes, this is a good seasoning. It is not a complete system on its own.

### Recommendation

Ship Option A as the gear unlock tree, with a light touch of Option D only on late optional nodes. Do not use Option C on gameplay gear or classes. Leave Option B, if at all, for a later, compact doctrine or blessing board, not for teaching equipment.

In practice: a writ pays coin and scraps; those scraps, plus coin, unlock shop stock and then unlock visible trade-off tiers on that stock; the player buys to unlock and swaps freely among purchased choices; unique chapel-style prizes stay off the tree; nothing the player needs in order to play a class is hidden behind a random core.

A phone-portrait mockup of that recommendation, using a shop teaching blade (not the chapel Tempered Sword), lives at `docs/research/2026-11-30-unlock-tree-mockup.png` and on the Page.

## Sources

- Official Deep Rock Galactic Wiki, [Deepcore GK2](https://deeprockgalactic.wiki.gg/wiki/Deepcore_GK2), [Weapon Overclocks](https://deeprockgalactic.wiki.gg/wiki/Weapon_Overclocks), [Matrix Core](https://deeprockgalactic.wiki.gg/wiki/Matrix_Core), [The Forge](https://deeprockgalactic.wiki.gg/wiki/The_Forge), [Promotion](https://deeprockgalactic.wiki.gg/wiki/Promotion), [Performance Pass](https://deeprockgalactic.wiki.gg/wiki/Performance_Pass). Fetched 2026-11-30.
- Steam Community, [Great matrix core system as always](https://steamcommunity.com/app/548430/discussions/1/3205995441640585639/), 20 November 2021.
- Reddit, [Sneak peek of the new weapon Modification system for Update 19](https://www.reddit.com/r/DeepRockGalactic/comments/9un9un/sneak_peek_of_the_new_weapon_modification_system/), 2018, including u/FlipFTW's attributed quotes from Fran and Amimoller, and u/canada432.
- Reddit, [Weapon upgrade question](https://www.reddit.com/r/DeepRockGalactic/comments/rwvx1j/weapon_upgrade_question/), u/TriggerHappyBro.
- Reddit, [How do you guys feel about the overclock system?](https://www.reddit.com/r/DeepRockGalactic/comments/ruencc/how_do_you_guys_feel_about_the_overclock_system/), u/trashwithnanes and replies.
- Reddit, [The Overclock System is Bad](https://www.reddit.com/r/DeepRockGalactic/comments/vzvxdx/the_overclock_system_is_bad/), u/Crack_Dangus and replies.
- Reddit, [Blank Matrix Cores from Forge Mastery](https://www.reddit.com/r/DeepRockGalactic/comments/e0fxw5/blank_matrix_cores_from_forge_mastery/), u/Suikanen.
- Fextralife, [Mirror of Night](https://hades.wiki.fextralife.com/Mirror_of_Night), last edited 26 June 2026; Neoseeker, [Mirror of Night](https://www.neoseeker.com/hades-2020/Mirror_of_Night).
- GameSaveLab, [Score, unlock levels and character unlocks](https://gamesavelab.com/slay-the-spire/guides/unlocks-and-score/), checked against Slay the Spire 2.3.4, 18 November 2026.
- Reddit, [People give too much crap on FF12's OG License Board](https://www.reddit.com/r/FinalFantasy/comments/s1g22g/people_give_too_much_crap_on_ff12s_og_license/), [Anyone else like the original shared license board?](https://www.reddit.com/r/FinalFantasyXII/comments/1g4t1gr/anyone_else_like_the_original_shared_license_board/), [Unpopular Opinion: Full License Boards > Job System](https://www.reddit.com/r/FinalFantasyXII/comments/i06rbs/unpopular_opinion_full_license_boards_job_system/).
- Reddit, [GGG, We Need a Better Way to Handle Respeccing After Patches](https://www.reddit.com/r/pathofexile/comments/1hcb7fa/ggg_we_need_a_better_way_to_handle_respeccing/), [As a new player, where do I even start](https://www.reddit.com/r/pathofexile/comments/eb09si/as_a_new_player_where_do_i_even_start_with/).
- Reddit, [Nearly Perfect New Weapon Crafting System... Nearly](https://www.reddit.com/r/MonsterHunter/comments/72rf9b/nearly_perfect_new_weapon_crafting_system_nearly/), [Weapon Level Up System Thoughts](https://www.reddit.com/r/MonsterHunter/comments/4ts4dg/weapon_level_up_system_thoughts/).
- Reddit, [Complaint about unlock challenges](https://www.reddit.com/r/ror2/comments/1m9jvck/complaint_about_unlock_challenges/).
