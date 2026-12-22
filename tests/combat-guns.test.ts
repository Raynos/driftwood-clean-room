// The guns' rhythms and finishers (src/game/combat/gunplay.ts): the flintlock's timed reload, the harpoon's reel
// strike, the blunderbuss's crowd, and any gun on a broken foe, against the game's own foes.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BLUNDER, FLINT, GUN_FINISHER, REEL } from '../src/data/gunplay';
import { hitStop, STOP } from '../src/game/combat/feel';
import { Gunplay } from '../src/game/combat/gunplay';
import type { Enemy } from '../src/sim/combat/enemy';
import { makeSim } from '../src/sim/combat/testkit';

const DT = 1 / 60;
/** open flat sand (the point the other combat tests use) */
const CAMP = new Vector3(-3, 3.0, 172);
/** empty the barrels, then press at `u` of the way through the reload */
function reload(g: Gunplay, ...presses: number[]): number {
  g.shot(null); g.shot(null);
  let t = 0;
  while (g.clip === 0) {
    g.tick(DT); t += DT;
    while (presses.length && g.reloadU >= presses[0]) { presses.shift(); g.snap(); }
  }
  return t;
}

describe('flintlock: the timed reload', () => {
  it('a press in the window loads at once and the pair is hot; no press loads in full, cold', () => {
    const a = new Gunplay(), ta = reload(a, 0.5), b = new Gunplay(), tb = reload(b);
    expect(ta).toBeLessThan(FLINT.reload * 0.55); expect(tb).toBeGreaterThan(FLINT.reload * 0.98);
    expect([a.clip, a.hot, b.clip, b.hot]).toEqual([2, 2, 2, 0]);
    expect(a.shot(null)).toEqual({ power: FLINT.hotPower, brk: FLINT.hotBrk, finisher: false });
    a.shot(null);
    expect(a.hot).toBe(0);
    expect(b.shot(null).power).toBe(1);
  });
  it('one try a reload: tapping all the way through wins nothing and costs nothing', () => {
    const g = new Gunplay(), t = reload(g, 0.1, 0.2, 0.3, 0.45, 0.5, 0.6, 0.7);
    expect(t).toBeGreaterThan(FLINT.reload * 0.98); expect(t).toBeLessThan(FLINT.reload * 1.05);
    expect(g.hot).toBe(0);
  });
  it('the window is long enough to answer its click (0.3 s or more)', () => {
    expect((FLINT.to - FLINT.from) * FLINT.reload).toBeGreaterThanOrEqual(0.3);
  });
});

describe('harpoon: the reel strike', () => {
  it('a press while the reeled foe is coming waits; once it is in reach it is the stab, and it hurts more than the shot', () => {
    const s = makeSim({ level: 6 }), g = new Gunplay();
    s.player.invulnerable = true;
    const e = s.combat.spawn('sandCrab', CAMP.x, CAMP.y, CAMP.z + 9, { level: 6 }) as Enemy;
    s.player.pos.set(CAMP.x, CAMP.y, CAMP.z);
    expect(s.combat.reel(e.id)).toBe(true);
    g.hook(e.id);
    expect(g.reelPress(e, s.player.pos)).toBe('wait');
    let t = 0;
    while (g.reelPress(e, s.player.pos) === 'wait' && t < 2) { s.step(DT); g.tick(DT); t += DT; }
    expect(g.reelPress(e, s.player.pos)).toBe('strike');
    const w = g.strike(e);
    expect(w.power).toBe(REEL.power); expect(g.big).toBe(true);
    const hits = s.combat.melee({ origin: new Vector3(CAMP.x, CAMP.y + 1, CAMP.z), yaw: Math.atan2(e.pos.x - CAMP.x, e.pos.z - CAMP.z), range: REEL.range, arc: REEL.arc, vertical: 3, weapon: 'harpoon', ...w, kind: 'pierce', knock: REEL.knock });
    expect(hits.length).toBe(1);
    expect(g.reelPress(e, s.player.pos)).toBe('none');
  });
  it('the hook lets go in the end', () => {
    const g = new Gunplay(); g.hook(3);
    for (let t = 0; t < REEL.keep + 0.1; t += DT) g.tick(DT);
    expect(g.hookId).toBe(-1);
  });
});

describe('blunderbuss: the crowd', () => {
  it('each foe past the first shortens the loading, up to a limit', () => {
    const g = new Gunplay();
    expect(g.loading(0)).toBe(BLUNDER.load); expect(g.loading(1)).toBe(BLUNDER.load);
    expect(g.loading(2)).toBeCloseTo(BLUNDER.load - BLUNDER.perFoe); expect(g.loading(9)).toBeCloseTo(BLUNDER.load - 2 * BLUNDER.perFoe);
  });
});

describe('any gun on a broken foe is its finisher', () => {
  for (const w of ['flintlock', 'harpoon', 'blunderbuss'] as const) it(w, () => {
    const s = makeSim({ level: 8 }), g = new Gunplay();
    s.player.invulnerable = true; s.player.pos.set(CAMP.x, CAMP.y, CAMP.z);
    const e = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 6, { level: 12, elite: true }) as Enemy;
    s.step(0.2);
    const o = new Vector3(CAMP.x, e.pos.y + 1, CAMP.z), dir = new Vector3(e.pos.x - o.x, 0, e.pos.z - o.z).normalize();
    const worth = () => (w === 'flintlock' ? g.shot(e) : g.single(w, e, w, 1, 1));
    expect(worth().finisher).toBe(false);
    const done: string[] = []; s.bus.on('enemy:trick', (t) => done.push(t.what));
    s.combat.breakFoe(e);
    expect(e.vars.broken).toBeGreaterThan(0);
    const v = worth();
    expect(v).toMatchObject({ finisher: true, power: GUN_FINISHER[w] });
    if (w === 'flintlock') expect(g.clip).toBe(0);
    expect(s.combat.shoot({ origin: o, dir, range: 15, weapon: w, ...v, kind: 'shot', knock: 5 }).hits.length).toBe(1);
    expect(done).toContain('finish');
    // one finisher a break
    expect(worth().finisher).toBe(false);
  });
  it('and it holds the long freeze, where an ordinary shot barely holds', () => {
    const shot = { amount: 20, maxHp: 400, crit: false, killed: false, boss: false, melee: false, heavy: false };
    expect(hitStop(shot)).toBeLessThan(0.02);
    expect(hitStop({ ...shot, heavy: true })).toBe(STOP.heavy);
  });
});
