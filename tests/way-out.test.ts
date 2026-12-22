// Nobody is shut in a pit of the Dry Deep: where the feet find no way up, the sea breaks through and carries them out.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSnagWorld, type SnagWorld } from '../tools/bots/snagwalk';
import { emptyIntent } from '../src/game/player';
import { WAY_OUT, WayOut } from '../src/game/wayOut';
import { WalkMap } from '../src/world/walkmap';
import { NPCS } from '../src/sim/quests/content/npcs';
import { FIRST_SIGHT } from '../src/sim/quests/content/world';

const DT = 1 / 60;
let w: SnagWorld, M: WalkMap;
beforeAll(async () => { w = await buildSnagWorld(); M = new WalkMap(w.T, w.physics.walkProbe()).bakeAll(); }, 120000);

/** put down at (x, z): waits for the bubbles, steps in, and at the top steers for the ground they are for; seconds, or why not */
function out(x: number, z: number): number | string {
  const P = w.player, W = new WayOut(w.T, M);
  let draft: ReturnType<typeof P.addUpdraft> | null = null;
  P.teleport(x, w.T.lowerAt(x, z) + 0.1, z, 0);
  try {
    for (let i = 0; i < 40 * 60; i++) {
      const s = W.spring, I = emptyIntent(), p = P.pos;
      if (i % 15 === 0) { if (W.step(0.25, p, P.mode === 'ground' && P.grounded)) draft = P.addUpdraft(W.spring!.updraft); }
      if (s) {
        const top = P.inUpdraft ? p.y + 0.9 > s.y1 - 3 : P.gliding, to = top || p.y > s.y0 + 8 ? s.out : s;
        if (!P.inUpdraft || top) { const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1; I.moveX = dx / d; I.moveZ = dz / d; I.camYaw = Math.atan2(dx, dz); }
        if (P.grounded && Math.hypot(p.x - s.out.x, p.z - s.out.z) < 6 && !W.inPit(p)) return i * DT;
      } else if (i * DT > WAY_OUT.wait + 4) return W.inPit(p) ? 'nothing opened' : 0; // (set down on ground that leads on: not in one)
      w.env.step(DT); w.physics.update(DT); P.step(DT, I);
    }
    return `still in at ${P.pos.toArray().map((v) => v.toFixed(0))}, for ${W.spring!.out.toArray().map((v) => v.toFixed(0))}`;
  } finally { if (draft) P.removeUpdraft(draft); }
}

describe('a pit in the floor of the Deep', () => {
  it('opens a riser beside whoever is in it, and it takes them to firm ground', () => {
    // (the gorge by the Dune Lantern, where the story bot stood three minutes; the largest of the others)
    const PITS: [number, number][] = [[10, 161], [4, 176], [164, 48], [84, -32], [-31, -106], [17, -200], [-109, -14], [12, 158], [18, 202], [43, -208], [-112, 206]];
    expect(PITS.map(([x, z]) => [x, z, out(x, z)]).filter((r) => typeof r[2] === 'string')).toEqual([]);
  }, 120000);

  it('never opens where feet can walk on', () => {
    const W = new WayOut(w.T, M), bad: string[] = [];
    const at = [...FIRST_SIGHT, ...NPCS.filter((n) => n.at[2] === 'deep').map((n) => [n.at[0], n.at[1]] as const)];
    for (const [x, z] of at) if (W.inPit({ x, y: w.T.lowerAt(x, z), z })) bad.push(`${x},${z}`);
    expect(bad).toEqual([]);
  });
});
