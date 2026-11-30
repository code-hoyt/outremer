// AI-vs-AI balance sim: both sides use the enemy AI (incl. abilities).
//   npm run sim -- [N] [map|mission|all|missions]      (or: npx tsx tools/sim.ts 2000 ridge)
// Env knobs (same as the v0.14 JS sim):
//   HUMAN=1 (basic-attack player with PLAYER_NOISE, default 6)   HERO=avg|great|poor|roll  HERO_ROLE=knight|...
//   COMP=renaud,wren (fielded companions)   MISSED=wren (finale: not in your company)   WINS=n (difficulty step)
//   DIFF='{...}' (CONFIG.difficulty)  AIW='{...}' (CONFIG.ai)  KMUL / HKMUL (enemy HP×ATK / HP only)
//   BYCOMP / BYSQUAD / STEP (JSON overrides)   OFF / OFF_P / OFF_E (ability ablation)   DEATHS=1
//   SIM_JSON=1 -> one JSON line per battle id instead of the text report (tools/sim-parity.ts uses it)
import * as G from '../src/game';
import { planTurn, type PlanOpts } from '../src/ai';
import { CONFIG } from '../src/config';
import { MAPS } from '../src/maps';
import { rollStats } from '../src/hero';
import { MISSIONS, missionById } from '../src/missions';
import { mulberry32 } from '../src/rng';
import type { CompanionId, HeroDef, HeroStats, Mission, RoleId } from '../src/types';

const env = process.env;
const list = (v: string | undefined): string[] => (v || '').split(',').filter(Boolean);
const COMP = list(env.COMP) as CompanionId[];
const MISSED = list(env.MISSED) as CompanionId[];
const WINS = (mission: Mission | null): number => env.WINS != null ? Number(env.WINS) : mission && mission.kind === 'finale' ? (MISSED.length ? 2 : 3) : COMP.length;
const HERO = env.HERO, HERO_ROLE = (env.HERO_ROLE || 'knight') as RoleId;
const PRESET: Record<string, HeroStats> = {
  avg: { mgt: 11, end: 10, fort: 11, agi: 10, aim: 11, res: 10 },
  great: { mgt: 18, end: 17, fort: 14, agi: 13, aim: 12, res: 9 },
  poor: { mgt: 9, end: 9, fort: 8, agi: 8, aim: 9, res: 9 },
};
const heroFor = (i: number): HeroDef | null => !HERO ? null : { name: 'Hero', role: HERO_ROLE, portrait: 0,
  stats: HERO === 'roll' ? rollStats(HERO_ROLE, mulberry32(10007 * (i + 1))) : PRESET[HERO] };
const N = Number(process.argv[2] || 2000);
const HUMAN = !!env.HUMAN, PLAYER_NOISE = HUMAN ? Number(env.PLAYER_NOISE || 6) : 0;
if (env.DIFF) Object.assign(CONFIG.difficulty, JSON.parse(env.DIFF));
if (env.AIW) Object.assign(CONFIG.ai, JSON.parse(env.AIW));
if (env.KMUL) { CONFIG.difficulty.enemyHpMul *= Number(env.KMUL); CONFIG.difficulty.enemyAtkMul *= Number(env.KMUL); }
if (env.HKMUL) CONFIG.difficulty.enemyHpMul *= Number(env.HKMUL);
if (env.BYCOMP) CONFIG.difficulty.byCompanion = JSON.parse(env.BYCOMP);
if (env.BYSQUAD) CONFIG.difficulty.bySquad = JSON.parse(env.BYSQUAD);
if (env.STEP) CONFIG.campaign.stepByWins = JSON.parse(env.STEP);
const OFF = list(env.OFF);
CONFIG.teams.player.disabledAbilities = (env.OFF_P || '').split(',');
CONFIG.teams.enemy.disabledAbilities = (env.OFF_E || '').split(',');
for (const r of Object.values(CONFIG.roles)) r.abilities = (r.abilities || []).filter((a) => !OFF.includes(a) && !OFF.includes('all'));

export interface SimResult {
  battle: string; N: number; win: number; loss: number; stalled: number; turns: number;
  allyFell: number; captainFell: number; compDown: number; used: Record<string, number>;
}

function run(mapId: string): SimResult {
  let capFell = 0, compFell = 0, w = 0, l = 0, turns = 0, lostAlly = 0, npcT = 0, npcHits = 0, npcDist = 0, npcDn = 0;
  const used: Record<string, number> = {};
  const bump = (k: string): void => { used[k] = (used[k] || 0) + 1; };
  const last = new Map<number, string | null>(); // per unit: ability used on its previous own turn
  for (let i = 0; i < N; i++) {
    const mission = missionById(mapId);
    const s = G.createState(mulberry32(i + 1), mapId, heroFor(i), { companions: COMP, mission, wins: WINS(mission), missed: MISSED });
    last.clear();
    for (let t = 0; t < 300 && !s.over; t++) {
      const u = G.startNextTurn(s)!;
      const human = PLAYER_NOISE && u.team === 'player' && !u.npc;
      const plan = (o: PlanOpts = {}) => {
        if (!human) return planTurn(s, u, o);
        const keep = CONFIG.teams.player.disabledAbilities; CONFIG.teams.player.disabledAbilities = Object.keys(CONFIG.abilities);
        try { return planTurn(s, u, { ...o, noise: PLAYER_NOISE, rng: s.rng }); } finally { CONFIG.teams.player.disabledAbilities = keep; }
      };
      let p = plan();
      if (p.path && p.path.length > 1) {
        const ic = G.braceIntercept(s, u, p.path);
        const path = ic ? p.path.slice(0, ic.index + 1) : p.path;
        const end = path[path.length - 1];
        G.moveUnit(s, u, end.x, end.y, path);
        if (ic) { G.braceStrike(s, ic.by, u); bump('braceTrigger'); if (s.over || u.hp <= 0) { if (!s.over) G.endTurn(s); continue; } p = plan({ fixed: true }); }
      }
      const a = p.action;
      if (a && a.type === 'attack' && G.canAttackFrom(s, u, u.x, u.y, a.target.x, a.target.y)) G.resolveAttack(s, u, a.target);
      const usedId = a && a.type === 'ability' && G.abilityCanTarget(s, u, a.id, a.target) ? a.id : null;
      if (usedId && a) { G.useAbility(s, u, usedId, a.target); bump(`${u.team[0]}:${usedId}`); }
      // v0.13 (no cooldowns): same ability on back-to-back own turns, to spot an AI spamming one ability
      if (usedId && last.get(u.id) === usedId) bump(`again:${u.team[0]}:${usedId}`);
      last.set(u.id, usedId);
      if (u.npc) { // how the recruit-mission ally behaves: does it fight, how close does it stay?
        npcT++; if (a && a.target && a.target.team !== u.team) npcHits++;
        const foes = s.units.filter((f) => f.team === 'enemy' && f.hp > 0);
        if (foes.length) { npcDist += Math.min(...foes.map((f) => Math.abs(f.x - u.x) + Math.abs(f.y - u.y))); npcDn++; }
      }
      if (!s.over) { G.faceNearestFoe(s, u); G.endTurn(s); }
      turns++;
    }
    if (env.DEATHS && s.over === 'victory') for (const u of s.units) if (u.team === 'player' && u.hp <= 0) bump('dead:' + u.name);
    if (s.captainFell) capFell++;
    if (s.units.some((u) => u.companion && !u.npc && u.hp <= 0)) compFell++; // a fielded companion went down (they get up after: full HP every battle)
    if (s.over === 'victory') w++; else if (s.over === 'defeat') { l++; if (s.lostAlly) lostAlly++; }
  }
  const r: SimResult = { battle: mapId, N, win: w / N, loss: l / N, stalled: (N - w - l) / N, turns: turns / N, allyFell: lostAlly / N, captainFell: capFell / N, compDown: compFell / N,
    used: Object.fromEntries(Object.entries(used).sort().map(([k, v]) => [k, +(v / N).toFixed(2)])) };
  if (env.SIM_JSON) { console.log(JSON.stringify(r)); return r; }
  console.log(`[${mapId}${HERO ? ` hero ${HERO} ${HERO_ROLE}` : ''}${COMP.length ? ` +${COMP}` : ''}${MISSED.length ? ` missed ${MISSED}` : ''}] player (Templar) win rate ${r.win.toFixed(3)} · loss ${r.loss.toFixed(3)} · stalled ${r.stalled.toFixed(3)} · avg turns ${r.turns.toFixed(1)}${lostAlly ? ` · ally fell ${r.allyFell.toFixed(3)}` : ''}${capFell ? ` · captain fell ${r.captainFell.toFixed(3)}` : ''}${COMP.length ? ` · companion down ${r.compDown.toFixed(3)}` : ''}${npcT ? ` · ally attacks ${(npcHits / npcT).toFixed(2)}/turn, dist ${(npcDist / Math.max(1, npcDn)).toFixed(1)}` : ''} · N ${N}`);
  console.log('ability uses per battle:', r.used);
  return r;
}

const arg = process.argv[3] || env.MAP || CONFIG.defaultMap;
const ids = arg === 'all' ? MAPS.filter((m) => !m.missionOnly).map((m) => m.id) : arg === 'missions' ? MISSIONS.filter((m) => m.kind === 'recruit' || m.kind === 'finale').map((m) => m.id) : [arg];
for (const id of ids) run(id);
