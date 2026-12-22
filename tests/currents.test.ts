import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CurrentFx } from '../src/render/currentFx';
import { Currents, checkCurrent, newFlow, type CurrentDef } from '../src/game/currents';
import { CURRENT_LINES } from '../src/world/currentLines';
import { initPhysics, Physics } from '../src/game/physics';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const open = { inWater: () => true, raycast: () => null };
const one = (d: Partial<CurrentDef> = {}) => new Currents([{ id: 'c', points: [[0, -10, 0], [0, -10, 30], [0, -20, 60]], radius: 5, speed: 8, ...d }]);

describe('a current\'s flow', () => {
  it('is full in the heart, fades to its edge and its ends, and points along the line and to the middle', () => {
    const c = one(), f = newFlow();
    c.flow(0, -10, 20, f);
    expect(f.id).toBe('c'); expect(f.strength).toBeGreaterThan(0.95); expect(f.vel.z).toBeGreaterThan(7);
    const heart = f.strength;
    c.flow(4, -10, 20, f); expect(f.strength).toBeLessThan(heart * 0.6); expect(f.toHeart.x).toBeCloseTo(-4, 0);
    c.flow(5.5, -10, 20, f); expect(f.strength).toBe(0); expect(f.id).toBe('');
    c.flow(0, -10, 0.2, f); expect(f.strength).toBeLessThan(0.5);
    c.flow(0, -20, 59.8, f); expect(f.strength).toBeLessThan(0.25);
  });
  it('never jumps along its whole length', () => {
    const c = one().list[0], cs = one(), f = newFlow(), last = newFlow(); let jump = 0;
    for (let i = 0; i <= 400; i++) {
      const k = (i / 400) * (c.pts.length - 1), a = Math.min(c.pts.length - 2, Math.floor(k)), p = c.pts[a].clone().lerp(c.pts[a + 1], k - a);
      cs.flow(p.x, p.y, p.z, f); if (i) jump = Math.max(jump, f.vel.distanceTo(last.vel)); last.vel.copy(f.vel);
    }
    expect(jump).toBeLessThan(0.6);
  });
  it('a ring has no ends; one switched off has no flow', () => {
    const ring = one({ closed: true, points: [[0, -10, 0], [30, -10, 0], [30, -10, 30], [0, -10, 30]] }), f = newFlow(), p = ring.list[0].pts[0];
    ring.flow(p.x, p.y, p.z, f); expect(f.strength).toBeGreaterThan(0.95);
    ring.set('c', false); ring.flow(p.x, p.y, p.z, f); expect(f.strength).toBe(0);
  });
});

describe('checkCurrent', () => {
  it('passes a good line and names each fault', () => {
    expect(checkCurrent(one().list[0], open)).toEqual([]);
    expect(checkCurrent(one({ speed: 20 }).list[0], open)[0]).toMatch(/speed/);
    expect(checkCurrent(one({ radius: 1 }).list[0], open).join()).toMatch(/radius/);
    expect(checkCurrent(one().list[0], { ...open, inWater: (_x, y) => y < -12 })[0]).toMatch(/out of the water/);
    expect(checkCurrent(one().list[0], { ...open, raycast: () => ({ dist: 1 }) })[0]).toMatch(/solid/);
    expect(checkCurrent(one({ points: [[0, -10, 0], [0, -10, 12], [3, -10, 0]] }).list[0], open).join()).toMatch(/tight/);
  });
});

describe('the ribbons that show a current', () => {
  it('are curves: no corner a player could see, and few enough for a phone', () => {
    const scene = new THREE.Scene(), list = new Currents(CURRENT_LINES), fx = new CurrentFx(list, { p: () => {} } as never, { inWater: () => false } as never, scene);
    for (const c of list.list) fx.update(0.016, c.pts[0]);
    const seen = scene.children as THREE.Mesh[]; expect(seen.length).toBe(CURRENT_LINES.length);
    for (const m of seen) {
      const d = m.geometry.getAttribute('aDir'), rib = m.geometry.getAttribute('aRib'), a = new THREE.Vector3(), b = new THREE.Vector3(); let worst = 1;
      for (let i = 2; i < d.count; i += 2) { if (rib.getY(i) < rib.getY(i - 2)) continue; a.fromBufferAttribute(d, i - 2); b.fromBufferAttribute(d, i); worst = Math.min(worst, a.dot(b)); }
      expect((Math.acos(worst) * 180) / Math.PI, m.name).toBeLessThan(12);
      expect(m.geometry.index!.count / 3, m.name).toBeLessThan(12000);
    }
  });
});

describe('the currents laid in the world', () => {
  let world: GameWorld;
  beforeAll(async () => { await initPhysics(); const T = getTerrain(), env = new Env(); env.tidePhase = 0.5; world = new GameWorld(env, T); world.solids = new Physics(T); });
  it('are all in water at low tide, clear of the ground, and gentle', () => {
    for (const c of new Currents(CURRENT_LINES).list) expect(checkCurrent(c, world), c.id).toEqual([]);
    expect(new Set(CURRENT_LINES.map((c) => c.id)).size).toBe(CURRENT_LINES.length);
  });
  it('a line through an island is caught', () => {
    expect(checkCurrent(new Currents([{ id: 'bad', points: [[-120, -8, 100], [-70, -8, 103], [0, -8, 100]] }]).list[0], world).length).toBeGreaterThan(0);
  });
});
