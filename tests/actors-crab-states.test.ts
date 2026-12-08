// The crab's combat states reach its model (render/actors.ts -> models/crab.ts): a headless fight frame
// through the real Actors view and the real combat sim.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Actors } from '../src/render/actors';
import { Vfx } from '../src/render/vfx';
import { calmWorld, makeSim } from '../src/sim/combat/testkit';
import { glowOf } from '../src/render/models/creatureKit';
import type { Creature } from '../src/render/models/creatures';

function frame() {
  const sim = makeSim({ log: false });
  calmWorld(sim.world);
  const x = -84, z = 84, y = sim.world.groundAt(x, z, 400);
  sim.player.pos.set(x, y, z - 4);
  const e = sim.combat.spawn('sandCrab', x, y, z, {});
  const actors = new Actors(sim.combat as never, sim.ctx.quests, sim.world, new Vfx(), sim.bus);
  const hero = new THREE.Vector3(x, y, z - 4), cam = new THREE.Vector3(x, y + 3, z - 10);
  const run = (secs: number) => { for (let i = 0; i < secs * 60; i++) actors.update(1 / 60, hero, cam); };
  run(0.5);
  const view = () => (actors as unknown as { enemies: Map<number, { creature: Creature | null }> }).enemies.get(e.id)!.creature!;
  // the sim writes these; the view only reads them (EnemyState: readonly sp, spT, vars)
  const vars = e.vars as Record<string, number>, w = e as unknown as { sp: string; spT: number };
  return { e, vars, w, run, view };
}

describe('crab states in a fight frame', () => {
  it('the sim exposes its special state and its vars to the view, read-only', () => {
    const { e } = frame();
    expect(e.sp).toBe('');
    expect(e.spT).toBe(0);
    expect(e.vars).toBeTypeOf('object');
  });

  it('a flipped crab lies on its back, and rights itself when the flip ends', () => {
    const { vars, run, view } = frame();
    vars.flip = 1; run(1);
    expect(Math.abs(view().rig.bones.body.rotation.z)).toBeGreaterThan(Math.PI * 0.85);
    vars.flip = 0; run(1.5);
    expect(Math.abs(view().rig.bones.body.rotation.z)).toBeLessThan(0.3);
  });

  it('a warded crab wears a cool rim, a frenzied one a hot rim; a dazed one reels', () => {
    const { vars, w, run, view } = frame();
    vars.ward = 1; run(0.2);
    const g = glowOf(view().rig);
    expect(g.w).toBeGreaterThan(0.3);
    expect(g.z).toBeGreaterThan(g.x);
    vars.ward = 0; vars.frenzy = 1; run(0.2);
    expect(glowOf(view().rig).x).toBeGreaterThan(glowOf(view().rig).z);
    vars.frenzy = 0; w.sp = 'dazed'; run(0.6);
    let sway = 0;
    for (let i = 0; i < 60; i++) { run(1 / 60); sway = Math.max(sway, Math.abs(view().rig.bones.body.rotation.z)); }
    expect(sway).toBeGreaterThan(0.1);
  });
});
