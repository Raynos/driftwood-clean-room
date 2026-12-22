import { describe, expect, it } from 'vitest';
import { THRONE_LOOK, THRONE_STATES, throneStateFor, type ThroneFacts } from '../src/render/deep/throneState';
import { LANTERN_AT, liftAt } from '../src/render/deep/lanternSky';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';

const facts = (flags: string[], quests: Record<string, [string, number]> = {}, hunger = -1): ThroneFacts => ({
  flag: (id) => flags.includes(id), hunger,
  quest: (id) => ({ state: quests[id]?.[0] ?? 'locked', step: quests[id]?.[1] ?? 0 }),
});
const ALL = ['beacon_falls', 'beacon_kelp', 'beacon_dunes'];
const fin = (step: number, state = 'active'): Record<string, [string, number]> => ({ mq13_crown: [state, step] });

describe('the Throne of Tides', () => {
  it('is murk until the third lantern, then lit', () => {
    expect(throneStateFor(facts([]))).toBe('dark');
    expect(throneStateFor(facts(ALL.slice(0, 2)))).toBe('dark');
    expect(throneStateFor(facts(ALL))).toBe('lit');
    expect(throneStateFor(facts(['beacons_lit']))).toBe('lit');
  });
  it('opens once the last quest sends Kit there, and before he has to use it', () => {
    expect(throneStateFor(facts(ALL, fin(0)))).toBe('lit');
    for (const step of [1, 2]) { const s = throneStateFor(facts(ALL, fin(step))); expect(s).toBe('open'); expect(THRONE_LOOK[s].solid).toBe(false); }
  });
  it('follows the last fight and stays quiet after it', () => {
    expect(throneStateFor(facts([...ALL, 'crown_set'], fin(3), 0))).toBe('broken');
    expect(throneStateFor(facts([...ALL, 'crown_set'], fin(3), 1))).toBe('broken');
    expect(throneStateFor(facts([...ALL, 'crown_set'], fin(3), 2))).toBe('held');
    expect(throneStateFor(facts(ALL, fin(3, 'done')))).toBe('quiet');
    expect(throneStateFor(facts(['ending_seen']))).toBe('quiet');
  });
  it('only a ring that stands on the floor stops a body', () => {
    for (const s of THRONE_STATES) { const L = THRONE_LOOK[s]; if (L.solid) { expect(L.ring).toBe(1); expect(L.lift).toBe(0); } }
  });
});

describe('the great lanterns', () => {
  it('lift the sky from hanging to rest, a little past it and back', () => {
    expect(liftAt(0)).toBe(0); expect(liftAt(1)).toBe(1); expect(liftAt(3)).toBe(1);
    let top = 0; for (let t = 0; t <= 1; t += 0.01) top = Math.max(top, liftAt(t));
    expect(top).toBeGreaterThan(1.005); expect(top).toBeLessThan(1.15);
    expect(Math.abs(liftAt(0.99) - 1)).toBeLessThan(0.01);
  });
  it('stand where the quest has them', () => {
    for (const [id, [x, z]] of Object.entries(LANTERN_AT)) { const it = INTERACTABLES.find((i) => i.id === 'beacon_' + id)!; expect(Math.hypot(it.at[0] - x, it.at[1] - z)).toBeLessThan(3); }
  });
});
