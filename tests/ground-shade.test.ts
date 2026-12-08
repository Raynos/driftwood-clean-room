// The shade baked into the ground (render/groundShade.ts, bible §2.4): a thing that stands on the ground darkens
// the ground at its foot and nowhere else, on its own layer only, and a slab that lies flat darkens nothing.
import { describe, expect, it } from 'vitest';
import { getTerrain } from '../src/world/terrain';
import { bakeGroundShadeData, SHADE_SPAN } from '../src/render/groundShade';

const T = getTerrain();
const N = 512, m = SHADE_SPAN / N;
const at = (d: Uint8Array, x: number, z: number, deep = false): number => d[Math.floor((z + SHADE_SPAN / 2) / m) * N * 2 + Math.floor((x + SHADE_SPAN / 2) / m) + (deep ? N : 0)];

/** a box of triangles (non-indexed positions) standing on `y` */
function box(x: number, y: number, z: number, w: number, h: number): Float32Array {
  const a = [x - w, z - w], b = [x + w, z - w], c = [x + w, z + w], e = [x - w, z + w], out: number[] = [];
  const quad = (p: number[], q: number[]) => out.push(p[0], y, p[1], q[0], y, q[1], q[0], y + h, q[1], p[0], y, p[1], q[0], y + h, q[1], p[0], y + h, p[1]);
  quad(a, b); quad(b, c); quad(c, e); quad(e, a);
  return new Float32Array(out);
}

describe('ground shade', () => {
  // open, level sand on the Castaway Camp's beach
  const X = -70, Z = 101, y = T.upperAt(X, Z);
  const bare = bakeGroundShadeData(T, [], [], N);

  it('a pillar darkens the ground at its foot and leaves the ground a few strides off alone', () => {
    const d = bakeGroundShadeData(T, [], [{ position: box(X, y, Z, 1.2, 8), index: null, layer: 'upper' }], N);
    expect(at(d, X + 1.6, Z)).toBeLessThan(at(bare, X + 1.6, Z) - 60);
    expect(at(d, X + 6, Z)).toBe(at(bare, X + 6, Z));
    // the Dry Deep under it is not touched
    expect(at(d, X + 1.6, Z, true)).toBe(at(bare, X + 1.6, Z, true));
  });

  it('a slab lying on the ground is no foot', () => {
    const d = bakeGroundShadeData(T, [], [{ position: box(X, y, Z, 2, 0.12), index: null, layer: 'upper' }], N);
    expect(at(d, X + 2.2, Z)).toBe(at(bare, X + 2.2, Z));
  });

  it("a scatter foot is darkest under the thing and gone past its reach", () => {
    const d = bakeGroundShadeData(T, [{ x: X, z: Z, r: 1, k: 0.55, layer: 'upper' }], [], N);
    expect(at(d, X, Z)).toBeLessThan(at(bare, X, Z) * 0.6);
    expect(at(d, X + 3, Z)).toBe(at(bare, X + 3, Z));
  });
});
