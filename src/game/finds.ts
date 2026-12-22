// The small moment of finding something: a ring of light and a spill of gold over whatever was opened, taken or
// read, bigger the better it is. The words ("Inside: ...") come from the quest engine, the chimes from src/audio.

import type * as THREE from 'three';
import type { InteractKind } from '../sim/api';
import type { EventBus } from '../sim/bus';
import type { Interactable } from '../sim/api';
import { PT, type Vfx } from '../render/vfx';

/** how big a moment each kind of find is (0: none) */
const SIZE: Partial<Record<InteractKind, number>> = { chest: 3, cache: 3, vista: 2, bottle: 1, shell: 1, pickup: 1 };
export const findSize = (kind: InteractKind): number => SIZE[kind] ?? 0;

export function findMoments(g: { bus: EventBus; quests: { interactables: readonly Interactable[] }; vfx: Vfx; cam: { kick(k: number): void } }): void {
  g.bus.on('interact', ({ id }) => {
    const it = g.quests.interactables.find((x) => x.id === id), k = it ? findSize(it.kind) : 0;
    if (!it || !k) return;
    const at = it.pos as THREE.Vector3, { x, y, z } = at, F = g.vfx;
    F.p(PT.ring, x, y + 0.15, z, 0, 0, 0, 0.7, 0xffe07a, 0.3, 1.2 + k * 0.8);
    F.burst({ x, y: y + 0.5, z }, { type: PT.star, n: 4 + k * 5, color: 0xffe07a, color2: 0xffffff, speed: [1.5, 3 + k], up: 3 + k * 0.7, life: [0.5, 1], size: [0.1, 0.12 + k * 0.05], sizeEnd: 0, gravity: 8, radius: 0.3 });
    if (k < 3) return;
    // a box opened: the gold comes up out of it, and light stands over it for a breath
    F.coins(at, 11);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; F.p(PT.streak, x + Math.cos(a) * 0.5, y + 0.2, z + Math.sin(a) * 0.5, 0, 4 + (i % 3) * 1.6, 0, 0.7, i % 2 ? 0xffd24a : 0xfff0a0, 0.12, 0.02, 2, 1); }
    g.bus.emit('sfx', { name: 'collect', pos: at.clone(), vol: 0.7 });
    g.cam.kick(-2);
  });
}
