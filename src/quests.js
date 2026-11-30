// Outremer — quest catalog (source of truth).
//
// Approved and drafted quests for the real game live here. The live prototype still
// reads src/missions.js and does not import this file yet. When Chapter 1 is built,
// import from this module rather than forking a second list.
//
// How to add a quest: draft the chapter set in docs/drafts/, wait for Cletus to
// approve it (D-00228), then add one entry per quest here and update the Quest
// Index Page from this file. Status moves draft → approved → built once the
// quest is in the game. Exact coin and AP amounts stay "TBD" until they are set
// in src/config.js. Do not invent numbers. See docs/QUEST-GUIDE.md.

/**
 * @typedef {"story" | "side" | "hunt" | "hidden"} QuestType
 * @typedef {"approved" | "draft" | "built"} QuestStatus
 *
 * @typedef {object} QuestRewards
 * @property {"TBD" | number} coin
 * @property {"TBD" | number} ap
 * @property {string[]} items  Unique authored rewards only (e.g. the Tempered Sword).
 *
 * @typedef {object} Quest
 * @property {string} id
 * @property {string} name
 * @property {number} chapter
 * @property {QuestType} type
 * @property {string | null} client  Writ client label, or null when none is locked.
 * @property {string} objective
 * @property {string} unlock
 * @property {string | null} [map]
 * @property {string | null} [follows]  Parent quest id, when this is a follow-up or hidden node.
 * @property {QuestRewards} rewards
 * @property {QuestStatus} status
 * @property {string[]} decisions
 * @property {string} notes
 */

export const QUESTS = [
  {
    id: "ch1-castle-prologue",
    name: "Castle Prologue",
    chapter: 1,
    type: "story",
    client: null,
    objective: "Defeat the human cultists in Guérin's cellars. This is the tutorial battle; it looks like an ordinary war fight, then the ritual completes, the veil tears, and Tristan is pulled through.",
    unlock: "Chapter start.",
    map: "The cellars of Guérin de Montclair's castle.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00229"],
    notes: "Working catalog name from the locked Chapter 1 scope beat; the official quest title is not locked. The cellar fight is the tutorial. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-first-fight",
    name: "First Fight and Rescue",
    chapter: 1,
    type: "story",
    client: null,
    objective: "Defeat the Fiend that killed the Satanist, and its lesser spawn (Imps or Wretches). Dismas's company arrives mid-fight; Tristan fights alongside them and then joins the company.",
    unlock: "After the tear: Tristan has just been pulled through.",
    map: null,
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00214", "D-00227", "D-00229"],
    notes: "Working catalog name from the locked Act 1 beat; the official quest title is not locked. The map is not locked. This rescue fight happens before the writ-board opens; Tusks in the Barley and Tithe Thieves unlock after Wolves on the Mill Road is cleared, not after this fight (D-00240). The Fiend's spawn kind (Imps or Wretches) is also still an or. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-wolves-on-the-mill-road",
    name: "Wolves on the Mill Road",
    chapter: 1,
    type: "side",
    client: "A Worried Miller",
    objective: "Defeat the wolves.",
    unlock: "First on the writ-board.",
    map: "A dirt mill road at the treeline.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00218", "D-00222", "D-00229", "D-00234", "D-00240"],
    notes: "The first job on the board. Clearing it unlocks Tusks in the Barley and Tithe Thieves (D-00240). When the writ-board itself opens (relative to the opening story beats) is not locked. No Chapter 1 side writ is time-sensitive or missable (D-00220). Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-tusks-in-the-barley",
    name: "Tusks in the Barley",
    chapter: 1,
    type: "hunt",
    client: "A Frustrated Farmer",
    objective: "Defeat the marked boar (not the whole field of pests).",
    unlock: "After Wolves on the Mill Road is cleared.",
    map: "Torn-up barley fields at a village edge.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00222", "D-00223", "D-00224", "D-00225", "D-00226", "D-00229", "D-00234", "D-00240"],
    notes: "A Cyanwolf / Wanted!-style marked-beast hunt, posted by a farming village whose fields the boar keeps tearing up. The boar is a huge wild mundane beast: high HP, slower than a wolf, a tusk charge that knocks a unit back, and a short frenzy (faster, hits harder) once wounded. No adds. Exact boar numbers stay open. Unlocks after Wolves on the Mill Road is cleared (D-00240). Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-tithe-thieves",
    name: "Tithe Thieves",
    chapter: 1,
    type: "side",
    client: "An Abbey Steward",
    objective: "Defeat the thieves. This is a straight fight, with no flee-off-the-map-edge rule.",
    unlock: "After Wolves on the Mill Road is cleared.",
    map: "An abbey tithe barn and yard.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00219", "D-00222", "D-00229", "D-00234", "D-00240"],
    notes: "Clearing this writ unlocks the follow-up What the Thieves Left Behind, even if that is before The Missing Patrol opens. Unlocks after Wolves on the Mill Road is cleared (D-00240). Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-the-missing-patrol",
    name: "The Missing Patrol",
    chapter: 1,
    type: "story",
    client: "The Order of the Eighth Day",
    objective: "Trace a missing Eighth Day patrol across two nodes, with no return to town between legs. Leg 1: the patrol's camp, under attack, abandoned, or ambushed. Leg 2: push straight through to The Chapel in the Brambles, where a survivor holed up, barricaded inside.",
    unlock: "TBD: when this quest opens is not locked.",
    map: "Leg 1 is the patrol's camp. Leg 2 is the forgotten chapel (see The Chapel in the Brambles).",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00211", "D-00212", "D-00213", "D-00215", "D-00229", "D-00234"],
    notes: "Chapter 1's one multi-part mission, and an Eighth Day writ (D-00215). Opening this quest unlocks The Castellan's Toll and Lost Sheep. Completing it (you cannot return to town between legs) unlocks the hidden chapel node. The chapel's unique rewards are listed on The Chapel in the Brambles, not here. The exact state of the camp (under attack, abandoned, or ambushed) is not picked. The rest of the Chapter 1 map nodes are still to be set. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-the-chapel-in-the-brambles",
    name: "The Chapel in the Brambles",
    chapter: 1,
    type: "hidden",
    client: "The Order of the Eighth Day",
    objective: "Reach the forgotten chapel and the survivor barricaded inside. This is leg 2 of The Missing Patrol.",
    unlock: "Hidden node unlocked by The Missing Patrol; there is no return to town between the two legs.",
    map: "The forgotten chapel, a hidden node.",
    follows: "ch1-the-missing-patrol",
    rewards: {
      coin: "TBD",
      ap: "TBD",
      items: [
        "Tempered Sword (one tier above starting gear, no trade-off, teaches nothing)",
        "Covenant fragment (a broken stone tablet; the survivor has chalked a short reading beside it: \"We, the Ifriti, keep the first covenant with the same God, in the old form, at the living waters.\")",
      ],
    },
    status: "approved",
    decisions: ["D-00211", "D-00212", "D-00213", "D-00216", "D-00217", "D-00221", "D-00229", "D-00232", "D-00234"],
    notes: "Chapter 1's only mythology hook. A player who skips The Missing Patrol may finish the chapter with no mythology, and that is acceptable. The fragment reveals only that the Ifriti exist and keep an older covenant with the same God; it must not hint at an earlier crossing, name later figures, spell out covenant terms, or lock the eighth-day founding. The sword's exact stats stay open. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-the-castellans-toll",
    name: "The Castellan's Toll",
    chapter: 1,
    type: "side",
    client: "The Castellan",
    objective: "Defeat the rival company.",
    unlock: "When The Missing Patrol opens.",
    map: "A river ford on a toll road.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00222", "D-00229", "D-00234"],
    notes: "Unlocks when The Missing Patrol opens, not when it is cleared. When the patrol quest itself opens is not locked. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-lost-sheep",
    name: "Lost Sheep",
    chapter: 1,
    type: "side",
    client: "A Shepherd",
    objective: "Reach the marked points (the scattered sheep). Foes are a nuisance, not the goal.",
    unlock: "When The Missing Patrol opens.",
    map: "A hillside pasture with a few rocky rises.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00222", "D-00229", "D-00234"],
    notes: "Unlocks when The Missing Patrol opens, not when it is cleared. When the patrol quest itself opens is not locked. Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-what-the-thieves-left-behind",
    name: "What the Thieves Left Behind",
    chapter: 1,
    type: "side",
    client: "An Abbey Steward",
    objective: "Defeat the bandits at their camp, reached from the sealed letter.",
    unlock: "When Tithe Thieves is cleared.",
    map: "A hidden camp in the woods.",
    follows: "ch1-tithe-thieves",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00219", "D-00222", "D-00229", "D-00234"],
    notes: "Chapter 1's one follow-up, counted within the six side missions. No new client; this is still an Abbey Steward job. It can unlock before The Missing Patrol opens. Unmissable (D-00220). Coin and AP amounts are not set in src/config.js.",
  },
  {
    id: "ch1-saint-caller-calling-for-aid",
    name: "Saint-Caller Calling for Aid",
    chapter: 1,
    type: "story",
    client: null,
    objective: "Answer Aveline's call at the holy stronghold and defeat Vorgath, the first true Demon, who is attacking the place. In the fight, Aveline calls on blessed help as a Saint-Caller. The chapter ends here, and the map game (consecrating nodes) begins.",
    unlock: "Chapter 1 finale. The exact beat that opens this quest is not locked.",
    map: "The holy stronghold.",
    rewards: { coin: "TBD", ap: "TBD", items: [] },
    status: "approved",
    decisions: ["D-00227", "D-00229", "D-00234"],
    notes: "Vorgath is an invented name, like Sulthrane, and he serves Sulthrane. Approved look and fight: an iron-and-ash war captain with a siege spear, a slam attack, and one spawn wave. Distinct from Sulthrane (no broken crown, torn veil, or counterfeit gold) and from later Demons; a clear step up from the opening Fiend. Exact stats stay open. This is a story call, not a writ, and no client label is locked. Coin and AP amounts are not set in src/config.js.",
  },
];

export const questById = (id) => QUESTS.find((q) => q.id === id) || null;
