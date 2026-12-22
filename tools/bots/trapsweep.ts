// The trap sweep: can a hero who stands here get away on foot, by a jump or by swimming?
//
// The whole solid world as the browser builds it, the walk map baked from it, and the game's own
// PlayerController, headless. Every spot of a grid (islands, shoals, the Dry Deep, the Trench) counts as fair
// when the walk map joins it to a way out (a dock, the open sea; in the Deep a riser or a lift). Every other
// spot is played: the hero is put down and tries sixteen ways, running and jumping, until he stands on fair ground.
// A spot none of them leaves is a trap. The rescue in player.ts (unstick) is switched off and counted: a way out
// that needs it is not a way out.
//
//   npx tsx tools/bots/trapsweep.ts upper --step 2 --tide low [--box x0,z0,x1,z1] [--json file]
//   npx tsx tools/bots/trapsweep.ts lower --step 2
import { WalkMap, type P3 } from '../../src/world/walkmap';
import { CEIL, DOCKS } from '../../src/world/layout';
import { emptyIntent } from '../../src/game/player';
import { buildLifts, buildRisers } from '../../src/game/traversal';
import { buildSnagWorld, DT, type SnagWorld } from './snagwalk';

export interface Trap { x: number; y: number; z: number; kind: 'trap' | 'fell' | 'held' | 'loose'; note: string }
export interface SweepOptions { layer: 'upper' | 'lower'; step: number; low: boolean; box?: readonly [number, number, number, number]; log?: (s: string) => void }
export interface SweepResult { spots: number; fair: number; played: number; traps: Trap[]; seconds: number }

const WAYS = 16;
interface Node { x: number; y: number; z: number; good: boolean; tries: number; wet: boolean }

export async function sweep(o: SweepOptions, w0?: SnagWorld, map0?: WalkMap): Promise<SweepResult> {
  const t0 = performance.now(), w = w0 ?? await buildSnagWorld(), { T, physics, player: P, env, world } = w;
  env.tidePhase = o.low ? 0.5 : 0;
  P.emitSfx = false;
  const map = map0 ?? new WalkMap(T, physics.walkProbe()).bakeAll();
  for (const r of buildRisers(T)) P.addUpdraft(r.updraft);
  let rescued = 0;
  (P as unknown as { unstick: () => void }).unstick = () => { rescued++; };
  const S = world.sea, upper = o.layer === 'upper', level = S.level, D = o.step;
  const [x0, z0, x1, z1] = o.box ?? [-248, -248, 248, 248];
  const nx = Math.floor((x1 - x0) / D) + 1, nz = Math.floor((z1 - z0) / D) + 1;

  // ---- the open sea, by a flood over the grid from its edge
  const deepAt = (x: number, z: number) => { const s = S.surfaceAt(x, z); if (s === -Infinity) return false; const g = physics.groundAt(x, z, s + 0.4); return g === null || g < level - 1.4; };
  const W = 2, wn = Math.floor(500 / W) + 1, sea = new Uint8Array(wn * wn);
  if (upper) {
    const st = [0]; sea[0] = 1;
    while (st.length) {
      const c = st.pop()!, i = c % wn, j = (c - i) / wn;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, k = b * wn + a;
        if (a < 0 || b < 0 || a >= wn || b >= wn || sea[k] || !deepAt(-250 + a * W, -250 + b * W)) continue;
        sea[k] = 1; st.push(k);
      }
    }
  }
  const openSea = (x: number, z: number) => {
    const i = Math.round((x + 250) / W), j = Math.round((z + 250) / W);
    return i >= 0 && j >= 0 && i < wn && j < wn && sea[j * wn + i] === 1;
  };

  // ---- where the ways out are
  const outs: P3[] = upper
    ? DOCKS.map((d) => ({ x: d.x, y: physics.groundAt(d.x, d.z, 12) ?? 2, z: d.z }))
    : [...buildRisers(T).filter((r) => !r.water).map((r) => ({ x: r.x, y: r.floorY, z: r.z })), ...buildLifts(T).map((l) => ({ x: l.path[0].x, y: l.path[0].y, z: l.path[0].z }))];
  const joined = (p: P3) => { const y = map.stand(p, 0.8); return y !== null && Math.abs(y - p.y) < 0.8 && outs.some((q) => map.joined(p, q)); };

  // ---- the spots: every floor of every grid point
  const nodes: Node[] = [], at = new Map<number, Node[]>();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * D, z = z0 + j * D, l: Node[] = [];
    let from = upper ? 400 : CEIL - 2;
    const stop = upper ? CEIL + 2 : -300;
    for (let n = 0; n < 6; n++) {
      const g = physics.groundAt(x, z, from);
      if (g === null || g < stop || (!upper && g > CEIL - 6)) break; // (the Deep's floor over its own ceiling is the rock round it)
      // (a floor with no room over it is the inside of a solid)
      if (!physics.overlapSphere(x, g + 0.7, z, 0.3) && !physics.overlapSphere(x, g + 1.4, z, 0.3) && physics.insideMesh(x, g + 1, z) === null) l.push({ x, y: g, z, good: false, tries: 0, wet: upper && g < level - 1.3 });
      from = g - 0.6;
      if (from < (upper ? T.upperAt(x, z) : T.lowerAt(x, z))) break;
    }
    if (l.length) { at.set(j * nx + i, l); nodes.push(...l); }
  }
  const beside = (x: number, z: number): Node[] => {
    const i = Math.round((x - x0) / D), j = Math.round((z - z0) / D);
    return i < 0 || j < 0 || i >= nx || j >= nz ? [] : at.get(j * nx + i) ?? [];
  };
  let fair = 0;
  for (const n of nodes) {
    if (n.wet) n.good = openSea(n.x, n.z) && !physics.raycast(n.x, n.y + 0.5, n.z, 0, 1, 0, level - n.y);
    else n.good = joined(n) || (upper && Math.abs(n.x) > 246);
    if (n.good) fair++;
  }
  o.log?.(`${nodes.length} spots, ${fair} fair by the map, ${((performance.now() - t0) / 1000).toFixed(0)} s`);

  // ---- is the hero out?
  const NONE = new Set<number>();
  const out = (): boolean => {
    const p = P.pos;
    if (P.inUpdraft) return true;
    if (P.mode === 'swim') return openSea(p.x, p.z) && !P.underwater;
    if (P.mode !== 'ground') return false;
    if (joined(p)) return true;
    for (const n of beside(p.x, p.z)) if (n.good && Math.abs(n.y - p.y) < 0.9 && physics.lineClear({ x: p.x, y: p.y + 0.9, z: p.z }, { x: n.x, y: n.y + 0.9, z: n.z }, NONE)) return true;
    return false;
  };
  const I = emptyIntent();
  let played = 0;
  /** one try: run along `a`, jumping (style 0), only running (1), or turning as he goes (2); true once out */
  const play = (n: Node, a: number, secs: number, style: number): boolean => {
    P.teleport(n.x, n.y + 0.05, n.z, a);
    const N = Math.round(secs / DT);
    for (let k = 0; k < N; k++) {
      Object.assign(I, emptyIntent());
      const b = style === 2 ? a + Math.floor(k / 45) * 2.4 : a, c = k % 60;
      I.moveX = Math.sin(b); I.moveZ = Math.cos(b); I.camYaw = b; I.sprint = true;
      if (style !== 1) { I.jumpPressed = c === 6 || c === 26; I.jumpHeld = true; I.dodgePressed = c === 42; }
      if (P.mode === 'swim') I.vertical = 1;
      P.step(DT, I); played++;
      if (k % 6 === 5 && out()) return true;
    }
    return false;
  };
  const near8 = (n: Node): Node[] => { const l: Node[] = []; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) l.push(...beside(n.x + di * D, n.z + dj * D)); return l; };

  // out from fair ground: a spot beside one is tried toward it
  const spread = (queue: Node[]): void => {
    for (let q = 0; q < queue.length; q++) for (const n of near8(queue[q])) {
      if (n.good || n.tries >= 4) continue;
      n.tries++;
      if (play(n, Math.atan2(queue[q].x - n.x, queue[q].z - n.z), 2, 0)) { n.good = true; queue.push(n); }
    }
  };
  spread(nodes.filter((n) => n.good));
  o.log?.(`${nodes.filter((n) => !n.good).length} left after the short tries, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  if (o.log) for (const p of places(nodes.filter((n) => !n.good).map((n) => ({ ...n, kind: 'trap' as const, note: '' }))).slice(0, 12)) o.log(`  to be played: ${p.n} round ${p.at.x} ${p.at.y.toFixed(1)} ${p.at.z}`);
  // the rest: every way, longer, until nothing changes. A patch that hangs together is given up when two dozen spots spread over it all fail
  const patches = (): Node[][] => {
    const seen = new Set<Node>(), l: Node[][] = [];
    for (const n of nodes) {
      if (n.good || seen.has(n)) continue;
      const g = [n]; seen.add(n);
      for (let i = 0; i < g.length; i++) for (const m of near8(g[i])) if (!m.good && !seen.has(m) && Math.abs(m.y - g[i].y) < 2.5 * D) { seen.add(m); g.push(m); }
      l.push(g);
    }
    return l;
  };
  for (let round = 0, changed = true; changed && round < 4; round++) {
    changed = false;
    for (const g of patches()) for (let i = 0, lost = 0; i < g.length && lost < 24; i++) {
      const n = g[(i * 7919) % g.length];
      if (n.good) continue;
      let ok = false;
      for (let k = 0; k < WAYS && !ok; k++) ok = play(n, (k / WAYS) * 2 * Math.PI, round ? 3 : 5, 0) || (round === 0 && (play(n, (k / WAYS) * 2 * Math.PI, 3, 1) || (k % 4 === 0 && play(n, (k / WAYS) * 2 * Math.PI, 8, 2))));
      if (ok) { n.good = true; changed = true; spread([n]); lost = 0; } else lost++;
    }
    o.log?.(`round ${round}: ${nodes.filter((n) => !n.good).length} left, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  }
  const traps: Trap[] = nodes.filter((n) => !n.good).map((n) => ({ x: n.x, y: n.y, z: n.z, kind: 'trap', note: n.wet ? 'under water' : '' }));

  // ---- does the floor hold? put down, half a second with no stick
  for (const n of nodes) {
    if (n.wet) continue;
    rescued = 0;
    P.teleport(n.x, n.y + 0.05, n.z);
    const y = P.pos.y;
    for (let k = 0; k < 30; k++) { Object.assign(I, emptyIntent()); P.step(DT, I); }
    const land = upper ? T.upperAt(P.pos.x, P.pos.z) : T.lowerAt(P.pos.x, P.pos.z);
    if (P.pos.y < land - 0.3) traps.push({ x: n.x, y: n.y, z: n.z, kind: 'fell', note: `${(land - P.pos.y).toFixed(1)} m under the land` });
    else if (rescued) traps.push({ x: n.x, y: n.y, z: n.z, kind: 'held', note: 'the rescue wanted him with no stick' });
    else if (P.mode === 'ground' && Math.abs(P.pos.y - y) < 0.3) { let g: number | null = null; for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const h = physics.groundAt(P.pos.x + a, P.pos.z + b, P.pos.y + 0.3); if (h !== null && (g === null || h > g)) g = h; } if (g === null || P.pos.y - g > 0.7) traps.push({ x: n.x, y: n.y, z: n.z, kind: 'loose', note: `stands ${g === null ? '?' : (P.pos.y - g).toFixed(1)} m over the floor` }); }
  }
  return { spots: nodes.length, fair, played, traps, seconds: (performance.now() - t0) / 1000 };
}

/** traps within `r` m of each other are one place */
export function places(traps: readonly Trap[], r = 4): { kind: string; at: Trap; n: number }[] {
  const left = [...traps], out: { kind: string; at: Trap; n: number }[] = [];
  while (left.length) {
    const g = [left.pop()!];
    for (let i = 0; i < g.length; i++) for (let k = left.length - 1; k >= 0; k--) if (left[k].kind === g[i].kind && Math.hypot(left[k].x - g[i].x, left[k].y - g[i].y, left[k].z - g[i].z) < r) g.push(...left.splice(k, 1));
    out.push({ kind: g[0].kind, at: g[Math.floor(g.length / 2)], n: g.length });
  }
  return out.sort((a, b) => b.n - a.n);
}

if (process.argv[1]?.endsWith('trapsweep.ts')) {
  const a = process.argv.slice(2), opt = (k: string, d = ''): string => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
  const box = opt('box') ? (opt('box').split(',').map(Number) as [number, number, number, number]) : undefined;
  const r = await sweep({ layer: a[0] === 'lower' ? 'lower' : 'upper', step: Number(opt('step', '2')), low: opt('tide', 'low') === 'low', box, log: (s) => console.log(s) });
  console.log(`${r.spots} spots, ${r.fair} fair by the map, ${r.traps.length} faults, ${r.seconds.toFixed(0)} s`);
  for (const p of places(r.traps)) console.log(p.kind, p.n, p.at.x, p.at.y.toFixed(1), p.at.z, p.at.note);
  if (opt('json')) (await import('node:fs')).writeFileSync(opt('json'), JSON.stringify(r.traps));
}
