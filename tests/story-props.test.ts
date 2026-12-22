// The storm piece of the crown: on Maw until Kit has it, then off him, up where it is seen, and into Kit's hands.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StoryProps, TAKE, takeAt } from '../src/render/deep/storyProps';

const cam = new THREE.PerspectiveCamera();
function set(had = { storm: false }) {
  const kit = new THREE.Vector3(4, 0, 0), props = new StoryProps(new THREE.Scene(), 0, (p) => p === 'storm' && had.storm, () => kit);
  const maw = new THREE.Group(), jewel = new THREE.Object3D(); jewel.name = 'jewel'; jewel.position.set(0, 2, 0); maw.add(jewel);
  return { props, maw, jewel, had, storm: props.pieces.storm! };
}

describe('the storm piece', () => {
  it('ends at Kit and is seen above Maw on the way', () => {
    expect(takeAt(0)).toMatchObject({ along: 0, lift: 0 });
    expect(takeAt(TAKE.hang).lift).toBeGreaterThan(1); expect(takeAt(TAKE.hang).along).toBe(0);
    expect(takeAt(TAKE.end).along).toBe(1); expect(takeAt(TAKE.end).lift).toBeCloseTo(0);
  });
  it('is on him until he falls, though the quest hands it over in the same instant', () => {
    const s = set(); s.props.worn(true, s.maw); s.props.update(0.016, cam);
    expect(s.jewel.visible).toBe(true); expect(s.storm.visible).toBe(false);
    s.had.storm = true; s.props.worn(false, s.maw); s.props.update(0.016, cam);
    expect(s.jewel.visible).toBe(false); expect(s.storm.visible).toBe(true);
    for (let t = 0; t < TAKE.end + 0.1; t += 0.05) { s.props.worn(false, s.maw); s.props.update(0.05, cam); }
    expect(s.storm.visible).toBe(false); // once, not again while he lies there
  });
  it('is not on his echo, once Kit has it', () => {
    const s = set({ storm: true }); s.props.worn(true, s.maw); expect(s.jewel.visible).toBe(false);
    s.props.worn(false, s.maw); s.props.update(0.016, cam); expect(s.storm.visible).toBe(false);
  });
});
