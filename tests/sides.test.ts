// The side quests, played (docs/v3/handover/sides.md): what somebody who takes one needs the game to do.
import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress, LOOT, SHOPS } from '../src/sim/progress';
import { GameWorld } from '../src/world/world';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { SIDE_QUESTS } from '../src/sim/quests/content/side';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';
import { generateSlots, LAIRS } from '../src/sim/combat/spawner';
import type { KillObj } from '../src/sim/quests/types';
import { HAPPENINGS } from '../src/sim/quests/content/happenings';
import type { HappeningRunner } from '../src/sim/quests/happenings';
import { harness, type Harness } from '../src/sim/quests/testkit';
import { clockWords } from '../src/ui/quiet';
import type { ItemId } from '../src/data/items';
import { KEEPER, WISHABLE, pickWish, wishFlag } from '../src/sim/progress/wish';

const world = new GameWorld();
const DAY = 0.3, NIGHT = 0.88;

/** a save with the main story done up to (not with) `n` quests, by day at high water */
function at(n: number, level = 12): Harness {
  const h = harness(world, { level });
  h.q.deserialize({ v: 1, quests: Object.fromEntries(MAIN_QUESTS.slice(0, n).map((q) => [q.id, { s: 'done' }])) });
  h.ctx.world.env.dayPhase = DAY; h.ctx.world.env.tidePhase = 0.05; h.ctx.world.env.dusk = false;
  h.q.step(0.6);
  return h;
}
const view = (h: Harness, id: string) => h.q.quests().find((q) => q.id === id)!;

describe('a side quest just taken', () => {
  it('is the one the tracker shows', () => {
    const h = at(8);
    h.converse('fitch', ['accept']);
    expect(view(h, 'sq_ghost').state).toBe('active');
    expect(h.q.tracked()?.id).toBe('sq_ghost');
  });

  it('names what it sends you to', () => {
    const bare: string[] = [];
    for (const q of SIDE_QUESTS) for (const s of q.steps) for (const o of s.objectives) {
      const ids = o.kind === 'use' ? o.ids : o.kind === 'collect' ? o.hint ?? [] : [];
      for (const id of ids) {
        const def = INTERACTABLES.find((i) => i.id === id);
        if (def && (def.kind === 'questItem' || def.kind === 'pickup' || def.kind === 'lever' || def.kind === 'door') && !def.data?.name && !def.give?.length) bare.push(`${q.id}: ${id}`);
      }
    }
    expect(bare).toEqual([]);
  });

  it('never pays with a charm its own foe drops the first time', () => {
    const twice: string[] = [];
    for (const q of SIDE_QUESTS) for (const { item } of q.rewards.items ?? []) {
      if (!item.startsWith('charm')) continue;
      for (const [foe, t] of Object.entries(LOOT)) if (t.first?.items?.some((i) => i.id === item)) twice.push(`${q.id}: ${item} from ${foe}`);
    }
    expect(twice).toEqual([]);
  });
});

describe('Ghost Light by day', () => {
  it('says how long till dark, and waiting at the spot brings it on', () => {
    const h = at(8), env = h.ctx.world.env;
    h.converse('fitch', ['accept']);
    const q = h.q.tracked()!;
    expect(q.clock).toBe('night');
    expect(clockWords(q.clock, env)).toMatch(/^Dark in \d+:\d\d$/);
    h.player.pos.set(q.marker!.x + 40, q.marker!.y, q.marker!.z);
    h.step(1);
    expect(env.dusk, 'not from afar').toBe(false);
    h.player.pos.set(q.marker!.x + 3, q.marker!.y, q.marker!.z);
    h.step(1);
    expect(env.dusk).toBe(true);
    let t = 0;
    for (; t < 60 && !env.isNight; t += 0.25) { env.step(0.25); h.q.step(0.25); }
    expect(t, 'seconds to nightfall').toBeLessThan(15);
    h.step(1);
    expect(env.dusk).toBe(false);
    expect(h.q.tracked()!.clock).toBeUndefined();
    expect(h.of('toast').filter((x) => x.text.includes('wait for the dark')).length).toBe(1);
    env.dayPhase = DAY;
  });
  it('does not hurry a night that is there already', () => {
    const h = at(8), env = h.ctx.world.env;
    env.dayPhase = NIGHT;
    h.converse('fitch', ['accept']);
    const m = h.q.tracked()!.marker!;
    h.player.pos.set(m.x, m.y, m.z);
    h.step(1);
    expect(env.dusk).toBe(false);
    env.dayPhase = DAY;
  });
});

describe('Emerald Fever', () => {
  it('shows a green one after a few brown ones, on Mossback only', () => {
    const h = at(8);
    h.converse('barnaby', ['accept']);
    expect(view(h, 'sq_emerald').state).toBe('active');
    const green = () => h.combat.spawned.filter((s) => s.defId === 'mossSkink' && s.rare).length;
    for (let i = 0; i < 6; i++) h.kill('mossSkink', { place: 'camp' });
    expect(green()).toBe(0);
    for (let i = 0; i < 3; i++) h.kill('mossSkink', { place: 'mossback' });
    expect(green()).toBe(0);
    h.kill('mossSkink', { place: 'mossback' });
    expect(green()).toBe(1);
    h.kill('mossSkink', { place: 'mossback', rare: true });
    expect(view(h, 'sq_emerald').state).toBe('ready');
    for (let i = 0; i < 6; i++) h.kill('mossSkink', { place: 'mossback' });
    expect(green()).toBe(1);
  });
});

describe('happenings nobody came to', () => {
  it('end without a word; one you joined says how it went', () => {
    const h = at(4, 5);
    h.player.pos.set(120, 5, 120);
    h.q.startHappening('pirate_raid');
    const before = h.of('toast').length;
    h.step(30); // (given up at once, this far off, so that the next can come)
    expect(h.q.happening).toBeNull();
    expect(h.of('happening:end').at(-1)).toEqual({ id: 'pirate_raid', success: false, joined: false });
    expect(h.of('toast').slice(before).filter((t) => t.text.includes('spoons'))).toEqual([]);
    h.q.startHappening('pirate_raid');
    h.player.pos.set(h.q.happening!.x, 5, h.q.happening!.z);
    h.step(1);
    h.player.pos.set(120, 5, 120);
    h.step(160);
    expect(h.of('happening:end').at(-1)!.joined).toBe(true);
    expect(h.of('toast').some((t) => t.text.includes('spoons'))).toBe(true);
  });
  it('leave time for the fight to whoever walks there', () => {
    const h = at(17, 5), [x, z] = HAPPENINGS.find((d) => d.id === 'feeding_frenzy')!.sites.find((s) => s.id === 'quarry_wisps')!.at!;
    h.player.pos.set(x + 60, -200, z);
    h.q.startHappening('feeding_frenzy', 'quarry_wisps');
    h.step(70); expect(h.q.happening!.remaining).toBeLessThan(31);
    h.player.pos.set(x + 10, -200, z); h.step(0.5);
    expect(h.q.happening!.remaining).toBeGreaterThan(78);
    h.step(20); expect(h.q.happening!.remaining).toBeLessThan(61);
  });
  it('do not call a walker from two isles off, and one sailed away from makes room for the next', () => {
    const h = at(4, 5), raid = HAPPENINGS.find((d) => d.id === 'pirate_raid')!, [x, z] = raid.sites[0].at!;
    const hap = (h.q as unknown as { hap: HappeningRunner }).hap;
    h.player.pos.set(x + 120, 5, z); (h.player as { mode: string }).mode = 'ground';
    expect(hap.candidates(raid).map((s) => s.id)).not.toContain(raid.sites[0].id);
    (h.player as { mode: string }).mode = 'sail';
    expect(hap.candidates(raid).map((s) => s.id)).toContain(raid.sites[0].id);
    h.q.startHappening('pirate_raid', raid.sites[0].id);
    h.player.pos.set(x + 200, 5, z); h.step(1);
    expect(h.q.happening).toBeNull();
  });
});

describe('gifts and shelves', () => {
  const rig = () => {
    const bus = new EventBus(), toasts: string[] = [];
    bus.on('toast', (e) => toasts.push(e.text));
    const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world: {}, quests: { flag: () => true }, rand: () => 0.5 } as unknown as SimContext;
    return { p: createProgress(ctx), toasts };
  };
  it('a charm you have already is paid for, at what a shop would give for it (Lightning in a Bottle paid 1,330)', () => {
    const { p, toasts } = rig(), id: ItemId = 'charmGull';
    p.give(id);
    const had = p.sheet.dollars;
    expect(p.giftPay(id)).toBe(p.sellPrice(id));
    p.give(id);
    p.give('charmStorm');
    expect(p.giftPay('charmStorm')).toBeLessThan(380);
    expect(p.count(id)).toBe(1);
    expect(p.sheet.dollars - had).toBe(p.giftPay(id));
    expect(toasts.some((t) => t.includes('already'))).toBe(true);
  });
  it('marks breath snacks as no use once breath never runs out', () => {
    const { p } = rig();
    const shop = Object.keys(SHOPS).find((s) => SHOPS[s as keyof typeof SHOPS].some((e) => e.id === 'bubbleweed'))!;
    const row = () => p.shop(shop).find((e) => e.id === 'bubbleweed')!;
    expect(row().useless).toBeFalsy();
    p.give('breather');
    expect(row().useless).toBe(true);
  });
});

describe('something to save for', () => {
  const none = () => false;
  it('is the next fitting that suits the hero, once there is a boat; the player\'s own choice wins', () => {
    const own = new Set<ItemId>(), has = (id: ItemId) => own.has(id);
    expect(pickWish(has, 3, none)).toBeNull();
    own.add('boat');
    expect(pickWish(has, 3, none)).toMatchObject({ id: 'sailTrim', shop: 'port_boat', chosen: false });
    expect(pickWish(has, 3, (f) => f === wishFlag('charmTurtle'))).toMatchObject({ id: 'charmTurtle', chosen: true });
    own.add('sailTrim');
    expect(pickWish(has, 5, none)!.id).toBe('boatLantern');
    // a wish bought is no wish: the next one takes its place
    own.add('charmTurtle');
    expect(pickWish(has, 5, (f) => f === wishFlag('charmTurtle'))!.id).toBe('boatLantern');
    // nothing that needs something else first
    own.add('boatLantern'); own.add('keelIron'); own.add('hullTar'); own.add('sailReef');
    expect(pickWish(has, 10, none)!.id).toBe('keelLead');
    for (const id of WISHABLE) own.add(id);
    expect(pickWish(has, 20, none)).toBeNull();
  });
  it('every shop that sells one has a keeper with a name and a place', () => {
    for (const s of Object.keys(SHOPS)) expect(KEEPER[s], s).toBeDefined();
  });
});

describe('a view taken in', () => {
  it('puts what lies about it on the map until it is found', () => {
    const h = at(4, 5);
    expect(h.q.spied()).toEqual([]);
    h.q.use('vista_lookout');
    const seen = h.q.spied();
    expect(seen.length).toBeGreaterThan(5);
    const v = h.q.interactables.find((i) => i.id === 'vista_lookout')!;
    for (const s of seen) expect(Math.hypot(s.pos.x - v.pos.x, s.pos.z - v.pos.z)).toBeLessThan(95);
    expect(h.of('toast').some((t) => t.text.includes(`You spot ${seen.length} things`))).toBe(true);
    const one = seen.find((s) => s.kind === 'shell')!;
    h.q.use(one.id);
    expect(h.q.spied().some((s) => s.id === one.id)).toBe(false);
  });
});

describe('what a side quest asks for is there', () => {
  it('Last Light keeps the three anglers The Last Bell wants (it asked for five and had two, and none came back while you stood by)', () => {
    const q = SIDE_QUESTS.find((d) => d.id === 'sq_lastlight')!, o = q.steps[1].objectives[0];
    expect(generateSlots(world).filter((s) => s.place === 'lastlight' && s.defId === 'trenchAngler').length).toBeGreaterThanOrEqual(o.need!);
  });

  it('a hunt for the Gale-Rider brings its storm soon, and the mark is called by its name', () => {
    const h = at(MAIN_QUESTS.length, 20);
    h.q.setFlag('ending_seen');
    h.converse('odessa');
    expect(view(h, 'sq_galerider').marker!.label).toBe('Gale-Rider');
    h.player.pos.set(-180, 0, -180); h.player.mode = 'sail';
    h.q.step(30);
    expect(h.q.happening?.id).toBe('storm_front');
    // the mark is on her storm, not on Stormwatch
    const m = view(h, 'sq_galerider').marker!, s = h.q.happening!;
    expect(Math.hypot(m.x - s.x, m.z - s.z)).toBeLessThan(10);
    // and once she is beaten, no more storms are sent for
    h.kill('galeRider', { id: h.combat.spawned.find((e) => e.defId === 'galeRider')!.id });
    expect(view(h, 'sq_galerider').state).toBe('ready');
    h.step(60);
    expect(h.q.happening).toBeNull();
  });

  it('a hunt never runs dry: an empty ground is filled again for the quest in hand, once, while it still wants more', () => {
    const h = at(MAIN_QUESTS.length, 18), asked: string[] = [];
    h.ctx.combat.restock = (place, ids) => { asked.push(`${place}:${ids.join()}`); return 1; };
    h.progress.give('tideBell');
    h.converse('margo');
    h.player.pos.set(224, 6.4, 224);
    h.ctx.world.env.dayPhase = NIGHT;
    h.q.step(0.3); h.q.use('bell_lastlight'); h.q.step(0.3);
    for (let t = 0; t < 7; t += 0.25) h.q.step(0.25);
    expect(asked).toEqual(['lastlight:trenchAngler']);
    for (let i = 0; i < 3; i++) h.kill('trenchAngler', { place: 'lastlight' });
    for (let t = 0; t < 14; t += 0.25) h.q.step(0.25);
    expect(asked.length).toBe(1);
  });

  it('each echo of Seconds, Anyone? is marked where it haunts (Scuttle: Skull Cove, not the middle of the sea)', () => {
    const h = at(MAIN_QUESTS.length, 20), q = SIDE_QUESTS.find((d) => d.id === 'sq_rematch')!;
    h.q.setFlag('ending_seen');
    h.converse(q.giver!);
    expect(view(h, q.id).state).toBe('active');
    const left = new Set(q.steps[0].objectives.map((o) => (o as KillObj).enemies[0]));
    // the mark goes to the nearest still standing: lay each to rest where it says
    for (let i = 0; i < 5; i++) {
      const m = view(h, q.id).marker!, lair = LAIRS.filter((l) => left.has(l.defId)).map((l) => ({ id: l.defId, d: Math.hypot(l.x - m.x, l.z - m.z) })).sort((a, b) => a.d - b.d)[0];
      expect(lair.d, `${lair.id} from its mark`).toBeLessThan(45);
      left.delete(lair.id); h.kill(lair.id); h.q.step(0.5);
    }
    expect(view(h, q.id).state).toBe('ready');
  });
});
