// Graphics shell: renderer, scene, the static world, and the per-frame render.

import * as THREE from 'three';
import { CEIL, MAELSTROM, THRONE, TRENCH } from '../world/layout';
import type { GameWorld } from '../world/world';
import { Post } from './post';
import { Scatter } from './scatter';
import { buildCliffRocks, drawnLand } from './cliffRocks';
import { buildSites, type BuiltSite } from './sites';
import { Sky } from './sky';
import { buildTerrainMeshes, type TerrainMeshes } from './terrainMesh';
import { loadTiles } from './tiles';
import { buildShore } from './shore';
import { drowned, hideDrowned } from './seaSight';
import { U } from './toon';
import { Water, SEA_U } from './water';
import { pageTier, type Tier } from './tier';
import { weld } from './weld';
import { worn } from './worn';
import { forgetLost, type Held } from './lostContext';
import { shadowSpecimens, specimens } from './specimens';
import { Unseen, type Gate, type Hole } from './unseen';
import { LOOK_NEW } from './look';
import { bakeLampMap, lampSites } from './lampMap';
import { bakeGroundShade } from './groundShade';

/** Draws and triangles of one pass, last frame (bible §1.8d). */
export interface PassCount { calls: number; tris: number }
export interface PassStats {
  main: PassCount;
  /** the sun shadow pass, the last time it was drawn (the phone redraws it every 2nd frame) */
  shadow: PassCount;
  /** bloom, grade and the screen: full-screen triangles */
  post: PassCount;
  /** the shadow map was redrawn this frame */
  shadowDrawn: boolean;
  /** with `?perf=1`: ms of each pass and of the whole frame's render, each closed by gl.finish() */
  ms: { shadow: number; main: number; post: number; render: number } | null;
}

/** The static world's meshes, built ahead of the renderer (see Gfx's constructor). */
/** a glowing plant's pool against its scatter radius: with the Deep's plants tripled each keeps a small disc, so the ground between pools keeps its drop */
const PLANT_POOL = 0.7;

const MAEL_HOLE: Hole = { x: MAELSTROM.x, z: MAELSTROM.z, r: MAELSTROM.rWall }, THRONE_HOLE: Hole = { x: THRONE.x, z: THRONE.z, r: 0 };
const TRENCH_HOLE: Hole = { x: TRENCH.x, z: TRENCH.z, r: TRENCH.rx + 2, shaft: TRENCH.rz + 2 };
/** the height of the throat's mouth at the lowest tide, and how near the Maelstrom both worlds are drawn (m) */
const MAEL_MOUTH = -MAELSTROM.dishDepth - 4, NEAR_MAEL = 130;

export interface WorldMeshes { terrain: TerrainMeshes; /** the upper land's heights as they are drawn (cliffRocks.ts drawnLand) */ drawn?: Float32Array; sites: BuiltSite[]; scatter: Scatter }

export class Gfx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.3, 9500);
  readonly post: Post;
  readonly sky: Sky;
  readonly water: Water;
  readonly terrain: TerrainMeshes;
  readonly tier: Tier;
  readonly scatter: Scatter;
  readonly sites: BuiltSite[];
  /** resolution scale on top of dpr (dynamic resolution); held at 1 under `?res=1` */
  get resScale(): number { return this.tier.pinRes ? 1 : this.scale; }
  set resScale(v: number) { this.scale = v; }
  private scale = 1;
  readonly passes: PassStats = { main: { calls: 0, tris: 0 }, shadow: { calls: 0, tris: 0 }, post: { calls: 0, tris: 0 }, shadowDrawn: false, ms: null };
  private frameNo = 0;
  private readonly holes: Hole[] = []; private readonly rootHoles: Hole[] = []; private readonly gates: Gate[] = [];
  private readonly perf = typeof location !== 'undefined' && new URLSearchParams(location.search).get('perf') === '1';
  width = 1; height = 1;
  private lastW = 0; private lastH = 0; private lastScale = 0;
  camUnder = false;
  /** what stands in the frustum and cannot be seen (unseen.ts) */
  readonly unseen: Unseen;

  /** `built`: the world's meshes made ahead, a stage at a time, so the loading screen can paint between them (Game.create) */
  constructor(readonly canvas: HTMLCanvasElement, readonly world: GameWorld, built?: WorldMeshes) {
    this.tier = pageTier();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = this.tier.shadowEvery <= 1;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the post chain encodes sRGB itself
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    loadTiles(this.renderer); // painted surface tiles (tiles.ts): bound when they land
    this.post = new Post(this.renderer, 4, 4, this.tier.msaa, this.tier.fxaa || this.tier.msaa === 0);
    this.countPasses();
    this.sky = new Sky(this.tier.shadow);
    this.scene.add(this.sky.group);
    const drawn = built?.drawn ?? drawnLand(world.terrain);
    this.terrain = built?.terrain ?? buildTerrainMeshes(world.terrain, drawn);
    this.unseen = new Unseen({ n: world.terrain.n, origin: world.terrain.origin, upper: drawn, lower: world.terrain.lower });
    this.scene.add(this.terrain.upper, this.terrain.roots, this.terrain.lower);
    this.sites = built?.sites ?? buildSites(world.terrain);
    for (const st of this.sites) (st.layer === 'upper' ? this.terrain.upper : this.terrain.lower).add(st.mesh);
    this.scatter = built?.scatter ?? new Scatter(world.terrain);
    // §2.8: every site's lamps and every glowing plant of the Deep as pools in one baked map (no draws)
    if (LOOK_NEW) U.uLampMap.value = bakeLampMap([...lampSites(this.sites), { lights: this.scatter.lights.map((l) => ({ ...l, r: l.r * PLANT_POOL })), layer: 'lower' }], { upper: (x, z) => world.terrain.upperAt(x, z), lower: (x, z) => world.terrain.lowerAt(x, z) });
    // §2.4: the shade under every trunk, rock, wall and post, and in the land's hollows, baked into one map (no draws)
    if (LOOK_NEW) bakeGroundShade(world.terrain, this.scatter.shade, this.sites);
    this.terrain.upper.add(this.scatter.upper);
    this.terrain.lower.add(this.scatter.lower);
    this.terrain.roots.add(this.scatter.roots);
    this.terrain.upper.add(buildShore(world.terrain)); // shells, pebbles, footprints on the sand (shore.ts)
    this.terrain.upper.add(buildCliffRocks(world.terrain)); // jointed rock on the islands' cliffs (lane K3, cliffRocks.ts)
    this.guardStill();
    worn.keep = this.tier.name !== 'phone';
    if (this.tier.name === 'phone') this.unseen.small = 0.004; // (5 points of the phone's glass)
    this.water = new Water(this.terrain.heightTex);
    this.scene.add(this.water.group);
    this.scene.matrixWorldAutoUpdate = true;
    this.resize();
  }

  /** The still land as corners said once (weld.ts), before it goes to the graphics side: 160 MB there and as much here, on a phone that closes the page near 1.2 GB. A few at a time: the loading screen moves on between them. */
  private async tighten(): Promise<void> {
    const all: THREE.BufferGeometry[] = [];
    for (const layer of ['upper', 'lower', 'roots'] as const) this.terrain[layer].traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isMesh && !m.isInstancedMesh) all.push(m.geometry); });
    let t = performance.now();
    for (const g of all) { weld(g); if (performance.now() - t > 30) { await new Promise((f) => setTimeout(f)); t = performance.now(); } }
  }

  /** Land chunks, sites, shore and cliffs: each left out of a frame that cannot see it (the plants: scatter.ts) */
  private guardStill(): void {
    this.scatter.guard(this.unseen);
    for (const layer of ['upper', 'lower', 'roots'] as const) {
      const skip = this.scatter[layer], visit = (o: THREE.Object3D): void => {
        if (o === skip) return;
        const m = o as THREE.Mesh;
        if (m.isMesh && m.frustumCulled && !(m as THREE.InstancedMesh).isInstancedMesh) { m.geometry.computeBoundingBox(); this.unseen.guard(m, layer, m.geometry.boundingBox!.clone()); }
        for (const c of o.children) visit(c);
      };
      visit(this.terrain[layer]);
    }
  }

  /** The other side of the ceiling shows through its holes alone, and in the Maelstrom's throat the isles show through its mouth. */
  private gatesFor(cy: number, fromMael: number, throneR: number): Gate[] {
    const G = this.gates, holes = this.holes, up = this.rootHoles; G.length = holes.length = up.length = 0;
    const inThroat = cy < MAEL_MOUTH && cy >= CEIL && fromMael < MAELSTROM.rHole;
    if (fromMael < NEAR_MAEL) holes.push(MAEL_HOLE);
    if (throneR > 0) { THRONE_HOLE.r = throneR; holes.push(THRONE_HOLE); }
    // (the ceiling's own underside and what hangs from it: never through the Trench, whose rock is in the way)
    up.push(...holes);
    if (cy >= CEIL) G.push({ layer: 'roots', y: CEIL, holes: up });
    if (cy < -8 && cy >= CEIL && !inThroat) holes.push(TRENCH_HOLE); // (in the sea: the Deep shows through the Trench too)
    if (cy >= CEIL) G.push({ layer: 'lower', y: CEIL, holes });
    else if (cy < CEIL - 5) G.push({ layer: 'upper', y: CEIL, holes });
    if (inThroat) G.push({ layer: 'upper', y: MAEL_MOUTH, holes: [MAEL_HOLE] });
    return G;
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.tier.maxDpr) * this.resScale;
    if (w === this.lastW && h === this.lastH && dpr === this.lastScale) return;
    this.lastW = w; this.lastH = h; this.lastScale = dpr;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.post.setSize(Math.round(w * dpr), Math.round(h * dpr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Render one frame. focus = where shadows centre (the player). */
  frame(dt: number, focus: THREE.Vector3): void {
    this.resize();
    worn.frame(dt);
    const env = this.world.env, sea = this.world.sea, cam = this.camera;
    U.uTime.value += dt;
    U.uSeaLevel.value = sea.level;
    const cy = cam.position.y, cx = cam.position.x, cz = cam.position.z;
    this.camUnder = sea.inWater(cx, cy, cz);
    U.uCamDeepWater.value = this.camUnder && cy < CEIL ? 1 : 0;
    this.sky.inSea.value = this.camUnder && cy >= CEIL ? 1 : 0;
    this.sky.update(env, cam, focus, dt);
    this.water.update(cam, env.time, this.camUnder);
    SEA_U.uStorm.value.set(env.storm.x, env.storm.z, env.storm.r, env.storm.active ? env.storm.intensity : 0);
    this.water.setThrone(sea.throneMode === 'none' ? 0 : sea.throneR, sea.throneMode === 'flood');

    // layer visibility: don't draw the world you can't see
    const nearMael = Math.hypot(cx - MAELSTROM.x, cz - MAELSTROM.z) < NEAR_MAEL;
    const throneOpen = sea.throneMode !== 'none';
    // (down the Maelstrom's throat the Deep is seen only from high over it or at its edge: a line that clears the near rim
    // must fall past the ceiling before it meets the far wall. From the Kraken's Teeth all of it was drawn and none seen)
    const rim = Math.hypot(cx - MAELSTROM.x, cz - MAELSTROM.z) - MAELSTROM.rHole, down = MAELSTROM.dishDepth + (Math.max(0, cy + MAELSTROM.dishDepth) / Math.max(rim, 0.1)) * MAELSTROM.rWall * 2;
    const throat = nearMael && (rim < 6 || -down < CEIL + 10);
    this.terrain.lower.visible = cy < -8 || throat || throneOpen;
    this.terrain.upper.visible = cy > CEIL - 5 || nearMael || throneOpen;
    this.terrain.roots.visible = cy < -20;

    this.unseen.frame(cam.position, this.gatesFor(cy, Math.hypot(cx - MAELSTROM.x, cz - MAELSTROM.z), throneOpen ? sea.throneR : 0));

    // behind more water than anybody can see through there is nothing to draw (seaSight.ts)
    const thick = U.uWaterDensity.value, seaTop = sea.level, wet = this.camUnder;
    hideDrowned(this.terrain.lower, cam.position, wet, seaTop, thick, this.scatter.lower);
    hideDrowned(this.terrain.roots, cam.position, wet, seaTop, thick, this.scatter.roots);
    hideDrowned(this.terrain.upper, cam.position, wet, seaTop, thick, this.scatter.upper);
    this.scatter.update(cam.position, wet ? (x, y, z, r) => drowned(cam.position, x, y, z, r, seaTop, thick) : undefined);

    const p = this.post.fx;
    p.time = U.uTime.value;
    p.underwater += ((this.camUnder ? 1 : 0) - p.underwater) * Math.min(1, dt * 8);
    p.night = U.uNight.value;
    p.deep = this.sky.deepK;
    const r = this.renderer, P = this.passes;
    if (!r.shadowMap.autoUpdate) r.shadowMap.needsUpdate = this.frameNo % this.tier.shadowEvery === 0;
    this.frameNo++;
    r.info.reset();
    P.shadowDrawn = false;
    const t0 = this.perf ? this.finish() : 0;
    this.post.render(this.scene, cam);
    if (this.perf && P.ms) { P.ms.render = this.finish() - t0; P.ms.post = Math.max(0, P.ms.render - P.ms.main - (P.shadowDrawn ? P.ms.shadow : 0)); }
    P.post.calls = r.info.render.calls - P.main.calls - (P.shadowDrawn ? P.shadow.calls : 0);
    P.post.tris = r.info.render.triangles - P.main.tris - (P.shadowDrawn ? P.shadow.tris : 0);
  }

  /** kept, unseen: with the last material that used it three deletes a shader too */
  private readonly specimens = specimens();

  /** Compile every material the world uses before the first visible frame (bible §1.5), all
   *  layers shown so the Dry Deep compiles too, and one of each thing that is not in the world yet
   *  (specimens.ts). Then one frame is drawn: the shadow pass has shaders of its own, which only
   *  drawing makes. Resolves with the ms it took. */
  async warm(): Promise<number> {
    const t0 = performance.now(), t = this.terrain;
    if (this.tier.name === 'phone') await this.tighten();
    const vis = [t.upper.visible, t.lower.visible, t.roots.visible];
    t.upper.visible = t.lower.visible = t.roots.visible = true;
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.post.sceneRT);
    this.scene.add(this.specimens);
    try { await this.renderer.compileAsync(this.scene, this.camera); } finally {
      this.renderer.setRenderTarget(prev);
      [t.upper.visible, t.lower.visible, t.roots.visible] = vis;
    }
    const shades = shadowSpecimens(); // (drawn, not compiled ahead: only the shadow pass wants them)
    this.scene.add(shades);
    shades.position.copy(this.specimens.position.copy(this.camera.position));
    this.renderer.shadowMap.needsUpdate = true;
    try { this.post.render(this.scene, this.camera); } finally { this.specimens.visible = shades.visible = false; }
    return performance.now() - t0;
  }

  private finish(): number { this.renderer.getContext().finish(); return performance.now(); }

  /** Split renderer.info by pass: the shadow map's own render, the main scene's render (minus
   *  its shadow pass), and the rest (post). Counts only; nothing drawn changes. */
  private countPasses(): void {
    const r = this.renderer, P = this.passes;
    this.countShadow();
    if (this.perf) P.ms = { shadow: 0, main: 0, post: 0, render: 0 };
    const render = r.render.bind(r);
    r.render = (scene: THREE.Object3D, camera: THREE.Camera) => {
      if (scene !== this.scene) return render(scene, camera);
      const info = r.info.render, c = info.calls, tr = info.triangles, t0 = this.perf ? this.finish() : 0;
      render(scene, camera);
      P.main.calls = info.calls - c - (P.shadowDrawn ? P.shadow.calls : 0);
      P.main.tris = info.triangles - tr - (P.shadowDrawn ? P.shadow.tris : 0);
      if (P.ms) P.ms.main = this.finish() - t0 - (P.shadowDrawn ? P.ms.shadow : 0);
    };
  }

  /** The graphics context was taken away. */
  forget(): void { 
    const more: Held[] = [...this.post.held()];
    for (const u of Object.values(U) as { value: unknown }[]) if ((u.value as THREE.Texture | null)?.isTexture) more.push(u.value as THREE.Texture);
    this.scene.traverse((o) => { const map = (o as THREE.DirectionalLight).shadow?.map; if (map) more.push(map as THREE.WebGLRenderTarget); });
    forgetLost(this.scene, more);
  }

  /** The graphics context was lost and is back: three.js has made its own parts anew, the shadow map among them. */
  restored(): void { this.countShadow(); this.renderer.info.autoReset = false; this.frameNo = 0; }

  private countShadow(): void {
    const r = this.renderer, P = this.passes, info = r.info.render, sm = r.shadowMap as THREE.WebGLShadowMap & { render: (...a: unknown[]) => void };
    const smRender = sm.render.bind(sm);
    sm.render = (...a: unknown[]) => {
      if (a[1] !== this.scene || (!sm.autoUpdate && !sm.needsUpdate)) return smRender(...a);
      const c = info.calls, tr = info.triangles, t0 = this.perf ? this.finish() : 0;
      this.unseen.inShadow = true;
      try { smRender(...a); } finally { this.unseen.inShadow = false; }
      P.shadow.calls = info.calls - c; P.shadow.tris = info.triangles - tr; P.shadowDrawn = true;
      if (P.ms) P.ms.shadow = this.finish() - t0;
    };
  }
}
