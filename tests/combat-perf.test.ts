// Soak and perf: 60 s in every banded place with natural spawning, and a 26-enemy brawl timed per step.

import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { PLACES } from '../src/world/layout';
import type { EnemyId } from '../src/data/roster';
import { generateSlots, MAX_LIVE } from '../src/sim/combat/spawner';
import { calmWorld, makeSim, type Sim } from '../src/sim/combat/testkit';

const world = new GameWorld();
const slots = generateSlots(world);

function finite(s: Sim): boolean {
  for (const e of s.combat.enemies) if (!Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.yaw + e.pitch + e.hp)) return false;
  for (const p of s.combat.projectiles) if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z)) return false;
  return true;
}

describe('combat soak', () => {
  it('60 s in every banded place: no NaN, live cap held', () => {
    const rows: string[] = [];
    let totalMs = 0, totalSteps = 0;
    for (const place of PLACES) {
      if (!place.band) continue;
      const at = slots.find((q) => q.place === place.id && q.kind === 'normal') ?? slots.find((q) => q.place === place.id);
      if (!at) continue;
      const s = makeSim({ level: Math.round((place.band[0] + place.band[1]) / 2), seed: 3, world });
      calmWorld(s.world);
      s.world.env.dayPhase = 0.75; // dusk: nocturnal types come out mid-run
      const swim = at.habitat === 'water';
      s.player.mode = swim ? 'swim' : 'ground';
      s.player.submerged = swim;
      let peak = 0, ok = true, steps = 0;
      const t0 = performance.now();
      s.step(60, 1 / 30, () => {
        // walk a slow 6 m circle around the camp so enemies keep chasing and attacking
        const a = s.t * 0.3;
        const x = at.x + Math.sin(a) * 6, z = at.z + Math.cos(a) * 6;
        const y = swim ? at.y : s.world.groundAt(x, z, at.y + 3);
        s.player.pos.set(x, Number.isFinite(y) ? y : at.y, z);
        peak = Math.max(peak, s.combat.enemies.filter((e) => e.alive).length);
        if ((++steps & 31) === 0 && !finite(s)) ok = false;
      });
      const ms = performance.now() - t0;
      totalMs += ms; totalSteps += steps;
      expect(ok, place.id).toBe(true);
      expect(finite(s), place.id).toBe(true);
      expect(peak, place.id).toBeLessThanOrEqual(MAX_LIVE + 2); // boss adds may exceed the natural cap
      rows.push(`${place.id.padEnd(11)} peak ${String(peak).padStart(2)}  hits ${String(s.player.taken.length).padStart(4)}  ${(ms / steps).toFixed(3)} ms/step`);
    }
    console.log('[soak]\n' + rows.join('\n') + `\n[soak] mean ${(totalMs / totalSteps).toFixed(3)} ms/step over ${totalSteps} steps`);
    expect(rows.length).toBeGreaterThan(20);
  }, 120_000);

  it('a 26-enemy brawl stays well under 0.5 ms per step', () => {
    const s = makeSim({ level: 10, seed: 5, world });
    calmWorld(s.world);
    s.combat.naturalSpawns = false;
    // Castaway Camp pad and the beach around it; flyers and walkers mixed
    const cx = -70, cz = 103;
    s.player.pos.set(cx, s.world.groundAt(cx, cz, 10), cz);
    const ids: EnemyId[] = ['sandCrab', 'cutthroat', 'powderMonkey', 'biscuitGull', 'barnacleBruiser', 'bilgeDeckhand', 'cinderCrab', 'ashHawk', 'mossSkink', 'boneHound', 'keepMarine', 'hollowStalker', 'glowCrawler'];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 6 + (i % 3) * 3;
      const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      const g = s.world.groundAt(x, z, 12);
      s.combat.spawn(ids[i % ids.length], x, g + (ids[i % ids.length] === 'biscuitGull' || ids[i % ids.length] === 'ashHawk' ? 7 : 0), z, { level: 10, aggro: true });
    }
    expect(s.combat.enemies.length).toBe(26);
    s.step(2, 1 / 60); // warm up the JIT
    const N = 1800;
    let fired = 0;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      s.player.pos.x = cx + Math.sin(i * 0.004) * 4;
      s.player.pos.y = s.world.groundAt(s.player.pos.x, cz, 10);
      s.step(1 / 60, 1 / 60);
      fired = s.combat.projectiles.length > fired ? s.combat.projectiles.length : fired;
    }
    const per = (performance.now() - t0) / N;
    console.log(`[perf] 26 enemies: ${per.toFixed(3)} ms/step (${N} steps), ${s.player.taken.length} hits on the player, peak ${fired} projectiles`);
    expect(finite(s)).toBe(true);
    expect(s.combat.enemies.filter((e) => e.alive).length).toBe(26);
    expect(s.player.taken.length).toBeGreaterThan(20);
    expect(per).toBeLessThan(0.25);
  });
});
