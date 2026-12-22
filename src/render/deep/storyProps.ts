// The pieces of the Tide Crown where they lie before Kit has them: in the pocket of Marin's coat, and on the empty
// throne behind the Pearl Warden. (The storm piece is on Captain Scuttle: a scene shows that one.)
import * as THREE from 'three';
import { onIsle } from '../../world/layout';
import { CABIN, COAT_POCKET } from './cabin';
import { glowDisc } from './light';
import { makeCrownPiece, type CrownPiece } from './tideCrown';

/** has Kit had this piece yet? */
export type HasPiece = (p: CrownPiece) => boolean;

export class StoryProps {
  readonly group = new THREE.Group();
  readonly pieces: Partial<Record<CrownPiece, THREE.Object3D>> = {};
  private t = 0;

  /** `court`: the palace floor's height */
  constructor(scene: THREE.Scene, court: number, private has: HasPiece) {
    this.group.name = 'story-props';
    const w = onIsle('wreck', { x: CABIN.x, z: CABIN.z }), c = Math.cos(CABIN.yaw), s = Math.sin(CABIN.yaw), { x, y, z } = COAT_POCKET;
    this.put('wreck', w.x + x * c + z * s, CABIN.y + y, w.z - x * s + z * c, CABIN.yaw, 0.6, 0xb0502c, 0.3);
    // the apse's seat stands 9.84 out from the middle each way (palace(), sitesDeep.ts), its top 2.05 up
    this.put('pearl', 165 + 9.84, court + 2.95, 165 + 9.84, -Math.PI * 0.75, 2.4, 0x8af4e8, 1.5);
    scene.add(this.group);
  }

  private put(p: CrownPiece, x: number, y: number, z: number, yaw: number, size: number, glow: number, r: number): void {
    const g = new THREE.Group(), m = makeCrownPiece(p), d = glowDisc(glow);
    m.scale.setScalar(size); d.scale.setScalar(r * 2); m.name = 'piece';
    g.add(m, d); g.position.set(x, y, z); g.rotation.y = yaw; g.userData.y = y; g.userData.float = p === 'pearl' ? 0.12 : 0;
    this.pieces[p] = g; this.group.add(g);
  }

  update(dt: number, cam: THREE.Camera): void {
    this.t += dt;
    for (const [p, g] of Object.entries(this.pieces) as [CrownPiece, THREE.Object3D][]) {
      g.visible = cam.position.distanceToSquared(g.position) < 90 * 90 && !this.has(p);
      if (!g.visible) continue;
      g.position.y = g.userData.y + Math.sin(this.t * 1.1) * g.userData.float;
      g.children[1].quaternion.copy(g.quaternion).invert().multiply(cam.quaternion); // (the glow faces the lens)
      if (g.userData.float) g.children[0].rotation.y = Math.sin(this.t * 0.4) * 0.5;
    }
  }
}
