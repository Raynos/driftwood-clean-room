// What is drawn is what stops you: the sites and the cliffs as the browser draws them (the kit's real meshes)
// against the solids a body meets, from every place feet can stand beside them.
//   ghosts: something drawn from the knee to the chest that a body walks through
//   glass:  a solid at both heights with nothing drawn there
// `DRAWN=1` lists every place. tools/bots/trapsweep.ts asks the other question: can you leave?
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { initPhysics, Physics } from '../src/game/physics';
import { placeSolids } from '../src/game/solids';
import { buildCliffRocks } from '../src/render/cliffRocks';
import { kitGeometry, loadKit } from '../src/render/kit/pieces';
import { Site } from '../src/render/models/kit';
import { Scatter } from '../src/render/scatter';
import { buildSites, type BuiltSite } from '../src/render/sites';
import { getTerrain } from '../src/world/terrain';
import { WalkMap } from '../src/world/walkmap';
import { CEIL, DOCKS, TRAILS } from '../src/world/layout';
import { RISERS } from '../src/game/traversal';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { createQuests } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { GameWorld } from '../src/world/world';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
/** places left, by layer; lower them when they drop, never raise them */
const CEILING = { ghosts: 65, glass: 23 };

const T = getTerrain();
let physics: Physics, bare: Physics, drawn: RAPIER.World, sites: BuiltSite[];
const owner = new Map<number, string>();
/** the kit's pieces and where each stands, to name what is in the way */
const placed: { name: string; x: number; y: number; z: number; m: THREE.Matrix4; at: string }[] = [];
const nameAt = (h: { x: number; y: number; z: number }): string => { let b = '', d = 6; for (const p of placed) { const e = Math.hypot(p.x - h.x, (p.y - h.y) * 0.5, p.z - h.z); if (e < d) { d = e; b = p.name + ' ' + e.toFixed(1); } } return b; };
beforeAll(async () => {
  // the kit, read from the disk as the page reads it from the net
  const G = globalThis as Record<string, unknown>, was = { fetch: G.fetch, document: G.document, location: G.location };
  G.location = { search: '?sitefar=0&kitatlas=0' }; G.document = { documentElement: { dataset: {} } };
  G.fetch = async (u: string) => new Response(readFileSync(`public${u}`) as BodyInit);
  await loadKit();
  delete G.document; delete G.location; G.fetch = was.fetch;
  if (was.document) G.document = was.document;
  await initPhysics();
  const make = Site.prototype.build;
  Site.prototype.build = function (this: Site) { for (const k of (this as unknown as { kit: { name: string; m: THREE.Matrix4 }[] }).kit) placed.push({ name: k.name, x: k.m.elements[12], y: k.m.elements[13], z: k.m.elements[14], m: k.m, at: (this as unknown as { name: string }).name }); return make.call(this); };
  sites = buildSites(T); Site.prototype.build = make; physics = new Physics(T);
  placeSolids(physics, sites, new Scatter(T)); physics.update(1 / 60);
  // (the scatter's trunks and rocks are drawn by the scatter: the glass is asked of the sites alone)
  bare = new Physics(T); placeSolids(bare, sites, { colliders: [] }); bare.update(1 / 60);
  drawn = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const add = (name: string, g: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const P = g.getAttribute('position'), I = g.index, from = (g.userData.shadowOnly as number | undefined) ?? 0, n = (I ? I.count : P.count) - from;
    if (n < 3) return;
    const v = new Float32Array(n * 3), ix = new Uint32Array(n), q = new THREE.Vector3();
    for (let k = 0; k < n; k++) { q.fromBufferAttribute(P, I ? I.getX(k + from) : k + from).applyMatrix4(m); v[k * 3] = q.x; v[k * 3 + 1] = q.y; v[k * 3 + 2] = q.z; ix[k] = k; }
    owner.set(drawn.createCollider(RAPIER.ColliderDesc.trimesh(v, ix)).handle, name);
  };
  for (const s of sites) add(s.name, s.mesh.geometry, new THREE.Matrix4());
  const cliffs = buildCliffRocks(T); cliffs.updateMatrixWorld(true);
  cliffs.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) add(`cliffs ${m.name}`, m.geometry, m.matrixWorld); });
  drawn.step();
}, 300_000);

/** how far from a main path counts: the ways from each dock and riser to everybody and everything the quests use there */
const BY_PATH = 10;
function mainPaths(map: WalkMap): (x: number, y: number, z: number) => boolean {
  const world = new GameWorld(new Env(), T), bus = new EventBus();
  world.solids = physics;
  const ctx = { bus, world, rand: () => 0.5, combat: { inCombat: false }, player: { pos: new THREE.Vector3(), alive: true } } as unknown as SimContext;
  ctx.progress = createProgress(ctx);
  const Q = createQuests(ctx), from = [...DOCKS.map((d) => ({ x: d.x, y: physics.groundAt(d.x, d.z, 12) ?? 2, z: d.z })), ...RISERS.map((r) => ({ x: r.x, y: r.floorY, z: r.z }))];
  type P = { x: number; y: number; z: number };
  const cells = new Set<string>(), put = (p: P) => cells.add([Math.round(p.x / 5), Math.round(p.y / 10), Math.round(p.z / 5)].join());
  for (const t of TRAILS) for (const [x, z] of t.pts) put({ x, y: T.upperAt(x, z), z });
  for (const p of [...Q.npcs.map((n) => n.pos), ...Q.interactables.filter((i) => i.kind !== 'shell' && i.kind !== 'bottle').map((i) => i.pos)]) {
    put(p);
    const d = (f: P) => Math.hypot(f.x - p.x, f.z - p.z), a = from.filter((f) => (f.y > CEIL) === (p.y > CEIL)).sort((b, c) => d(b) - d(c))[0];
    const w = a && d(a) < 130 ? map.path(a, p) : null;
    if (w) for (let i = 1; i < w.pts.length; i++) {
      const u = w.pts[i - 1], v = w.pts[i], n = Math.ceil(Math.hypot(v.x - u.x, v.z - u.z) / 3) || 1;
      for (let k = 0; k <= n; k++) put({ x: u.x + ((v.x - u.x) * k) / n, y: u.y + ((v.y - u.y) * k) / n, z: u.z + ((v.z - u.z) * k) / n });
    }
  }
  const R = Math.ceil(BY_PATH / 5);
  return (x, y, z) => {
    const i = Math.round(x / 5), j = Math.round(z / 5), h = Math.round(y / 10);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (Math.hypot(a, b) * 5 <= BY_PATH) for (const c of [-1, 0, 1]) if (cells.has([i + a, h + c, j + b].join())) return true;
    return false;
  };
}

interface Spot { kind: 'ghosts' | 'glass'; what: string; x: number; y: number; z: number; n: number; thick: number }
describe('what is drawn is what stops you', () => {
  it('beside every built thing feet can stand by', () => {
    const map = new WalkMap(T, physics.walkProbe()).bakeAll(), hits: Spot[] = [], ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
    const sees = (x: number, y: number, z: number, dx: number, dz: number, far: number) => { ray.origin = { x, y, z }; ray.dir = { x: dx, y: 0, z: dz }; return drawn.castRay(ray, far, true); };
    const near = mainPaths(map);
    let looked = 0;
    const seen = new Set<string>();
    for (const s of sites) {
      const g = s.mesh.geometry; g.computeBoundingBox(); const b = g.boundingBox!;
      if (s.name === 'channel' || s.name === 'descent') continue;
      for (let x = Math.floor(b.min.x) - 1; x <= b.max.x + 1; x++) for (let z = Math.floor(b.min.z) - 1; z <= b.max.z + 1; z++) {
        for (let from = Math.min(b.max.y + 2, 260), k = 0; k < 5; k++) {
          const y = physics.groundAt(x, z, from);
          if (y === null || y < b.min.y - 3 || (s.layer === 'upper') !== (y > CEIL)) break;
          from = y - 0.6;
          if (!near(x, y, z)) continue;
          const key = `${x},${z},${Math.round(y)}`;
          if (seen.has(key)) continue; seen.add(key);
          const f = map.stand({ x, y, z }, 0.3);
          if (f === null || Math.abs(f - y) > 0.4) continue;
          looked++;
          for (let i = 0; i < 8; i++) {
            const dx = Math.sin(i * Math.PI / 4 + 0.1), dz = Math.cos(i * Math.PI / 4 + 0.1), far = 1.2;
            const lo = sees(x, y + 0.7, z, dx, dz, far), hi = sees(x, y + 1.3, z, dx, dz, far);
            const cl = physics.raycast(x, y + 0.7, z, dx, 0, dz, far + 0.6), ch = physics.raycast(x, y + 1.3, z, dx, 0, dz, far + 0.6);
            if (lo && hi && Math.abs(lo.timeOfImpact - hi.timeOfImpact) < 0.5 && !cl && !ch && !physics.raycast(x, y + 1, z, dx, 0, dz, far + 0.6)) {
              // (cloth, water, a net, a blade of kelp: thin, or open behind)
              if (/^falls/.test(owner.get(lo.collider.handle) ?? '')) continue;
              const t = lo.timeOfImpact, on = (d: number) => { const e = sees(x + dx * (d + 0.02), y + 1, z + dz * (d + 0.02), dx, dz, 8); return e ? e.timeOfImpact : 0; };
              const mid = sees(x, y + 1, z, dx, dz, far + 0.6), thick = mid ? on(mid.timeOfImpact) : 0;
              if (thick < 0.2 || thick > 7.9) continue;
              hits.push({ kind: 'ghosts', what: owner.get(lo.collider.handle) ?? '?', x: x + dx * t, y: y + 1, z: z + dz * t, n: 1, thick });
            }
            const gl = cl && ch ? bare.raycast(x, y + 0.7, z, dx, 0, dz, far - 0.4) : null, gh = gl ? bare.raycast(x, y + 1.3, z, dx, 0, dz, far - 0.4) : null;
            // (a rail or a rope at the hip is drawn between the two)
            if (gl && gh && !lo && !hi && ![0.3, 0.5, 0.85, 0.89, 0.92, 0.95, 0.98, 1.01, 1.05, 1.1].some((h) => sees(x, y + h, z, dx, dz, far))) {
              // (the land itself is drawn elsewhere)
              const px = x + dx * (gl.dist + 0.1), pz = z + dz * (gl.dist + 0.1), land = y > CEIL ? T.upperAt(px, pz) : T.lowerAt(px, pz);
              if (land > y + 0.5) continue;
              hits.push({ kind: 'glass', what: s.name, x: px, y: y + 1, z: pz, n: 1, thick: 0 });
            }
          }
        }
      }
    }
    // hits within 1.5 m are one place
    const places: Spot[] = [];
    for (const h of hits) { const p = places.find((q) => q.kind === h.kind && Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) < 1.5); if (p) p.n++; else places.push({ ...h }); }
    places.sort((a, b) => b.n - a.n);
    const count = (k: string) => places.filter((p) => p.kind === k && p.n > 1).length;
    if (env.DRAWN) {
      for (const p of places) if (p.n > 1) console.log(`DRAWN| ${p.kind} ${p.n} ${p.what} ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)} thick ${p.thick.toFixed(1)} [${nameAt(p)}]`);
      console.log(`DRAWN| looked ${looked}, ghosts ${count('ghosts')}, glass ${count('glass')}`);
    }
    expect(looked).toBeGreaterThan(1000);
    expect(count('ghosts')).toBeLessThanOrEqual(CEILING.ghosts);
    expect(count('glass')).toBeLessThanOrEqual(CEILING.glass);
  }, 600_000);

  it('nothing that stands on the ground hangs over it or is sunk in it', () => {
    const STANDS = /^(crate|barrel|bench|stool|table|cart|bollard|sack|pot|jar|urn|basket|coil|rope-coil|lantern-post|fish-rack|boulder|shore-boulder|slab|anchor|chest|stall|brazier|deep-brazier|cap-cottage|port-house|port-tavern|woodpile|log|bone|throne-column|shell)/;
    const v = new THREE.Vector3(), out: string[] = []; let n = 0;
    const under = (x: number, y: number, z: number) => {
      if ((y > CEIL ? T.upperAt(x, z) : T.lowerAt(x, z)) > y - 0.05) return 0;
      const g = physics.groundAt(x, z, y - 0.02), h = drawn.castRay(new RAPIER.Ray({ x, y: y - 0.02, z }, { x: 0, y: -1, z: 0 }), 30, true);
      return Math.min(g === null ? 99 : y - g, h ? h.timeOfImpact : 99);
    };
    for (const p of placed) {
      if (!STANDS.test(p.name) || (p.name === 'bone-vertebra' && p.y > T.lowerAt(p.x, p.z) + 1.5)) continue; // (the spine is held up by its ribs)
      const g = kitGeometry(p.name); if (!g) continue; n++;
      const P = g.getAttribute('position'), pts: THREE.Vector3[] = []; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(p.m); pts.push(v.clone()); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
      const low = pts.filter((q) => q.y < lo + 0.12), gap = Math.min(...low.map((q) => under(q.x, q.y, q.z)));
      const deep = Math.min(...pts.filter((q) => q.y > hi - 0.2).map((q) => (q.y > CEIL ? T.upperAt(q.x, q.z) : T.lowerAt(q.x, q.z)) - q.y));
      if (gap > 0.15) out.push(`hangs ${gap.toFixed(2)} ${p.at} ${p.name} ${[p.x, p.y, p.z].map((c) => c.toFixed(1)).join()}`);
      if (deep > 0) out.push(`sunk ${deep.toFixed(2)} ${p.at} ${p.name} ${[p.x, p.y, p.z].map((c) => c.toFixed(1)).join()}`);
    }
    if (env.DRAWN) console.log(out.map((l) => 'DRAWN| ' + l).join('\n') + `\nDRAWN| of ${n} things that stand, ${out.length} do not`);
    expect(out).toEqual([]);
  }, 600_000);
});
