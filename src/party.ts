// Outremer — party: recruited companions, mission progress, and fielding a squad.
// No DOM access: saves go through src/store.ts (tools/sim.ts imports this module).
import { CONFIG, type CompanionDef, type TraitDef } from './config';
import { applyHero } from './hero';
import { MISSIONS } from './missions';
import { readJson, writeJson, getStore } from './store';
import type { CompanionId, CompanionStatus, Party, RoleId, TraitId, Unit } from './types';

const P = () => CONFIG.party;
/** Runtime flags the UI sets (kept out of the rules' inputs so the sim never sees them). */
export const partyEnv = { artTest: false };
export const companionDef = (id: string | null | undefined): CompanionDef | null => (id ? (P().companions as Record<string, CompanionDef>)[id] || null : null);
export const traitDef = (id: string | null | undefined): TraitDef | null => (id ? (P().traits as Record<string, TraitDef>)[id] || null : null);

// progress (v0.11 adds the campaign's story flags; full HP every battle, nothing else carries over):
// { companions: { id: { status: 'joined'|'declined'|'missed', active } },
//   done: { missionId: 'recruited'|'declined'|'missed'|'won' (finale)|n skirmish wins },
//   order: [missionId...] recruit missions + finale in the order they were won,
//   losses: n battles lost (any kind), finale: null|'started'|'won' }
export const emptyParty = (): Party => ({ companions: {}, done: {}, order: [], losses: 0, finale: null });
const STATUSES: CompanionStatus[] = ['joined', 'declined', 'missed'];
export function loadParty(): Party {
  const p = readJson(P().storageKey) as Partial<Record<keyof Party, unknown>> | null;
  if (!p || typeof p !== 'object') return emptyParty();
  const out = emptyParty();
  for (const [id, c] of Object.entries((p.companions || {}) as Record<string, { status?: unknown; active?: unknown } | null>)) {
    if (companionDef(id) && c && STATUSES.includes(c.status as CompanionStatus)) out.companions[id as CompanionId] = { status: c.status as CompanionStatus, active: !!c.active && c.status === 'joined' };
  }
  for (const [id, v] of Object.entries((p.done || {}) as Record<string, unknown>)) if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) out.done[id] = v;
  if (Array.isArray(p.order)) out.order = p.order.filter((id): id is string => typeof id === 'string');
  if (typeof p.losses === 'number' && Number.isFinite(p.losses)) out.losses = p.losses;
  if (p.finale === 'started' || p.finale === 'won') out.finale = p.finale;
  return out;
}
export function saveParty(p: Party): void { writeJson(P().storageKey, p); }
export function clearParty(): void { getStore().remove(P().storageKey); }

// ---------------------------------------------------------------- campaign (Option B: open board, finale after N wins)
const CAMP = () => CONFIG.campaign;
const recruitMissions = () => MISSIONS.filter((m) => m.kind === 'recruit');
// recruit missions won (the companion accepted or declined; 'missed' = closed unplayed)
export const recruitWins = (p: Party): number => recruitMissions().filter((m) => p.done[m.id] === 'recruited' || p.done[m.id] === 'declined').length;
export const finaleUnlocked = (p: Party): boolean => recruitWins(p) >= CAMP().finaleAfterWins;
export const finaleDone = (p: Party): boolean => p.finale === 'won';
// the recruit missions still open (not won, not closed)
export const openRecruits = (p: Party) => recruitMissions().filter((m) => !p.done[m.id]);
// clues collected = recruit missions won (their clue lines feed the other briefs and the finale)
export const clues = (p: Party): string[] => recruitMissions().filter((m) => p.done[m.id] === 'recruited' || p.done[m.id] === 'declined').map((m) => m.id);
// Begin on the finale: closes the leftover recruit mission(s); their companion is missed
export function startFinale(p: Party): Party {
  if (CAMP().closeLeftoverOnFinale) for (const m of openRecruits(p)) { p.done[m.id] = 'missed'; if (m.companion) p.companions[m.companion] = { status: 'missed', active: false }; }
  if (!p.finale) p.finale = 'started';
  return p;
}
// companions not in your company (missed or declined): the finale's "missed" effects
export const notJoined = (p: Party): CompanionId[] => recruitMissions().map((m) => m.companion as CompanionId).filter((id) => p.companions[id] && p.companions[id]!.status !== 'joined');
export function recordWin(p: Party, missionId: string): Party { if (!p.order.includes(missionId)) p.order.push(missionId); return p; }
export function recordLoss(p: Party): Party { p.losses = (p.losses || 0) + 1; return p; }

// Chronicle: one entry per finished run, kept on the device (survives rolling a new hero)
/** One finished campaign run (saved when the finale is won). */
export interface ChronicleEntry {
  at: string;
  version: string;
  hero: { name: string; role: RoleId; portrait: number };
  companions: Partial<Record<CompanionId, CompanionStatus>>;
  order: string[];
  losses: number;
  squad: CompanionId[];
}
export function loadChronicle(): ChronicleEntry[] {
  const c = readJson(CAMP().chronicleKey);
  return Array.isArray(c) ? (c as ChronicleEntry[]) : [];
}
export function addChronicle(entry: ChronicleEntry): ChronicleEntry[] {
  const c = [entry, ...loadChronicle()].slice(0, CAMP().chronicleMax);
  writeJson(CAMP().chronicleKey, c);
  return c;
}

export const joined = (p: Party): CompanionId[] => (Object.keys(p.companions) as CompanionId[]).filter((id) => p.companions[id]!.status === 'joined');
export const activeCompanions = (p: Party): CompanionId[] => joined(p).filter((id) => p.companions[id]!.active).slice(0, P().maxCompanions);

// Accept / Decline after a recruit mission. A new recruit goes straight into the squad if there's room.
export function recruit(p: Party, missionId: string, compId: CompanionId, accept: boolean): Party {
  p.done[missionId] = accept ? 'recruited' : 'declined';
  if (accept) p.companions[compId] = { status: 'joined', active: activeCompanions(p).length < P().maxCompanions };
  else p.companions[compId] = { status: 'declined', active: false };
  return p;
}
// Tap a companion on the board: bench / field. Fielding when full benches the earliest-fielded one.
export function toggleActive(p: Party, id: CompanionId): Party {
  const c = p.companions[id];
  if (!c || c.status !== 'joined') return p;
  if (c.active) { c.active = false; return p; }
  const act = activeCompanions(p);
  if (act.length >= P().maxCompanions) p.companions[act[0]]!.active = false;
  c.active = true;
  return p;
}

// Turn a unit made by createState into a companion (keeps its slot: position + facing).
export function applyCompanion(u: Unit, id: CompanionId, { npc = false }: { npc?: boolean } = {}): Unit {
  const c = companionDef(id)!, t = traitDef(c.trait);
  applyHero(u, { name: c.name, role: c.role, portrait: 0, stats: c.stats });
  delete u.hero;
  u.companion = id; u.trait = c.trait as TraitId; u.templar = !!c.templar; u.portraitImg = c.portrait;
  if (id === 'renaud' && partyEnv.artTest) u.portraitImg = 'assets/art-test/renaud-portrait-96x128.png';
  if (t && t.moveBonus) u.move += t.moveBonus;
  if (npc) { u.npc = true; u.mustSurvive = true; }
  return u;
}
