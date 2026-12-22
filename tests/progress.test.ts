import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { EventBus } from '../src/sim/bus';
import type { EventName, SimContext, SimEvents } from '../src/sim/api';
import { createProgress, LOOT, VALUE, SHOPS, type Progress } from '../src/sim/progress';
import { BOSSES, ROSTER, type EnemyId } from '../src/data/roster';
import { ITEMS, type ItemId } from '../src/data/items';
import { MAX_LEVEL, killXp, playerAttack, playerMaxHp, xpToNext } from '../src/data/balance';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Rig {
  ctx: SimContext;
  p: Progress;
  bus: EventBus;
  combat: { inCombat: boolean };
  player: { submerged: boolean };
  log: { name: EventName; e: any }[];
  events<K extends EventName>(name: K): SimEvents[K][];
  setRand(fn: () => number): void;
}

function rig(seed = 1): Rig {
  const bus = new EventBus();
  const combat = { inCombat: false };
  const player = { submerged: true };
  let rand = mulberry32(seed);
  const ctx = { bus, combat, player, world: {}, quests: {}, rand: () => rand() } as unknown as SimContext;
  const p = createProgress(ctx);
  ctx.progress = p;
  const log: { name: EventName; e: any }[] = [];
  const orig = bus.emit.bind(bus);
  bus.emit = (name, e) => {
    log.push({ name, e });
    orig(name, e);
  };
  return {
    ctx, p, bus, combat, player, log,
    events: (name) => log.filter((l) => l.name === name).map((l) => l.e),
    setRand: (fn) => (rand = fn),
  };
}

const kill = (r: Rig, defId: EnemyId, level: number, flags: Partial<{ rare: boolean; elite: boolean; boss: boolean }> = {}) =>
  r.bus.emit('enemy:death', { id: 1, defId, pos: new Vector3(1, 2, 3), level, rare: false, elite: false, boss: false, ...flags });

const totalXpTo = (level: number) => {
  let t = 0;
  for (let l = 1; l < level; l++) t += xpToNext(l);
  return t;
};

describe('new game', () => {
  it('starts at level 1 with the driftwood sword and 3 coconuts', () => {
    const { p } = rig();
    expect(p.sheet.level).toBe(1);
    expect(p.sheet.maxHp).toBe(playerMaxHp(1));
    expect(p.sheet.hp).toBe(p.sheet.maxHp);
    expect(p.sheet.attack).toBe(playerAttack(1));
    expect(p.sheet.critChance).toBe(0.08);
    expect(p.sheet.critMult).toBe(1.6);
    expect(p.sheet.armor).toBe(0);
    expect(p.sheet.moveMult).toBe(1);
    expect(p.sheet.swimMult).toBe(1);
    expect(p.sheet.breathMax).toBe(14);
    expect(p.sheet.dollars).toBe(0);
    expect(p.melee).toBe('driftSword');
    expect(p.ranged).toBeNull();
    expect(p.charms).toEqual([null, null]);
    expect(p.count('coconut')).toBe(3);
    expect(p.inventory()).toEqual([{ id: 'driftSword', count: 1 }, { id: 'coconut', count: 3 }]);
    expect(p.swordTier).toBe(0);
  });
});

describe('xp and levels', () => {
  it('levels along xpToNext, reaches exactly 20 and caps', () => {
    const r = rig();
    const { p } = r;
    p.addXp(xpToNext(1) - 1);
    expect(p.sheet.level).toBe(1);
    p.addXp(1);
    expect(p.sheet.level).toBe(2);
    expect(p.sheet.xp).toBe(0);
    expect(p.sheet.xpNext).toBe(xpToNext(2));
    p.addXp(totalXpTo(MAX_LEVEL) - totalXpTo(2) - 1);
    expect(p.sheet.level).toBe(19);
    p.addXp(1);
    expect(p.sheet.level).toBe(20);
    expect(p.sheet.xpNext).toBe(Infinity);
    expect(p.sheet.xp).toBe(0);
    p.addXp(100000);
    expect(p.sheet.level).toBe(20);
    expect(p.sheet.maxHp).toBe(playerMaxHp(20));
    expect(p.sheet.attack).toBe(playerAttack(20));
    expect(r.events('player:levelup').map((e) => e.level)).toEqual(Array.from({ length: 19 }, (_, i) => i + 2));
    expect(r.events('sfx').filter((e) => e.name === 'levelup').length).toBe(19);
    expect(r.events('toast').filter((e) => e.kind === 'title').length).toBe(19);
    expect(r.events('player:xp').length).toBe(5);
    expect(r.events('player:xp').at(-1)!.total).toBe(p.totalXp);
  });

  it('restores hp on level-up and names the blade at each sword tier', () => {
    const r = rig();
    r.p.mitigate(50, 'fall');
    expect(r.p.sheet.hp).toBe(50);
    r.p.addXp(totalXpTo(5));
    expect(r.p.sheet.level).toBe(5);
    expect(r.p.sheet.hp).toBe(r.p.sheet.maxHp);
    expect(r.p.swordTier).toBe(1);
    expect(r.events('toast').some((t) => t.text.includes('Barnacled Blade'))).toBe(true);
    r.p.addXp(totalXpTo(20));
    expect(r.p.swordTier).toBe(4);
    const blades = r.events('toast').filter((t) => t.text.startsWith('Your sword grows'));
    expect(blades.length).toBe(4);
    expect(blades[3].text).toContain('Breaker');
  });
});

describe('kill rewards', () => {
  it('grants kill xp with rare/elite/boss multipliers', () => {
    const r = rig();
    kill(r, 'sandCrab', 2);
    expect(r.p.totalXp).toBe(killXp(2));
    kill(r, 'sandCrab', 2, { rare: true });
    expect(r.p.totalXp).toBe(killXp(2) * 4);
    kill(r, 'oldPincer', 3, { elite: true });
    expect(r.p.totalXp).toBe(killXp(2) * 4 + killXp(3) * 3);
    const before = r.p.totalXp;
    kill(r, 'rustjaw', 6, { boss: true });
    expect(r.p.totalXp - before).toBe(killXp(6) * 8);
  });

  it('quarters xp from enemies 5+ levels below the player', () => {
    const r = rig();
    r.p.addXp(totalXpTo(10));
    const base = r.p.totalXp;
    kill(r, 'sandCrab', 5);
    expect(r.p.totalXp - base).toBe(Math.round(killXp(5) * 0.25));
    kill(r, 'barnacleBruiser', 6);
    expect(r.p.totalXp - base).toBe(Math.round(killXp(5) * 0.25) + killXp(6));
  });

  it('auto-loots and emits one loot:drop with dollars', () => {
    const r = rig();
    kill(r, 'barnacleBruiser', 5);
    const drops = r.events('loot:drop');
    expect(drops.length).toBe(1);
    expect(drops[0].pos.x).toBe(1);
    expect(drops[0].dollars).toBeGreaterThan(0);
    expect(r.p.sheet.dollars).toBe(drops[0].dollars);
    expect(r.events('dollars').at(-1)!.total).toBe(r.p.sheet.dollars);
    for (const it of drops[0].items) expect(r.p.count(it.id)).toBeGreaterThan(0);
  });

  it('rares always give their charm, or dollars when already owned', () => {
    const r = rig();
    kill(r, 'lostSailor', 5, { rare: true });
    expect(r.p.has('charmGhost')).toBe(true);
    expect(r.p.charms[0]).toBe('charmGhost'); // auto-equipped into the empty slot
    const d0 = r.p.sheet.dollars;
    kill(r, 'lostSailor', 5, { rare: true });
    expect(r.p.count('charmGhost')).toBe(1);
    expect(r.p.sheet.dollars - d0).toBeGreaterThan(Math.round((VALUE.charmGhost ?? 0) * 0.25) - 1);
  });

  it('bosses give their fixed drops on the first kill only', () => {
    const r = rig();
    kill(r, 'oldPincer', 3, { elite: true });
    // (the Gold charm is Pip's to give: src/sim/quests/content/side.ts)
    expect(r.p.has('charmGold')).toBe(false);
    expect(r.p.count('pearl')).toBeGreaterThan(0);
    kill(r, 'rustjaw', 6, { boss: true });
    expect(r.p.has('anchor')).toBe(true);
    expect(r.events('toast').some((t) => t.kind === 'loot' && t.text.includes('Anchor'))).toBe(true);
    expect(r.p.melee).toBe('driftSword'); // melee is never swapped automatically
    kill(r, 'captainScuttle', 12, { boss: true });
    expect(r.p.has('blunderbuss')).toBe(true);
    expect(r.p.ranged).toBe('blunderbuss'); // first ranged weapon auto-equips
    kill(r, 'oldHunger', 20, { boss: true });
    expect(r.p.has('charmCrown')).toBe(true);
    expect(r.p.firstKilled('oldHunger')).toBe(true);
    const before = r.p.count('pearl');
    kill(r, 'oldHunger', 20, { boss: true });
    expect(r.p.count('charmCrown')).toBe(1);
    expect(r.p.count('pearl')).toBeGreaterThan(before);
  });

  it('every roster and boss id has a loot table; every rare has a charm', () => {
    for (const e of ROSTER) {
      expect(LOOT[e.id], e.id).toBeDefined();
      expect(LOOT[e.id].rareCharm, e.id).toBeDefined();
    }
    for (const b of BOSSES) {
      expect(LOOT[b.id], b.id).toBeDefined();
      expect(LOOT[b.id].first, b.id).toBeDefined();
    }
    const kinds = new Map(ITEMS.map((i) => [i.id, i.kind]));
    for (const [id, t] of Object.entries(LOOT)) {
      for (const [item] of t.drops) expect(kinds.has(item), `${id}:${item}`).toBe(true);
      // quest key items are never loot
      for (const it of t.first?.items ?? []) expect(kinds.get(it.id), `${id}:${it.id}`).not.toBe('key');
    }
  });
});

describe('charms', () => {
  const sheetWith = (charm: ItemId, setup?: (p: Progress) => void) => {
    const r = rig();
    setup?.(r.p);
    r.p.give(charm);
    return r;
  };

  it('change the sheet', () => {
    expect(sheetWith('charmGull').p.sheet.moveMult).toBeCloseTo(1.1);
    expect(sheetWith('charmShark').p.sheet.critChance).toBeCloseTo(0.2);
    expect(sheetWith('charmTurtle').p.sheet.armor).toBeCloseTo(0.15);
    const kelp = sheetWith('charmKelp').p.sheet;
    expect(kelp.swimMult).toBeCloseTo(1.35);
    expect(kelp.breathMax).toBeCloseTo(21);
    expect(sheetWith('charmGold').p.sheet.attack).toBeCloseTo(11.2);
    const crown = sheetWith('charmCrown').p.sheet;
    expect(crown.maxHp).toBe(106);
    expect(crown.attack).toBeCloseTo(10.6);
    expect(crown.armor).toBeCloseTo(0.06);
    expect(crown.moveMult).toBeCloseTo(1.06);
  });

  it('expose hooks for ember, storm, lure and pearl', () => {
    const r = rig();
    expect(r.p.mods).toMatchObject({ burnOnHit: 0, chainBonus: 0, rareBonus: 0, dollarMult: 1, shockPower: 1 });
    r.p.give('charmEmber');
    r.p.give('charmStorm');
    expect(r.p.mods.burnOnHit).toBeCloseTo(0.3);
    expect(r.p.mods.chainBonus).toBe(2);
    expect(r.p.mods.shockPower).toBeCloseTo(1.25);
    r.p.give('charmLure');
    r.p.give('charmPearl');
    r.p.equip('charm1', 'charmLure');
    r.p.equip('charm2', 'charmPearl');
    expect(r.p.mods.rareBonus).toBeCloseTo(1.5);
    expect(r.p.mods.dollarMult).toBeCloseTo(1.25);
    expect(r.p.mods.burnOnHit).toBe(0);
    expect(r.p.effectText('charmLure')).toMatch(/Rare/);
  });

  it('pearl of plenty raises loot dollars by 25%', () => {
    const a = rig(7);
    const b = rig(7);
    b.p.give('charmPearl');
    for (let i = 0; i < 20; i++) {
      kill(a, 'gullCorsair', 11);
      kill(b, 'gullCorsair', 11);
    }
    expect(b.p.sheet.dollars / a.p.sheet.dollars).toBeCloseTo(1.25, 1);
  });

  it('moon jelly regenerates only out of combat', () => {
    const r = rig();
    r.p.give('charmMoon');
    r.p.mitigate(50, 'fall');
    r.combat.inCombat = true;
    r.p.step(1);
    expect(r.p.sheet.hp).toBe(50);
    r.combat.inCombat = false;
    r.p.step(1);
    expect(r.p.sheet.hp).toBeCloseTo(51.2);
  });

  it('locket lets 10% of blows through, storm bead halves shocks', () => {
    const r = rig();
    r.p.give('charmGhost');
    r.setRand(() => 0.05);
    expect(r.p.mitigate(20, 'slash')).toBe(0);
    expect(r.p.mitigate(20, 'fall')).toBe(20); // falls are not blows
    r.setRand(() => 0.5);
    expect(r.p.mitigate(20, 'slash')).toBe(20);
    r.p.equip('charm1', null);
    r.p.give('charmStorm');
    r.p.equip('charm1', 'charmStorm');
    expect(r.p.mitigate(20, 'shock')).toBe(10);
  });

  it('keep the hp fraction when max hp changes', () => {
    const r = rig();
    r.p.mitigate(50, 'fall');
    r.p.give('charmCrown');
    expect(r.p.sheet.hp / r.p.sheet.maxHp).toBeCloseTo(0.5);
    r.p.equip('charm1', null);
    expect(r.p.sheet.hp).toBeCloseTo(50);
  });
});

describe('equip rules', () => {
  it('validates ownership, slot kind and charm duplicates', () => {
    const r = rig();
    const { p } = r;
    expect(p.equip('melee', 'anchor')).toBe(false);
    p.give('anchor');
    expect(p.equip('melee', 'anchor')).toBe(true);
    expect(p.melee).toBe('anchor');
    expect(p.equip('melee', null)).toBe(false);
    expect(p.equip('ranged', 'anchor')).toBe(false);
    expect(p.equip('melee', 'harpoon')).toBe(false);
    p.give('harpoon');
    expect(p.ranged).toBe('harpoon');
    expect(p.equip('ranged', null)).toBe(true);
    expect(p.ranged).toBeNull();
    expect(p.equip('charm1', 'coconut')).toBe(false);
    expect(p.equip('charm1', 'charmGull')).toBe(false);
    p.give('charmGull');
    p.give('charmShark');
    expect(p.charms).toEqual(['charmGull', 'charmShark']);
    expect(p.equip('charm2', 'charmGull')).toBe(false);
    expect(p.equip('charm1', null)).toBe(true);
    expect(p.equip('charm2', 'charmGull')).toBe(true);
    expect(p.charms).toEqual([null, 'charmGull']);
    expect(p.ownedWeapons('melee')).toEqual(['driftSword', 'anchor']);
    expect(p.ownedWeapons('ranged')).toEqual(['harpoon']);
    expect(r.events('item:equip').length).toBeGreaterThan(4);
  });

  it('weapon power', () => {
    const { p } = rig();
    expect(p.weaponPower('driftSword')).toBe(1);
    expect(p.weaponPower('anchor')).toBe(1.4);
    expect(p.weaponPower('blunderbuss')).toBe(0.55);
    p.addXp(totalXpTo(10));
    expect(p.weaponPower('driftSword')).toBeCloseTo(1.16);
    expect(p.weaponPower('trident')).toBe(1.15);
  });
});

describe('health and consumables', () => {
  it('mitigate applies armor except for fall and drown, clamps at 0', () => {
    const { p } = rig();
    p.give('charmTurtle');
    expect(p.mitigate(40, 'slash')).toBeCloseTo(34);
    expect(p.sheet.hp).toBeCloseTo(66);
    expect(p.mitigate(10, 'drown')).toBe(10);
    p.mitigate(1000, 'crush');
    expect(p.sheet.hp).toBe(0);
    p.restore();
    expect(p.sheet.hp).toBe(p.sheet.maxHp);
  });

  it('coconut heals 40%, refuses at full health, and healing waits 4 s between uses', () => {
    const r = rig();
    const { p } = r;
    expect(p.consume('coconut')).toBe(false);
    p.mitigate(60, 'fall');
    expect(p.consume('coconut')).toBe(true);
    expect(p.sheet.hp).toBe(80);
    expect(p.count('coconut')).toBe(2);
    expect(p.consume('coconut')).toBe(false); // cooldown
    expect(p.cooldownOf('coconut')).toBeCloseTo(1);
    p.step(1.3);
    // the short shared wait is over, the healing one is not: a fizz goes down, a coconut or a fish does not
    p.give('grilledFish'); p.give('gingerFizz');
    expect(p.consume('coconut')).toBe(false);
    expect(p.consume('grilledFish')).toBe(false);
    expect(p.cooldownOf('gingerFizz')).toBe(0);
    expect(p.consume('gingerFizz')).toBe(true);
    p.step(2.6);
    expect(p.consume('coconut')).toBe(false);
    p.step(0.2);
    expect(p.cooldownOf('coconut')).toBe(0);
    expect(p.consume('coconut')).toBe(true);
    expect(p.sheet.hp).toBe(100);
    expect(r.events('player:heal').length).toBe(2);
  });

  it('grilled fish regenerates over 12 s and shows a buff', () => {
    const { p } = rig();
    p.give('grilledFish');
    p.mitigate(80, 'fall');
    expect(p.consume('grilledFish')).toBe(true);
    expect(p.buffs.map((b) => b.id)).toEqual(['grilledFish']);
    for (let i = 0; i < 6; i++) p.step(1);
    expect(p.sheet.hp).toBeCloseTo(44);
    for (let i = 0; i < 7; i++) p.step(1);
    expect(p.sheet.hp).toBeCloseTo(68);
    expect(p.buffs.length).toBe(0);
  });

  it('ginger fizz raises attack for 60 s', () => {
    const { p } = rig();
    p.give('gingerFizz');
    expect(p.consume('gingerFizz')).toBe(true);
    expect(p.sheet.attack).toBeCloseTo(12.5);
    expect(p.buffs[0].remaining).toBe(60);
    p.step(59);
    expect(p.sheet.attack).toBeCloseTo(12.5);
    p.step(2);
    expect(p.sheet.attack).toBe(10);
  });

  it('bubbleweed emits breath:refill while submerged', () => {
    const r = rig();
    r.p.give('bubbleweed', 2);
    r.player.submerged = false;
    expect(r.p.consume('bubbleweed')).toBe(false);
    r.player.submerged = true;
    expect(r.p.consume('bubbleweed')).toBe(true);
    expect(r.events('trigger')).toEqual([{ id: 'breath:refill' }]);
  });
});

describe('shops', () => {
  it('lists stock and sells', () => {
    const { p } = rig();
    for (const id of ['camp', 'port_general', 'port_boat', 'stiltwick', 'lanternroot', 'forge']) expect(p.shop(id).length).toBeGreaterThan(0);
    expect(p.shop('nope')).toEqual([]);
    expect(p.shop('forge').map((e) => e.id)).toEqual(['charmEmber', 'hullStorm']);
    const camp = p.shop('camp');
    expect(camp[0]).toMatchObject({ id: 'coconut', owned: true, canAfford: false });
    expect(p.buy('camp', 0)).toBe(false);
    p.addDollars(1000);
    expect(p.buy('camp', 0)).toBe(true);
    expect(p.count('coconut')).toBe(4);
    expect(p.sheet.dollars).toBe(1000 - camp[0].price);
    const gull = p.shop('port_general').findIndex((e) => e.id === 'charmGull');
    expect(p.buy('port_general', gull)).toBe(true);
    expect(p.shop('port_general')[gull]).toMatchObject({ owned: true, stock: 0 });
    expect(p.buy('port_general', gull)).toBe(false);
  });

  it('locks the diving bell until the trident is owned', () => {
    const { p } = rig();
    p.addDollars(5000);
    const bell = p.shop('port_boat').findIndex((e) => e.id === 'divingBell');
    expect(p.shop('port_boat')[bell].requires).toBe('trident');
    expect(p.buy('port_boat', bell)).toBe(false);
    p.give('trident');
    expect(p.shop('port_boat')[bell].requires).toBeUndefined();
    expect(p.buy('port_boat', bell)).toBe(true);
    expect(p.has('divingBell')).toBe(true);
  });

  it('sells materials and consumables, never keys or weapons', () => {
    const { p } = rig();
    p.give('pearl', 3);
    expect(p.sellPrice('pearl')).toBeGreaterThan(0);
    expect(p.sell('pearl', 2)).toBe(true);
    expect(p.sheet.dollars).toBe(p.sellPrice('pearl') * 2);
    expect(p.sell('pearl', 5)).toBe(false);
    p.give('boat');
    expect(p.sellPrice('boat')).toBe(0);
    expect(p.sell('boat')).toBe(false);
    expect(p.sell('driftSword')).toBe(false);
    expect(p.sellPrice('coconut')).toBeGreaterThan(0);
    expect(p.sellPrice('coconut')).toBeLessThan(VALUE.coconut!);
  });
});

describe('save', () => {
  it('round-trips through JSON', () => {
    const r = rig();
    const { p } = r;
    p.addXp(totalXpTo(7) + 33);
    p.addDollars(321);
    p.give('anchor');
    p.equip('melee', 'anchor');
    p.give('harpoon');
    p.give('charmShark');
    p.give('charmKelp');
    p.give('pearl', 4);
    p.give('gingerFizz');
    p.consume('gingerFizz');
    p.step(10);
    p.mitigate(30, 'fall');
    kill(r, 'oldPincer', 3, { elite: true });
    const data = JSON.parse(JSON.stringify(p.serialize()));
    const q = rig(2).p;
    q.deserialize(data);
    expect(q.sheet).toEqual(p.sheet);
    expect(q.inventory()).toEqual(p.inventory());
    expect(q.melee).toBe('anchor');
    expect(q.ranged).toBe('harpoon');
    expect(q.charms).toEqual(p.charms);
    expect(q.buffs.map((b) => [b.id, b.remaining])).toEqual([['gingerFizz', 50]]);
    expect(q.firstKilled('oldPincer')).toBe(true);
    expect(q.totalXp).toBe(p.totalXp);
  });

  it('tolerates junk and missing fields', () => {
    const { p } = rig();
    p.deserialize(null);
    p.deserialize('x');
    expect(p.sheet.level).toBe(1);
    p.deserialize({ v: 99, level: 55, items: { pearl: 2, nonsense: 4, charmGull: 3 }, charms: ['charmGull', 'charmGull'], melee: 'anchor', future: true });
    expect(p.sheet.level).toBe(20);
    expect(p.count('pearl')).toBe(2);
    expect(p.count('charmGull')).toBe(1);
    expect(p.charms).toEqual(['charmGull', null]);
    expect(p.melee).toBe('driftSword');
    expect(p.has('driftSword')).toBe(true);
    expect(p.sheet.hp).toBe(p.sheet.maxHp);
    expect(p.sheet.moveMult).toBeCloseTo(1.1);
  });
});

describe('economy simulation', () => {
  it.each([[12345, 99], [1, 2], [777, 31337]])('a plausible playthrough affords the boat fittings and 3-4 charms (seed %i/%i)', (seedA, seedB) => {
    const r = rig(seedA);
    const { p } = r;
    const rnd = mulberry32(seedB);
    const bands: [number, number][] = [[1, 3], [4, 6], [7, 9], [10, 12], [13, 15], [16, 18]];
    // named fights placed after the band they close
    const named: Record<number, EnemyId[]> = {
      0: ['oldPincer'], 1: ['rustjaw'], 2: ['mossKing'], 3: ['captainScuttle'], 4: ['emberTyrant', 'admiralMaw'], 5: ['pearlWarden', 'hollowMother', 'galeRider', 'oldHunger'],
    };
    const killsPerBand = [32, 32, 30, 30, 28, 28]; // 180
    const raresPerBand = 1;
    const xpBy = { normal: 0, rare: 0, named: 0 };
    let consumablesSpent = 0;
    let soldFor = 0;
    for (let b = 0; b < bands.length; b++) {
      const [lo, hi] = bands[b];
      const pool = ROSTER.filter((e) => e.band[0] >= lo && e.band[1] <= hi);
      for (let k = 0; k < killsPerBand[b]; k++) {
        const e = pool[Math.floor(rnd() * pool.length)];
        const level = Math.max(e.band[0], Math.min(e.band[1], lo + Math.floor(rnd() * 3)));
        const rare = k < raresPerBand;
        const before = p.totalXp;
        kill(r, e.id, level, { rare });
        xpBy[rare ? 'rare' : 'normal'] += p.totalXp - before;
      }
      for (const id of named[b]) {
        const boss = BOSSES.find((x) => x.id === id)!;
        const before = p.totalXp;
        kill(r, id, boss.level, { boss: boss.kind === 'boss', elite: boss.kind === 'elite' });
        xpBy.named += p.totalXp - before;
      }
      // a few coconuts and fish bought each band
      for (let i = 0; i < 6; i++) {
        const coconut = p.shop('port_general')[0];
        if (p.spend(coconut.price)) consumablesSpent += coconut.price;
      }
      // sell the materials
      for (const it of p.inventory()) {
        const item = ITEMS.find((x) => x.id === it.id)!;
        if (item.kind === 'material') {
          soldFor += p.sellPrice(it.id) * it.count;
          p.sell(it.id, it.count);
        }
      }
    }
    const fittings = p.shop('port_boat').reduce((s, e) => s + e.price, 0);
    const shopCharms = Object.values(SHOPS)
      .flat()
      .filter((e) => ITEMS.find((x) => x.id === e.id)!.kind === 'charm')
      .map((e) => VALUE[e.id]!)
      .sort((a, b) => a - b);
    let left = p.sheet.dollars - fittings;
    let charmsAffordable = 0;
    for (const price of shopCharms) {
      if (left < price) break;
      left -= price;
      charmsAffordable++;
    }
    const owned = p.inventory().filter((i) => ITEMS.find((x) => x.id === i.id)!.kind === 'charm').map((i) => i.id);
    console.log(
      [
        `economy sim: level ${p.sheet.level} from kills alone (${p.totalXp} xp: normal ${xpBy.normal}, rare ${xpBy.rare}, bosses/elites ${xpBy.named})`,
        `  level from normal kills alone would be ${levelFor(xpBy.normal)}`,
        `  dollars ${p.sheet.dollars} (materials sold for ${soldFor}, consumables bought ${consumablesSpent})`,
        `  boat fittings ${fittings}; after them ${p.sheet.dollars - fittings} buys ${charmsAffordable} of the shop charms [${shopCharms.join(', ')}]`,
        `  charms from drops: ${owned.join(', ')}`,
      ].join('\n'),
    );
    expect(p.sheet.dollars).toBeGreaterThanOrEqual(fittings);
    expect(charmsAffordable).toBeGreaterThanOrEqual(3);
    expect(charmsAffordable).toBeLessThanOrEqual(5);
    expect(levelFor(xpBy.normal + xpBy.rare)).toBeGreaterThanOrEqual(14);
  });
});

function levelFor(xp: number) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpToNext(l)) xp -= xpToNext(l++);
  return l;
}
