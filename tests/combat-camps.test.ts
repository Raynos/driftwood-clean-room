// Camps a player is sent to can be walked to: the game's own hero (tools/bots/snagwalk.ts: the real land,
// every collider the game builds, the stick held and never a jump) walks from where a player arrives to
// every slot of the hand-pinned camps (spawner.ts PINNED_CAMPS) and of the Cutthroat Point gunners.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSnagWorld, fmt, standAt, walkLine, type SnagWorld, type XZ } from '../tools/bots/snagwalk';
import { generateSlots, MOVED_CAMPS, PINNED_CAMPS } from '../src/sim/combat/spawner';
import { safeZoneAt } from '../src/sim/combat/safe';
import { makeSim } from '../src/sim/combat/testkit';

let w: SnagWorld;
beforeAll(async () => { w = await buildSnagWorld(); }, 30_000);
const slots = generateSlots(makeSim().world);

/** the way in on foot, from where a player lands, to the foot of the camp */
const WAYS: Record<string, XZ[]> = {
  // the Mossback landing beach, up the jungle steps to the terrace
  mossback: [[1.5, 170], [1.5, 174.5], [4.5, 195]],
  // Port Barnacle's quay, up the grand stair, east along the upper town and down onto the point
  cutthroat: [[0, -204], [0, -218], [8, -218], [24, -212], [30, -200], [36, -200]],
};

function walkTo(place: string, x: number, z: number): void {
  const pts = [...WAYS[place], [x, z] as XZ];
  const r = walkLine(w, `to ${x},${z}`, pts, { skip: 0, startY: standAt(w, pts[0][0], pts[0][1]) + 1, maxSeconds: 60, arrive: 0.6 });
  expect(r.arrived, `${place} to ${x.toFixed(1)},${z.toFixed(1)}: ${r.snags.map(fmt).join(' | ')}`).toBe(true);
}

describe('camps a player can walk to', () => {
  it('the pinned camps stand where they are written, after every generated camp and lair', () => {
    const lastLair = Math.max(...slots.filter((s) => s.kind !== 'normal').map((s) => s.index));
    for (const pc of PINNED_CAMPS) {
      const mine = slots.filter((s) => s.defId === pc.defId && s.place === pc.place && pc.at.some(([x, z]) => s.x === x && s.z === z));
      expect(mine.length, pc.why).toBe(pc.at.length);
      for (const s of mine) expect(s.index).toBeGreaterThan(lastLair);
    }
    // the summit vines stay
    expect(slots.filter((s) => s.defId === 'snapvine').length).toBeGreaterThan(PINNED_CAMPS[0].at.length);
  });

  it('a player walks up the jungle steps to the Snapvines beside them', () => {
    // (the anglers off Last Light are swum to)
    for (const pc of PINNED_CAMPS) if (pc.defId !== 'trenchAngler') for (const [x, z] of pc.at) walkTo(pc.place, x, z);
  }, 60_000);

  it('a player walks from the port to the Powder Monkeys on Cutthroat Point, well clear of the port\'s safe ground', () => {
    const camp = slots.filter((s) => s.defId === 'powderMonkey' && s.place === 'cutthroat');
    expect(camp.length).toBeGreaterThan(0);
    for (const s of camp) {
      expect(MOVED_CAMPS[0].at.some(([x, z]) => s.x === x && s.z === z)).toBe(true);
      // a gunner backs off up to 13 m to aim: from its post, 6 m in any direction is still wild ground
      for (let a = 0; a < 8; a++) expect(safeZoneAt(s.x + Math.sin(a) * 6, s.y, s.z + Math.cos(a) * 6, 1), `${s.x},${s.z}`).toBeNull();
      walkTo('cutthroat', s.x, s.z);
    }
  }, 60_000);
});
