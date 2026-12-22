// The pieces of the Tide Crown where they lie before Kit has them: in the pocket of Marin's coat, and on the empty
// throne behind the Pearl Warden. The storm piece is on Admiral Maw's chest (`jewel`, hung there by chars/foe.ts): when he
// falls it leaves him, turns in the air so it is seen, and flies to Kit.
import * as THREE from 'three';
import { onIsle } from '../../world/layout';
import { CABIN, COAT_POCKET } from './cabin';
import { glowDisc } from './light';
import { makeCrownPiece, type CrownPiece } from './tideCrown';

/** has Kit had this piece yet? */
export type HasPiece = (p: CrownPiece) => boolean;

/** the storm piece's way from Maw to Kit, in seconds: up off his chest, hanging there, then to Kit */
export const TAKE = { up: 0.9, hang: 2.0, end: 2.6 };
/** where it is `t` seconds after he falls: how far along the way to Kit (0-1), how high over his chest (m), how big */
export function takeAt(t: number): { along: number; lift: number; size: number } {
  const u = Math.min(1, t / TAKE.up), k = Math.max(0, Math.min(1, (t - TAKE.hang) / (TAKE.end - TAKE.hang)));
  return { along: k * k, lift: 1.1 * (1 - (1 - u) ** 3) * (1 - k * k), size: (0.9 + 0.9 * u) * (1 - 0.75 * k * k) };
}

export class StoryProps {
  readonly group = new THREE.Group();
  readonly pieces: Partial<Record<CrownPiece, THREE.Object3D>> = {};
  private t = 0;
  private flight = -1; private from = new THREE.Vector3(); private jewel: THREE.Object3D | null = null;

  /** `court`: the palace floor's height */
  constructor(scene: THREE.Scene, court: number, private has: HasPiece, private kit: () => THREE.Vector3 = () => new THREE.Vector3()) {
    this.group.name = 'story-props';
    const w = onIsle('wreck', { x: CABIN.x, z: CABIN.z }), c = Math.cos(CABIN.yaw), s = Math.sin(CABIN.yaw), { x, y, z } = COAT_POCKET;
    this.put('wreck', w.x + x * c + z * s, CABIN.y + y, w.z - x * s + z * c, CABIN.yaw, 0.6, 0xb0502c, 0.3);
    // the apse's seat stands 9.84 out from the middle each way (palace(), sitesDeep.ts), its top 2.05 up
    this.put('pearl', 165 + 9.84, court + 2.95, 165 + 9.84, -Math.PI * 0.75, 2.4, 0x8af4e8, 1.5);
    this.put('storm', 0, 0, 0, 0, 1, 0x8a6cff, 0.7);
    scene.add(this.group);
  }

  private put(p: CrownPiece, x: number, y: number, z: number, yaw: number, size: number, glow: number, r: number): void {
    const g = new THREE.Group(), m = makeCrownPiece(p), d = glowDisc(glow);
    m.scale.setScalar(size); d.scale.setScalar(r * 2); m.name = 'piece';
    g.add(m, d); g.position.set(x, y, z); g.rotation.y = yaw; g.userData.y = y; g.userData.float = p === 'pearl' ? 0.12 : 0;
    this.pieces[p] = g; this.group.add(g);
  }

  /** Maw, each frame he is drawn: the jewel is on him until Kit has it, and leaves him as he falls */
  worn(alive: boolean, root: THREE.Object3D): void {
    const j = this.jewel?.parent && root.getObjectById(this.jewel.id) ? this.jewel : (this.jewel = root.getObjectByName('jewel') ?? null); if (!j) return;
    if (alive) j.visible = !this.has('storm');
    else if (j.visible) { j.getWorldPosition(this.from); j.visible = false; this.flight = 0; }
  }

  private fly(dt: number, cam: THREE.Camera): void {
    const g = this.pieces.storm!; g.visible = this.flight >= 0; if (!g.visible) return;
    this.flight += dt; if (this.flight >= TAKE.end) { this.flight = -1; g.visible = false; return; }
    const a = takeAt(this.flight), k = this.kit();
    g.position.lerpVectors(this.from, this.at.set(k.x, k.y + 1.1, k.z), a.along); g.position.y += a.lift; g.scale.setScalar(a.size);
    g.children[0].rotation.y = this.flight * 3.4; g.children[1].quaternion.copy(cam.quaternion);
  }
  private at = new THREE.Vector3();

  update(dt: number, cam: THREE.Camera): void {
    this.t += dt; this.fly(dt, cam);
    for (const [p, g] of Object.entries(this.pieces) as [CrownPiece, THREE.Object3D][]) {
      if (p === 'storm') continue;
      g.visible = cam.position.distanceToSquared(g.position) < 90 * 90 && !this.has(p);
      if (!g.visible) continue;
      g.position.y = g.userData.y + Math.sin(this.t * 1.1) * g.userData.float;
      g.children[1].quaternion.copy(g.quaternion).invert().multiply(cam.quaternion); // (the glow faces the lens)
      if (g.userData.float) g.children[0].rotation.y = Math.sin(this.t * 0.4) * 0.5;
    }
  }
}
