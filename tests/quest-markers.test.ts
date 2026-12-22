// The quest layer never misleads (V3 fix-firsts 2, 3 and 4), in the browser's real solid world: every step of
// every quest has a marker with a name, the thing it points at can be reached and used from open ground, count
// quests mark an area, and the marker, the chip's line and the live objective are always the same one.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { chipLine } from '../src/ui/quiet';
import { harness, type Harness } from '../src/sim/quests/testkit';
import type { QuestDef } from '../src/sim/quests/types';
import { Env } from '../src/world/env';
import { getTerrain, inTrenchMassif } from '../src/world/terrain';
import { CEIL } from '../src/world/layout';
import { fromAbove } from '../src/ui/mapLogic';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const T = getTerrain();
let W: GameWorld, physics: Physics, h: Harness, hero: PlayerController;

beforeAll(async () => {
  ({ physics } = await browserSolids(T));
  W = new GameWorld(new Env(), T); W.solids = physics;
  h = harness(W);
  hero = new PlayerController({ world: W, physics, bus: h.bus, progress: h.ctx.progress });
}, 120000);

const defsOf = (k: Harness) => (k.q as unknown as { defs: QuestDef[] }).defs;

/** every quest at every step, with everything before it done */
function* steps(): Generator<{ id: string; i: number; h: Harness }> {
  for (const d of defsOf(h)) for (let i = 0; i < d.steps.length; i++) {
    const k = harness(W), quests: Record<string, unknown> = {};
    for (const m of defsOf(k)) { if (m.id === d.id) break; if (m.kind === 'main') quests[m.id] = { s: 'done', step: m.steps.length - 1, c: [] }; }
    quests[d.id] = { s: 'active', step: i, c: d.steps[i].objectives.map(() => 0) };
    k.q.deserialize({ quests, flags: ['intro_done', 'boat_ready'] });
    k.q.track(d.id);
    yield { id: d.id, i, h: k };
  }
}

/** open ground within r of a point, on a level a prompt reaches: where a hero could stand to use it */
function standBy(p: { x: number; y: number; z: number }, r: number): Vector3 | null {
  for (const f of [0.2, 0.5, 0.8, 0.95]) for (let k = 0; k < 16; k++) {
    const x = p.x + Math.sin((k * Math.PI) / 8) * r * f, z = p.z + Math.cos((k * Math.PI) / 8) * r * f;
    for (const dy of [0.2, 1.5, -1.2]) {
      const q = hero.findOpenGround(x, p.y + dy, z);
      if (q && Math.hypot(q.x - p.x, q.z - p.z) <= r && Math.abs(q.y - p.y) <= Math.max(2.5, r)) return q.clone();
    }
  }
  return null;
}

describe('every quest step', () => {
  it('in the sea is marked on the water above for a hero on deck, the Trench too, however deep its floor', () => {
    let dives = 0;
    for (const s of steps()) {
      const m = s.h.q.tracked()?.marker;
      if (!m || !inTrenchMassif(m.x, m.z)) continue;
      dives++;
      expect(m.y, `${s.id} ${s.i} lies under the ceiling`).toBeLessThan(CEIL);
      expect(fromAbove(m, 1.2, CEIL, true), `${s.id} ${s.i}`).toMatchObject({ y: 0.4, under: { y: m.y } });
      expect(fromAbove(m, -20, CEIL, true)).toBe(m);
    }
    expect(dives).toBeGreaterThan(1);
  });

  it('has a marker with a name', () => {
    const bad: string[] = [];
    for (const s of steps()) {
      const q = s.h.q.tracked();
      if (q?.id !== s.id) { bad.push(`${s.id} ${s.i}: the tracker shows ${q?.id}`); continue; }
      if (!q.marker) bad.push(`${s.id} ${s.i} "${q.step}": no marker`);
      else if (!q.marker.label) bad.push(`${s.id} ${s.i} "${q.step}": a marker with no name`);
      else if (s.h.q.interactables.some((i) => i.prompt === q.marker!.label) || defsOf(s.h).some((d) => d.steps.some((t) => t.objectives.some((o) => o.kind !== 'kill' && o.kind !== 'collect' && o.text === q.marker!.label)))) bad.push(`${s.id} ${s.i}: "Walk to ${q.marker.label}" names a verb, not a place`);
    }
    expect(bad).toEqual([]);
  });

  it('is marked by an area when it is a hunt, and by a point when it is not', () => {
    const bad: string[] = [];
    for (const s of steps()) {
      const q = s.h.q.tracked()!, def = defsOf(s.h).find((d) => d.id === s.id)!, o = def.steps[s.i].objectives[0];
      const hunt = o.kind === 'kill' && (o.need ?? 1) > 1;
      if (hunt && !(q.marker!.area! > 5)) bad.push(`${s.id} ${s.i} "${q.step}": no area`);
      if ((o.kind === 'talk' || o.kind === 'use') && q.marker!.area) bad.push(`${s.id} ${s.i} "${q.step}": an area for one thing`);
    }
    expect(bad).toEqual([]);
  });

  it('points at the objective the chip names, and moves on with it', () => {
    const k = harness(W);
    k.q.deserialize({ quests: { mq01_ashore: { s: 'done', step: 1, c: [] }, mq02_boat: { s: 'active', step: 0, c: [] } }, flags: ['intro_done'] });
    k.q.track('mq02_boat');
    const live = () => { const q = k.q.tracked()!; return { q, o: q.objectives[q.now!], line: chipLine(q) }; };
    let a = live();
    expect(a.o.done).toBe(false);
    expect(a.line).toContain(a.o.text);
    const plank = k.q.interactables.find((x) => x.id === 'plank_1')!;
    k.player.pos.copy(plank.pos);
    k.q.step(0.6);
    a = live();
    expect(a.o.text).toMatch(/Plank/i);
    expect(Math.hypot(a.q.marker!.x - plank.pos.x, a.q.marker!.z - plank.pos.z)).toBeLessThan(0.1);
    k.progress.give('driftwood', 3);
    k.q.step(0.6);
    a = live();
    expect(a.o.done).toBe(false);
    expect(a.o.text).not.toMatch(/Plank/i);
  });

  it('in a hunt points at the foe in reach, and at the area when there is none', () => {
    const k = harness(W);
    k.q.deserialize({ quests: { mq01_ashore: { s: 'active', step: 1, c: [0] } }, flags: ['intro_done'] });
    const far = k.q.tracked()!.marker!;
    expect(far.foe).toBeUndefined();
    k.player.pos.set(far.x + 5, far.y, far.z);
    const foe = (id: number, x: number) => ({ id, defId: 'sandCrab', name: 'Sand Scuttler', pos: new Vector3(x, far.y, far.z), alive: true, rare: false });
    (k.combat as unknown as { enemies: unknown[] }).enemies = [foe(7, far.x + 20), foe(8, far.x + 12)];
    k.q.step(0.6);
    const m = k.q.tracked()!.marker!;
    expect(m.foe).toBe(8);
    expect(m.area).toBeGreaterThan(5);
  });
});

describe('every thing a quest or the world asks the hero to use', () => {
  it('has open ground, or water, within reach of its prompt', () => {
    const bad: string[] = [];
    for (const it of h.q.interactables) {
      const p = it.pos;
      // under water (the Trench too) a swimmer comes at it from above
      const wet = W.inWater(p.x, p.y + 1, p.z);
      if (wet) { if (physics.overlapSphere(p.x, p.y + Math.min(2, it.radius * 0.8), p.z, 0.35)) bad.push(`${it.id} (${it.kind}): no water over it`); continue; }
      if (!standBy(p, it.radius)) bad.push(`${it.id} (${it.kind}) at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}: nowhere to use it from`);
    }
    expect(bad).toEqual([]);
  });

  it('the Throne takes the crown from a hero who walks straight up to it, from any side', () => {
    const it = h.q.interactables.find((x) => x.id === 'throne_tides')!, bad: string[] = [];
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, x = Math.sin(a) * 21, z = Math.cos(a) * 21; // inside the ring of water
      const q = hero.findOpenGround(x, T.lowerAt(x, z) + 0.3, z);
      if (!q) continue;
      hero.teleport(q.x, q.y, q.z, a + Math.PI);
      const I = emptyIntent();
      let met = false;
      for (let t = 0; t < 60 * 14 && !met; t++) {
        const d = Math.hypot(hero.pos.x, hero.pos.z) || 1;
        I.moveX = -hero.pos.x / d; I.moveZ = -hero.pos.z / d;
        hero.step(1 / 60, I);
        met = Math.hypot(hero.pos.x - it.pos.x, hero.pos.z - it.pos.z) <= it.radius && Math.abs(hero.pos.y - it.pos.y) <= Math.max(2.5, it.radius);
      }
      if (!met) bad.push(`from ${Math.round((a * 180) / Math.PI)} degrees: stopped ${Math.hypot(hero.pos.x, hero.pos.z).toFixed(1)} m off, prompt reach ${it.radius}`);
    }
    expect(bad).toEqual([]);
  });
});
