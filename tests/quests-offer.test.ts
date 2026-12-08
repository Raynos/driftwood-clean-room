import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { harness } from '../src/sim/quests/testkit';
import { NPCS } from '../src/sim/quests/content/npcs';

const world = new GameWorld();

describe('a quest offer', () => {
  it('shows what it pays from the first page, and Accept is one tap from any page', () => {
    const h = harness(world);
    h.converse('nana', ['accept']);
    for (let i = 0; i < 4; i++) h.kill('sandCrab', { place: 'driftwood' });
    h.converse('nana', ['turnin']);
    h.step(0.5);
    // find someone with a quest to offer
    let v = null as ReturnType<typeof h.q.talk>;
    // (Pip pays a bounty before he offers anything: hear people out, then ask again)
    search: for (const n of NPCS) for (let k = 0; k < 3; k++) {
      v = h.q.talk(n.id);
      for (let i = 0; v && !v.offer && i < 20; i++) v = h.q.choose(0);
      if (v?.offer) break search;
      v = null;
    }
    expect(v?.offer).toBeTruthy();
    const o = v!.offer!;
    expect(o.name.length).toBeGreaterThan(0);
    expect(o.xp).toBeGreaterThan(0);
    expect(v!.page).toEqual({ i: 0, n: expect.any(Number) });
    const acc = v!.final!.findIndex((x) => x.kind === 'accept');
    expect(acc).toBe(0);
    // tap 2: skip to the choices and accept
    h.q.skipDialog();
    h.q.choose(acc);
    expect(h.q.quests().find((q) => q.id === o.id)?.state).toMatch(/active|ready/);
  });
});
