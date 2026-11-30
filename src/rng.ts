// Seeded RNG (mulberry32). Battles take an rng function, so a fixed seed replays a battle exactly
// (?seed=N in the browser, the sim, and the golden battle logs).
import type { Rng } from './types';

export function mulberry32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
