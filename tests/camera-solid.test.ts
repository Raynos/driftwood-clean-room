// The lens is never inside a solid (docs/V3-MASTER-PLAN.md section 4: 0 frames in 15 minutes of play), and it
// eases in before scenery. It still cuts now and then, when a wall comes between it and the hero with no warning:
// SNAP_SHARE holds how often (the rig before this one: 0.0143; this one: 0.0068, over 167,040 frames). A bot plays all over the zone (tools/bots/camwalk.ts) with the
// game's own hero, rig and colliders. CAMSOLID=1 plays the full fifteen minutes and prints the numbers.
import { beforeAll, describe, expect, it } from 'vitest';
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
});
