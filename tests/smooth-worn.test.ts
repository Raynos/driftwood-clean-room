// Pictures nobody has worn in sight for a while leave the graphics side, and are noted again when next drawn (src/render/worn.ts).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Worn } from '../src/render/worn';

const draw = (m: THREE.Mesh): void => (m.onBeforeRender as () => void).call(m);

describe('worn pictures', () => {
  it('go after a while out of sight, once, and only then', () => {
    const w = new Worn(), map = new THREE.Texture(), m = new THREE.Mesh(); let gone = 0; map.addEventListener('dispose', () => gone++);
    let was = 0; m.onBeforeRender = () => { was++; };
    w.keep = false; w.by(m, map);
    for (let i = 0; i < 60; i++) { draw(m); w.frame(1); }
    expect([gone, was]).toEqual([0, 60]);
    for (let i = 0; i < 80; i++) w.frame(1);
    expect(gone).toBe(0);
    for (let i = 0; i < 60; i++) w.frame(1);
    expect(gone).toBe(1);
    draw(m); for (let i = 0; i < 120; i++) w.frame(1);
    expect(gone).toBe(2);
  });
  it('stay on the laptop', () => {
    const w = new Worn(), map = new THREE.Texture(), m = new THREE.Mesh(); let gone = 0; map.addEventListener('dispose', () => gone++);
    w.by(m, map); draw(m); for (let i = 0; i < 200; i++) w.frame(1);
    expect(gone).toBe(0);
  });
});
