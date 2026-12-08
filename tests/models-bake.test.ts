import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BakeJob, bakeGeometry, bakeIntoColor } from '../src/render/models/bake';

const bake = (g: THREE.BufferGeometry, o = {}) => bakeGeometry(g, o).getAttribute('aBake');

describe('the load-time bake', () => {
  it('a ball is open everywhere and turns outward', () => {
    const b = bake(new THREE.SphereGeometry(0.2, 24, 16));
    for (let i = 0; i < b.count; i++) { expect(b.getX(i)).toBeGreaterThan(0.97); expect(b.getY(i)).toBeGreaterThan(0); }
  });

  it('a floor is shaded where a post stands on it and open far from it', () => {
    const floor = new THREE.PlaneGeometry(2, 2, 40, 40); floor.rotateX(-Math.PI / 2);
    const post = new THREE.CylinderGeometry(0.1, 0.1, 0.6, 16, 4); post.translate(0, 0.3, 0);
    const n = floor.getAttribute('position').count;
    const g = mergeTwo(floor, post), b = bake(g), p = g.getAttribute('position');
    let near = 1, far = 0;
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      if (r > 0.11 && r < 0.16) near = Math.min(near, b.getX(i));
      if (r > 0.6 && r < 0.9) far = Math.max(far, 1 - b.getX(i));
    }
    expect(near).toBeLessThan(0.8);
    expect(far).toBeLessThan(0.02);
  });

  it('a box edge reads as a ridge, the inside of a trough as a groove', () => {
    const box = bake(new THREE.BoxGeometry(0.2, 0.2, 0.2, 4, 4, 4)), bp = new THREE.BoxGeometry(0.2, 0.2, 0.2, 4, 4, 4).getAttribute('position');
    let corner = 0, flat = 1;
    for (let i = 0; i < box.count; i++) {
      const edge = [bp.getX(i), bp.getY(i), bp.getZ(i)].filter((v) => Math.abs(Math.abs(v) - 0.1) < 1e-6).length;
      if (edge >= 2) corner = Math.max(corner, box.getY(i));
      if (edge === 1 && Math.abs(bp.getX(i)) < 0.01 && Math.abs(bp.getY(i)) < 0.01) flat = Math.min(flat, Math.abs(box.getY(i)));
    }
    expect(corner).toBeGreaterThan(0.5);
    expect(flat).toBeLessThan(0.05);
    // a trough: two planes meeting in a V that opens upward
    const a = new THREE.PlaneGeometry(0.4, 1, 8, 8); a.rotateX(-Math.PI / 2); a.rotateZ(Math.PI / 4); a.translate(0.1414, 0.1414, 0);
    const c = new THREE.PlaneGeometry(0.4, 1, 8, 8); c.rotateX(-Math.PI / 2); c.rotateZ(-Math.PI / 4); c.translate(-0.1414, 0.1414, 0);
    const g = mergeTwo(a, c), t = bake(g), tp = g.getAttribute('position');
    let groove = 0, shade = 1;
    for (let i = 0; i < t.count; i++) if (Math.abs(tp.getX(i)) < 1e-3 && Math.abs(tp.getZ(i)) < 0.3) { groove = Math.min(groove, t.getY(i)); shade = Math.min(shade, t.getX(i)); }
    expect(groove).toBeLessThan(-0.3);
    expect(shade).toBeLessThan(0.85);
  });

  it('works in slices and lands on the same answer', () => {
    const whole = bake(new THREE.TorusKnotGeometry(0.2, 0.06, 80, 10));
    const g = new THREE.TorusKnotGeometry(0.2, 0.06, 80, 10), job = new BakeJob(g);
    let steps = 0;
    while (!job.step(0.2)) steps++;
    const part = g.getAttribute('aBake');
    expect(steps).toBeGreaterThan(0);
    for (let i = 0; i < whole.count; i += 7) expect(part.getX(i)).toBeCloseTo(whole.getX(i), 6);
  });

  it('shades vertex colours for a material that reads no bake', () => {
    const floor = new THREE.PlaneGeometry(1, 1, 20, 20); floor.rotateX(-Math.PI / 2);
    const post = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 12, 2); post.translate(0, 0.2, 0);
    const g = mergeTwo(floor, post), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.8), 3));
    bakeIntoColor(g);
    const c = g.getAttribute('color');
    let lo = 1, hi = 0;
    for (let i = 0; i < n; i++) { lo = Math.min(lo, c.getX(i)); hi = Math.max(hi, c.getX(i)); }
    expect(lo).toBeLessThan(0.7);
    expect(hi).toBeGreaterThanOrEqual(0.8);
  });
});

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const pa = a.getAttribute('position'), pb = b.getAttribute('position'), na = a.getAttribute('normal'), nb = b.getAttribute('normal');
  const P = new Float32Array((pa.count + pb.count) * 3), N = new Float32Array((pa.count + pb.count) * 3);
  P.set(pa.array as Float32Array); P.set(pb.array as Float32Array, pa.count * 3); N.set(na.array as Float32Array); N.set(nb.array as Float32Array, pa.count * 3);
  const I = [...a.index!.array, ...Array.from(b.index!.array, (i) => i + pa.count)];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I);
  return g;
}
