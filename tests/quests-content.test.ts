// Quest content: every authored position, every line of dialog, every side quest, collectibles.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { CEIL, PADS, PLACES } from '../src/world/layout';
import { NPCS } from '../src/sim/quests/content/npcs';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';
import { BOTTLES, CACHES, COLLECTIBLES, SHELLS, VISTAS } from '../src/sim/quests/content/collectibles';
import { HAPPENINGS } from '../src/sim/quests/content/happenings';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { block } from '../src/story';
import { SIDE_QUESTS } from '../src/sim/quests/content/side';
import { HappeningRunner, WHALE_CACHE_ID } from '../src/sim/quests/happenings';
import { padNear, snap, spotProblem, waterProblem } from '../src/sim/quests/positions';
import { harness, type Harness } from '../src/sim/quests/testkit';
import type { At, ObjDef, Page, QuestDef } from '../src/sim/quests/types';
import type { ItemId } from '../src/data/items';

const world = new GameWorld();
const DYNAMIC = HappeningRunner.dynamicDefs().filter((d) => d.id !== WHALE_CACHE_ID);
const ALL_IA = [...INTERACTABLES, ...COLLECTIBLES, ...DYNAMIC];

describe('positions', () => {
  it('every npc stands on rock, on the right layer, on or beside a build pad', () => {
    const bad: string[] = [];
    for (const n of NPCS) {
      // (one who lives on a built floor has no ground of their own here: tests/folk-reach.test.ts stands them on it)
      if (n.raised !== undefined) continue;
      const p = spotProblem(world, n.at);
      if (p) bad.push(`${n.id}: ${p}`);
      if (!n.wild && !padNear(n.at)) bad.push(`${n.id}: not on a pad`);
    }
    expect(bad).toEqual([]);
  });

  it('every interactable and collectible is on valid ground', () => {
    const bad: string[] = [];
    for (const d of ALL_IA) {
      const p = spotProblem(world, d.at);
      if (p) bad.push(`${d.id} ${d.at.join(',')}: ${p}`);
      if (d.onPad && !padNear(d.at)) bad.push(`${d.id}: camp/town object not on a pad`);
    }
    expect(bad).toEqual([]);
  });

  it('nothing stands on top of anything else', () => {
    const spots: [string, At][] = [...NPCS.map((n) => [n.id, n.at] as [string, At]), ...ALL_IA.map((d) => [d.id, d.at] as [string, At])];
    const close: string[] = [];
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      const [a, pa] = spots[i], [b, pb] = spots[j];
      if ((pa[2] === 'deep') !== (pb[2] === 'deep')) continue;
      if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 2) close.push(`${a} ~ ${b}`);
    }
    expect(close).toEqual([]);
  });

  it('snapped heights match the layer', () => {
    for (const d of [...NPCS.filter((n) => n.raised === undefined), ...ALL_IA]) {
      const y = snap(world, d.at).y;
      if (d.at[2] === 'deep') expect(y, d.id).toBeLessThan(CEIL);
      else if (d.at[2] === 'land') expect(y, d.id).toBeGreaterThan(1.5);
      else if (d.at[2] === 'tidal') expect(y >= -3.2 && y <= -1, d.id).toBe(true);
      else if (d.at[2] === 'shelf') expect(y >= -60 && y <= -3 && world.inWater(d.at[0], y + 0.5, d.at[1]), d.id).toBe(true);
      else expect(world.inWater(d.at[0], y + 0.5, d.at[1]), d.id).toBe(true); // the trench massif, down to the palace
    }
  });

  it('named npcs stand where the design puts them', () => {
    const at = (id: string) => NPCS.find((n) => n.id === id)!.at;
    const near = (id: string, x: number, z: number, r: number) => expect(Math.hypot(at(id)[0] - x, at(id)[1] - z), id).toBeLessThanOrEqual(r);
    near('nana', -71, 101, 1);
    near('pip', -71, 101, 6);
    near('fitch', -125, -140, 7);
    near('brakka', 165, 22, 5);
    near('gus', -208, 198, 3);
    for (const id of ['lumen', 'mote']) { near(id, -80, 95, 24); expect(at(id)[2]).toBe('deep'); }
    for (const id of ['odessa', 'tully']) near(id, 0, -200, 15);
    near('wren', -224, -4, 9);
    const looks = new Set(NPCS.map((n) => n.look));
    for (const l of ['nana', 'pip', 'fitch', 'odessa', 'tully', 'wren', 'gus', 'lumen', 'mote', 'brakka']) expect(looks.has(l), l).toBe(true);
    for (const l of looks) expect(/^(nana|pip|fitch|odessa|tully|wren|gus|lumen|mote|brakka|marin|villager_[a-f]|pirate_[a-c]|glimmer_[a-c])$/.test(l), l).toBe(true);
    expect(NPCS.length).toBeGreaterThanOrEqual(10 + 12);
  });

  it('set pieces sit where the design puts them', () => {
    const at = (id: string) => [...INTERACTABLES].find((d) => d.id === id)!.at;
    const near = (id: string, x: number, z: number, r: number) => expect(Math.hypot(at(id)[0] - x, at(id)[1] - z), id).toBeLessThanOrEqual(r);
    near('sailcloth_nest', -93, 80, 4);
    expect(snap(world, at('sailcloth_nest')).y).toBeCloseTo(PADS.find((p) => p.x === -93 && p.z === 80)!.y, 0);
    near('bell_sands', -128, 80, 3);
    near('bell_atoll', 70, 105, 2);
    near('bell_lastlight', 224, 224, 2);
    near('bell_stiltwick', -224, -4, 9);
    near('chest_marigold', -172, 52, 15);
    near('forge_emberroot', 165, 22, 2);
    near('throne_tides', 0, 0, 1);
    expect(snap(world, at('throne_tides')).y).toBeCloseTo(-212, 0);
    for (let i = 1; i <= 4; i++) {
      const y = snap(world, at(`net_${i}`)).y;
      expect(y >= -20 && y <= -8, `net_${i} at ${y}`).toBe(true);
    }
    expect(snap(world, at('ember_heart')).y).toBeGreaterThan(200);
    for (const [id, place] of [['beacon_falls', 'falls'], ['beacon_kelp', 'kelpwood'], ['beacon_dunes', 'dunes']]) {
      const a = at(id), pl = PLACES.find((p) => p.id === place)!;
      expect(Math.hypot(a[0] - pl.x, a[1] - pl.z), id).toBeLessThan(pl.r);
    }
  });

  it('happening sites and race courses are valid', () => {
    const bad: string[] = [];
    for (const h of HAPPENINGS) for (const s of h.sites) {
      if (s.at) { const p = spotProblem(world, s.at); if (p) bad.push(`${h.id}/${s.id}: ${p}`); }
      for (const [x, z] of s.rings ?? []) { const p = waterProblem(world, x, z); if (p) bad.push(`${h.id}/${s.id} ring ${x},${z}: ${p}`); }
    }
    expect(bad).toEqual([]);
  });

  it('collectibles reach every corner and every layer', () => {
    const all = [...BOTTLES, ...SHELLS, ...VISTAS, ...CACHES];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const inCorner = all.filter((d) => d.at[0] * sx > 150 && d.at[1] * sz > 150);
      expect(inCorner.length, `corner ${sx},${sz}`).toBeGreaterThanOrEqual(2);
    }
    for (const list of [BOTTLES, SHELLS, CACHES]) {
      expect(list.some((d) => d.at[2] === 'deep')).toBe(true);
      expect(list.some((d) => d.at[2] === 'shelf' || d.at[2] === 'massif')).toBe(true);
      expect(list.some((d) => d.at[2] === 'land' || d.at[2] === 'tidal')).toBe(true);
    }
    expect(CACHES.filter((c) => c.at[2] === 'tidal').length).toBeGreaterThanOrEqual(3);
    expect(VISTAS.some((v) => v.at[2] === 'deep')).toBe(true);
  });
});

const said = (p: Page) => (typeof p === 'string' ? p : p.say);

describe('dialog text', () => {
  const pages: [string, string][] = [];
  for (const n of NPCS) {
    for (const p of [...n.idle, ...(n.night ?? []), ...(n.after ?? []).map((a) => a.lines)]) for (const t of p) pages.push([n.id, said(t)]);
    if (n.shopLine) pages.push([n.id, n.shopLine]);
  }
  for (const q of [...MAIN_QUESTS, ...SIDE_QUESTS]) {
    for (const p of Object.values(q.text)) for (const t of p ?? []) pages.push([q.id, said(t)]);
    for (const s of q.steps) for (const o of s.objectives) if (o.kind === 'talk') for (const t of o.lines) pages.push([q.id, said(t)]);
  }
  it('every page is short enough to read on a phone', () => {
    const long = pages.filter(([, t]) => t.length > 140).map(([id, t]) => `${id} (${t.length}): ${t}`);
    expect(long).toEqual([]);
    for (const [id, t] of pages) expect(t.trim().length, id).toBeGreaterThan(0);
  });
  it('every beat is short: 1-6 pages in a main quest, where two people talk, 1-4 anywhere else', () => {
    for (const q of [...MAIN_QUESTS, ...SIDE_QUESTS]) {
      for (const p of Object.values(q.text)) if (p) expect(p.length >= 1 && p.length <= (q.kind === 'main' ? 6 : 4), q.id).toBe(true);
    }
    for (const n of NPCS) for (const p of [...n.idle, ...(n.night ?? []), ...(n.after ?? []).map((a) => a.lines)]) expect(p.length >= 1 && p.length <= 4, n.id).toBe(true);
  });
  it('there is a letter for every bottle, vistas have names, signs have text', () => {
    expect(block('letters').length).toBe(BOTTLES.length);
    for (const b of BOTTLES) expect((b.data!.text as string).length, b.id).toBeLessThanOrEqual(140);
    for (const v of VISTAS) expect((v.data!.name as string).length).toBeGreaterThan(3);
    for (const s of INTERACTABLES.filter((d) => d.kind === 'sign')) expect((s.data!.text as string).length, s.id).toBeLessThanOrEqual(140);
  });
});

describe('collectibles', () => {
  it('has 24 bottles, 40 shells, 10 vistas and 16 caches', () => {
    const h = harness(world);
    expect(h.q.collected('bottle')).toEqual({ found: 0, total: 24 });
    expect(h.q.collected('shell')).toEqual({ found: 0, total: 40 });
    expect(h.q.collected('vista')).toEqual({ found: 0, total: 10 });
    expect(h.q.collected('cache')).toEqual({ found: 0, total: 16 });
    expect(new Set(COLLECTIBLES.map((c) => c.id)).size).toBe(COLLECTIBLES.length);
  });

  it('collecting emits found/total and pays a set reward once', () => {
    const h = harness(world);
    for (const s of SHELLS) h.q.use(s.id);
    h.q.use(SHELLS[0].id);
    const ev = h.of('collect').filter((c) => c.kind === 'shell');
    expect(ev.length).toBe(40);
    expect(ev[39]).toMatchObject({ found: 40, total: 40 });
    expect(h.progress.m.inv.get('charmPearl')).toBe(1);
    expect(h.q.interactables.find((i) => i.id === SHELLS[0].id)!.used).toBe(true);
    for (const b of BOTTLES) h.q.use(b.id);
    expect(h.progress.m.inv.get('charmMoon')).toBe(1);
    for (const v of VISTAS) h.q.use(v.id);
    expect(h.q.collected('vista').found).toBe(10);
    for (const c of CACHES) h.q.use(c.id);
    expect(h.q.collected('cache').found).toBe(16);
  });

  it('tide bells call the low tide once you have the clapper', () => {
    const h = harness(world);
    h.ctx.world.env.tidePhase = 0.05;
    h.q.use('bell_atoll');
    expect(h.ctx.world.env.tidePhase).toBe(0.05);
    expect(h.of('toast').some((t) => t.kind === 'warn')).toBe(true);
    h.progress.give('tideBell');
    h.q.step(0.6);
    h.q.use('bell_atoll');
    expect(h.ctx.world.env.tidePhase).toBeCloseTo(0.27, 3);
    expect(h.of('interact')).toEqual([{ id: 'bell_atoll' }]);
  });
});

// ---- every side quest completable ----------------------------------------------------------

const ALL = new Map([...MAIN_QUESTS, ...SIDE_QUESTS].map((q) => [q.id, q]));
function prereqs(q: QuestDef, out = new Set<string>()): Set<string> {
  for (const r of q.requires?.quests ?? []) { if (!out.has(r)) { out.add(r); prereqs(ALL.get(r)!, out); } }
  return out;
}

function satisfy(h: Harness, q: QuestDef, o: ObjDef) {
  const env = h.ctx.world.env;
  const n = o.need ?? 1;
  switch (o.kind) {
    case 'kill': {
      if (o.night) env.dayPhase = 0.9;
      for (let i = 0; i < n; i++) h.kill(o.enemies[0], { place: o.place, rare: o.rare });
      break;
    }
    case 'collect':
      if (o.hint) for (const id of o.hint) { h.q.step(0.6); h.q.use(id); }
      else h.progress.give(o.item as ItemId, n);
      break;
    case 'talk': h.converse(o.npc, ['accept']); break;
    case 'use':
      if (o.night) { env.dayPhase = 0.9; h.q.step(0.6); }
      if (o.ids[0].startsWith('oyster')) env.tidePhase = 0.5; // (they show at low water only)
      for (const id of o.ids.slice(0, n)) { h.q.step(0.6); h.q.use(id); }
      break;
    case 'reach': if (o.place) h.bus.emit('place:enter', { id: o.place }); break;
    case 'trigger': h.bus.emit('trigger', { id: o.id }); break;
    case 'flag': h.q.setFlag(o.flag); break;
  }
}

describe('side quests', () => {
  it('there are at least 14, over every band, above and below', () => {
    expect(SIDE_QUESTS.length).toBeGreaterThanOrEqual(14);
    const bands = new Set(SIDE_QUESTS.map((q) => Math.min(6, Math.ceil(q.level / 3))));
    for (const b of [1, 2, 3, 4, 5, 6]) expect(bands.has(b), `band ${b}`).toBe(true);
    const deep = new Set(['lanternroot', 'dunes', 'falls', 'kelpwood', 'fleet', 'keep', 'forge', 'bonefields', 'throne', 'hollow', 'quarry', 'palace']);
    expect(SIDE_QUESTS.some((q) => deep.has(q.area))).toBe(true);
    expect(SIDE_QUESTS.some((q) => !deep.has(q.area))).toBe(true);
    // the sea keeps its toys: pearls to dive for, quest or no quest
    expect(INTERACTABLES.filter((i) => i.id.startsWith('clam_') && !i.visibleWhen).length).toBe(5);
    expect(new Set(SIDE_QUESTS.map((q) => q.id)).size).toBe(SIDE_QUESTS.length);
  });

  for (const q of SIDE_QUESTS) {
    it(`${q.id} (${q.name}) can be completed`, () => {
      const h = harness(world, { level: 20 });
      const save = { v: 1, quests: Object.fromEntries([...prereqs(q)].map((id) => [id, { s: 'done', step: 0, c: [] }])), flags: [...(q.requires?.flags ?? [])] };
      h.q.deserialize(save);
      h.progress.give('tideBell');
      h.ctx.world.env.dayPhase = 0.3;
      h.q.step(0.6);
      expect(h.q.questState(q.id).state, 'available').toBe('available');
      expect(h.q.npcs.find((n) => n.id === q.giver)!.marker).toMatch(/quest|main/);
      h.converse(q.giver!, ['accept']);
      expect(h.q.questState(q.id).state, 'accepted').not.toBe('available');
      for (let guard = 0; guard < 10 && h.q.questState(q.id).state === 'active'; guard++) {
        const st = h.q.questState(q.id);
        const v = h.q.quests().find((x) => x.id === q.id)!;
        expect(v.marker, `${q.id} step ${st.step} marker`).not.toBeNull();
        q.steps[st.step].objectives.forEach((o, i) => { if (!v.objectives[i].done) satisfy(h, q, o); });
        h.q.step(0.3);
      }
      if (h.q.questState(q.id).state === 'ready') {
        expect(h.q.npcs.find((n) => n.id === (q.turnIn ?? q.giver))!.marker).toBe('turnin');
        h.converse((q.turnIn ?? q.giver)!, ['turnin']);
      }
      expect(h.q.questState(q.id).state).toBe('done');
      for (const g of q.rewards.items ?? []) expect(h.progress.m.inv.get(g.item) ?? 0, g.item).toBeGreaterThanOrEqual(g.count ?? 1);
      expect(h.progress.m.xp).toBeGreaterThan(0);
    });
  }

  it('people have news once, after the quest it is about, then go back to their chatter', () => {
    const h = harness(world, { level: 20 });
    const say = () => { h.q.talk('odessa'); const v = h.q.dialog!.voice; h.q.choose(h.q.dialog!.options.length - 1); return v; };
    h.q.deserialize({ v: 1, quests: Object.fromEntries(MAIN_QUESTS.slice(0, 9).map((q) => [q.id, { s: 'done' }])) });
    expect(say()).toBe('folk.odessa.mq09_gull.1');
    expect(say()).toMatch(/^folk\.odessa\.day/);
  });

  it('views already taken in still count when Juno asks for them', () => {
    const h = harness(world, { level: 8 });
    h.q.deserialize({ v: 1, quests: Object.fromEntries(MAIN_QUESTS.slice(0, 5).map((q) => [q.id, { s: 'done' }])) });
    h.q.step(0.6);
    const views = ['vista_lookout', 'vista_lighthouse', 'vista_portgate'];
    for (const id of views) h.q.use(id);
    h.converse('juno', ['accept']);
    h.q.step(0.6);
    expect(h.q.questState('sq_vistas').state).toBe('done');
  });

  it('race the tide fails when the sea comes back', () => {
    const h = harness(world, { level: 6 });
    h.q.deserialize({ v: 1, quests: { mq01_ashore: { s: 'done' }, mq02_boat: { s: 'done' }, mq03_lighthouse: { s: 'done' } } });
    h.progress.give('tideBell');
    h.converse('wren', ['accept']);
    h.q.use('bell_stiltwick');
    const env = h.ctx.world.env;
    env.tidePhase = 0.5; h.step(0.5);
    h.q.use('oyster_1');
    env.tidePhase = 0.8; h.step(0.5);
    const v = h.q.quests().find((x) => x.id === 'sq_tide_race')!;
    expect(v.objectives[0].have).toBe(0);
    expect(h.of('toast').some((t) => t.kind === 'warn' && t.text.includes('tide'))).toBe(true);
  });

  it('race the tide: the oysters lie under the sea till it is out, come back for the next low tide, and pay at the end only', () => {
    const h = harness(world, { level: 6 }), env = h.ctx.world.env, O = ['oyster_1', 'oyster_2', 'oyster_3'];
    h.q.deserialize({ v: 1, quests: { mq01_ashore: { s: 'done' }, mq02_boat: { s: 'done' }, mq03_lighthouse: { s: 'done' } } });
    h.progress.give('tideBell');
    h.converse('wren', ['accept']);
    const have = () => h.q.quests().find((x) => x.id === 'sq_tide_race')!.objectives[0].have, shown = () => O.filter((id) => h.q.interactables.find((i) => i.id === id)!.visible).length;
    h.q.use('bell_stiltwick');
    env.tidePhase = 0; h.step(0.6);
    expect(shown()).toBe(0);
    O.forEach((id) => h.q.use(id));
    expect(have()).toBe(0);
    env.tidePhase = 0.5; h.step(0.6);
    expect(shown()).toBe(3);
    h.q.use('oyster_1'); h.q.use('oyster_2');
    env.tidePhase = 0.8; h.step(0.6);
    expect(have()).toBe(0);
    expect(h.progress.count('pearl')).toBe(0);
    env.tidePhase = 0.5; h.step(0.6);
    expect(shown()).toBe(3);
    O.forEach((id) => h.q.use(id));
    expect(h.progress.count('pearl')).toBe(0);
    h.converse('wren');
    expect(h.q.questState('sq_tide_race').state).toBe('done');
    expect(h.progress.count('pearl')).toBe(3);
  });

  it('ghost light only shows its lantern at night', () => {
    const h = harness(world, { level: 6 });
    h.q.deserialize({ v: 1, quests: Object.fromEntries(['mq01_ashore', 'mq02_boat', 'mq03_lighthouse', 'mq04_wreck', 'mq05_lamp'].map((id) => [id, { s: 'done' }])) });
    h.converse('fitch', ['accept']);
    const lantern = h.q.interactables.find((i) => i.id === 'amos_lantern')!;
    h.ctx.world.env.dayPhase = 0.3; h.step(0.6);
    expect(lantern.visible).toBe(false);
    h.ctx.world.env.dayPhase = 0.9; h.step(0.6);
    expect(lantern.visible).toBe(true);
    h.kill('lostSailor', { pos: new Vector3(-125, 5, -110) });
    expect(h.q.quests().find((x) => x.id === 'sq_ghost')!.objectives[0].have).toBe(0);
  });
});
