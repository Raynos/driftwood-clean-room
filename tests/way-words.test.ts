// Each tracker line is true where the player stands (halfway review U9, U11, #14).
import { describe, expect, it } from 'vitest';
import { deathWords, plainWay, wayWords, type WayFacts } from '../src/ui/wayWords';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { harness } from '../src/sim/quests/testkit';
import { GameWorld } from '../src/world/world';

const at = (f: Partial<WayFacts>): string | null => wayWords({ quest: 'mq01_ashore', step: 0, mode: 'ground', y: 3, deep: true, gliding: false, vent: null, low: 0, ebbing: false, near: 100, leg: null, ...f });

describe('the way line', () => {
  it('on Emberpeak: up the vent, out of it, and on to the ledge, never "Walk to the landing"', () => {
    const climb = { quest: 'mq11_ember', leg: { kind: 'vent', to: "Emberpeak's ledge 1" } };
    expect(at({ ...climb, vent: 'up', mode: 'air', y: 20 })).toBe('Let the vent carry you up');
    expect(at({ ...climb, vent: 'top', mode: 'air', y: 50 })).toBe("Steer out and glide to Emberpeak's ledge 1");
    expect(at({ ...climb, gliding: true, mode: 'air', y: 48 })).toBe("Glide to Emberpeak's ledge 1");
  });
  it('the Sandpiper from the water is climbed into, not dived for (second review #6)', () => {
    expect(at({ quest: 'mq03_lighthouse', step: 0, mode: 'swim', y: -1, near: 9 })).toBe('Swim over and climb aboard');
    expect(at({ quest: 'mq03_lighthouse', step: 1, mode: 'swim', y: -1, near: 9 })).toBeNull();
  });
  it('to the Dry Deep: the boat, the dive, the whistle, the ride', () => {
    const q = { quest: 'mq07_below', leg: { kind: 'sail', to: 'the water over The Throne of Tides' } };
    expect(at({ ...q, mode: 'sail' })).toBe('Sail out over deep water');
    expect(at({ ...q, mode: 'sail', near: 20 })).toBe('Step off the boat here and dive');
    for (const y of [-0.4, -1.2, -12]) expect(at({ ...q, mode: 'swim', y })).toBe('Dive and whistle for Skimmer');
    // (in the shallows she cannot come, and the line went on asking for the whistle)
    expect(at({ ...q, mode: 'swim', y: -0.8, deep: false })).toBe('Swim out to deeper water');
    expect(at({ ...q, mode: 'ride', y: -78 })).toBe('Hold Z to dive, right through the floor');
    expect(at({ ...q, mode: 'ride', y: -40, touch: true })).not.toMatch(/\bZ\b/);
    expect(at({ ...q, mode: 'air', gliding: true, y: -84 })).toBe('Glide down to the floor');
  });
  it('after the Gull: alongside, or back up her net, and never to the isle she happens to pass (second review #7)', () => {
    const q = { quest: 'mq09_gull', step: 1, leg: { kind: 'sail', to: 'Skull Cove' } };
    expect(at({ ...q, mode: 'sail', near: 200 })).toBe('Sail after the Grinning Gull');
    expect(at({ ...q, mode: 'sail', near: 40 })).toBe('Sail alongside her and board');
    expect(at({ ...q, mode: 'swim', near: 20, leg: { kind: 'swim', to: 'Turtle Rock' } })).toBe('Swim to her side and climb the net');
    expect(at({ ...q, near: 5, leg: null })).toBeNull();
  });
  it('at the Marigold: the tide is spoken of while it is in, and nobody swims over dry sand', () => {
    const q = { quest: 'mq04_wreck', near: 10 };
    expect(at({ ...q, step: 1 })).toMatch(/sea is going out/);
    expect(at({ ...q, step: 3 })).toMatch(/Ring a tide bell/);
    expect(at({ ...q, step: 3, low: 1 })).toBeNull();
    expect(at({ ...q, step: 2, low: 1, near: 50, leg: { kind: 'swim', to: 'the chest' } })).toBe('Walk to the chest');
    expect(at({ ...q, step: 2, low: 1, near: 20, leg: { kind: 'swim', to: 'the chest' }, mode: 'swim' })).toMatch(/gap in her side/);
    expect(at({ ...q, step: 5, low: 1 })).toMatch(/Run/);
  });
  it('says what a riser is for, and never sends anybody to the island they stand on', () => {
    expect(plainWay('Walk to Forge Riser', { to: 'Forge Riser', here: 'The Throne of Tides', next: 'riser', goal: 'The Trench' })).toBe('To the Forge Riser: its bubbles lift you up');
    expect(plainWay('Walk to Driftwood Isle', { to: 'Driftwood Isle', here: 'Driftwood Isle', next: 'sail', goal: 'Lighthouse Rock' })).toBe('Walk down to your boat');
    expect(plainWay('Sail to Bosun Rustjaw', { to: 'x', here: 'Castaway Camp', next: null, goal: 'x', mode: 'ground' })).toBe('Take the boat to Bosun Rustjaw');
    expect(plainWay('Sail to The Trench', { to: 'x', here: null, next: null, goal: 'x', mode: 'ride' })).toBe('Ride to The Trench');
    expect(plainWay('Sail to Bosun Rustjaw', { to: 'x', here: null, next: null, goal: 'x', mode: 'sail' })).toBe('Sail to Bosun Rustjaw');
    expect(plainWay('Climb the meadow stair', { to: 'the top of the meadow stair', here: 'Driftwood Isle', next: 'walk', goal: 'x' })).toBe('Climb the meadow stair');
  });
  it('the death card names the place you wake at', () => {
    const world = new GameWorld();
    for (const [id, words] of [['camp', 'back to camp'], ['stiltwick', 'to Stiltwick'], ['port', 'to Port Barnacle'], ['lanternroot', 'to Lanternroot']] as const) {
      const h = harness(world, { level: 5 });
      h.bus.emit('place:enter', { id });
      const sp = h.q.respawnPoint();
      expect(deathWords(world.placeAt(sp.x, sp.y + 0.5, sp.z), false)).toBe(`The tide carries you ${words}.`);
    }
  });
  it('no step of the main story is marked with a nameless marker', () => {
    const world = new GameWorld();
    MAIN_QUESTS.forEach((def, i) => def.steps.forEach((_s, step) => {
      const h = harness(world, { level: def.level });
      h.q.deserialize({ quests: { ...Object.fromEntries(MAIN_QUESTS.slice(0, i).map((q) => [q.id, { s: 'done', step: 0, c: [] }])), [def.id]: { s: 'active', step, c: [] } }, flags: ['intro_done', 'boat_ready'] });
      expect(h.q.tracked()?.marker?.label, `${def.id} step ${step}`).toBeTruthy();
      expect(h.q.tracked()?.marker?.label, `${def.id} step ${step}`).not.toBe('the marker');
    }));
  });
});
