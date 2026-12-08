// The sea: tide level, waves, and the shape of the water volume. Pure math.
// The GLSL in render/seaSurface.ts mirrors WAVES and waveHeight exactly.

import { CEIL, MAELSTROM, THRONE } from './layout';
import { smoothstep } from './noise';
import { type Terrain, inTrenchMassif } from './terrain';
import type { Env } from './env';

/** [dirX, dirZ, wavelength, amplitude] — angular speed follows deep-water dispersion. */
export const WAVES: [number, number, number, number][] = [
  [0.8, 0.6, 61, 0.55],
  [0.95, -0.31, 37, 0.33],
  [0.5, 0.866, 21, 0.19],
  [0.2, -0.98, 11.5, 0.1],
  [-0.6, 0.8, 6.3, 0.05],
];
export const waveK = (i: number) => (Math.PI * 2) / WAVES[i][2];
export const waveW = (i: number) => Math.sqrt(9.81 * waveK(i));

export type ColumnMode = 'none' | 'hole' | 'flood';

export class Sea {
  /** The Throne column: the sea can open (hole) or pour down to the floor (flood) during the finale. */
  throneMode: ColumnMode = 'none';
  throneR = 0;

  constructor(readonly terrain: Terrain, readonly env: Env) {}

  get level(): number { return this.env.tide; }

  /** Wave displacement only (no tide), before shoaling. */
  rawWave(x: number, z: number, t: number): number {
    let h = 0;
    for (let i = 0; i < WAVES.length; i++) {
      const w = WAVES[i];
      h += w[3] * Math.sin(waveK(i) * (w[0] * x + w[1] * z) - waveW(i) * t);
    }
    return h;
  }

  /** Local swell multiplier: base weather plus any storm cell overhead. */
  swellAt(x: number, z: number): number {
    const s = this.env.storm;
    let k = this.env.swell;
    if (s.active) k += s.intensity * 1.6 * (1 - smoothstep(s.r * 0.5, s.r, Math.hypot(x - s.x, z - s.z)));
    return k;
  }

  /** Whirlpool dish depth at a point (0 outside). */
  funnel(x: number, z: number): number {
    const M = MAELSTROM;
    const r = Math.hypot(x - M.x, z - M.z);
    if (r >= M.rOuter) return 0;
    const t = (M.rOuter - r) / (M.rOuter - M.rWall);
    return M.dishDepth * Math.pow(Math.min(t, 1), 2.2);
  }

  /** True inside a column where the sea is absent top to bottom. */
  inHole(x: number, z: number): boolean {
    if (Math.hypot(x - MAELSTROM.x, z - MAELSTROM.z) < MAELSTROM.rHole) return true;
    if (this.throneMode === 'hole' && Math.hypot(x - THRONE.x, z - THRONE.z) < this.throneR) return true;
    return false;
  }

  /** Sea surface height with waves; -Infinity inside a hole. */
  surfaceAt(x: number, z: number): number {
    if (this.inHole(x, z)) return -Infinity;
    const level = this.level;
    const bottom = this.terrain.upperRawAt(x, z);
    const shoal = 0.08 + 0.92 * smoothstep(0.2, 14, level - bottom);
    return level + this.rawWave(x, z, this.env.time) * this.swellAt(x, z) * shoal - this.funnel(x, z);
  }

  /** Lower bound of the water volume at a point. */
  floorAt(x: number, z: number): number {
    const u = this.terrain.upperAt(x, z);
    if (u > -Infinity) return u;
    if (inTrenchMassif(x, z)) return this.terrain.lowerAt(x, z);
    if (this.throneMode === 'flood' && Math.hypot(x - THRONE.x, z - THRONE.z) < this.throneR) return this.terrain.lowerAt(x, z);
    return Math.max(CEIL, this.terrain.lowerAt(x, z));
  }

  inWater(x: number, y: number, z: number): boolean {
    return y < this.surfaceAt(x, z) && y >= this.floorAt(x, z) - 0.05;
  }

  /** Metres below the surface (negative = above it, Infinity-safe). */
  depthAt(x: number, y: number, z: number): number {
    const s = this.surfaceAt(x, z);
    return s === -Infinity ? -1e6 : s - y;
  }
}
