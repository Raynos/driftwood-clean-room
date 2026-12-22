// The atlases' edge colour (src/render/models/face.ts `bleed`), drawn as a body is made in the middle of play: quick, and to the texel what the plain loop gives.
import { expect, it } from 'vitest';
import { bleed } from '../src/render/models/face';
import { rng } from '../src/world/noise';

function plain(d: Uint8ClampedArray, w: number, h: number, passes: number): void {
  for (let n = 0; n < passes; n++) {
    const src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] !== 0) continue;
      let r = 0, g = 0, b = 0, k = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = (yy * w + xx) * 4;
        if (src[j + 3] === 0 && !(src[j] | src[j + 1] | src[j + 2])) continue;
        r += src[j]; g += src[j + 1]; b += src[j + 2]; k++;
      }
      if (k) { d[i] = r / k; d[i + 1] = g / k; d[i + 2] = b / k; }
    }
  }
}

it('bleeds as the plain loop does', () => {
  const R = rng(5), w = 61, h = 43, a = new Uint8ClampedArray(w * h * 4);
  for (let k = 0; k < 40; k++) { const x0 = Math.floor(R() * w), y0 = Math.floor(R() * h), n = 1 + Math.floor(R() * 7), c = [R() * 255, R() * 255, R() * 255, R() < 0.2 ? 1 : 255]; for (let y = y0; y < Math.min(h, y0 + n); y++) for (let x = x0; x < Math.min(w, x0 + n); x++) a.set(c, (y * w + x) * 4); }
  const b = a.slice();
  plain(a, w, h, 3); bleed(b, w, h, 3);
  expect(b).toEqual(a);
});
