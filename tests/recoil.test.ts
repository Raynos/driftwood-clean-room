import { describe, expect, it } from 'vitest';
import { Bone, Vector3 } from 'three';
import { ROSTER } from '../src/data/roster';
import { COMBO, FINISHER } from '../src/data/moves';
import { HERO_WEIGHT, Recoil, Shudder, massOf, roomIn, strengthOf, weightOf, type Struck } from '../src/render/fx/recoil';
import { Death, deathFor, thrown } from '../src/render/fx/deaths';
import type { Vfx } from '../src/render/vfx';

const foe = (archetype: string, look: string, radius: number, o: Partial<Struck> = {}): Struck => ({ archetype, look, radius, scale: 1, boss: false, elite: false, ...o });
const PIRATE = foe('humanoid', 'deckhand', 0.45), GULL = foe('flyer', 'gull', 0.45), BRUISER = foe('humanoid', 'brute', 0.8), BOSS = foe('crab', 'sand', 2, { boss: true });
const blow = (knock: number, o = {}) => strengthOf({ knock, melee: true, crit: false, blocked: false, share: 0.2, ...o });
/** the furthest it goes, and where it is `s` seconds on */
function shove(e: Struck, s: number, room = Infinity) {
  const r = new Recoil(); r.hit(1, 0, s, weightOf(e), room);
  const snap = r.off.x; r.update(0, 1 / 60); let most = snap; const at: number[] = [];
  for (let i = 0; i < 40; i++) { r.update(1 / 60, 1 / 60); most = Math.max(most, r.off.x); at.push(r.off.x); }
  return { snap, most, at, r };
}

describe('the shove of a blow', () => {
  it('is seen in the freeze, grows after it, and comes home', () => {
    const s = shove(PIRATE, blow(3));
    expect(s.snap).toBeGreaterThan(0.1); expect(s.most).toBeGreaterThan(s.snap * 1.8);
    expect(s.at[39]).toBe(0); expect(s.r.turn.w).toBe(1); expect(s.r.tall).toBe(1);
  });
  it('goes by the weight of both: a heavy over a light, a gull over a pirate over a bruiser over a boss', () => {
    expect(shove(PIRATE, blow(COMBO.driftSword[2].knock)).most).toBeGreaterThan(shove(PIRATE, blow(3)).most * 1.5);
    const by = [GULL, PIRATE, BRUISER, BOSS].map((e) => shove(e, blow(8)).most);
    expect([...by].sort((a, b) => b - a)).toEqual(by);
    expect(by[0]).toBeGreaterThan(by[1] * 1.4); expect(by[3]).toBeLessThan(0.13);
  });
  it('is home, or near it, when the next light of the string lands', () => {
    const gap = COMBO.driftSword[0].active + COMBO.driftSword[0].chain + COMBO.driftSword[1].windup;
    for (const e of [PIRATE, BRUISER]) expect(shove(e, blow(3)).at[Math.round(gap * 60)]).toBeLessThan(0.3);
    // and it does not pile up over a string
    const r = new Recoil(), w = weightOf(PIRATE);
    for (let n = 0; n < 6; n++) { r.hit(1, 0, blow(3), w); for (let i = 0; i < 8; i++) { r.update(1 / 60, 1 / 60); expect(r.off.x).toBeLessThan(w.slide * blow(3) * 1.6); } }
  });
  it('never passes the room there is, and a blocked blow hardly moves it', () => {
    expect(shove(GULL, blow(12), 0.2).most).toBeLessThanOrEqual(0.2 + 0.031);
    expect(shove(PIRATE, blow(8, { blocked: true })).most).toBeLessThan(shove(PIRATE, blow(8)).most * 0.4);
  });
  it('finds the edge of a deck, a wall and a slope', () => {
    const deck = roomIn({ groundAt: (x) => (x > 1 ? -4 : 2), blocked: () => false });
    expect(deck(0, 2, 0, 1, 0, 3, 0.4, true)).toBeLessThanOrEqual(1); expect(deck(0, 2, 0, -1, 0, 3, 0.4, true)).toBe(3);
    expect(deck(0, 2, 0, 1, 0, 3, 0.4, false)).toBe(3); // (what flies has no edge)
    const wall = roomIn({ groundAt: () => 0, blocked: (x, _y, _z, r) => x + r > 1.5 });
    expect(wall(0, 0, 0, 1, 0, 3, 0.4, true)).toBeLessThan(1.5);
    expect(roomIn({ groundAt: (x) => x * 0.5, blocked: () => false })(0, 0, 0, 1, 0, 2, 0.4, true)).toBe(2);
  });
  it('moves the hero a visible, short way', () => {
    const r = new Recoil(); r.hit(0, 1, 0.8, HERO_WEIGHT); let most = 0;
    for (let i = 0; i < 30; i++) { r.update(1 / 60, 1 / 60); most = Math.max(most, r.off.z); }
    expect(most).toBeGreaterThan(0.2); expect(most).toBeLessThan(0.5); expect(r.off.z).toBe(0);
  });
  it('shudders the joint of a boss nearest the blow and gives it back', () => {
    const root = new Bone(), a = new Bone(), b = new Bone(); root.name = 'root'; root.add(a, b); a.position.x = 2; b.position.x = -2; root.updateMatrixWorld(true);
    const s = new Shudder(); s.hit([root, a, b], { x: 1.8, y: 0, z: 0 }, { x: 1, z: 0 }, 1);
    s.apply(1 / 60); expect(Math.abs(a.quaternion.w)).toBeLessThan(1); expect(b.quaternion.w).toBe(1);
    s.undo(); expect(a.quaternion.w).toBe(1);
    for (let i = 0; i < 40; i++) { s.undo(); s.apply(1 / 60); } s.undo(); expect(a.quaternion.w).toBe(1);
  });
});

describe('how common foes go', () => {
  const quiet = new Proxy({}, { get: () => () => {} }) as Vfx;
  const kill = (e: Struck, room = 9, drop = 0) => {
    const L = deathFor(e.archetype, e.look), said: string[] = [];
    const d = new Death(L, { ...e, pos: new Vector3(), height: 1.6 }, new Vector3(1, 0, 0), blow(FINISHER.driftSword.knock), new Vector3(0.3, 0, 0), drop, 0, room, quiet);
    d.sound = (n) => said.push(n);
    let far = 0, low = 0; for (let t = 1 / 60; t < 1.6; t += 1 / 60) { d.at(t, 1 / 60); far = Math.max(far, d.off.x); low = Math.min(low, d.off.y); }
    return { d, far, low, said, L };
  };
  it('every common kind in the roster has a way, goes along the blow, makes one sound and is gone in time', () => {
    for (const r of Object.values(ROSTER)) {
      if ((r as { boss?: boolean }).boss) continue;
      const e = foe(r.archetype, r.look, 0.6), k = kill(e);
      expect(k.said, r.look).toEqual([k.L.sfx]); expect(k.d.gone, r.look).toBe(true); expect(k.d.size, r.look).toBeLessThan(0.01);
      expect(k.L.gone).toBeLessThan(1.1); expect(k.far, r.look).toBeGreaterThan(k.L.way === 'wilt' ? -1 : 0.15);
      expect(kill(e, 0.4).far, r.look).toBeLessThanOrEqual(0.4 + 0.04);
    }
  });
  it('a gull falls to the ground, a lighter foe flies further, and a throw starts fast', () => {
    expect(kill(GULL, 9, 3).low).toBeCloseTo(-3, 1);
    expect(kill(PIRATE).far).toBeGreaterThan(kill(BRUISER).far); expect(massOf(BRUISER)).toBeGreaterThan(massOf(PIRATE));
    expect(thrown(0.5)).toBeGreaterThan(0.7); expect(thrown(1)).toBe(1);
  });
});
