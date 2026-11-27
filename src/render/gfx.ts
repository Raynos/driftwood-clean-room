// Graphics shell: renderer, scene, the static world, and the per-frame render.

import * as THREE from 'three';
import { CEIL, MAELSTROM } from '../world/layout';
import type { GameWorld } from '../world/world';
import { Post } from './post';
import { Scatter } from './scatter';
import { buildSites, type BuiltSite } from './sites';
import { Sky } from './sky';
import { buildTerrainMeshes, type TerrainMeshes } from './terrainMesh';
import { U } from './toon';
import { Water, SEA_U } from './water';

export interface Quality { maxDpr: number; shadow: number; msaa: number }

export function pickQuality(): Quality {
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return touch ? { maxDpr: 2, shadow: 2048, msaa: 4 } : { maxDpr: 2, shadow: 2048, msaa: 4 };
}

export class Gfx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.3, 9500);
  readonly post: Post;
  readonly sky: Sky;
  readonly water: Water;
  readonly terrain: TerrainMeshes;
  readonly quality: Quality;
  readonly scatter: Scatter;
  readonly sites: BuiltSite[];
  /** resolution scale on top of dpr (dynamic resolution) */
  resScale = 1;
  width = 1; height = 1;
  private lastW = 0; private lastH = 0; private lastScale = 0;
  camUnder = false;

  constructor(readonly canvas: HTMLCanvasElement, readonly world: GameWorld) {
    this.quality = pickQuality();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the post chain encodes sRGB itself
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    this.post = new Post(this.renderer, 4, 4, this.quality.msaa);
    this.sky = new Sky(this.quality.shadow);
    this.scene.add(this.sky.group);
    this.terrain = buildTerrainMeshes(world.terrain);
    this.scene.add(this.terrain.upper, this.terrain.roots, this.terrain.lower);
    this.sites = buildSites(world.terrain);
    for (const st of this.sites) (st.layer === 'upper' ? this.terrain.upper : this.terrain.lower).add(st.mesh);
    this.scatter = new Scatter(world.terrain);
    this.terrain.upper.add(this.scatter.upper);
    this.terrain.lower.add(this.scatter.lower);
    this.terrain.roots.add(this.scatter.roots);
    this.water = new Water(this.terrain.heightTex);
    this.scene.add(this.water.group);
    this.scene.matrixWorldAutoUpdate = true;
    this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resScale;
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

    this.scatter.update(cam.position);

    const p = this.post.fx;
    p.time = U.uTime.value;
    p.underwater += ((this.camUnder ? 1 : 0) - p.underwater) * Math.min(1, dt * 8);
    this.renderer.info.reset();
    this.post.render(this.scene, cam);
  }
}
