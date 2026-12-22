// Where the sea currents run (src/game/currents.ts). The `land` lane fills this. Points are in order of flow.
// tests/currents.test.ts checks every line here against the real sea and ground at low tide, and
// tests/currents-ride.test.ts has the game's own body ride each one among the browser's solids.
import type { CurrentDef } from '../game/currents';
import { TRENCH } from './layout';

type P3 = [number, number, number];

/** a winding way down: `turns` round (x, z) at radius r, from the angle a0, between two heights */
function helix(x: number, z: number, r: number, a0: number, turns: number, y0: number, y1: number): P3[] {
  const n = Math.max(2, Math.ceil(Math.abs(turns) * 8)), out: P3[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * turns * Math.PI * 2; out.push([x + Math.sin(a) * r, y0 + (y1 - y0) * (i / n), z + Math.cos(a) * r]); }
  return out;
}

/** Where the way down into the Trench begins, on the surface: between the two places the dive buoy rides (over the
 *  Trench's marker, then the palace's: src/game/life/buoy.ts). */
export const TRENCH_MOUTH = { x: TRENCH.x + 2.5, z: TRENCH.z };

export const CURRENT_LINES: CurrentDef[] = [
  // from the buoy straight down to the lip, then winding down the shaft and off into its west arm; it lets go on the
  // floor there, where the clams light the way in, well short of the palace court and who waits in it
  {
    id: 'trench_down', radius: 4.5, speed: 11,
    points: [[TRENCH_MOUTH.x, -4.6, TRENCH_MOUTH.z], [TRENCH_MOUTH.x, -20, TRENCH_MOUTH.z], [158.5, -38, 165.5], ...helix(166, 166, 8, -Math.PI / 2, 1.55, -54, -196), [160, -209, 170], [149, -220, 165], [140, -231, 161], [132, -238, 159.5]],
  },
  // and back up, by the east wall, to the surface a short swim from the buoy
  { id: 'trench_up', radius: 4, speed: 12, points: [[183, -237, 168], [184, -222, 169], [184, -140, 169], [184, -60, 169], [183, -30, 169], [180, -14, 168], [177, -5.4, 167]] },
  // the ring of empty water between Driftwood, the Shoals, Lighthouse Rock, Stiltwick and the wreck
  { id: 'west_ring', radius: 5, speed: 8, closed: true, points: [[-84, -9, 2], [-104, -9, -22], [-122, -9, -46], [-148, -10, -50], [-174, -10, -36], [-178, -10, -12], [-158, -10, 2], [-128, -10, 8], [-102, -9, 10]] },
  // Halo Atoll's outer shelf to the buoy over the Trench, and back
  { id: 'halo_ring', radius: 5, speed: 8, closed: true, points: [[128, -8.5, 114], [142, -9.5, 124], [152, -11, 140], [150, -11, 156], [136, -11, 160], [124, -10, 148], [121, -8.5, 128]] },
];
