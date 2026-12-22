// The lens is never inside a solid (docs/V3-MASTER-PLAN.md section 4: 0 frames in 15 minutes of play), and it
// eases in before scenery. It still cuts now and then, when a wall comes between it and the hero with no warning:
// SNAP_SHARE holds how often (the rig before this one: 0.0143; this one: 0.0068, over 167,040 frames). A bot plays all over the zone (tools/bots/camwalk.ts) with the
// game's own hero, rig and colliders. CAMSOLID=1 plays the full fifteen minutes and prints the numbers.
import { beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { CameraRig } from '../src/game/camera';
import { lensIn } from '../src/game/lens';
import { buildSnagWorld, type SnagWorld } from '../tools/bots/snagwalk';
import { camWalk, playSpots } from '../tools/bots/camwalk';

const FULL = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CAMSOLID;
/** the share of frames the lens may outrun the hero by 25 m/s: lower it when it drops, never raise it */
const SNAP_SHARE = 0.01;
let w: SnagWorld;
beforeAll(async () => { w = await buildSnagWorld(); }, 60_000);

describe('the lens', () => {
  for (const screen of ['portrait', 'desktop'] as const) {
    it(`${screen}: never in a solid, and seldom a cut`, () => {
      const spots = playSpots(w, 2), r = camWalk(w, { spots, seconds: FULL ? 450 / spots.length : 3, screen, seed: 3 });
      if (FULL) console.log(`CAMSOLID| ${screen}: ${JSON.stringify({ ...r, spots: r.spots.length, jolts: r.jolts.length })}\n${r.jolts.map((j) => 'CAMJOLT| ' + j).join('\n')}\n${r.spots.map((s) => 'CAMSOLID| ' + s).join('\n')}`);
      expect(r.inside, r.spots.join('\n')).toBe(0);
      expect(r.clipped, r.spots.join('\n')).toBe(0);
      expect(r.snaps / r.frames, r.jolts.join('\n')).toBeLessThan(SNAP_SHARE);
    }, 300_000);
  }

  it('with the near plane in a face it steps off it, a hand at most (the Gull, in a fight)', () => {
    const box = w.physics.addBox(60, 40.5, 60, 2, 2, 2), c = new Vector3(58.8, 40.5, 60), world = w.world;
    for (const x of [57.85, 57.75]) {
      c.set(x, 40.5, 60);
      expect(lensIn(world as never, c.x, c.y, c.z)).toBe(1);
      expect((CameraRig.prototype as unknown as { edgeOff(c: Vector3): number }).edgeOff.call({ world }, c)).toBe(0);
      expect(lensIn(world as never, c.x, c.y, c.z)).toBe(0);
      expect(c.distanceTo(new Vector3(x, 40.5, 60))).toBeLessThan(0.31);
    }
    w.physics.remove(box);
  });

  it('the hero carried by script through a post: the lens waits outside it (the Mossback and Emberpeak ziplines)', () => {
    const box = w.physics.addBox(60, 41, 60, 0.7, 2, 0.7), cam = new PerspectiveCamera(60, 1.6, 0.3, 500), r = new CameraRig(cam, w.world);
    const tg = { pos: new Vector3(57, 40, 60), eye: 1.6, speed: 0, moveYaw: Math.PI / 2, lift: 0, air: false };
    r.snapBehind(Math.PI / 2);
    for (let i = 0; i < 60; i++) r.update(1 / 60, tg, 10, false);
    r.solid.reset();
    for (let i = 0; i < 120; i++) { tg.pos.x += 3 / 60; r.update(1 / 60, tg, 10, false); }
    w.physics.remove(box);
    expect(r.solid.inside).toBe(0);
  });
});
