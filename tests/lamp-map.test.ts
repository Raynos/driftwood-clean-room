import { describe, expect, it } from 'vitest';
import { bakeLampData, lampDecode, lampSites, LAMP_N, LAMP_SPAN, LAMP_Y0, LAMP_YSPAN } from '../src/render/lampMap';
import { buildSites } from '../src/render/sites';
import { courtSeat } from '../src/render/deep/court';
import { getTerrain } from '../src/world/terrain';

describe('the lamp map', () => {
  it('lights the Drowned Court at its own floor, whatever hangs over it', () => {
    const T = getTerrain(), floor = T.lowerAt(165, 165);
    const map = bakeLampData(lampSites(buildSites(T)), { upper: (x, z) => T.upperAt(x, z), lower: (x, z) => T.lowerAt(x, z) });
    for (let k = 0; k < 4; k++) {
      // two metres in front of each king
      const [sx, sz] = courtSeat(k, 165, 165), d = Math.hypot(165 - sx, 165 - sz), x = sx + ((165 - sx) / d) * 2, z = sz + ((165 - sz) / d) * 2;
      const at = (v: number) => Math.floor(((v + LAMP_SPAN / 2) / LAMP_SPAN) * LAMP_N), i = (at(z) * LAMP_N * 2 + LAMP_N + at(x)) * 4;
      const lit = Math.max(lampDecode(map[i]), lampDecode(map[i + 1]), lampDecode(map[i + 2])), y = LAMP_Y0.lower + (map[i + 3] / 255) * LAMP_YSPAN;
      expect(lit, `king ${k}`).toBeGreaterThan(0.5);
      expect(Math.abs(y - floor), `king ${k}: baked at ${y.toFixed(1)}, floor ${floor.toFixed(1)}`).toBeLessThan(3);
    }
  });
});
