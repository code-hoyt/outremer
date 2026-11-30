import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { record, replay, SCENARIOS, type GoldenLog } from './golden';

const load = (name: string): GoldenLog => JSON.parse(readFileSync(new URL(`./logs/${name}.json`, import.meta.url), 'utf8')) as GoldenLog;

describe('golden battle logs (recorded from the v0.14.2 JS rules)', () => {
  for (const sc of SCENARIOS) {
    describe(sc.name, () => {
      const log = load(sc.name);
      it('scenario matches the log', () => expect(log.scenario).toEqual(sc));
      it('replays the scripted inputs exactly', () => expect(replay(log)).toBeNull());
      it('the AI makes the same choices (re-record is identical)', () => expect(record(sc)).toEqual(log));
    });
  }
  it('covers victory, defeat, braces and abilities', () => {
    const logs = SCENARIOS.map((s) => load(s.name));
    const outcomes = new Set(logs.map((l) => l.outcome.over));
    expect(outcomes.has('victory') && outcomes.has('defeat')).toBe(true);
    expect(logs.some((l) => l.turns.some((t) => t.brace))).toBe(true);
    expect(logs.some((l) => l.turns.some((t) => t.input.action?.type === 'ability'))).toBe(true);
  });
});
