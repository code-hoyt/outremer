// Outremer — ALL tuning values live here. Change numbers, reload, play.
// Nothing else in src/ should hard-code a gameplay or presentation number.
import type { AbilityId, CompanionId, Deploy, RoleId, StatKey, Team, TraitId } from './types';

/** Typed literal: checks a section against its shape without widening the rest of CONFIG. */
const typed = <T>(v: T): T => v;

export interface TerrainDef { name: string; short?: string; cost: number }
export interface RoleDef {
  hp: number; atk: number; def: number; spd: number; move: number; jump: number;
  terrainCost: Record<string, number>;
  minRange: number; maxRange: number; straightLine: boolean; maxHeightReach: number;
  rangeBonusPerHeight?: number;
  abilities: AbilityId[];
}
export interface AbilityDef {
  name: string; short: string; kind: 'unit' | 'self';
  dmgMul?: number; fallDmgPerLevel?: number; slamDmg?: number; collideDmg?: number;
  frontDmgMul?: number; coverAllies?: boolean; slowNextTurn?: number;
  zoneLength?: number; range?: number; maxPullUp?: number;
  pinMovePenalty?: number; pinJumpCap?: number;
  minHeightAdv?: number; rangeBonus?: number; dmgBonusPerLevel?: number; exposedDefPenalty?: number;
  noMoveBefore?: boolean; noMoveAfter?: boolean;
}
export type BattleScale = number | { hp?: number; atk?: number };
export interface TeamDef { label: string; statBonus: Partial<Record<'hp' | 'atk' | 'def' | 'spd', number>>; names: Record<RoleId, string>; disabledAbilities?: string[] }
export interface CompanionDef { name: string; short: string; role: RoleId; templar: boolean; trait: TraitId; portrait: string; aiStyle: string; stats: Record<StatKey, number>; blurb: string }
export interface TraitDef { name: string; pro: string; con: string; defAdjTemplar?: number; intentRange?: number; mercyBelow?: number; moveBonus?: number; skittishAdj?: number }
export interface Personality { danger: number; approach: number; stance?: number; rally?: number }

export const CONFIG = {
  version: '0.16.1',

  // ---------------------------------------------------------------- maps
  // Map layouts/heights/terrain/deployment live in src/maps.ts. Pick with ?map=<id|number>
  // or the map picker on the start and Victory/Defeat screens.
  defaultMap: 'ridge',

  // ---------------------------------------------------------------- scripture
  // Verse presentation (Cletus, 2026-11-10): title-card style, Latin burns away INTO the KJV
  // in one fire-front sweep. Picked at the prototype's slowest speed (0.5x), baked in below.
  // Prototype: verse-test/ (its own CONFIG at 1x; these are those values doubled).
  scripture: {
    style: 'titleCard',
    holdLatinMs: 3000,     // Latin fully visible before the fire starts
    frontMs: 8000,         // front travel time for the longest verse; scaled by glyph count
    frontMinMs: 5200,
    frontMaxMs: 9000,
    frontRefGlyphs: 165,   // Ephesians 6:12 Latin
    burnLetterMs: 1080,    // one Latin glyph: flare, char, drift away
    igniteLetterMs: 1160,  // one English glyph: ember-hot, cooling to ink
    englishLagMs: 180,     // English is born from the embers just behind the front
  },

  // ---------------------------------------------------------------- terrain
  // Base move cost per terrain key. Roles may override via `terrainCost`.
  terrain: typed<Record<string, TerrainDef>>({
    g: { name: 'Grass', cost: 1 },
    d: { name: 'Road', cost: 1 },
    s: { name: 'Sand', cost: 2 },
    r: { name: 'Rock', cost: 2 },
    // The Breach (map 2)
    e: { name: 'Flagstone', short: 'F', cost: 1 },
    w: { name: 'Wall', short: 'W', cost: 1 },      // wall-walk / tower stone: tall, not slow
    b: { name: 'Rubble', short: 'Ru', cost: 2 },   // the breach and the rubble mound
    // The Baggage Train (mission map)
    c: { name: 'Cart', short: 'C', cost: 2 },      // overturned baggage carts: slow to clamber over
    t: { name: 'Stairs', short: 'St', cost: 1 },   // stone steps up to a wall: one height level per step
    // The Chapel Ford (finale map)
    f: { name: 'Shallows', short: 'Sh', cost: 2 }, // wading the river: slow
  }),
  // Map design rule (Cletus, v0.10): every walkable tile must be reachable (over any number of turns)
  // by a unit with MOV 2 / JUMP 2. We also hold maps to JUMP 1 so Knights can contest every perch.
  // Checked by tools/reach.ts (run in the tests); a map that fails is a bug.
  mapRules: [
    { move: 2, jump: 2, why: 'Cletus\'s rule: anyone with MOV 2 / JUMP 2 can get anywhere' },
    { move: 2, jump: 1, why: 'Knights (JUMP 1) can reach every tile too' },
  ],
  // extra move cost for each height level climbed UP in one step (down is free)
  climbCostPerLevel: 0,

  // ---------------------------------------------------------------- units / classes
  // Each class has a distinct movement profile: move points, jump height, terrain affinity.
  // Roles are shared by both sides; teams differ in name + colors only.
  roles: typed<Record<RoleId, RoleDef>>({
    knight: {
      // heavy: tough, short move, low jump, bogged down by sand and rock
      hp: 44, atk: 14, def: 10, spd: 6, move: 3, jump: 1,
      terrainCost: { s: 2, r: 3, b: 3 },
      minRange: 1, maxRange: 1, straightLine: false,
      maxHeightReach: 1, // melee can only reach targets within this height difference
      abilities: ['shieldBash', 'shieldWall'],
    },
    sergeant: {
      // spear: solid all-rounder, reaches 2 tiles in a straight line
      hp: 34, atk: 12, def: 7, spd: 8, move: 4, jump: 2,
      terrainCost: {},
      minRange: 1, maxRange: 2, straightLine: true,
      maxHeightReach: 2,
      abilities: ['brace', 'hook'],
    },
    archer: {
      // light-footed: high jump, rock is easy going, fragile
      hp: 26, atk: 11, def: 4, spd: 10, move: 4, jump: 3,
      terrainCost: { r: 1, b: 1 },
      minRange: 2, maxRange: 4, straightLine: false,
      maxHeightReach: 99,
      rangeBonusPerHeight: 3, // +1 max range for every N levels above the target (v0.10: was 2)
      abilities: ['pinningShot', 'plungingShot'],
    },
    skirmisher: {
      // nimble: fast, long move, big jump, ignores rough terrain; hits weakly — wants backs
      hp: 28, atk: 12, def: 5, spd: 11, move: 5, jump: 3,
      terrainCost: { s: 1, r: 1, b: 1 },
      minRange: 1, maxRange: 1, straightLine: false,
      maxHeightReach: 2,
      abilities: ['feint', 'vaultStrike'],
    },
  }),

  // ---------------------------------------------------------------- abilities (Action ▸ submenu)
  // Cost model (v0.13, Cletus): NO cooldowns and no generic cost (MP/magic come later). Using an ability takes
  // the Action, and every ability is usable every turn. Its only cost is a drawback built into what it does:
  //   noMoveBefore: true = you plant your feet: only usable if you haven't moved this turn, and you can't move after
  //   noMoveAfter: true  = you can't move after using it this turn (Move is spent)
  //   plus the stance/self statuses below (Slowed after Shield Wall, Exposed after Plunging Shot).
  // Damage abilities run through the normal formula (facing, flank, height) times `dmgMul`.
  // Statuses end at the start ('start') or end ('end') of the affected unit's next turn.
  abilities: typed<Record<AbilityId, AbilityDef>>({
    shieldBash: { // knight: shove 1 tile straight away. Off a ledge = fall damage; into a wall/unit = slam
      name: 'Shield Bash', short: 'Bash', kind: 'unit',
      dmgMul: 0.6, fallDmgPerLevel: 5, slamDmg: 6, collideDmg: 4,
    },
    shieldWall: { // knight stance: front hits halved; adjacent allies can't be hit for side/back bonus
      name: 'Shield Wall', short: 'Wall', kind: 'self',
      frontDmgMul: 0.5, // knight's own front damage taken
      coverAllies: true, // orthogonally adjacent allies: side/back hits count as front
      slowNextTurn: 1,   // trade-off: MOV −1 on the knight's next turn (setting down the wall)
    },
    brace: { // sergeant stance: the first foe to step into the 2 tiles in front gets a free thrust and stops
      name: 'Brace', short: 'Brace', kind: 'self',
      zoneLength: 2, dmgMul: 1.0, // zone follows the facing you pick at end of turn
    },
    hook: { // sergeant: spear-hook a foe exactly 2 tiles away in a line, pulling it 1 tile in
      name: 'Hook', short: 'Hook', kind: 'unit',
      range: 2, dmgMul: 0.5, fallDmgPerLevel: 5, maxPullUp: 1, // can't drag a foe up more than this
    },
    pinningShot: { // archer: weak shot, target's next turn: MOV −2 and JUMP capped
      name: 'Pinning Shot', short: 'Pin', kind: 'unit',
      dmgMul: 0.6, pinMovePenalty: 2, pinJumpCap: 1,
      noMoveBefore: true, // drawback (v0.13): Planted, a steady aimed shot. No moving this turn, before or after,
      // so an archer can't walk back and pin the same foe every turn (perma-kite) now that there's no cooldown
    },
    plungingShot: { // archer: only from higher ground; never counts as a front hit; leaves archer Exposed
      name: 'Plunging Shot', short: 'Plunge', kind: 'unit',
      minHeightAdv: 1, rangeBonus: 0, // was 1: +1 reach let archers duel from spawn heights and swung the sim 46%→85%
      dmgBonusPerLevel: 0.15, dmgMul: 1.0,
      exposedDefPenalty: 3, // trade-off: archer DEF −3 until its next turn
    },
    feint: { // skirmisher: light hit that turns the target to face the skirmisher (its back to everyone else)
      name: 'Feint', short: 'Feint', kind: 'unit', dmgMul: 0.4,
    },
    vaultStrike: { // skirmisher: leap over an adjacent foe to the tile behind it and strike as you land
      name: 'Vault Strike', short: 'Vault', kind: 'unit', dmgMul: 0.8,
      // landing tile must be empty and within the skirmisher's JUMP of its start height. You may move before it.
      noMoveAfter: true, // drawback (v0.13): Hard landing. You can't walk away after, so every-turn hit-and-run is out
    },
  }),

  // ---------------------------------------------------------------- difficulty (v0.9, global knobs)
  // Applied to every enemy unit at battle start (after the team statBonus). Mul = ×, rounded; Add = flat.
  // v0.9 (Cletus: "getting totally destroyed"): raiders at 85% HP and ATK, then a per-battle trim so every
  // battle lands near 65–75% wins in the basic-attack sim (HUMAN=1, see DESIGN.md › Difficulty). v0.10 retuned the
  // trims after the height nerf, the Breach stairs and the path-aware AI made everything easier.
  // Rounding makes small changes jumpy (e.g. a Raider Bowman's ATK 9 vs 10 on The Ridge).
  difficulty: {
    enemyHpMul: 0.85, enemyAtkMul: 0.85, enemyDefAdd: 0, enemySpdAdd: 0,
    npcTargetMul: 0.25, // enemy AI: × score for hitting the recruit-mission ally (<1 = raiders go for your squad first)
    npcHpMul: 1.25,     // recruit-mission ally's max HP × (toughness instead of cowardice; × the mission's own npcHpMul)
    // per-battle scale on top, keyed by mission id or skirmish map id; missing = 1. A number scales enemy HP and ATK;
    // { hp, atk } scales them apart (Smoke: tougher raiders that hit no harder, so Yusuf isn't cut down before you arrive)
    byBattle: typed<Record<string, BattleScale>>({ ridge: 1.13, breach: { hp: 1.4, atk: 1.12 }, 'templar-in-need': { hp: 1.65, atk: 1.19 }, 'smoke-at-the-well': { hp: 1.68, atk: 1.31 }, 'thief-in-the-baggage': 1.2, 'chapel-ford': 0.98 }),
    // v0.11: × enemy HP and ATK per companion fielded in your squad (any battle). In the basic-attack sim a fielded
    // Yusuf or Wren is weaker than the generic Templar they replace (frail Scouts), so the open board would punish
    // fielding them; this keeps each battle in the 65–75% band whoever you bring. (See DESIGN.md › Campaign.)
    // Scales enemy HP only (ATK rounding makes cliffs). Used when bySquad has no entry for the exact squad.
    byCompanion: typed<Partial<Record<CompanionId, number>>>({ renaud: 1, yusuf: 0.93, wren: 0.82 }),
    // v0.13: cells refitted after cooldowns were removed (raiders' abilities changed; see DESIGN.md › Difficulty).
    // the tuned table: enemy HP × per battle per exact squad ('' = no companions; finale keys add '/missed').
    // Fitted with tools/sim.ts (HUMAN=1, HERO=avg) so each lands near 70% wins. On top of byBattle and
    // CONFIG.campaign.stepByWins. Wren squads get the biggest trims: in the basic-attack sim she is frail and
    // falls in almost every battle (a human using her MOV and Scout abilities should do better: revisit).
    bySquad: typed<Record<string, Record<string, number>>>({
      'templar-in-need': { '': 1.005, 'wren': 0.827, 'yusuf': 0.925, 'wren+yusuf': 0.901 },
      'smoke-at-the-well': { '': 1.356, 'wren': 0.735, 'renaud': 0.953, 'renaud+wren': 1.02 },
      'thief-in-the-baggage': { '': 1.039, 'yusuf': 1.049, 'renaud': 1.114, 'renaud+yusuf': 0.942 },
      ridge: { '': 1.38, 'renaud': 1.279, 'yusuf': 0.785, 'wren': 0.715, 'renaud+yusuf': 1.062, 'renaud+wren': 0.914, 'wren+yusuf': 0.864 },
      breach: { '': 0.936, 'renaud': 0.75, 'yusuf': 1.03, 'renaud+yusuf': 1.274, 'renaud+wren': 0.952, 'wren+yusuf': 1.097 },
      'chapel-ford': { 'renaud/wren+yusuf': 0.717, 'yusuf/renaud+wren': 0.606, 'wren/renaud+yusuf': 0.536, '/renaud+wren+yusuf': 0.543,
         'wren+yusuf': 0.662, 'renaud+wren': 1.035, 'renaud+yusuf': 0.886, 'renaud+wren/yusuf': 0.737, 'renaud+yusuf/wren': 0.712, 'wren+yusuf/renaud': 0.632 },
    }),
  },

  // ---------------------------------------------------------------- campaign (v0.11, Option B of docs/campaign-pitch.md)
  // Open board: the 3 recruit missions in any order; the finale unlocks after `finaleAfterWins` of them are won
  // (accepted or declined both count). Starting the finale closes whatever recruit mission is left: that
  // companion is "missed". Carry-over is the party + story flags only; every battle starts at full HP.
  // Decisions marked (default) in DESIGN.md › Campaign were picked by the dev as the pitch's recommended defaults.
  campaign: {
    chronicleKey: 'outremer.chronicle', // finished runs, newest first (kept when you roll a new hero)
    chronicleMax: 20,          // (the campaign itself lives in the party save, CONFIG.party.storageKey)
    finaleId: 'chapel-ford',
    finaleAfterWins: 2,
    closeLeftoverOnFinale: true,
    // enemy HP and ATK × by recruit missions already won when the battle starts (index = wins, last value repeats).
    // Applied to recruit missions and the finale, not skirmishes. On top of difficulty.byBattle.
    stepByWins: [1, 1.03, 1.06, 1.09],
    finale: {
      // the boss: replaces the Raider Swordsman deployed at captainAt. Win when he falls (his band flees).
      captain: { name: 'The Red Captain', hpMul: 1.5, atkAdd: 1, defAdd: 1, at: typed<[number, number]>([7, 3]) },
      // Renaud next to the Captain: Shaken (the Captain's attacks lose hit chance)
      shaken: { by: typed<CompanionId>('renaud'), hitPenalty: 20, dmgMul: 0.9 },
      // Yusuf fielded: Turncoat's Eye shows the Captain's intent from anywhere on the map
      captainIntentAnywhere: true,
      // Wren fielded: the reliquary tile is marked, and stepping stones through the north shallows
      // (Stairs terrain, cost 1) open a second crossing. The map is fully reachable without them.
      reliquary: typed<[number, number]>([7, 1]),
      wrenShortcut: typed<[number, number, number, string][]>([[3, 1, 0, 't'], [4, 1, 0, 't']]), // [x, y, height, terrain]
      // not in your company (missed or declined) → the finale is a little harder
      missed: {
        wren: { reinforce: typed<Deploy>(['skirmisher', 7, 4, 3]), atRound: 3, name: 'Raider Urchin' }, // "about fifteen": opens the side door; round = one turn per unit
        renaud: { captainAtkAdd: 1 },                                 // the Captain carries Renaud's sword
        yusuf: { extra: typed<Deploy>(['archer', 6, 6, 3]) },                         // the band never split: one more bow on the hill
      },
    },
  },

  teams: typed<Record<Team, TeamDef>>({
    player: {
      label: 'Templars',
      // flat per-team stat adjustments (difficulty knob): added to the role's base stats
      statBonus: { hp: 6, def: 1 },
      names: { knight: 'Templar Knight', sergeant: 'Sergeant', archer: 'Turcopole Archer', skirmisher: 'Scout' },
    },
    enemy: {
      label: 'Raiders',
      statBonus: {},
      names: { knight: 'Raider Swordsman', sergeant: 'Raider Spearman', archer: 'Raider Bowman', skirmisher: 'Raider Skirmisher' },
    },
  }),

  // ---------------------------------------------------------------- character creation (BG1/BG2-style hero)
  // One hero you create; the rest of the party are set companions (later). See DESIGN.md → Main character & party.
  // Each stat is rolled dice×d(sides). Then BG rules: take points out of a stat (not below max(floor, classMin))
  // into a pool and spend them on another (not above cap). 10 = neutral.
  // Modifier for stat v: (v − neutral) × perPoint, rounded toward zero, added to the class base (+ team statBonus).
  creation: {
    dice: 3, sides: 6,          // 3d6 per stat
    floor: 3, cap: 18, neutral: 10,
    stats: [
      { key: 'mgt', short: 'MGT', name: 'Might', feeds: 'ATK' },
      { key: 'end', short: 'END', name: 'Endurance', feeds: 'HP' },
      { key: 'fort', short: 'FOR', name: 'Fortitude', feeds: 'DEF' },
      { key: 'agi', short: 'AGI', name: 'Agility', feeds: 'SPD (turns)' },
      { key: 'aim', short: 'AIM', name: 'Aim', feeds: 'Hit / crit' },
      { key: 'res', short: 'RES', name: 'Resolve', feeds: 'Resist' },
    ],
    perPoint: {
      mgt: { atk: 0.5 },
      end: { hp: 1.5 },
      fort: { def: 0.5 },
      agi: { spd: 0.5 },
      aim: { hit: 2, crit: 0.5 },    // + hit % and + crit % on every attack/ability
      res: { resist: 5 },            // % chance to shrug off Pin, Feint's turn, and Bash/Hook displacement
    },
    resistFloor: 0,                  // RES below 10 gives no penalty yet (resist can't go under this %)
    minSpd: 3, minHp: 10,            // safety floors for derived stats
    // class minimums (BG-style): rolls below are raised to this, and you can't take points below it
    classMin: { knight: { mgt: 9, end: 9 }, sergeant: { mgt: 8 }, archer: { aim: 9 }, skirmisher: { agi: 9 } },
    classes: typed<RoleId[]>(['knight', 'sergeant', 'archer', 'skirmisher']),
    classLabel: { knight: 'Knight', sergeant: 'Sergeant', archer: 'Archer', skirmisher: 'Scout' },
    classBlurb: {
      knight: 'Heavy armor and a shield. Tough anchor, slow over rough ground.',
      sergeant: 'Spear. Solid all-rounder that holds a line at reach 2.',
      archer: 'Bow. Fragile, sure-footed, deadly from high ground.',
      skirmisher: 'Light and quick. Climbs anything, lives for an exposed back.',
    },
    abilityBlurb: {
      shieldBash: 'shove a foe 1 tile; ledges and walls hurt',
      shieldWall: 'halve front hits, cover adjacent allies',
      brace: 'stop and strike the first foe walking into your spear',
      hook: 'pull a foe 2 tiles away one step toward you',
      pinningShot: 'weak shot; target MOV −2, JUMP ≤1',
      plungingShot: 'from above: never a front hit, but you\'re Exposed',
      feint: 'turn a foe to face you, showing its back',
      vaultStrike: 'leap over a foe and strike its back',
    },
    defaultNames: ['Brother Aimery', 'Brother Odo', 'Brother Gerard', 'Brother Hugh', 'Brother Raoul', 'Brother Thierry', 'Brother Bernard', 'Brother Amalric'],
    nameMaxLen: 20,
    portraitCount: 8,                // placeholder SVG busts in src/hero.ts
    // where the hero fights: replaces the Templar of the same class (keeps its slot);
    // a class the squad doesn't have (Scout) takes slot 0 (the knight's).
    swipePx: 40,                     // class cards: horizontal swipe distance to change class
  },

  // ---------------------------------------------------------------- party & companions (v0.8)
  // Set companions with their own stories (Baldur's Gate-style). They join by WINNING their
  // recruit mission (src/missions.ts), then Accept/Decline. Fixed stats go through the same
  // formula as the created hero (src/hero.ts deriveHero). Squad size stays 3: hero + up to
  // `maxCompanions` companions, generic Templars fill the rest.
  party: {
    storageKey: 'outremer.party',
    maxCompanions: 2,                // squad is 3: hero + 2. More recruits wait in camp (toggle on the board)
    companions: typed<Record<CompanionId, CompanionDef>>({
      renaud: {
        name: 'Brother Renaud', short: 'Renaud', role: 'knight', templar: true, trait: 'underTheRule',
        portrait: 'assets/companions/renaud.jpg', aiStyle: 'aggressive', // a Templar charges in
        stats: { mgt: 12, end: 13, fort: 14, agi: 7, aim: 10, res: 14 },
        blurb: 'Templar of the old Rule, about sixty. Holds the line; will not give ground.',
      },
      yusuf: {
        name: 'Yusuf ibn Qasim', short: 'Yusuf', role: 'skirmisher', templar: false, trait: 'turncoatsEye',
        portrait: 'assets/companions/yusuf.jpg', aiStyle: 'wary', // wounded, outnumbered, knows their tricks
        stats: { mgt: 12, end: 10, fort: 9, agi: 14, aim: 13, res: 10 },
        blurb: 'A raider who turned on his own band. Reads them like a book; shows mercy.',
      },
      wren: {
        name: 'Wren', short: 'Wren', role: 'skirmisher', templar: false, trait: 'lightFeet',
        portrait: 'assets/companions/wren.jpg', aiStyle: 'evasive', // a thief: hiding is her story
        stats: { mgt: 9, end: 6, fort: 6, agi: 16, aim: 12, res: 8 },
        blurb: 'A camp orphan of fifteen with quick hands. Frail and skittish. Her amulet hums.',
      },
    }),
    // Signature traits: one pro, one con each (simple v0.8 versions of the pitch doc).
    traits: typed<Record<TraitId, TraitDef>>({
      underTheRule: {
        name: 'Under the Rule',
        pro: '+2 DEF while next to another Templar',
        con: 'Holds ground: starting next to a foe, may only move to tiles still next to a foe',
        defAdjTemplar: 2,
      },
      turncoatsEye: {
        name: "Turncoat's Eye",
        pro: 'Shows what raiders within 4 tiles of him intend to strike next',
        con: 'Mercy: will not strike a foe below 25% HP',
        intentRange: 4,
        mercyBelow: 0.25,
      },
      lightFeet: {
        name: 'Light Feet',
        pro: '+1 MOV',
        con: 'Frail; skittish: starting her turn next to 2+ foes, she cannot act',
        moveBonus: 1,
        skittishAdj: 2,
      },
    }),
    // allied NPC in a recruit mission (AI-driven, must survive): turn-strip / info color
    npcLabel: 'Ally',
  },

  // starting layouts are per map: see src/maps.ts

  // ---------------------------------------------------------------- turn order (CT)
  // ---------------------------------------------------------------- controls (FFTA2-style)
  controls: {
    // On-screen d-pad is a classic ▲▶▼◀ cross (v0.7, Cletus: the diagonal quadrants felt weird).
    // The iso map is drawn rotated, so each arm is mapped to one grid direction, rotating clockwise from Up:
    //   ▲ up = north (-y, up-right on screen)   ▶ right = east (+x, down-right)
    //   ▼ down = south (+y, down-left)          ◀ left = west (-x, up-left)
    // Used for the map cursor, the facing step and the keyboard arrows/WASD. Values are game.js DIRS indices (0 N, 1 E, 2 S, 3 W).
    padCross: { up: 0, right: 1, down: 2, left: 3 },
    facingArrowLabels: true, // facing step: draw the matching ▲▶▼◀ button glyph next to each facing arrow on the map
    dpadSizePx: 156,        // overall d-pad footprint (square, before rotation)
    abSizePx: 70,           // A / B button diameter
    repeatDelayMs: 320,     // hold a d-pad arm: delay before auto-repeat starts
    repeatRateMs: 120,      // then one step per this many ms
    // v0.12 (Cletus: "accidentally started some random mission when I was trying just to scroll"):
    tapSlopPx: 10,          // lists (board, title, briefs, creator): a touch that moves more than this, or scrolls the list, is not a tap
    confirmDebounceMs: 350, // "Begin mission?" ignores every input (tap, pad, keys) this long after it opens, so a double tap can't pass through
    menuItemHeightPx: 44,   // command menu row height
    // Context-aware d-pad: the pad shows only the directions that mean something right now.
    //   map cursor (free/move/target) = ▲▶▼◀ cross (padCross); menus = vertical ▲▼;
    //   facing step = the same cross, current facing lit; nothing to steer (enemy turn, animations, confirm, end screen) = dimmed.
    padMorphMs: 140,        // cross-fade/morph time between pad layouts
    padDimOpacity: 0.35,    // opacity of the pad (and A/B) when there is no input to give
    tapConfirmsSecondTap: true, // tap a tile once = move cursor there; tap it again = A
    keyboard: true,         // desktop: arrows/WASD move cursor, Z/Enter/Space = A, X/Esc/Backspace = B
    // Every binding below is an InputAction (src/engine/input.ts). Directions are pad arms;
    // the battle scene turns them into grid steps with padCross.
    keys: {
      up: ['ArrowUp', 'KeyW'],
      right: ['ArrowRight', 'KeyD'],
      down: ['ArrowDown', 'KeyS'],
      left: ['ArrowLeft', 'KeyA'],
      confirm: ['KeyZ', 'Enter', 'Space'],
      back: ['KeyX', 'Escape', 'Backspace'],
      menu: ['KeyM'],             // free look → command menu
      nextUnit: ['KeyE', 'PageDown'],
      prevUnit: ['KeyQ', 'PageUp'],
      cameraUp: ['KeyI'],
      cameraDown: ['KeyK'],
      cameraLeft: ['KeyJ'],
      cameraRight: ['KeyL'],
      zoomIn: ['Equal', 'NumpadAdd'],
      zoomOut: ['Minus', 'NumpadSubtract'],
    },
    // Standard Gamepad mapping (https://w3c.github.io/gamepad/#remapping). D-pad is buttons
    // 12–15 and the left stick; both become the same pad arms as the keyboard.
    gamepad: {
      deadzone: 0.38,
      buttons: {
        confirm: 0,   // A / Cross
        back: 1,      // B / Circle
        menu: 9,      // Start
        prevUnit: 4,  // LB
        nextUnit: 5,  // RB
        zoomOut: 6,   // LT
        zoomIn: 7,    // RT
      },
    },
  },

  turn: {
    ctThreshold: 100,     // a unit acts when its CT reaches this
    costMovedAndActed: 100, // CT spent at end of turn
    costOneOf: 80,        // moved OR acted
    costNeither: 60,      // waited
    previewLength: 8,     // turns shown in the order strip
    startCtSpread: 0,     // random 0..N added to starting CT (0 = deterministic)
  },

  // ---------------------------------------------------------------- combat
  combat: {
    // damage = (atk * atkMul - def * defMul) * heightMod * facingMod * variance
    atkMul: 1.6,
    defMul: 1.0,
    minDamage: 1,
    // Height (v0.10, was +10%/level, 0.7–1.4: an archer on The Breach's wall did +30%, unanswerable).
    // Asymmetric: striking down from above helps melee a little, ranged even less (a shot from a wall
    // is about reach, not power); striking up is a small penalty. Capped tight either way.
    heightBonusPerLevel: 0.05,        // melee (adjacent) attacks: +5% per level above the target
    rangedHeightBonusPerLevel: 0.03,  // attacks from 2+ tiles away: +3% per level above
    heightPenaltyPerLevel: 0.05,      // any attack: −5% per level below the target
    heightModMin: 0.85,
    heightModMax: 1.1,
    // Facing matters: where the attacker stands relative to the target's facing.
    facingMod: { front: 1.0, side: 1.25, back: 1.5 },   // damage multiplier
    hitChance: { front: 80, side: 90, back: 100 },     // percent
    // Flanking: +X damage per OTHER ally of the attacker adjacent to the target (pincer).
    flankBonusPerAlly: 0.15,
    flankMaxAllies: 2,
    hitPerHeightLevel: 2,  // +/- hit% per level of height advantage (was 3)
    variance: 0.10,        // ±10% random spread
    critChance: 5,         // percent
    critMul: 1.5,
  },

  // ---------------------------------------------------------------- enemy AI
  ai: {
    wDamage: 1.0,        // expected damage dealt
    wKill: 25,           // bonus for a likely kill
    wHeight: 2,          // bonus per height level of the destination tile
    wDanger: 0.35,       // penalty per point of damage enemies could deal back next turn
    wApproach: 1.5,
    // AI personalities (v0.10, replaces the single npcDangerMul ×30 that made every ally hide):
    // × the danger penalty and × the pull toward the nearest foe; rally = pull toward the squad;
    // stance = × the value of self-buff stances (Shield Wall etc.). An AI unit uses u.aiStyle
    // (recruit-mission ally: the companion's aiStyle, or the mission's npcAi override); none = steady.
    // Fleeing / hiding only where it's the companion's story or the battle's design.
    personalities: typed<Record<string, Personality>>({
      steady:     { danger: 1,   approach: 1 },   // raiders, generic units
      aggressive: { danger: 0.3, approach: 2, stance: 0.2 }, // charges in, barely minds the risk, rarely stops to dig in (Renaud)
      wary:       { danger: 3,   approach: 1, rally: 2 }, // fights, but from safer tiles, falling back on the squad (Yusuf, wounded)
      evasive:    { danger: 25,  approach: 0.3 }, // a thief: keeps out of reach, strikes only when safe (Wren)
    }),
    wFlankSide: 4,       // extra score for attacking from a side / back
    wFlankBack: 10,      // per tile closer to nearest foe (when no attack available)
    archerKeepDistance: 3, // archers try not to end turn closer than this
    wArcherSpacing: 4,
    thinkDelayMs: 350,
    // abilities
    wFall: 1.0,          // expected extra (fall/slam) damage, like normal damage
    wWallBase: 4,        // Shield Wall when foes threaten this tile
    wWallPerAlly: 7,     // + per adjacent ally it covers
    wBrace: 12,          // Brace when a foe could walk into the zone next turn
    wPullIntoFlank: 6,   // Hook/Bash that leaves the target next to one of our units
    wPin: 3,             // Pinning Shot: × target's MOV / 2
    wExposed: 4,         // penalty for leaving the archer Exposed
    wFeintBack: 8,       // Feint: per ally who'd then be behind the target
    wFeintSide: 3,
    wAvoidBrace: 22,     // penalty for a path that walks into a braced spear
    abilityMinGain: 2,   // ability must beat a plain attack by this much to be picked
    wRepeatAbility: 6,   // v0.13 (no cooldowns): penalty for the same ability as on this unit's previous turn, so the
                         // AI doesn't turtle in Shield Wall or Bash the same foe every single turn. AI taste, not a rule
    // AI picks its own end-of-turn facing: toward the nearest foe
  },

  // ---------------------------------------------------------------- ?art=test battle sprite (Renaud only)
  // Sheet: 6 cols x 2 rows of 176x128 cells (row 0 front, row 1 back; art faces left, mirrored in game).
  // Body frames are empty-handed; weapons are their own sprites drawn at the hand anchor during attacks.
  artTest: {
    sheet: 'assets/art-test/renaud-sheet.png',
    cell: [176, 128],
    drawHeightPx: 58,          // drawn figure height at scale 1 (tile width 64)
    cols: typed<string[]>(['stand', 'stepL', 'pass', 'stepR', 'windup', 'swing']),
    frames: { stand: 0, stepL: 1, pass: 2, stepR: 3, windup: 4, swing: 5 },
    walk: [1, 3],              // 2-frame walk: stepL, stepR (rd2: Retro Diffusion from our stand frame); pass col unused
    idleFrameMs: 410,          // idle walk-in-place, per frame. Measured from FFTA2 footage: a new step pose every ~410 ms (long hold ~275 ms + in-between ~135 ms); see docs/art-test/ffta2-timing.md
    moveFrameMs: 170,          // walking along a path, per frame: one stepL+stepR stride per tile (2 x 170 = moveStepMs)
    windupMs: 200,             // attack: wind-up frame, then swing held until attackMs
    attackMs: 520,
    // hand anchor per facing per attack frame: [x, y, angleDeg] in cell px (unmirrored art space);
    // angle 0 = weapon pointing straight up, + = clockwise. The weapon's grip point lands on [x, y].
    hand: typed<Record<'front' | 'back', Record<string, [number, number, number]>>>({
      front: { windup: [111, 25, 35], swing: [37, 66, -105] },
      back: { windup: [111, 32, 25], swing: [33, 64, -100] },
    }),
    weapons: typed<Record<string, { src: string; grip: [number, number] }>>({ sword: { src: 'assets/art-test/weapon-sword.png', grip: [6, 49] } }), // grip = px in the weapon sprite
    placeholderWeapon: 'sword',
    // Native-res pixel sprite (round 10): stand/stepL/stepR hand-placed at ~30 px, drawn at an exact integer
    // multiple of device pixels with smoothing off. Attack frames (windup/swing) still use the old sheet above.
    pixelScale: 2,             // art px -> base px (tile width 64); rounded to a whole number of device px per art px
    native: {
      sheet: 'assets/art-test/renaud-native.png',
      cell: [24, 32],          // 3 cols x 2 rows (row 0 front, row 1 back); art faces left, mirrored in game
      cols: typed<string[]>(['stand', 'stepL', 'stepR']),
      anchor: [11, 31],        // feet point in cell px (pixel boundary), so mirroring stays on the grid
      footOffsetPx: 1.5,       // feet sit this many base px below the tile point (matches the old sheet)
    },
  },

  // ---------------------------------------------------------------- art scale (locked 2026-11-11, Cletus)
  // Raw Retro Diffusion output, no shrink. Tiles and sprites share one integer device-pixel scale s
  // (device px per art px). Tile width in CSS px is (60 * s) / DPR, so tile width in device px is
  // exactly 60 * s. Phones use art.phoneScale (3); an 8×8 board is 480 CSS px at DPR 3 and pans a
  // little on a 390-wide stage. Wider screens use the largest s that fits the stage. Never shrink
  // a sprite to fit; never use a fractional s.
  art: {
    tile: [60, 30],            // iso diamond, art px
    step: 15,                  // height step, art px
    cell: [64, 68],            // sprite cell, art px
    anchor: [31, 63],          // feet point in the cell; planted on the tile center
    unitCap: 60,               // max figure height, art px
    // 8-dir standing strip, left to right on stand.png
    standFacings: ['down-right', 'front', 'down-left', 'left', 'up-left', 'back', 'up-right', 'right'],
    // engine facing 0=N up-right, 1=E down-right, 2=S down-left, 3=W up-left → stand column
    facingStand: [6, 0, 2, 4],
    // walk.png: 4 rows × 2 cols (contact, recover)
    walkFacings: ['down-right', 'down-left', 'up-left', 'up-right'],
    facingWalk: [3, 0, 1, 2],  // engine facing → walk row
    idleFrameMs: 410,          // walk-in-place while standing, per frame
    moveFrameMs: 170,          // walking along a path, per frame (2 frames = view.moveStepMs)
    phoneScale: 3,             // device px per art px on narrow stages
    phoneBelowWidthPx: 520,
    // art px above the highest tile's top vertex, for the sprite plus HP bar and status pips:
    // (anchor y − tile height / 2) + 18
    headroom: 66,
    // Planting (locked, Cletus 2026-11-11): units are centered on the tile by their body, not their feet.
    // Horizontal body center, art px, from the standing cell of each facing (shoulders-to-hips
    // opaque COM, rounded). Walk frames of a facing share this so he does not jitter sideways.
    bodyCenterX: {
      'down-right': 35, // stand COM 34.87; offset from feet anchor +4
      'front': 32,      // 32.09; +1
      'down-left': 28,  // 28.13; -3
      'left': 32,       // 31.95; +1
      'up-left': 36,    // 36.30; +5
      'back': 32,       // 32.00; +1
      'up-right': 26,   // 25.70; -5
      'right': 32,      // 32.05; +1
    },
    tristan: {
      stand: 'assets/units/tristan/stand.png',
      walk: 'assets/units/tristan/walk.png',
    },
  },

  // ---------------------------------------------------------------- presentation
  view: {
    // Tile geometry lives in CONFIG.art (60×30, step 15). These two are aliases so older readers
    // still see the current numbers; resize() reads art, not these.
    tileHeightPx: 15,
    baseTileWidth: 60,
    mapPaddingPx: 4,
    camFollow: 0.15,         // camera easing toward the cursor per frame
    dragThresholdPx: 12,     // movement before a touch counts as a pan instead of a tap
    moveStepMs: 340,         // per tile of movement (all units). FFTA2 footage: ~0.35-0.45 s per tile incl. stairs; see docs/art-test/ffta2-timing.md
    attackLungeMs: 220,
    damageFloatMs: 900,
    damageFloatRisePx: 34,
    turnBannerMs: 700,
    hitFlashMs: 200,
    bobAmplitudePx: 2,
    bobSpeed: 0.005,
    cursorPulseSpeed: 0.008,
    // Integer art-scale steps on top of the fit / phone scale (CONFIG.art). Never fractional.
    zoomMinScale: 1,
    zoomMaxScale: 6,
    pinchStep: 0.22,             // finger-distance change that steps the integer zoom once
    cameraKeyPanPx: 32,          // one camera-key press, CSS px
    cameraStickPxPerSec: 280,    // right stick pan speed, CSS px / second
  },

  // ---------------------------------------------------------------- renderer (M2)
  render: {
    maxDpr: 3,                   // cap device pixels; phones at DPR 3 stay sharp without 4× fill
    contextRestoreMs: 1500,      // WebGL loss: wait this long, then show the error if it has not come back
    atlasSize: 2048,             // starting atlas; it doubles up to the GPU's max if text needs room
    fpsSampleMs: 250,            // ?debug=fps rolling window
  },

  palette: {
    background: ['#1b1a26', '#3a2f3f'],
    terrain: typed<Record<string, { top: string; side: string }>>({
      g: { top: '#7da35a', side: '#5d4632' }, // grass
      d: { top: '#c9a86a', side: '#8a6a3e' }, // dirt road
      s: { top: '#e0c48a', side: '#a5824f' }, // sand
      r: { top: '#9a948a', side: '#6a645c' }, // rock
      e: { top: '#c2b49a', side: '#7d705d' }, // flagstone courtyard
      w: { top: '#a99f8e', side: '#6b6153' }, // wall stone
      b: { top: '#8f8371', side: '#5e5446' }, // rubble
      c: { top: '#8a5a32', side: '#5a3a1e' }, // baggage cart (wood)
      t: { top: '#b8a888', side: '#776a55' }, // stone stairs / ramp
      f: { top: '#5f93b0', side: '#3c6378' }, // river shallows
    }),
    reliquary: '#ffd36a',          // Wren's amulet: the reliquary tile on the Chapel Ford
    captainRing: '#e0453a',        // the Red Captain's ground ring
    npcRing: '#7fd48f',            // allied NPC (recruit mission) ground ring
    companionSash: '#6a4a2a',      // companions who are not Templars wear a sash, not the cross
    intent: '#ff8a4a',             // Turncoat's Eye: raider → intended target
    moveHighlight: 'rgba(80,170,255,0.45)',
    attackHighlight: 'rgba(255,80,70,0.45)',
    targetHighlight: 'rgba(255,220,80,0.65)',
    rangeHighlight: 'rgba(150,120,255,0.40)', // another unit's move range (B in free look)
    effectHighlight: 'rgba(255,150,40,0.70)', // ability destination (shove/pull/landing) or covered tile
    zoneHighlight: 'rgba(255,120,40,0.30)',   // braced spear zones (always shown)
    status: typed<Record<string, string>>({ wall: '#7fb2ff', brace: '#ff9a3c', pinned: '#e8534a', exposed: '#e8c547', slowed: '#b0a4c8' }),
    player: { body: '#ece6d6', trim: '#b8141c', accent: '#d8d2c0' },
    enemy: { body: '#2f5d5a', trim: '#d4a73c', accent: '#1f3d3b' },
    hpGood: '#5fd36a', hpMid: '#e8c547', hpLow: '#e8534a',
  },
};
