// Going ahead of the story must never stop it: what can be done only once counts whenever it was done.
import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { harness, type Harness } from '../src/sim/quests/testkit';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';
import { EventBus } from '../src/sim/bus';
import { createProgress } from '../src/sim/progress';
import type { SimContext } from '../src/sim/api';

const world = new GameWorld();
const step = (h: Harness, id: string) => h.q.questState(id).step;
const begin = (h: Harness, id: string) => {
  // every quest before it done, this one just taken
  const i = MAIN_QUESTS.findIndex((q) => q.id === id);
  expect(i, id).toBeGreaterThan(-1);
  const quests: Record<string, unknown> = {};
  for (const q of MAIN_QUESTS.slice(0, i)) quests[q.id] = { s: 'done', step: q.steps.length - 1, c: [] };
  quests[id] = { s: 'active', step: 0, c: [] };
  h.q.deserialize({ v: 1, quests, flags: ['intro_done'], used: [], kills: [], discovered: [] });
};
const reload = (h: Harness) => h.q.deserialize(JSON.parse(JSON.stringify(h.q.serialize())));

describe('ahead of the story', () => {
  it("Marin's chest opened before the bell is rung still counts, after a reload too", () => {
    const h = harness(world);
    begin(h, 'mq04_wreck');
    h.progress.give('tideBell', 1);
    h.kill('rustjaw');
    h.q.use('chest_marigold');
    expect(h.progress.count('lens')).toBe(1);
    expect(step(h, 'mq04_wreck')).toBe(0);
    reload(h); h.step(0.5);
    h.q.use('bell_sands'); h.step(0.5);
    h.bus.emit('trigger', { id: 'tide:low' }); h.step(0.5);
    h.bus.emit('trigger', { id: 'wreck:entered' }); h.step(0.5);
    // Rustjaw and the chest are behind them: only the way out is left
    expect(step(h, 'mq04_wreck')).toBe(5);
    expect(h.progress.count('lens')).toBe(1);
  });

  it('the forge fed early does not ask for a second Ember Heart', () => {
    const h = harness(world);
    begin(h, 'mq11_ember');
    h.kill('emberTyrant');
    h.q.use('ember_heart');
    h.q.use('forge_emberroot');
    expect(h.progress.count('emberHeart')).toBe(0);
    reload(h);
    h.bus.emit('trigger', { id: 'summit:reached' }); h.step(0.5);
    expect(h.q.questState('mq11_ember').state).toBe('ready');
  });

  it('a save already stuck asking for a spent Ember Heart goes on', () => {
    const h = harness(world);
    begin(h, 'mq11_ember');
    const s = h.q.serialize() as { quests: Record<string, unknown> };
    s.quests.mq11_ember = { s: 'active', step: 2, c: [0] };
    h.q.deserialize({ ...s, flags: ['intro_done', 'forge_lit'], used: ['ember_heart', 'forge_emberroot'], kills: ['emberTyrant'] });
    h.step(0.5);
    expect(h.q.questState('mq11_ember').state).toBe('ready');
  });

  it('Maw beaten before his quest gives the shard once, and is not asked for again', () => {
    const h = harness(world);
    h.kill('admiralMaw');
    const used = h.q.serialize() as { kills: string[] };
    begin(h, 'mq10_maelstrom');
    h.q.deserialize({ ...(h.q.serialize() as object), kills: used.kills });
    h.bus.emit('trigger', { id: 'maelstrom:descended' }); h.step(0.5);
    expect(h.q.questState('mq10_maelstrom').state).toBe('done');
    expect(h.progress.count('shardStorm')).toBe(1);
  });

  it('no main quest asks twice for a boss or for a thing that can be used once', () => {
    const once = new Set(INTERACTABLES.filter((d) => ['chest', 'lamp', 'forge', 'door', 'net', 'throne', 'questItem'].includes(d.kind)).map((d) => d.id));
    let seen = 0;
    for (const q of MAIN_QUESTS) for (const s of q.steps) for (const o of s.objectives) {
      if (o.kind === 'kill' && ['rustjaw', 'captainScuttle', 'admiralMaw', 'emberTyrant', 'pearlWarden', 'oldHunger'].includes(o.enemies[0])) { seen++; expect(o.past, `${q.id} ${o.text}`).toBe(true); }
      if (o.kind === 'use' && o.ids.some((id) => once.has(id))) { seen++; expect(o.night, `${q.id} ${o.text}`).toBeFalsy(); }
    }
    expect(seen).toBeGreaterThan(9);
  });
});

describe('the shops leave quest goods alone', () => {
  it('sells only what no quest in hand still needs', () => {
    const p = createProgress({ bus: new EventBus() } as unknown as SimContext);
    p.give('driftwood', 5);
    p.holdFor!((id) => (id === 'driftwood' ? 3 : 0));
    expect(p.spare!('driftwood')).toBe(2);
    expect(p.sell('driftwood', 5)).toBe(false);
    expect(p.sell('driftwood', 2)).toBe(true);
    expect(p.count('driftwood')).toBe(3);
    expect(p.sell('driftwood', 1)).toBe(false);
    expect(p.count('driftwood')).toBe(3);
  });
});
