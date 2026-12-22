// Happenings: each one runs start -> success and start -> fail.
import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { CEIL } from '../src/world/layout';
import { HAPPENINGS } from '../src/sim/quests/content/happenings';
import { spotProblem } from '../src/sim/quests/positions';
import { harness, type Harness } from '../src/sim/quests/testkit';

const world = new GameWorld();

function setup(level: number, x: number, y: number, z: number): Harness {
  const h = harness(world, { level });
  h.ctx.world.env.dayPhase = 0.3;
  h.ctx.world.env.tidePhase = 0.05;
  h.ctx.world.env.storm.active = false;
  h.player.pos.set(x, y, z);
  h.q.step(0.1);
  return h;
}

const ended = (h: Harness) => h.of('happening:end').map(({ id, success }) => ({ id, success }));

/** kill everything the happening spawned until it ends */
function killAll(h: Harness, id: string) {
  for (let guard = 0; guard < 20 && h.q.happening; guard++) {
    const live = h.combat.spawned.filter((s) => s.tag === `hap:${id}` && !h.of('enemy:death').some((d) => d.id === s.id));
    if (!live.length) break;
    for (const s of live) h.kill(s.defId, { id: s.id });
  }
}

describe('happenings', () => {
  it('has at least six, each of a different kind', () => {
    expect(HAPPENINGS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(HAPPENINGS.map((x) => x.type)).size).toBeGreaterThanOrEqual(6);
  });

  it('starts by itself after a few minutes when something suits the player', () => {
    const h = setup(2, -70, 2.4, 103);
    h.step(200);
    expect(h.q.happening, 'not during the intro').toBeNull();
    h.q.deserialize({ v: 1, quests: { mq01_ashore: { s: 'done' } } });
    h.step(140);
    expect(h.q.happening).toBeNull();
    h.step(30);
    expect(h.q.happening).not.toBeNull();
    expect(h.of('happening:start').length).toBe(1);
    expect(h.q.quests().some((q) => q.kind === 'happening' && q.marker)).toBe(true);
  });

  it('storm front: success by riding it out, fail by staying away', () => {
    const h = setup(10, 0, 0, 120);
    expect(h.q.startHappening('storm_front')).toBe(true);
    expect(h.ctx.world.env.storm.active).toBe(true);
    // on a rock in the middle of it nothing is ridden out: it wants you on the water
    h.player.pos.set(h.q.happening!.x, 0.5, h.q.happening!.z);
    h.step(5);
    expect(h.q.happening!.progress).toBe(0);
    // nor seventy metres under it
    h.player.mode = 'swim'; h.player.pos.y = -73;
    h.step(5);
    expect(h.q.happening!.progress).toBe(0);
    h.player.mode = 'sail';
    for (let t = 0; t < 120 && h.q.happening; t += 0.25) {
      h.player.pos.set(h.q.happening.x, 0.5, h.q.happening.z);
      h.q.step(0.25);
    }
    expect(ended(h)).toEqual([{ id: 'storm_front', success: true }]);
    // the banner says what a win paid
    expect(h.of('happening:end')[0]).toMatchObject({ dollars: 125, items: [{ item: 'stormglass' }] });
    h.step(10);
    expect(h.ctx.world.env.storm.active).toBe(false);

    const f = setup(10, 0, 0, 120);
    f.q.startHappening('storm_front');
    f.player.pos.set(0, -200, 0); // down in the Dry Deep, nowhere near the weather
    f.step(160);
    expect(ended(f)).toEqual([{ id: 'storm_front', success: false }]);
  });

  it('storm front brings the Gale-Rider above level 18', () => {
    const h = setup(19, 0, 0, 120);
    h.q.startHappening('storm_front');
    const rider = h.combat.spawned.find((s) => s.defId === 'galeRider');
    expect(rider).toBeTruthy();
    h.step(1);
    expect(h.q.happening).not.toBeNull();
    h.kill('galeRider', { id: rider!.id });
    expect(ended(h)).toEqual([{ id: 'storm_front', success: true }]);
    expect(h.combat.cleared).toContain('hap:storm_front');
  });

  for (const id of ['ghost_tide', 'pirate_raid', 'feeding_frenzy'] as const) {
    const def = HAPPENINGS.find((x) => x.id === id)!;
    for (const site of def.sites) {
      it(`${id} at ${site.id}: success and fail`, () => {
        const [x, z, k] = site.at!;
        const y = k === 'deep' ? -168 : 3;
        const lvl = site.band[1];
        const h = setup(lvl, x, y, z);
        if (def.night) h.ctx.world.env.dayPhase = 0.9;
        expect(h.q.startHappening(id, site.id)).toBe(true);
        expect(h.q.happening!.name).toBe(def.name);
        const first = h.combat.spawned.filter((s) => s.tag === `hap:${id}`);
        expect(first.length).toBe(def.perWave);
        for (const s of first) {
          expect(s.level).toBeGreaterThanOrEqual(site.band[0]);
          expect(s.level).toBeLessThanOrEqual(site.band[1]);
          expect(k === 'deep' ? s.y < CEIL : s.y > CEIL).toBe(true);
          expect(site.enemies).toContain(s.defId);
        }
        killAll(h, id);
        expect(ended(h)).toEqual([{ id, success: true }]);
        expect(h.combat.spawned.filter((s) => s.tag === `hap:${id}`).length).toBe((def.waves ?? 1) * (def.perWave ?? 0));
        expect(h.progress.m.xp).toBeGreaterThan(0);

        const f = setup(lvl, x, y, z);
        if (def.night) f.ctx.world.env.dayPhase = 0.9;
        f.q.startHappening(id, site.id);
        f.step(def.duration + 5);
        expect(ended(f)).toEqual([{ id, success: false }]);
        expect(f.combat.cleared).toContain(`hap:${id}`);
      });
    }
  }

  it('ghost tide fails at dawn', () => {
    const h = setup(3, -110, 3, 97);
    h.ctx.world.env.dayPhase = 0.9;
    h.q.startHappening('ghost_tide', 'driftwood_west');
    h.step(2);
    h.ctx.world.env.dayPhase = 0.1;
    h.step(1);
    expect(ended(h)).toEqual([{ id: 'ghost_tide', success: false }]);
  });

  it('low-tide dig: success by digging every spot, fail when the sea returns', () => {
    for (const site of HAPPENINGS.find((x) => x.id === 'low_tide_dig')!.sites) {
      const h = setup(5, site.at![0], -1.5, site.at![1]);
      h.ctx.world.env.tidePhase = 0.45;
      expect(h.q.startHappening('low_tide_dig', site.id)).toBe(true);
      const spots = h.q.interactables.filter((i) => i.id.startsWith(`dig_${site.id}_`));
      expect(spots.length).toBe(site.spots!.length);
      for (const s of spots) expect(s.visible && s.enabled).toBe(true);
      const before = h.progress.m.dollars;
      for (const s of spots) h.q.use(s.id);
      expect(ended(h)).toEqual([{ id: 'low_tide_dig', success: true }]);
      expect(h.progress.m.dollars).toBeGreaterThan(before);
      h.step(1);
      for (const s of spots) expect(s.visible).toBe(false);

      const f = setup(5, site.at![0], -1.5, site.at![1]);
      f.ctx.world.env.tidePhase = 0.45;
      f.q.startHappening('low_tide_dig', site.id);
      f.q.use(`dig_${site.id}_1`);
      f.ctx.world.env.tidePhase = 0.7; // the sea pours back in
      f.step(1);
      expect(ended(f)).toEqual([{ id: 'low_tide_dig', success: false }]);
    }
  });

  it('flying-fish race: success through every ring, fail on time', () => {
    for (const site of HAPPENINGS.find((x) => x.id === 'flying_fish_race')!.sites) {
      const h = setup(5, site.rings![0][0], 0.5, site.rings![0][1] + 30);
      h.player.mode = 'sail';
      expect(h.q.startHappening('flying_fish_race', site.id)).toBe(true);
      const rings = h.q.raceRings()!;
      expect(rings.length).toBe(site.rings!.length);
      for (let i = 0; i < rings.length; i++) {
        expect(h.q.nextRing()).toBe(i);
        h.player.pos.set(rings[i].x + 2, 0.8, rings[i].z);
        h.step(0.5);
      }
      expect(ended(h)).toEqual([{ id: 'flying_fish_race', success: true }]);
      expect(h.q.raceRings()).toBeNull();

      const f = setup(5, site.rings![0][0], 0.5, site.rings![0][1] + 30);
      f.player.mode = 'sail';
      f.q.startHappening('flying_fish_race', site.id);
      f.player.pos.set(rings[1].x, 0.8, rings[1].z); // skipping ring 1 does not count
      f.step(105);
      expect(ended(f)).toEqual([{ id: 'flying_fish_race', success: false }]);
    }
  });

  it('whale song: the whale sings, drops a cache on dry ground, success when opened', () => {
    const h = setup(12, -40, -198, -60);
    expect(h.q.startHappening('whale_song')).toBe(true);
    expect(h.q.whale()).not.toBeNull();
    const w0 = h.q.whale()!;
    expect(w0.y).toBeLessThan(CEIL);
    expect(w0.y).toBeGreaterThan(w0.y - 1);
    h.step(20);
    expect(h.q.whale()!.cache).toBeNull();
    h.step(10);
    const w = h.q.whale()!;
    expect(w.cache).not.toBeNull();
    const cache = h.q.interactables.find((i) => i.id === 'whale_cache')!;
    expect(cache.visible).toBe(true);
    expect(spotProblem(world, [cache.pos.x, cache.pos.z, 'deep'])).toBeNull();
    expect(cache.pos.y).toBeCloseTo(world.groundAt(cache.pos.x, cache.pos.z, -100), 3);
    h.q.use('whale_cache');
    expect(ended(h)).toEqual([{ id: 'whale_song', success: true }]);
    expect(h.progress.m.inv.get('glowcap')).toBe(2);

    const f = setup(12, -40, -198, -60);
    f.q.startHappening('whale_song');
    f.step(125);
    expect(ended(f)).toEqual([{ id: 'whale_song', success: false }]);
    expect(f.q.interactables.find((i) => i.id === 'whale_cache')!.visible).toBe(false);
  });

  it('only one at a time, and a save drops a running happening cleanly', () => {
    const h = setup(10, 0, 0, 120);
    h.q.startHappening('storm_front');
    h.q.startHappening('pirate_raid', 'port');
    expect(h.q.happening!.id).toBe('pirate_raid');
    expect(h.ctx.world.env.storm.active).toBe(false);
    const save = JSON.parse(JSON.stringify(h.q.serialize()));
    h.q.deserialize(save);
    expect(h.q.happening).toBeNull();
  });
});
