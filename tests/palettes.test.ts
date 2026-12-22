// The colour script (src/render/palettes.ts): every place of the Deep has a light of its own, a place's palette
// stands whole inside it, and going from place to place is never a cut.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../src/world/layout';
import { deepPalette, skyPalette, DEEP_PLACES } from '../src/render/palettes';

const at = (x: number, z: number): number[] => { const p = deepPalette(x, z); return [p.sun, p.sky, p.ground, p.air].flatMap((c) => [c.r, c.g, c.b]).concat(p.thick * 100); };
const far = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i]));

describe('the colour script', () => {
  it('every place of the Dry Deep has a row, and no two look alike', () => {
    const deep = PLACES.filter((p) => p.layer === 'deep');
    for (const p of deep) expect(DEEP_PLACES[p.id], p.id).toBeDefined();
    for (const a of deep) for (const b of deep) if (a.id < b.id) expect(far(at(a.x, a.z), at(b.x, b.z)), `${a.id} and ${b.id}`).toBeGreaterThan(0.12);
  });
  it('walking a stride never changes the light by a step the eye sees', () => {
    let worst = 0;
    for (let z = -250; z <= 250; z += 10) { let last = at(-250, z); for (let x = -249; x <= 250; x++) { const now = at(x, z); worst = Math.max(worst, far(last, now)); last = now; } }
    expect(worst).toBeLessThan(0.08);
  });
  it('the surface palettes leave the night alone and never change how bright the light is', () => {
    const set = () => ({ zenith: new THREE.Color(0.1, 0.2, 0.8), mid: new THREE.Color(0.2, 0.5, 0.9), horizon: new THREE.Color(0.7, 0.8, 0.9), sun: new THREE.Color(0.9, 0.8, 0.5), shade: new THREE.Color(0.4, 0.3, 0.6) });
    const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
    const night = set();
    const ember = PLACES.find((p) => p.id === 'ember')!;
    skyPalette(ember.x, ember.z, 0, night);
    expect(night).toEqual(set());
    const day = set();
    skyPalette(ember.x, ember.z, 1, day);
    expect(day.horizon.r).toBeGreaterThan(day.horizon.b);
    expect(lum(day.sun)).toBeCloseTo(lum(set().sun), 3);
    expect(lum(day.shade)).toBeCloseTo(lum(set().shade), 3);
  });
});
