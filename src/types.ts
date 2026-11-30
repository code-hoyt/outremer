// Shared types for the rules layer (no DOM, no drawing). The engine, renderer and UI build on these.
export type Team = 'player' | 'enemy';
export type RoleId = 'knight' | 'sergeant' | 'archer' | 'skirmisher';
export type AbilityId = 'shieldBash' | 'shieldWall' | 'brace' | 'hook' | 'pinningShot' | 'plungingShot' | 'feint' | 'vaultStrike';
export type CompanionId = 'renaud' | 'yusuf' | 'wren';
export type TraitId = 'underTheRule' | 'turncoatsEye' | 'lightFeet';
export type StatKey = 'mgt' | 'end' | 'fort' | 'agi' | 'aim' | 'res';
export type HeroStats = Record<StatKey, number>;
export type Side = 'front' | 'side' | 'back';
/** 0 = N (up-right on screen), 1 = E, 2 = S, 3 = W (indices into DIRS) */
export type Facing = number;
export type Rng = () => number;

export interface Pos { x: number; y: number }

export type StatusId = 'wall' | 'brace' | 'pinned' | 'exposed' | 'slowed';
export interface StatusEntry { until: 'start' | 'end'; move?: number; jumpCap?: number; def?: number }
export type Status = Partial<Record<StatusId, StatusEntry>>;

export interface Unit extends Pos {
  id: number;
  team: Team;
  role: RoleId;
  name: string;
  facing: Facing;
  hp: number; maxHp: number; atk: number; def: number; spd: number;
  move: number; jump: number;
  ct: number;
  status: Status;
  templar: boolean;
  // created hero / companions / mission roles
  hero?: { portrait: number; stats: HeroStats };
  hitBonus?: number; critBonus?: number; resist?: number;
  companion?: CompanionId;
  trait?: TraitId;
  portraitImg?: string;
  npc?: boolean;
  mustSurvive?: boolean;
  aiStyle?: string;
  captain?: boolean;
  // AI variety memory (CONFIG.ai.wRepeatAbility)
  prevAbility?: AbilityId | null;
  lastAbility?: AbilityId | null;
}

/** One deployment slot: [role, x, y, facing] */
export type Deploy = [RoleId, number, number, Facing];

export interface MapDef {
  id: string;
  name: string;
  width: number;
  height: number;
  missionOnly?: boolean;
  heights: number[][];
  terrain: string[];
  deployment: { player: Deploy[]; enemy: Deploy[] };
  [extra: string]: unknown;
}

export type MissionKind = 'recruit' | 'skirmish' | 'finale';
export interface Mission {
  id: string;
  kind: MissionKind;
  title: string;
  sub?: string;
  map: string;
  companion?: CompanionId;
  npc?: [number, number, Facing];
  npcHpMul?: number;
  npcAi?: string;
  enemy?: Deploy[];
  intro?: string;
  outro?: string;
  clue?: string;
  clueLines?: Record<string, string>;
  endLines?: Partial<Record<CompanionId, string>>;
  fielded?: Partial<Record<CompanionId, string>>;
  missed?: Partial<Record<CompanionId, string>>;
  ending?: string;
  endingWren?: string;
  [extra: string]: unknown;
}

export interface HeroDef { name: string; role: RoleId; portrait: number; stats: HeroStats }

export interface StateOptions {
  companions?: CompanionId[];
  mission?: Mission | null;
  wins?: number;
  missed?: CompanionId[];
}

export interface BattleState {
  mapId: string; mapName: string; w: number; h: number;
  heights: number[][]; terrain: string[];
  missionId: string | null; finale: boolean;
  reliquary: Pos | null;
  reserve: { unit: Unit; round: number } | null;
  roundLen: number;
  units: Unit[];
  active: Unit | null;
  moved: boolean; acted: boolean;
  over: 'victory' | 'defeat' | null;
  turnCount: number;
  rng: Rng;
  // per-turn flags
  intercepted?: boolean; rooted?: boolean; skittish?: boolean;
  startPos?: (Pos & { facing: Facing }) | null;
  spawned?: Unit | null;
  lostAlly?: boolean; captainFell?: boolean;
}

/** Party save (src/party.ts) */
export type CompanionStatus = 'joined' | 'declined' | 'missed';
export interface Party {
  companions: Partial<Record<CompanionId, { status: CompanionStatus; active: boolean }>>;
  done: Record<string, string | number>;
  order: string[];
  losses: number;
  finale: null | 'started' | 'won';
}
