// Graphics shell: renderer, scene, the static world, and the per-frame render.

import * as THREE from 'three';
import { CEIL, MAELSTROM } from '../world/layout';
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
import { LOOK_NEW } from './look';
import { bakeLampMap } from './lampMap';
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

export interface WorldMeshes { terrain: TerrainMeshes; sites: BuiltSite[]; scatter: Scatter }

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
  private readonly perf = typeof location !== 'undefined' && new URLSearchParams(location.search).get('perf') === '1';
  width = 1; height = 1;
  private lastW = 0; private lastH = 0; private lastScale = 0;
  camUnder = false;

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
    this.terrain = built?.terrain ?? buildTerrainMeshes(world.terrain, drawnLand(world.terrain));
    this.scene.add(this.terrain.upper, this.terrain.roots, this.terrain.lower);
    this.sites = built?.sites ?? buildSites(world.terrain);
    for (const st of this.sites) (st.layer === 'upper' ? this.terrain.upper : this.terrain.lower).add(st.mesh);
    this.scatter = built?.scatter ?? new Scatter(world.terrain);
    // §2.8: every site's lamps and every glowing plant of the Deep as pools in one baked map (no draws)
    if (LOOK_NEW) U.uLampMap.value = bakeLampMap([...this.sites, { lights: this.scatter.lights.map((l) => ({ ...l, r: l.r * PLANT_POOL })), layer: 'lower' }], { upper: (x, z) => world.terrain.upperAt(x, z), lower: (x, z) => world.terrain.lowerAt(x, z) });
    // §2.4: the shade under every trunk, rock, wall and post, and in the land's hollows, baked into one map (no draws)
    if (LOOK_NEW) bakeGroundShade(world.terrain, this.scatter.shade, this.sites);
    this.terrain.upper.add(this.scatter.upper);
    this.terrain.lower.add(this.scatter.lower);
    this.terrain.roots.add(this.scatter.roots);
    this.terrain.upper.add(buildShore(world.terrain)); // shells, pebbles, footprints on the sand (shore.ts)
    this.terrain.upper.add(buildCliffRocks(world.terrain)); // jointed rock on the islands' cliffs (lane K3, cliffRocks.ts)
    this.water = new Water(this.terrain.heightTex);
    this.scene.add(this.water.group);
    this.scene.matrixWorldAutoUpdate = true;
    this.resize();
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
    const nearMael = Math.hypot(cx - MAELSTROM.x, cz - MAELSTROM.z) < 130;
    const throneOpen = sea.throneMode !== 'none';
    this.terrain.lower.visible = cy < -8 || nearMael || throneOpen;
    this.terrain.upper.visible = cy > CEIL - 5 || nearMael || throneOpen;
    this.terrain.roots.visible = cy < -20;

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

  /** Compile every material the world uses before the first visible frame (bible §1.5), all
   *  layers shown so the Dry Deep compiles too. Resolves with the ms it took. */
  async warm(): Promise<number> {
    const t0 = performance.now(), t = this.terrain;
    const vis = [t.upper.visible, t.lower.visible, t.roots.visible];
    t.upper.visible = t.lower.visible = t.roots.visible = true;
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.post.sceneRT);
    try { await this.renderer.compileAsync(this.scene, this.camera); } finally {
      this.renderer.setRenderTarget(prev);
      [t.upper.visible, t.lower.visible, t.roots.visible] = vis;
    }
    return performance.now() - t0;
  }

  private finish(): number { this.renderer.getContext().finish(); return performance.now(); }

  /** Split renderer.info by pass: the shadow map's own render, the main scene's render (minus
   *  its shadow pass), and the rest (post). Counts only; nothing drawn changes. */
  private countPasses(): void {
    const r = this.renderer, P = this.passes, info = r.info.render, sm = r.shadowMap as THREE.WebGLShadowMap & { render: (...a: unknown[]) => void };
    const smRender = sm.render.bind(sm);
    sm.render = (...a: unknown[]) => {
      if (a[1] !== this.scene || (!sm.autoUpdate && !sm.needsUpdate)) return smRender(...a);
      const c = info.calls, tr = info.triangles, t0 = this.perf ? this.finish() : 0;
      smRender(...a);
      P.shadow.calls = info.calls - c; P.shadow.tris = info.triangles - tr; P.shadowDrawn = true;
      if (P.ms) P.ms.shadow = this.finish() - t0;
    };
    if (this.perf) P.ms = { shadow: 0, main: 0, post: 0, render: 0 };
    const render = r.render.bind(r);
    r.render = (scene: THREE.Object3D, camera: THREE.Camera) => {
      if (scene !== this.scene) return render(scene, camera);
      const c = info.calls, tr = info.triangles, t0 = this.perf ? this.finish() : 0;
      render(scene, camera);
      P.main.calls = info.calls - c - (P.shadowDrawn ? P.shadow.calls : 0);
      P.main.tris = info.triangles - tr - (P.shadowDrawn ? P.shadow.tris : 0);
      if (P.ms) P.ms.main = this.finish() - t0 - (P.shadowDrawn ? P.ms.shadow : 0);
    };
  }
}
