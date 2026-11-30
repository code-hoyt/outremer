import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import { MAPS, resolveMap } from '../../src/maps';
import { MISSIONS, missionById } from '../../src/missions';
import { companionDef, traitDef } from '../../src/party';

describe('game data', () => {
  it('every mission points at a real map, and recruit missions at a real companion with a trait', () => {
    for (const m of MISSIONS) {
      expect(resolveMap(m.map), m.id).not.toBeNull();
      if (m.kind === 'recruit') {
        const c = companionDef(m.companion);
        expect(c, m.id).not.toBeNull();
        expect(traitDef(c!.trait), m.id).not.toBeNull();
      }
    }
  });
  it('map ids are unique and the default map exists', () => {
    expect(new Set(MAPS.map((m) => m.id)).size).toBe(MAPS.length);
    expect(resolveMap(CONFIG.defaultMap)).not.toBeNull();
  });
  it('every bySquad battle is a real mission or map', () => {
    for (const id of Object.keys(CONFIG.difficulty.bySquad || {})) expect(missionById(id) || resolveMap(id), id).toBeTruthy();
  });
  it('version is semver', () => expect(CONFIG.version).toMatch(/^\d+\.\d+\.\d+$/));
});
