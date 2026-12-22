// People are solid (halfway review #24). Whoever stands or walks in the hero's way holds their ground, and the hero
// goes round them: each step a hero who overlaps somebody is moved out to arm's length, by the same sweep that walks
// them, so never into a wall. A respawn, a loaded save or an Unstuck on top of somebody ends beside them.
export interface Body { pos: { x: number; y: number; z: number }; visible: boolean }

/** how near (m) the middle of the hero may come to the middle of somebody */
export const FOLK_R = 0.78;
/** the most (m) one step moves the hero: out of a crowd in a few frames, and no jump to be seen */
const REACH = 0.4;

/** Pure: the way out (x, z) of whoever stands on the hero; null when nobody does. */
export function wayOut(p: { x: number; y: number; z: number }, yaw: number, folk: readonly Body[]): { x: number; z: number } | null {
  let x = 0, z = 0, hit = false;
  for (const f of folk) {
    if (!f.visible || Math.abs(f.pos.y - p.y) > 1.5) continue;
    let dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz);
    if (d >= FOLK_R) continue;
    if (d < 1e-3) { dx = -Math.sin(yaw); dz = -Math.cos(yaw); d = 1; x += dx * FOLK_R; z += dz * FOLK_R; } // (dead centre: back the way he faces from)
    else { x += (dx / d) * (FOLK_R - d); z += (dz / d) * (FOLK_R - d); }
    hit = true;
  }
  if (!hit) return null;
  const l = Math.hypot(x, z), k = l > REACH ? REACH / l : 1;
  return { x: x * k, z: z * k };
}

/** The other players on their feet, as bodies. Their sim keeps no height: they stand on the ground at the hero's level, and only one within reach is looked at. */
export function solidSailors(list: readonly { x: number; z: number; mode: string }[], hero: { x: number; y: number; z: number }, groundAt: (x: number, z: number, y: number) => number): Body[] {
  return list.map((s) => ({
    get visible() { return s.mode !== 'sail' && Math.abs(s.x - hero.x) < FOLK_R && Math.abs(s.z - hero.z) < FOLK_R; },
    pos: { get x() { return s.x; }, get y() { return groundAt(s.x, s.z, hero.y + 1); }, get z() { return s.z; } },
  }));
}
