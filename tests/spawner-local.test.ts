// The spawn layout is local: each place lays out its camps from its own seed, its own ground and its own share
// of the budget, so a change to the ground in one place (a basin dug, a crest raised) moves only that place's
// camps. Here the ground of one place is dented and raised in turn, and every other place keeps every slot.
import { describe, expect, it } from 'vitest';
import { Env } from '../src/world/env';
import { getTerrain, type Terrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { PLACES } from '../src/world/layout';
import { generateSlots, LAIRS, PLACE_SLOTS, SLOT_BUDGET } from '../src/sim/combat/spawner';
import type { SlotDef } from '../src/sim/combat/types';

/** a copy of the zone's terrain with one heightfield pushed by dy inside a disc */
function edited(grid: 'upper' | 'lower', cx: number, cz: number, r: number, dy: number): Terrain {
  const T = getTerrain();
  const T2 = Object.assign(Object.create(Object.getPrototypeOf(T) as object) as Terrain, T, { [grid]: T[grid].slice() });
  const g = T2[grid];
  for (let j = 0; j < T.n; j++) {
    for (let i = 0; i < T.n; i++) {
      const x = T.origin + i * T.cell, z = T.origin + j * T.cell, d = Math.hypot(x - cx, z - cz);
      if (d < r) g[j * T.n + i] += dy * (1 - d / r);
    }
  }
  return T2;
}

/** a place's slots, without the zone-wide numbering (indices and camp ids shift when a place gains a camp) */
function byPlace(slots: SlotDef[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const first = new Map<string, number>();
  for (const s of slots) {
    if (!first.has(s.place)) first.set(s.place, s.camp);
    const key = `${s.camp - first.get(s.place)!} ${s.defId} ${s.kind} ${s.x.toFixed(3)} ${s.y.toFixed(3)} ${s.z.toFixed(3)}`;
    out.set(s.place, [...(out.get(s.place) ?? []), key]);
  }
  return out;
}

describe('the spawn layout is local', () => {
  const base = byPlace(generateSlots(new GameWorld(new Env(), getTerrain())));

  it('the places\' shares and the lairs make up the budget', () => {
    expect(Object.values(PLACE_SLOTS).reduce((a, b) => a + b, 0) + LAIRS.length).toBe(SLOT_BUDGET);
    for (const id of Object.keys(PLACE_SLOTS)) expect(PLACES.some((p) => p.id === id && p.band), id).toBe(true);
  });

  // [the place whose ground changes, heightfield, centre, radius, metres]: a deep basin, an island's ground
  const EDITS: [string, 'upper' | 'lower', number, number, number, number][] = [
    ['bonefields', 'lower', 75, 60, 30, -6],
    ['ember', 'upper', 212, 5, 40, 5],
  ];
  for (const [place, grid, cx, cz, r, dy] of EDITS) {
    it(`new ground in ${place} moves only ${place}'s camps`, () => {
      const now = byPlace(generateSlots(new GameWorld(new Env(), edited(grid, cx, cz, r, dy))));
      expect(now.get(place)).not.toEqual(base.get(place));
      for (const [id, list] of base) if (id !== place) expect(now.get(id), id).toEqual(list);
    });
  }
});
