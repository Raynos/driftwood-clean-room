// Whatever can be opened, taken or read is there to be seen. (Every plain box in the game was a glint over bare
// ground once the homes kit had loaded: its drawing went to the kit's list, which a prop does not read.)
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { interactProp } from '../src/render/actors';
import { markKitLoaded } from '../src/render/kit/pieces';

const tris = (o: THREE.Object3D) => { let n = 0; o.traverse((q) => { const g = (q as THREE.Mesh).geometry; if (g) n += (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3; }); return n; };

describe('finds are drawn', () => {
  for (const kind of ['chest', 'cache', 'bottle', 'shell', 'vista', 'pickup', 'tideBell', 'sign', 'bountyBoard'] as const) it(kind, () => {
    markKitLoaded(['sea-chest']);
    expect(tris(interactProp({ id: kind === 'pickup' ? 'glowcap_1' : kind, kind, data: {} }).obj)).toBeGreaterThan(10);
  });
});
