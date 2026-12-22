// The walk map (src/world/walkmap.ts), baked from the browser's own solids, and proved by feet: the game's
// PlayerController walks the ways it gives, stick only, never a jump.
//   WALKMAP=1 npx vitest run tests/walkmap.test.ts --reporter=verbose    prints what stopped each walk that failed
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSnagWorld, walkLine, type SnagWorld } from '../tools/bots/snagwalk';
import { CEIL, ISLE_LIST, PLACES } from '../src/world/layout';
import { rng } from '../src/world/noise';
import { WalkMap, type P3 } from '../src/world/walkmap';

const ENV = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
let w: SnagWorld, M: WalkMap, ms = 0;
beforeAll(async () => {
  w = await buildSnagWorld();
  const t = performance.now();
  M = new WalkMap(w.T, w.physics.walkProbe()).bakeAll();
  ms = performance.now() - t;
}, 120000);
const land = (x: number, z: number): P3 => ({ x, y: w.T.upperAt(x, z), z }), deep = (x: number, z: number): P3 => ({ x, y: w.T.lowerAt(x, z), z });
const flat = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the walk map', () => {
  it('is baked from the solids that were placed', () => {
    if (ENV.WALKMAP) console.log(`WALK| ${M.probed} cells asked of the physics, ${ms.toFixed(0)} ms`);
    expect(M.done).toBe(true);
    expect(M.probed).toBeGreaterThan(20000);
  });

  // random walks on each island and on the Deep's floor, 15 to 70 m, really walked
  for (const layer of ['surface', 'deep'] as const) {
    it(`${layer}: where it says there is a way, the feet arrive`, () => {
      const R = rng(layer === 'deep' ? 77 : 41), bad: string[] = [];
      let n = 0, tries = 0;
      while (n < (ENV.WALKMAP ? 150 : 40) && tries++ < 4000) {
        let a: P3, b: P3;
        if (layer === 'surface') {
          const I = ISLE_LIST[Math.floor(R() * ISLE_LIST.length)], p = () => { const t = R() * 6.283, r = Math.sqrt(R()) * I.r; return land(I.x + Math.cos(t) * r, I.z + Math.sin(t) * r); };
          a = p(); b = p();
        } else { a = deep((R() - 0.5) * 440, (R() - 0.5) * 440); const t = R() * 6.283, d = 15 + R() * 55; b = deep(a.x + Math.cos(t) * d, a.z + Math.sin(t) * d); }
        if (!(a.y > -Infinity && b.y > -Infinity) || flat(a, b) < 15 || flat(a, b) > 70 || M.stand(a, 0.3) === null || M.stand(b, 0.3) === null) continue;
        const r = M.path(a, b, 200);
        if (!r) continue;
        n++;
        const got = walkLine(w, layer, r.pts.map((q) => [q.x, q.z] as [number, number]), { skip: 0, startY: M.stand(a, 0.3)! + 0.2, arrive: 1, lead: 1 });
        if (!got.arrived) bad.push(`${a.x.toFixed(1)},${a.z.toFixed(1)} > ${b.x.toFixed(1)},${b.z.toFixed(1)} (${r.len.toFixed(0)} m, ${r.pts.length} pts): ${got.snags.map((s) => `${s.kind} ${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)} ${s.cause}`).join(' | ') || 'out of time'}`);
      }
      if (ENV.WALKMAP) console.log(`WALK| ${layer}: ${n} walked, ${bad.length} failed\n` + bad.map((s) => 'WALK| ' + s).join('\n'));
      expect(n).toBeGreaterThan(30);
      expect(bad.length / n, bad.join('\n')).toBeLessThanOrEqual(layer === 'deep' ? 0.03 : 0.01); // (the Deep's last few are the mover's own snags: tests/snags.test.ts)
    }, 300000);
  }

  it('the places on one island are one piece of ground, and islands are not joined to each other', () => {
    const P = (id: string) => { const p = PLACES.find((q) => q.id === id)!; const [x, z] = 'mark' in p && p.mark ? p.mark : [p.x, p.z]; return land(x, z); };
    if (ENV.WALKMAP) for (const p of PLACES) { const q = p.layer === 'deep' ? deep(p.x, p.z) : land(p.x, p.z); if (q.y > -Infinity) console.log(`WALK| ${p.id} ${JSON.stringify(M.pieceOf(q))} ${q.y < CEIL ? 'deep' : ''}`); }
    expect(M.joined(P('camp'), land(-80, 83))).toBe(true);
    expect(M.joined(P('camp'), P('lighthouse'))).toBe(false);
  });

  it('is quick to ask', () => {
    const r = M.path(land(-70, 103), land(-84, 88))!;
    expect(r).not.toBeNull();
    expect(M.looked).toBeLessThan(20000);
  });

  it('works a long way out a part at a time, to the same answer, whoever else asks in between', () => {
    const a = deep(-78, 92), b = deep(98, 66), whole = M.path(a, b, 500, true)!;
    expect(whole).not.toBeNull();
    let alone = 0;
    for (const meddle of [false, true]) {
      let r: ReturnType<WalkMap['pathIn']>, asks = 0;
      do { r = M.pathIn(1500, a, b, 500, true); asks++; if (meddle) M.path(deep(-76, 108), deep(-80, 92), 100); } while (r === undefined && asks < 400);
      expect(r).toEqual(whole);
      expect(asks).toBeGreaterThan(5);
      // (a villager's walk found in between, every frame, costs it nothing)
      if (meddle) expect(asks).toBe(alone); else alone = asks;
    }
  });
});
