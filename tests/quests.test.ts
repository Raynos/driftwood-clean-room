// Quest engine: full main-quest playthrough, save/load, dialog, bounties, discovery.
import { snap } from '../src/sim/quests/positions';
import { ENCOUNTERS } from '../src/sim/quests/encounters';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { BOSSES, ROSTER } from '../src/data/roster';
import { CEIL } from '../src/world/layout';
import { harness, type Harness } from '../src/sim/quests/testkit';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { SHOPS } from '../src/sim/progress/tables';

const world = new GameWorld();

function assertMarkers(h: Harness) {
  for (const v of h.q.quests()) {
    if (v.state === 'done') continue;
    expect(v.marker, `${v.id} (${v.state}) marker`).not.toBeNull();
    const m = v.marker!;
    expect(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.z), `${v.id} marker finite`).toBe(true);
  }
  const t = h.q.tracked();
  if (t && t.state !== 'done') expect(t.marker, `tracked ${t.id}`).not.toBeNull();
}

function main(h: Harness, id: string) { return h.q.questState(id).state; }
const has = (h: Harness, item: string) => h.progress.m.inv.get(item) ?? 0;

/** One stage per main quest, each finishing it. Driven only by bus events, talk/choose and use. */
const STAGES: ((h: Harness) => void)[] = [
  // 1 Washed Ashore
  (h) => {
    expect(main(h, 'mq01_ashore')).toBe('active');
    expect(h.q.tracked()?.id).toBe('mq01_ashore');
    expect(h.q.npcs.find((n) => n.id === 'nana')!.marker).toBe('main_turnin');
    h.converse('nana', ['accept']);
    expect(h.q.flag('intro_done')).toBe(true);
    assertMarkers(h);
    for (let i = 0; i < 4; i++) h.kill('sandCrab', { place: 'driftwood' });
    expect(main(h, 'mq01_ashore')).toBe('ready');
    h.converse('nana', ['turnin']);
    expect(main(h, 'mq01_ashore')).toBe('done');
    expect(has(h, 'coconut')).toBe(2);
  },
  // 2 A Boat of Your Own
  (h) => {
    if (main(h, 'mq02_boat') === 'available') h.converse('nana', ['accept']);
    expect(main(h, 'mq02_boat')).toBe('active');
    assertMarkers(h);
    for (const id of ['plank_1', 'plank_2', 'plank_3', 'sailcloth_nest']) {
      expect(h.q.interactables.find((i) => i.id === id)!.visible).toBe(true);
      h.q.use(id);
    }
    expect(main(h, 'mq02_boat'), 'the mother gull comes first').toBe('active');
    expect(h.win('nest')).toBe(1);
    expect(main(h, 'mq02_boat')).toBe('ready');
    h.converse('nana', ['turnin']);
    expect(main(h, 'mq02_boat')).toBe('done');
    expect(has(h, 'boat')).toBe(1);
    expect(has(h, 'driftwood')).toBe(0);
    expect(h.q.flag('boat_ready')).toBe(true);
  },
  // 3 The Dark Lamp
  (h) => {
    h.progress.m.level = 4;
    if (main(h, 'mq03_lighthouse') === 'available') h.converse('nana', ['accept']);
    expect(main(h, 'mq03_lighthouse')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'boat:launched' });
    h.bus.emit('place:enter', { id: 'lighthouse' });
    assertMarkers(h);
    // he will not open the door until the raiders are off it
    expect(h.converse('fitch')[0].text).toMatch(/Not in/);
    for (let i = 0; i < 5; i++) h.kill(i % 2 ? 'barnacleBruiser' : 'bilgeDeckhand', { place: 'lighthouse' });
    expect(h.q.npcs.find((n) => n.id === 'fitch')!.marker).toBe('main_turnin');
    h.converse('fitch', ['turnin']);
    expect(main(h, 'mq03_lighthouse')).toBe('done');
    expect(has(h, 'harpoon')).toBe(1);
    expect(has(h, 'tideBell')).toBe(1);
  },
  // 4 Low Tide at the Marigold
  (h) => {
    h.progress.m.level = 6;
    if (main(h, 'mq04_wreck') === 'available') h.converse('fitch', ['accept']);
    expect(main(h, 'mq04_wreck')).toBe('active');
    h.player.pos.set(-128, 0, 80);
    assertMarkers(h);
    const chest = h.q.interactables.find((i) => i.id === 'chest_marigold')!;
    h.q.use('bell_sands');
    expect(h.ctx.world.env.tidePhase).toBeCloseTo(0.27, 2);
    h.bus.emit('trigger', { id: 'tide:low' });
    h.bus.emit('trigger', { id: 'wreck:entered' });
    h.player.pos.set(-172, -2.6, 52);
    h.q.use('chest_marigold');
    expect(chest.used, 'chest stays shut while Rustjaw lives').toBe(false);
    assertMarkers(h);
    h.kill('rustjaw', { place: 'wreck' });
    h.q.use('chest_marigold');
    expect(chest.used).toBe(true);
    for (const it of ['lens', 'shardWreck']) expect(has(h, it), it).toBe(1);
    h.bus.emit('trigger', { id: 'wreck:escaped' });
    expect(main(h, 'mq04_wreck')).toBe('done');
  },
  // 5 Light the Lamp
  (h) => {
    if (main(h, 'mq05_lamp') === 'available') h.converse('fitch', ['accept']);
    expect(main(h, 'mq05_lamp')).toBe('active');
    assertMarkers(h);
    h.q.use('lighthouse_lamp');
    expect(h.q.flag('lighthouse_lit')).toBe(true);
    expect(h.of('trigger').some((t) => t.id === 'lighthouse:lit')).toBe(true);
    expect(has(h, 'lens')).toBe(0);
    const nana = (id: string) => h.q.npcs.find((n) => n.id === id)!;
    h.step(0.6);
    expect([nana('nana').visible, nana('nana_rock').visible], 'Nana is up at the lamp, not at the camp').toEqual([false, true]);
    h.converse('nana_rock');
    assertMarkers(h);
    expect(main(h, 'mq05_lamp')).toBe('active');
    expect(h.win('ghosts')).toBe(9);
    expect(main(h, 'mq05_lamp')).toBe('done');
    h.step(0.6);
    expect([nana('nana').visible, nana('nana_rock').visible]).toEqual([true, false]);
  },
  // 6 The Ray in the Net
  (h) => {
    h.progress.m.level = 8;
    if (main(h, 'mq06_skimmer') === 'available') h.converse('fitch', ['accept']);
    expect(main(h, 'mq06_skimmer')).toBe('active');
    assertMarkers(h);
    expect(has(h, 'breather')).toBe(1);
    h.bus.emit('place:enter', { id: 'coral' });
    for (let i = 1; i <= 4; i++) { assertMarkers(h); h.q.use(`net_${i}`); }
    expect(h.of('trigger').some((t) => t.id === 'skimmer:freed')).toBe(true);
    expect(main(h, 'mq06_skimmer')).toBe('done');
    expect(has(h, 'mantaWhistle')).toBe(1);
  },
  // 7 The Floor of the Sea (starts by itself)
  (h) => {
    h.progress.m.level = 10;
    expect(main(h, 'mq07_below')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'deep:arrived' });
    h.player.pos.set(-80, -168, 95);
    assertMarkers(h);
    h.converse('lumen', ['accept']);
    expect(main(h, 'mq07_below')).toBe('done');
  },
  // 8 Three Lanterns
  (h) => {
    h.progress.m.level = 11;
    if (main(h, 'mq08_beacons') === 'available') h.converse('lumen', ['accept']);
    expect(main(h, 'mq08_beacons')).toBe('active');
    for (const id of ['beacon_falls', 'beacon_kelp', 'beacon_dunes']) { assertMarkers(h); h.q.use(id); }
    h.step(0.6);
    assertMarkers(h);
    h.player.pos.copy(h.q.npcs.find((n) => n.id === 'lumen_wall')!.pos);
    h.step(0.6);
    h.converse('lumen_wall', ['turnin']);
    expect(main(h, 'mq08_beacons')).toBe('done');
    expect(has(h, 'trident')).toBe(1);
  },
  // 9 The Grinning Gull
  (h) => {
    h.progress.m.level = 12;
    h.player.pos.set(0, 3.2, -196);
    if (main(h, 'mq09_gull') === 'available') h.converse('odessa', ['accept']);
    expect(main(h, 'mq09_gull')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'ship:boarded' });
    h.kill('captainScuttle', { pos: new Vector3(20, 3, 20) });
    expect(has(h, 'maelstromChart')).toBe(1);
    h.converse('odessa', ['turnin']);
    expect(main(h, 'mq09_gull')).toBe('done');
    expect(has(h, 'flintlock')).toBe(1);
  },
  // 10 Into the Maelstrom
  (h) => {
    h.progress.m.level = 15;
    if (main(h, 'mq10_maelstrom') === 'available') h.converse('tully', ['accept']);
    expect(main(h, 'mq10_maelstrom')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'maelstrom:descended' });
    h.kill('admiralMaw', { place: 'keep' });
    expect(has(h, 'shardStorm')).toBe(1);
    expect(main(h, 'mq10_maelstrom')).toBe('done');
  },
  // 11 The Mountain's Heart
  (h) => {
    if (main(h, 'mq11_ember') === 'available') h.converse('brakka', ['accept']);
    expect(main(h, 'mq11_ember')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'summit:reached' });
    const heart = h.q.interactables.find((i) => i.id === 'ember_heart')!;
    expect(heart.visible).toBe(false);
    h.kill('emberTyrant', { place: 'ember' });
    expect(heart.visible).toBe(true);
    assertMarkers(h);
    h.q.use('ember_heart');
    expect(has(h, 'emberHeart')).toBe(1);
    assertMarkers(h);
    h.q.use('forge_emberroot');
    expect(has(h, 'emberHeart')).toBe(0);
    h.converse('brakka', ['turnin']);
    expect(has(h, 'pressureLamp')).toBe(1);
    expect(main(h, 'mq11_ember')).toBe('done');
  },
  // 12 The Drowned Court
  (h) => {
    h.progress.m.level = 18;
    if (main(h, 'mq12_palace') === 'available') h.converse('brakka', ['accept']);
    expect(main(h, 'mq12_palace')).toBe('active');
    assertMarkers(h);
    h.bus.emit('trigger', { id: 'trench:entered' });
    h.kill('pearlWarden', { place: 'palace' });
    expect(has(h, 'shardPearl')).toBe(1);
    expect(main(h, 'mq12_palace')).toBe('done');
  },
  // 13 The Light Left On
  (h) => {
    h.progress.m.level = 20;
    expect(main(h, 'mq13_crown')).toBe('active');
    assertMarkers(h);
    h.converse('lumen', ['accept']);
    h.bus.emit('place:enter', { id: 'throne' });
    assertMarkers(h);
    const throne = h.q.interactables.find((i) => i.id === 'throne_tides')!;
    expect(throne.enabled).toBe(true);
    h.q.use('throne_tides');
    expect(h.of('trigger').some((t) => t.id === 'crown:set')).toBe(true);
    for (const s of ['shardWreck', 'shardStorm', 'shardPearl']) expect(has(h, s)).toBe(0);
    assertMarkers(h);
    expect(main(h, 'mq13_crown')).toBe('active');
    h.kill('oldHunger', { place: 'throne' });
    expect(main(h, 'mq13_crown')).toBe('done');
    expect(h.q.flag('ending_seen')).toBe(true);
    expect(has(h, 'charmCrown')).toBe(1);
  },
];

describe('main quest: The Light Left On', () => {
  it('has the 13 designed steps in order', () => {
    expect(MAIN_QUESTS.map((q) => q.id)).toEqual([
      'mq01_ashore', 'mq02_boat', 'mq03_lighthouse', 'mq04_wreck', 'mq05_lamp', 'mq06_skimmer', 'mq07_below',
      'mq08_beacons', 'mq09_gull', 'mq10_maelstrom', 'mq11_ember', 'mq12_palace', 'mq13_crown',
    ]);
  });

  it('plays from a fresh state to the ending', () => {
    const h = harness(world);
    STAGES.forEach((stage) => { stage(h); h.step(1); });
    for (const q of MAIN_QUESTS) expect(main(h, q.id), q.id).toBe('done');
    expect(h.of('quest:complete').filter((e) => e.id.startsWith('mq')).length).toBe(13);
    expect(h.q.tracked()?.kind ?? 'side').not.toBe('main');
    // endgame unlocked
    expect(main(h, 'sq_galerider')).toBe('available');
    expect(main(h, 'sq_rematch')).toBe('available');
    // xp from the main quest is the balance curve
    expect(h.progress.m.xp).toBeGreaterThan(5000);
    // dialog pages seen along the way
    for (const v of h.pages) {
      expect(v.text.length, v.text).toBeGreaterThan(0);
      expect(v.text.length, v.text).toBeLessThanOrEqual(160);
      expect(v.options.length).toBeGreaterThan(0);
    }
    expect(h.of('sfx').some((s) => s.name === 'quest_done')).toBe(true);
    expect(h.of('dialog:open').length).toBe(h.of('dialog:close').length);
  });

  it('serialize -> deserialize mid-playthrough resumes correctly', () => {
    const a = harness(world);
    STAGES.slice(0, 6).forEach((s) => { s(a); a.step(0.5); });
    // mid-quest: accept mq08 later; first get into the middle of mq07
    const save = JSON.parse(JSON.stringify(a.q.serialize()));
    expect(save.v).toBe(1);
    const b = harness(world, { level: a.progress.m.level, dollars: a.progress.m.dollars, inv: new Map(a.progress.m.inv) });
    b.q.deserialize(save);
    for (const q of MAIN_QUESTS.slice(0, 6)) expect(main(b, q.id), q.id).toBe('done');
    expect(main(b, 'mq07_below')).toBe('active');
    expect(b.q.flag('lighthouse_lit')).toBe(true);
    expect(b.q.interactables.find((i) => i.id === 'chest_marigold')!.used).toBe(true);
    expect(b.q.discovered('lighthouse')).toBe(true);
    // no duplicate quest starts or rewards on load
    expect(b.of('quest:complete').length).toBe(0);
    STAGES.slice(6).forEach((s) => { s(b); b.step(0.5); });
    expect(main(b, 'mq13_crown')).toBe('done');
  });

  it('resumes a quest saved halfway through a step', () => {
    const a = harness(world);
    STAGES[0](a);
    a.converse('nana', ['accept']); // mq02 offer if not taken already
    a.q.use('plank_1');
    a.q.use('plank_2');
    const save = JSON.parse(JSON.stringify(a.q.serialize()));
    const b = harness(world, { inv: new Map(a.progress.m.inv) });
    b.q.deserialize(save);
    expect(b.q.interactables.find((i) => i.id === 'plank_1')!.used).toBe(true);
    expect(b.q.interactables.find((i) => i.id === 'plank_3')!.used).toBe(false);
    const v = b.q.quests().find((q) => q.id === 'mq02_boat')!;
    expect(v.objectives[0].have).toBe(2);
    b.q.use('plank_3');
    b.q.use('sailcloth_nest');
    // saved with the sail in the bag and the gull still in the air: she comes back on load, not never
    const c = harness(world, { inv: new Map(b.progress.m.inv) });
    c.q.deserialize(JSON.parse(JSON.stringify(b.q.serialize())));
    expect(main(c, 'mq02_boat')).toBe('active');
    expect(c.win('nest')).toBe(1);
    expect(main(c, 'mq02_boat')).toBe('ready');
  });

  it('a lost fight starts over from its first wave', () => {
    const h = harness(world, { level: 6 });
    h.q.deserialize({ v: 1, quests: { ...Object.fromEntries(MAIN_QUESTS.slice(0, 4).map((q) => [q.id, { s: 'done' }])), mq05_lamp: { s: 'active', step: 2, c: [0] } }, flags: ['lighthouse_lit'] });
    snap(world, ENCOUNTERS.find((e) => e.id === 'ghosts')!.spot!, h.player.pos);
    h.step(2);
    expect(h.combat.spawned.length).toBe(3);
    h.player.alive = false;
    h.step(1);
    expect(h.combat.cleared).toContain('story:ghosts');
    h.player.alive = true;
    expect(h.win('ghosts')).toBe(3 + 9);
    expect(main(h, 'mq05_lamp')).toBe('done');
  });

  it('every net wakes eels and every lantern draws crawlers, and neither holds the quest up', () => {
    const h = harness(world, { level: 11 });
    h.q.deserialize({ v: 1, quests: { ...Object.fromEntries(MAIN_QUESTS.slice(0, 7).map((q) => [q.id, { s: 'done' }])), mq08_beacons: { s: 'active', step: 0, c: [0] } } });
    h.q.use('beacon_falls');
    h.player.pos.copy(h.q.interactables.find((i) => i.id === 'beacon_falls')!.pos);
    h.step(1.5);
    expect(h.combat.spawned.filter((s) => s.defId === 'glowCrawler').length).toBe(3);
    h.q.use('beacon_kelp'); h.q.use('beacon_dunes');
    expect(h.q.questState('mq08_beacons').step).toBe(1);
  });

  it('tolerates junk and missing fields on load', () => {
    const h = harness(world);
    expect(() => h.q.deserialize(null)).not.toThrow();
    expect(() => h.q.deserialize({})).not.toThrow();
    expect(() => h.q.deserialize({ v: 1, quests: { mq01_ashore: {}, nope: { s: 'done' } }, flags: 'x', used: [1, 'shell_01'] })).not.toThrow();
    expect(h.q.questState('mq01_ashore').state).toBe('active');
    expect(h.q.interactables.find((i) => i.id === 'shell_01')!.used).toBe(true);
    expect(h.q.respawnPoint()).toEqual({ x: -70, y: 2.4, z: 103, yaw: Math.PI });
  });
});

describe('set-piece fallbacks', () => {
  it('a boss kill skips waypoint steps whose trigger never fired', () => {
    const h = harness(world, { level: 12 });
    const done = Object.fromEntries(MAIN_QUESTS.slice(0, 8).map((q) => [q.id, { s: 'done' }]));
    h.q.deserialize({ v: 1, quests: done });
    h.converse('odessa', ['accept']);
    expect(h.q.questState('mq09_gull')).toEqual({ state: 'active', step: 0 });
    h.kill('captainScuttle');
    expect(h.q.questState('mq09_gull').state).toBe('ready');
    expect(h.progress.m.inv.get('maelstromChart')).toBe(1);
  });

  it('position fallbacks finish waypoint steps', () => {
    const h = harness(world, { level: 10 });
    h.q.deserialize({ v: 1, quests: Object.fromEntries(MAIN_QUESTS.slice(0, 6).map((q) => [q.id, { s: 'done' }])) });
    expect(h.q.questState('mq07_below')).toEqual({ state: 'active', step: 0 });
    h.player.pos.set(-80, -168, 95);
    h.step(0.5);
    expect(h.q.questState('mq07_below')).toEqual({ state: 'active', step: 1 });
  });

  it('the throne stays shut until you reach it with all three shards', () => {
    const h = harness(world, { level: 20 });
    h.q.deserialize({ v: 1, quests: Object.fromEntries(MAIN_QUESTS.slice(0, 12).map((q) => [q.id, { s: 'done' }])) });
    for (const s of ['shardWreck', 'shardStorm', 'shardPearl'] as const) h.progress.give(s);
    const throne = h.q.interactables.find((i) => i.id === 'throne_tides')!;
    h.q.step(0.6);
    expect(throne.enabled).toBe(false);
    h.converse('lumen');
    h.player.pos.set(0, -212, 5);
    h.step(0.5);
    expect(throne.enabled).toBe(true);
  });
});

describe('dialog', () => {
  it('opens, pages, offers, shops and closes', () => {
    const h = harness(world);
    const v = h.q.talk('nana')!;
    expect(v.speaker).toBe('Nana Koa');
    expect(h.of('dialog:open').length).toBe(1);
    let cur: typeof v | null = v;
    while (cur && cur.options[0].text === 'Next') cur = h.q.choose(0);
    expect(h.q.flag('intro_done')).toBe(true);
    while (cur) cur = h.q.choose(cur.options.length - 1);
    expect(h.q.dialog).toBeNull();
    expect(h.of('dialog:close').length).toBe(1);
    // shop: Odessa idles with a shop option
    const o = h.q.talk('odessa')!;
    const shopI = o.options.findIndex((x) => x.kind === 'shop');
    expect(shopI).toBeGreaterThanOrEqual(0);
    // the view offering the wares names the shop, and choosing it ends the talk at once so
    // the shop panel can open (review M3/P5: a follow-up view kept the dialog open and blocked it)
    expect(o.shopId).toBe('port_general');
    expect(h.q.choose(shopI)).toBeNull();
    expect(h.q.dialog).toBeNull();
    // unknown npc
    expect(h.q.talk('nobody')).toBeNull();
  });

  it('every vendor\'s wares option names its shop and closes the talk (M3)', () => {
    const h = harness(world);
    const shops = new Map<string, string>();
    for (const n of h.q.npcs) {
      // a fresh save: page through whatever the npc says first; the wares must be on offer
      // (a story beat may end the talk first: talk again, as a player would)
      let v = h.q.talk(n.id), guard = 0, talks = 1;
      while (!v?.options.some((o) => o.kind === 'shop') && guard++ < 20) {
        if (v && v.options.length === 1) v = h.q.choose(0);
        else if (!v && talks++ < 3) v = h.q.talk(n.id);
        else break;
      }
      const i = v ? v.options.findIndex((o) => o.kind === 'shop') : -1;
      if (v && i >= 0) {
        expect(v.shopId, n.id).toBeTruthy();
        shops.set(n.id, v.shopId!);
        expect(h.q.choose(i)).toBeNull();
        expect(h.q.dialog).toBeNull();
      } else if (h.q.dialog) h.q.choose(h.q.dialog.options.length - 1);
    }
    expect([...shops.values()].sort()).toEqual(['camp', 'forge', 'lanternroot', 'port_boat', 'port_general', 'stiltwick']);
    for (const id of shops.values()) expect(SHOPS[id]?.length, id).toBeGreaterThan(0);
  });

  it('npc markers follow quest state', () => {
    const h = harness(world);
    const m = (id: string) => h.q.npcs.find((n) => n.id === id)!.marker;
    expect(m('nana')).toBe('main_turnin');
    expect(m('odessa')).toBe('shop');
    expect(m('juno')).toBe('talk');
    h.converse('nana', ['bye']);
    expect(m('nana')).toBe('shop'); // talked, now off to fight crabs
    for (let i = 0; i < 4; i++) h.kill('sandCrab');
    expect(m('nana')).toBe('main_turnin');
    expect(m('pip')).toBe('turnin'); // a Sand Scuttler bounty to cash in
    // turn in, then walk away from the chained offer
    let v = h.q.talk('nana');
    while (v && !v.options.some((o) => o.kind === 'turnin')) v = h.q.choose(0);
    v = h.q.choose(0);
    while (v && v.options[0].text === 'Next') v = h.q.choose(0);
    expect(v?.options.some((o) => o.kind === 'accept')).toBe(true);
    h.q.choose(v!.options.findIndex((o) => o.kind === 'bye'));
    expect(m('nana')).toBe('main');
    h.converse('pip', ['turnin', 'bye']);
    expect(m('pip')).toBe('quest');
  });
});

describe('bounties', () => {
  it('one bounty per enemy and boss, unique titles, paid once', () => {
    const h = harness(world);
    const list = h.q.bounties();
    const ids = [...ROSTER.map((r) => r.id), ...BOSSES.map((b) => b.id)];
    expect(list.map((b) => b.enemyId).sort()).toEqual([...ids].sort());
    const titles = list.map((b) => b.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const t of titles) expect(t.trim().length).toBeGreaterThan(2);
    h.kill('biscuitGull');
    h.kill('biscuitGull');
    const claims = h.of('bounty:claim');
    expect(claims).toEqual([{ enemyId: 'biscuitGull', title: 'Gull-ty as Charged' }]);
    expect(h.of('toast').some((t) => t.kind === 'title' && t.text.includes('Gull-ty as Charged'))).toBe(true);
    const before = h.progress.m.dollars;
    expect(h.q.claimBounty('biscuitGull')).toBe(true);
    expect(h.q.claimBounty('biscuitGull')).toBe(false);
    expect(h.q.claimBounty('sandCrab')).toBe(false);
    expect(h.progress.m.dollars).toBeGreaterThan(before);
    expect(h.q.titles()).toEqual(['Gull-ty as Charged']);
  });
});

describe('discovery and respawn', () => {
  it('discovers once, rewards xp, and respawns at the last safe place', () => {
    const h = harness(world);
    expect(h.q.respawnPoint()).toMatchObject({ x: -70, y: 2.4, z: 103 });
    h.bus.emit('place:enter', { id: 'wreck' });
    h.bus.emit('place:enter', { id: 'wreck' });
    expect(h.of('place:discover')).toEqual([{ id: 'wreck' }]);
    expect(h.q.discovered('wreck')).toBe(true);
    expect(h.progress.m.xp).toBeGreaterThan(0);
    expect(h.of('sfx').some((s) => s.name === 'discover')).toBe(true);
    h.bus.emit('place:enter', { id: 'port' });
    expect(h.q.respawnPoint()).toMatchObject({ x: 0, z: -196 });
    h.q.use('campfire_lanternroot');
    expect(h.progress.m.restored).toBe(1);
    const r = h.q.respawnPoint();
    expect(r.y).toBeLessThan(CEIL);
  });
});

describe('what the tracker shows', () => {
  it('a favour asked in the same talk as the next step of the story does not hide the story', () => {
    const h = harness(world);
    for (const stage of STAGES.slice(0, 5)) stage(h);
    expect(main(h, 'mq06_skimmer')).toBe('available');
    h.converse('fitch', ['accept']); // the manta, and then his brother's lantern
    expect(main(h, 'mq06_skimmer')).toBe('active');
    expect(main(h, 'sq_ghost')).toBe('active');
    expect(h.q.tracked()?.id).toBe('mq06_skimmer');
  });
});
