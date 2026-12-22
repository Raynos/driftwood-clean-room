import { describe, expect, it } from 'vitest';
import { HEAD_TOP, headroomLook } from '../src/ui/layout';

describe('a speaker is never framed without their head', () => {
  it('the top of a tall hat is inside the upper edge from every lens the talk shot may take', () => {
    for (const lens of [0.6, 1.1, 1.55, 2.4]) for (const d of [1.6, 2.4, 3.3]) for (const fov of [30, 36, 52]) {
      const y = headroomLook({ x: 0, y: lens, z: 0 }, { x: d, z: 0 }, HEAD_TOP, fov);
      const pitch = Math.atan2(y - lens, d), at = Math.tan(Math.atan2(HEAD_TOP - lens, d) - pitch) / Math.tan((fov * Math.PI) / 360);
      expect(at, `lens ${lens} at ${d} m, ${fov} deg`).toBeCloseTo(0.84, 5);
    }
  });
});
