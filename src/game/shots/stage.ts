// The director's hands on the real game (director.ts Stage), and the scenes the game's own events start.
import { Vector3 } from 'three';
import type { Game } from '../game';
import { LENS_R } from '../camera';
import { lensIn } from '../lens';
import { DOOR } from '../../render/screenDoor';
import { wantFolk } from '../../render/chars/load';
import { Director, type Stage } from './director';
import { hungerComes } from './hunger';
import { bossEntrance } from './scenes';
import { courtPoints, FACE_AT, storyEntrance, turnsAt } from './story';
import { attachTalk } from './talk';

/** after a scene nothing can hurt the hero for this long (s): a blow already on its way when the lens came back is not theirs to dodge */
const GRACE = 0.5;

/** the ribs out of their site's anchors (`rib<n>.<point>`), as points a hand's breadth or two apart */
export function ribPoints(anchors: Record<string, Vector3>): Vector3[] {
  const out: Vector3[] = [];
  for (const [k, a] of Object.entries(anchors)) {
    const m = /^rib(\d+)\.(\d+)$/.exec(k), b = m && anchors[`rib${m[1]}.${+m[2] + 1}`];
    if (!b) continue;
    const n = Math.ceil(a.distanceTo(b) / 0.25);
    for (let i = 0; i <= n; i++) out.push(a.clone().lerp(b, i / n));
  }
  return out;
}
/** a rib between the lens and what it looks at: the nearer to the lens, the more of the frame it bars */
export function ribbed(ribs: readonly Vector3[], lens: Vector3, at: Vector3): boolean {
  const dx = at.x - lens.x, dy = at.y - lens.y, dz = at.z - lens.z, L2 = dx * dx + dy * dy + dz * dz || 1;
  return ribs.some((p) => {
    const u = ((p.x - lens.x) * dx + (p.y - lens.y) * dy + (p.z - lens.z) * dz) / L2;
    return u > 0 && u < 1 && Math.hypot(lens.x + dx * u - p.x, lens.y + dy * u - p.y, lens.z + dz * u - p.z) < 0.2 + 0.3 * (1 - u);
  });
}
/** the hero stands between the lens and the boss (and is not himself what is looked at) */
export function heroBefore(hero: Vector3, lens: Vector3, at: Vector3): boolean {
  const dx = at.x - lens.x, dz = at.z - lens.z, u = ((hero.x - lens.x) * dx + (hero.z - lens.z) * dz) / (dx * dx + dz * dz || 1);
  if (u <= 0 || Math.hypot(hero.x - at.x, hero.z - at.z) < 1) return false;
  const y = lens.y + (at.y - lens.y) * u;
  return u < 1 && Math.hypot(lens.x + dx * u - hero.x, lens.z + dz * u - hero.z) < 0.55 && y > hero.y - 0.2 && y < hero.y + 2;
}

/** behind the hero and to one side of the line to a boss: the side that sees its face, close in where there is a wall at his back */
export function shoulder(hero: Vector3, boss: Vector3, sees: (lens: Vector3) => boolean): Vector3 {
  const dx = boss.x - hero.x, dz = boss.z - hero.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, out = new Vector3();
  for (const back of [3.4, 2.7]) for (const side of [0.9, -0.9]) {
    out.set(hero.x - fx * back - fz * side, hero.y, hero.z - fz * back + fx * side);
    if (sees(out.clone().setY(hero.y + 2))) return out;
  }
  return out.set(hero.x - fx * 3 - fz * 0.9, hero.y, hero.z - fz * 3 + fx * 0.9);
}

/** where a boss's face is as it looks at the hero: at the front of it, not in the middle */
export function faceOf(boss: Vector3, hero: Vector3, height: number, radius: number): Vector3 {
  const L = Math.hypot(hero.x - boss.x, hero.z - boss.z) || 1, k = (radius * 0.7) / L;
  return new Vector3(boss.x + (hero.x - boss.x) * k, boss.y + height * FACE_AT, boss.z + (hero.z - boss.z) * k);
}
/** before a boss's face, toward the hero and a step to the side its great claw is not (or the other, or in closer, where that sees more) */
export function before(boss: Vector3, hero: Vector3, sees: (lens: Vector3) => boolean): Vector3 {
  const dx = hero.x - boss.x, dz = hero.z - boss.z, L = Math.hypot(dx, dz) || 1, out = new Vector3();
  for (const far of [3.5, 3.1, 2.7]) for (const side of [0.8, 0.3, -0.4, -0.9, 1.5]) {
    out.set(boss.x + (dx * far + dz * side) / L, boss.y, boss.z + (dz * far - dx * side) / L);
    // (from where the push starts to where it ends)
    if ([0, 0.5, 1].every((u) => sees(out.clone().lerp(boss, 0.12 * u).setY(boss.y + 1.35 - 0.1 * u)))) return out;
  }
  return out.set(boss.x + (dx * 3 + dz * 0.8) / L, boss.y, boss.z + (dz * 3 - dx * 0.8) / L);
}

export function createDirector(g: Game): Director {
  const w = g.world;
  // the camp channel's stakes stop no hull and no ray, but one before the lens hides the boat
  const stakes = Object.entries(g.gfx.sites.find((s) => s.name === 'channel')?.anchors ?? {}).filter(([k]) => k.startsWith('stake')).map(([, p]) => p);
  const staked = (a: Vector3, b: Vector3): boolean => stakes.some((s) => {
    const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return a.y + (b.y - a.y) * u < s.y + 0.4 && Math.hypot(a.x + dx * u - s.x, a.z + dz * u - s.z) < 0.8 * (1 - u) + 0.35;
  });
  // the Marigold's bare ribs stop none either: one stood before Rustjaw's face the whole of his entrance
  const ribs = ribPoints(g.gfx.sites.find((s) => s.name === 'wreck')?.anchors ?? {});
  const stage: Stage = {
    clear: (a, b) => {
      const d = a.distanceTo(b);
      if (d < 0.05) return true;
      if (staked(a, b)) return false;
      const e = g.combat.activeBoss;
      if (e) {
        // (of ribs only what bars the face counts: one across his shell is where he lives)
        const face = Math.abs(b.y - e.pos.y - e.height * FACE_AT) < 0.35;
        if ((face && ribbed(ribs, a, b)) || heroBefore(g.player.pos, a, b)) return false;
      }
      // (stops short: what a subject stands on or in is not in its way)
      return w.raycast(a.x, a.y, a.z, (b.x - a.x) / d, (b.y - a.y) / d, (b.z - a.z) / d, Math.max(0.01, d - 0.35)) === null;
    },
    solid: (p) => lensIn(w, p.x, p.y, p.z) > 0 || p.y < w.groundAt(p.x, p.z, p.y + 1) + LENS_R,
    hero: (on) => { g.player.held = on; if (!on) g.player.grace(GRACE); },
    world: (on, act) => { w.env.held = on; g.standOff = on && !act; },
    seen: (id) => g.quests.flag('scene_' + id),
    see: (id) => g.quests.setFlag('scene_' + id),
    dead: () => g.systems.dead || !g.player.alive,
  };
  return new Director(stage);
}

const face = new Vector3();
/** whose body is wanted while which quest is on */
const AHEAD: readonly (readonly [string, readonly string[]])[] = [
  ['mq08_beacons', ['marin', 'lumen', 'captain']], ['mq09_gull', ['captain', 'admiral']], ['mq10_maelstrom', ['admiral']], ['mq12_palace', ['marin']], ['mq13_crown', ['marin', 'nana', 'pip', 'fitch', 'juno', 'lumen', 'mote']],
];

/** the drowned court's floor */
const w0 = (g: Game): number => g.world.terrain.lowerAt(165, 165);
/** The scenes that the game's own events start: a boss showing itself, and the wall of the Throne. */
export function bindScenes(g: Game): void {
  attachTalk(g);
  // nothing breaks into dots in a scene, but for what stands between the lens and the hero's face in a shot of him
  let shot = '';
  g.onFrame.push(() => {
    const s = g.director.playing;
    if (!s || s.free) { DOOR.open = true; shot = ''; return; }
    const now = s.shots.filter((q) => q.t <= g.director.time).pop()!, id = s.id + now.name, p = g.director.pose;
    if (id === shot || !p) return;
    shot = id;
    const his = now.frame.some((f) => typeof f === 'string' && f.startsWith('hero'));
    DOOR.open = his && !g.director.open(p.pos, face.copy(g.player.pos).setY(g.player.pos.y + 1.5));
  });
  // the great ones' bodies are sent for a quest ahead, so none is met in a stand-in
  let sent = 0;
  g.onFrame.push((dt) => {
    if ((sent -= dt) > 0) return;
    sent = 3;
    for (const [q, who] of AHEAD) { const st = g.quests.questState(q).state; if (st === 'active' || st === 'ready') for (const w of who) wantFolk(w); }
  });
  const d = g.director, feet = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v);
  g.bus.on('boss:intro', (b) => {
    const e = g.combat.get(b.id);
    if (!e) return;
    const p = g.player.pos, yaw = Math.atan2(e.pos.x - p.x, e.pos.z - p.z);
    const face = faceOf(e.pos, p, e.height, e.radius), sees = (q: Vector3): boolean => d.sees(q, face);
    const close = before(e.pos, p, sees), closer = close.clone().lerp(e.pos, 0.12);
    const on = d.play(storyEntrance(b.defId, b.name, b.title, e.height, e.radius) ?? bossEntrance(b.defId, b.name, b.title, e.height, e.radius, b.secs), {
      origin: { x: e.pos.x, y: e.pos.y, z: e.pos.z, yaw }, points: { boss: feet(e.pos), hero: feet(p), close: feet(close), closer: feet(closer), shoulder: feet(shoulder(p, e.pos, sees)), ...(b.defId === 'pearlWarden' ? courtPoints(w0(g)) : {}) },
      // (held where it stands, it still turns to look at him)
      frame: (t, dt) => { if (t < turnsAt(b.defId)) return; const by = Math.atan2(p.x - e.pos.x, p.z - e.pos.z) - e.yaw; e.yaw += Math.atan2(Math.sin(by), Math.cos(by)) * (1 - Math.exp(-dt * 3.5)); },
      done: () => g.cam.snapBehind(Math.atan2(e.pos.x - p.x, e.pos.z - p.z)),
    });
    // seen before (a second try): the fight's own framing swings to it, and the thumbs stay the player's
    if (!on) g.cam.beat(e.pos, e.height, b.secs);
  });
  g.bus.on('boss:end', () => { if (d.scene?.startsWith('boss_')) d.stop(); });
  g.bus.on('boss:start', (b) => {
    if (b.defId !== 'oldHunger') return;
    // (the crown's own scene comes first, and ends in this one)
    if (g.quests.flag('scene_the_crown') || !g.quests.flag('crown_set')) hungerComes(g);
  });
}
