// Quest snags from the blind phone playtest p1 (docs/playtest/p1/report.md).
import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { harness } from '../src/sim/quests/testkit';

const world = new GameWorld();

describe('playtest p1 quest snags', () => {
  it('planks in the bag count for the boat, wherever they came from; the marker still points at a beach plank, the nearest', () => {
    const h = harness(world);
    h.converse('nana', ['accept']);
    for (let i = 0; i < 4; i++) h.kill('sandCrab', { place: 'driftwood' });
    h.converse('nana', ['turnin']);
    if (h.q.questState('mq02_boat').state === 'available') h.converse('nana', ['accept']);
    h.progress.give('driftwood', 3);
    const v = h.q.quests().find((q) => q.id === 'mq02_boat')!;
    expect(v.objectives[0]).toMatchObject({ have: 3, need: 3, done: true });
    h.progress.take('driftwood', 3);
    const w = h.q.quests().find((q) => q.id === 'mq02_boat')!;
    expect(w.objectives[0].have).toBe(0);
    const p = h.player.pos, planks = h.q.interactables.filter((i) => /^plank_[123]$/.test(i.id)).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p));
    expect(Math.hypot(w.marker!.x - planks[0].pos.x, w.marker!.z - planks[0].pos.z)).toBeLessThan(1);
  });

  it('Pip does not ask for Old Pincer twice: a Pincer already beaten counts', () => {
    const h = harness(world);
    h.converse('nana', ['accept']);
    for (let i = 0; i < 4; i++) h.kill('sandCrab', { place: 'driftwood' });
    h.converse('nana', ['turnin']);
    h.kill('oldPincer', { place: 'driftwood' });
    expect(h.q.questState('sq_pincer').state).toBe('available');
    if (h.q.questState('sq_pincer').state === 'available') h.converse('pip', ['accept']);
    expect(['ready', 'done']).toContain(h.q.questState('sq_pincer').state);
  });
});
