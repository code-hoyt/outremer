import { expect, it } from 'vitest';
import { checkAll } from '../../tools/reach';

it('every tile of every map is reachable for every role (tools/reach.ts)', () => {
  const lines: string[] = [];
  expect(checkAll(undefined, (l) => lines.push(l))).toBe(true);
  expect(lines.length).toBeGreaterThan(0);
});
