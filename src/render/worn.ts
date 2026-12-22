// The painted pictures of people and creatures, three megabytes each on the graphics side with their smaller copies.
// A tour of the zone meets forty of them, and a phone has no room to keep them all: one that nobody has worn in sight
// for a while is let go there. The file stays in the page, and three.js sends the picture up again as it is next drawn.

import type * as THREE from 'three';

/** s out of sight before a picture goes, and between two looks */
const KEEP = 90, LOOK = 5;

export class Worn {
  private readonly seen = new Map<THREE.Texture, number>();
  private now = 0; private next = LOOK;
  /** nothing is let go (the laptop) */
  keep = true;

  /** `mesh` is painted with `map`: note each time it is drawn. */
  by(mesh: THREE.Mesh, map: THREE.Texture | null): void {
    if (!map) return;
    const was = mesh.onBeforeRender;
    mesh.onBeforeRender = (...a) => { this.seen.set(map, this.now); was.apply(mesh, a); };
  }

  /** Once a frame. */
  frame(dt: number): void {
    this.now += dt;
    if (this.keep || this.now < this.next) return;
    this.next = this.now + LOOK;
    for (const [map, t] of this.seen) if (this.now - t > KEEP) { map.dispose(); this.seen.delete(map); }
  }
}

export const worn = new Worn();
