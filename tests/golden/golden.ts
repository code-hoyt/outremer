// Golden battle logs: fixed seed + scripted inputs + expected per-turn snapshots.
// The logs in logs/ were recorded from the pre-port v0.14.2 JavaScript rules (M1); the TypeScript rules must
// replay them exactly. They are the portability contract for any future engine or language port (D-00241).
//   record(): drives a battle with the enemy AI on both sides (no noise) and writes down every input + snapshot.
//   replay(): feeds the recorded inputs through the rules only (no AI) and compares every snapshot.
import * as G from '../../src/game';
import * as AI from '../../src/ai';
import { missionById } from '../../src/missions';
import { mulberry32 } from '../../src/rng';
import type { AbilityId, BattleState, CompanionId, Facing, HeroStats, RoleId } from '../../src/types';

export interface Scenario {
  name: string; battle: string; seed: number;
  hero?: 'avg' | 'great' | 'poor'; heroRole?: RoleId;
  companions?: CompanionId[]; missed?: CompanionId[]; wins?: number;
}
/** [id, hp, x, y, facing, ct, statuses] */
type UnitSnap = [number, number, number, number, Facing, number, string];
export interface Snap { over: string | null; units: UnitSnap[] }
interface HitResult { miss: boolean; amount: number; crit: boolean }
interface TurnInput {
  actor: number;
  path: [number, number][] | null;
  action: { type: 'attack'; target: number } | { type: 'ability'; id: AbilityId; target: number } | null;
  facing: Facing | null;
}
export interface GoldenLog {
  scenario: Scenario; start: Snap;
  turns: { input: TurnInput; brace: HitResult | null; result: HitResult | null; after: Snap }[];
  outcome: { over: string | null; turnCount: number; captainFell: boolean; lostAlly: boolean };
}

const PRESET: Record<string, HeroStats> = {
  avg: { mgt: 11, end: 10, fort: 11, agi: 10, aim: 11, res: 10 },
  great: { mgt: 18, end: 17, fort: 14, agi: 13, aim: 12, res: 9 },
  poor: { mgt: 9, end: 9, fort: 8, agi: 8, aim: 9, res: 9 },
};

export const snap = (s: BattleState): Snap => ({ over: s.over || null,
  units: s.units.map((u): UnitSnap => [u.id, u.hp, u.x, u.y, u.facing, u.ct, Object.keys(u.status).sort().join(',')]) });

function setup(sc: Scenario): BattleState {
  const mission = missionById(sc.battle);
  const hero = sc.hero ? { name: 'Hero', role: sc.heroRole || 'knight', portrait: 0, stats: PRESET[sc.hero] } : null;
  return G.createState(mulberry32(sc.seed), sc.battle, hero, { companions: sc.companions || [], mission, wins: sc.wins ?? 0, missed: sc.missed || [] });
}
const res = (r: { miss?: boolean; amount?: number; crit?: number | boolean } | null | undefined): HitResult | null =>
  r ? { miss: !!r.miss, amount: r.amount || 0, crit: !!r.crit } : null;
const outcomeOf = (s: BattleState): GoldenLog['outcome'] => ({ over: s.over || null, turnCount: s.turnCount, captainFell: !!s.captainFell, lostAlly: !!s.lostAlly });

export function record(sc: Scenario): GoldenLog {
  const s = setup(sc), turns: GoldenLog['turns'] = [];
  for (let t = 0; t < 300 && !s.over; t++) {
    const u = G.startNextTurn(s);
    if (!u) break;
    const input: TurnInput = { actor: u.id, path: null, action: null, facing: null };
    let p = AI.planTurn(s, u), result: HitResult | null = null, brace: HitResult | null = null;
    if (p.path && p.path.length > 1) {
      input.path = p.path.map((q): [number, number] => [q.x, q.y]);
      const ic = G.braceIntercept(s, u, p.path);
      const path = ic ? p.path.slice(0, ic.index + 1) : p.path;
      const end = path[path.length - 1];
      G.moveUnit(s, u, end.x, end.y, path);
      if (ic) {
        brace = res(G.braceStrike(s, ic.by, u));
        if (s.over || u.hp <= 0) { if (!s.over) G.endTurn(s); turns.push({ input, brace, result, after: snap(s) }); continue; }
        p = AI.planTurn(s, u, { fixed: true });
      }
    }
    const a = p.action;
    if (a && a.type === 'attack' && G.canAttackFrom(s, u, u.x, u.y, a.target.x, a.target.y)) { input.action = { type: 'attack', target: a.target.id }; result = res(G.resolveAttack(s, u, a.target)); }
    if (a && a.type === 'ability' && G.abilityCanTarget(s, u, a.id, a.target)) { input.action = { type: 'ability', id: a.id, target: a.target.id }; result = res(G.useAbility(s, u, a.id, a.target)); }
    if (!s.over) { G.faceNearestFoe(s, u); input.facing = u.facing; G.endTurn(s); }
    turns.push({ input, brace, result, after: snap(s) });
  }
  return { scenario: sc, start: snap(setup(sc)), turns, outcome: outcomeOf(s) };
}

/** null on success, or a description of the first mismatch */
export function replay(log: GoldenLog): string | null {
  const s = setup(log.scenario), J = JSON.stringify;
  if (J(snap(s)) !== J(log.start)) return `start state differs:\n got ${J(snap(s))}\n exp ${J(log.start)}`;
  for (let i = 0; i < log.turns.length; i++) {
    const T = log.turns[i], inp = T.input, u = G.startNextTurn(s);
    if (!u || u.id !== inp.actor) return `turn ${i}: actor ${u && u.id} expected ${inp.actor}`;
    let brace: HitResult | null = null, result: HitResult | null = null;
    if (inp.path) {
      const p = inp.path.map(([x, y]) => ({ x, y }));
      const ic = G.braceIntercept(s, u, p);
      const path = ic ? p.slice(0, ic.index + 1) : p;
      const end = path[path.length - 1];
      G.moveUnit(s, u, end.x, end.y, path);
      if (ic) brace = res(G.braceStrike(s, ic.by, u));
    }
    const a = inp.action, tgt = a ? s.units.find((x) => x.id === a.target) : undefined;
    if (a && tgt && a.type === 'attack') result = res(G.resolveAttack(s, u, tgt));
    if (a && tgt && a.type === 'ability') result = res(G.useAbility(s, u, a.id, tgt));
    if (inp.facing != null) { u.facing = inp.facing; G.endTurn(s); }
    else if (!s.over && u.hp <= 0) G.endTurn(s);
    const got = { brace, result, after: snap(s) }, exp = { brace: T.brace, result: T.result, after: T.after };
    if (J(got) !== J(exp)) return `turn ${i} (actor ${inp.actor}) differs:\n got ${J(got)}\n exp ${J(exp)}`;
  }
  const out = outcomeOf(s);
  if (J(out) !== J(log.outcome)) return `outcome differs: got ${J(out)} exp ${J(log.outcome)}`;
  return null;
}

export const SCENARIOS: Scenario[] = [
  { name: 'ridge-skirmish', battle: 'ridge', seed: 1 },
  { name: 'breach-skirmish-hero', battle: 'breach', seed: 7, hero: 'avg' },
  { name: 'ridge-hero-renaud-wren', battle: 'ridge', seed: 42, hero: 'great', companions: ['renaud', 'wren'], wins: 2 },
  { name: 'templar-in-need', battle: 'templar-in-need', seed: 3, hero: 'avg', wins: 0 },
  { name: 'smoke-at-the-well-wren', battle: 'smoke-at-the-well', seed: 11, hero: 'poor', heroRole: 'archer', companions: ['wren'], wins: 1 },
  { name: 'thief-in-the-baggage-renaud-yusuf', battle: 'thief-in-the-baggage', seed: 5, hero: 'avg', heroRole: 'sergeant', companions: ['renaud', 'yusuf'], wins: 2 },
  { name: 'chapel-ford-missed-wren', battle: 'chapel-ford', seed: 9, hero: 'avg', companions: ['renaud', 'yusuf'], missed: ['wren'], wins: 2 },
  { name: 'chapel-ford-wren-yusuf-missed-renaud', battle: 'chapel-ford', seed: 13, hero: 'avg', companions: ['wren', 'yusuf'], missed: ['renaud'], wins: 2 },
  { name: 'ridge-hook-defeat', battle: 'ridge', seed: 8, hero: 'avg', wins: 1 },
  { name: 'thief-brace-intercept', battle: 'thief-in-the-baggage', seed: 2, hero: 'avg', wins: 1 },
  { name: 'thief-brace-defeat', battle: 'thief-in-the-baggage', seed: 6, hero: 'avg', wins: 1 },
];
