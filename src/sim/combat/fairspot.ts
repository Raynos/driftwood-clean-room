// Where the fair-fight bot (fairbot.ts) meets a kind: its camp as the spawner lays it out, and a spot to start from.

import { Vector3 } from 'three';
import { rosterById, type EnemyId } from '../../data/roster';
import type { GameWorld } from '../../world/world';
import { generateSlots } from './spawner';
import type { SlotDef } from './types';

interface Sim { world: GameWorld }
let SLOTS: SlotDef[] | null = null;
function slots(s: Sim): SlotDef[] { return (SLOTS ??= generateSlots(s.world)); }

/** Where to stand for a fight with this camp: 9 m off its first slot, on dry ground (or in the water). */
function startSpot(s: Sim, camp: SlotDef[], water: boolean, ashore: boolean): Vector3 | null {
  const w = s.world, c = camp[0];
  for (const r of ashore ? [4, 6, 8, 10, 12] : [9, 7, 11, 5, 13, 15, 18]) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (water && !ashore) {
        if (w.sea.inWater(x, c.y, z) && w.sea.floorAt(x, z) < c.y - 1) return new Vector3(x, c.y, z);
        continue;
      }
      // (on the beach: look down from above the sea, not from the fish under it; the Dry Deep is far below)
      const g = w.groundAt(x, z, ashore ? w.sea.level + 4 : c.y + 3);
      if (!Number.isFinite(g) || w.sea.inWater(x, g + 0.4, z)) continue;
      if (!water && Math.abs(g - c.y) > 2.5) continue;
      if (ashore && (g < w.sea.level - 0.5 || g > w.sea.level + 2.5)) continue; // down on the beach, not up a cliff
      // in sight of the camp and a straight run to it (the bot doesn't find its way round a wall)
      if (!water && !clearRun(s, x, g, z, c.x, c.z)) continue;
      if (!w.lineOfSight(new Vector3(x, g + 1.2, z), new Vector3(c.x, c.y + 0.8, c.z))) continue;
      return new Vector3(x, g, z);
    }
  }
  return null;
}

function clearRun(s: Sim, x: number, y: number, z: number, tx: number, tz: number): boolean {
  const w = s.world, d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 0.4);
  let py = y;
  for (let i = 1; i <= n; i++) {
    const px = x + ((tx - x) * i) / n, pz = z + ((tz - z) * i) / n, g = w.groundAt(px, pz, py + 0.9);
    if (!Number.isFinite(g) || g - py > 0.6 || py - g > 1.4 || w.sea.inWater(px, g + 0.9, pz)) return false;
    py = g;
  }
  return true;
}

/** the camp the spawner lays out for this kind (the first one with room to fight) */
export function campFor(s: Sim, defId: EnemyId, ashore: boolean): { camp: SlotDef[]; at: Vector3 } | null {
  const all = slots(s).filter((q) => q.defId === defId && q.kind === 'normal');
  const camps = [...new Set(all.map((q) => q.camp))];
  for (const id of camps) {
    const camp = all.filter((q) => q.camp === id);
    const water = camp[0].habitat === 'water';
    const at = startSpot(s, camp, water, ashore);
    if (at) return { camp, at };
  }
  // no room by its own camp (a vine camp on a summit): the same number of them on another camp of its place
  const n = all.length ? all.filter((q) => q.camp === all[0].camp).length : 2;
  const r = rosterById(defId)!;
  const others = slots(s).filter((q) => q.kind === 'normal' && q.habitat === r.habitat && (r.places as readonly string[]).includes(q.place));
  for (const id of [...new Set(others.map((q) => q.camp))]) {
    const camp = others.filter((q) => q.camp === id).map((q) => ({ ...q, defId }));
    const at = startSpot(s, camp, r.habitat === 'water', ashore);
    if (!at) continue;
    while (camp.length < n) camp.push({ ...camp[0], x: camp[0].x + camp.length * 1.8, z: camp[0].z + 1 });
    return { camp: camp.slice(0, n), at };
  }
  return null;
}

