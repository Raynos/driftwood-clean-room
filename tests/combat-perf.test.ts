// Soak and perf: 60 s in every banded place with natural spawning, and a 26-enemy brawl timed per step.

import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { PLACES } from '../src/world/layout';
import type { EnemyId } from '../src/data/roster';
import { generateSlots, MAX_LIVE, SLOT_BUDGET } from '../src/sim/combat/spawner';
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
    const cx = -3, cz = 172; // Mossback landing (settlements are safe, so no brawl at camp)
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

  it('zone tour: 25 m loops through every banded place, step cost and live counts', () => {
    const s = makeSim({ level: 10, seed: 9, world });
    calmWorld(s.world);
    s.world.env.dayPhase = 0.75;
    s.player.invulnerable = true;
    const stops = PLACES.filter((p) => p.band).map((p) => slots.find((q) => q.place === p.id && q.kind === 'normal' && q.habitat !== 'air' && q.habitat !== 'deepair')).filter((q) => !!q);
    let steps = 0, peak = 0, liveSum = 0, fullSum = 0, worst = 0;
    const times: number[] = [];
    s.step(1, 1 / 60);
    for (const at of stops) {
      const swim = at.habitat === 'water';
      s.player.mode = swim ? 'swim' : 'ground';
      s.player.submerged = swim;
      const t0 = s.t;
      for (let i = 0; i < 60 * 20; i++) {
        const a = (s.t - t0) * 0.35;
        const x = at.x + Math.sin(a) * 25, z = at.z + Math.cos(a) * 25;
        const y = swim ? at.y : s.world.groundAt(x, z, at.y + 6);
        s.player.pos.set(x, Number.isFinite(y) && Math.abs(y - at.y) < 25 ? y : at.y, z);
        const c0 = performance.now();
        s.step(1 / 60, 1 / 60);
        const ms = performance.now() - c0;
        times.push(ms);
        worst = Math.max(worst, ms);
        steps++;
        let live = 0, full = 0;
        for (const e of s.combat.enemies) if (e.alive) { live++; if (!(e as unknown as { lod: boolean }).lod) full++; }
        liveSum += live; fullSum += full; peak = Math.max(peak, live);
      }
    }
    times.sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    console.log(`[tour] ${slots.length} slots (budget ${SLOT_BUDGET}), cap ${MAX_LIVE}: mean ${mean.toFixed(3)} ms/step, p99 ${times[Math.floor(times.length * 0.99)].toFixed(3)} ms, worst ${worst.toFixed(2)} ms; live mean ${(liveSum / steps).toFixed(1)} (full-rate ${(fullSum / steps).toFixed(1)}), peak ${peak} over ${steps} steps`);
    expect(mean).toBeLessThan(0.5);
    expect(peak).toBeLessThanOrEqual(MAX_LIVE + 2);
  }, 120_000);

  it('every slot populated at once: LOD keeps the cost with the enemies near the player', () => {
    const run = (lodR: number) => {
      const s = makeSim({ level: 10, seed: 4, world, log: false });
      calmWorld(s.world);
      s.world.env.dayPhase = 0.9;
      s.combat.naturalSpawns = false;
      s.combat.lodR = lodR;
      s.player.invulnerable = true;
      const at = slots.find((q) => q.place === 'driftwood' && q.kind === 'normal' && q.habitat === 'land')!;
      s.player.pos.set(at.x, at.y, at.z);
      for (const q of slots) if (!q.echoOnly) s.combat.spawn(q.defId, q.x, q.y, q.z, { level: q.band[0] });
      s.step(2, 1 / 60);
      const N = 1200, t0 = performance.now();
      for (let i = 0; i < N; i++) s.step(1 / 60, 1 / 60);
      const per = (performance.now() - t0) / N;
      const live = s.combat.enemies.filter((e) => e.alive);
      return { per, live: live.length, full: live.filter((e) => !(e as unknown as { lod: boolean }).lod).length };
    };
    const lod = run(48), all = run(Infinity);
    console.log(`[lod] ${lod.live} enemies alive: ${lod.per.toFixed(3)} ms/step with LOD (${lod.full} at full rate) vs ${all.per.toFixed(3)} ms/step all full rate`);
    expect(lod.full).toBeLessThan(lod.live / 4);
    expect(lod.per).toBeLessThan(all.per);
    expect(lod.per).toBeLessThan(0.5);
  }, 60_000);
});
