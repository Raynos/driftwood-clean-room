// The character lab (`?charlab`): motion strips and turntables of a V3 character, drawn by the game's own
// materials into one canvas, so a clip is judged as a strip in a single headless shot. Driven by
// tools/blender/chars/strip.mjs through `window.__lab`; nothing here runs in the game.

import * as THREE from 'three';
import { U, toonMaterial } from '../toon';
import { sample, Pose, footDown } from './clips';
import { arm } from './foe';
import { FOES, FOLK, loadChar, type CharKit } from './load';
import { CharBody } from './body';
import { weaponModel } from '../models/weapons';
import { EXPR, VISEMES, type ExprName, type Viseme } from './faceRig';

export async function runLab(canvas: HTMLCanvasElement): Promise<void> {
  document.getElementById('boot')?.remove();
  const q = new URLSearchParams(location.search);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setPixelRatio(1); renderer.autoClear = false;
  const scene = new THREE.Scene();
  U.uSunDir.value.set(0.42, 0.72, 0.56).normalize();
  if (q.has('sun')) { const [x, y, z] = q.get('sun')!.split(',').map(Number); U.uSunDir.value.set(x, y, z).normalize(); }
  U.uSunColor.value.setRGB(1.0, 0.95, 0.86); U.uAmbSky.value.setRGB(0.42, 0.55, 0.9); U.uAmbGround.value.setRGB(0.55, 0.45, 0.4); U.uRimColor.value.setRGB(1.0, 0.95, 0.8);
  U.uFogDensity.value = 0; U.uSeaLevel.value = -1000; U.uCaustics.value = 0; U.uShadowK.value = 0; U.uLampK.value = 0;
  U.uLampMap.value = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); U.uLampMap.value.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), toonMaterial({ color: 0x9fb0bd, vertexColors: false, flat: false, rim: 0 }));
  const grid = new THREE.GridHelper(20, 40, 0x6a7a8a, 0x8797a5); grid.position.y = 0.002; scene.add(floor, grid);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4fb8d8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); water.position.y = 1.35; water.visible = false; scene.add(water);
  const name = q.get('charlab') || 'plain', tier = q.get('tier') === 'phone' ? 'phone' : 'desktop';
  const kit: CharKit = await loadChar(name, tier, FOLK.has(name) || FOES.has(name) ? name : 'hero', name !== 'plain');
  const body = new CharBody(kit); arm(body, name); scene.add(body.root);
  const pose = new Pose(kit.bank.bones.length);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  const labels = document.createElement('div'); labels.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:600 13px system-ui;color:#102030'; document.body.append(labels);
  let held: THREE.Object3D | null = null;
  const hold = (id: string | null, tierN = 0): void => { held?.removeFromParent(); held = null; if (id) { held = weaponModel(id, tierN).mesh; body.sock.handR.add(held); } };

  interface Shot { clip: string; t: number; yaw: number; dist?: number; at?: number; fov?: number; travel?: boolean; expr?: ExprName; say?: Viseme; gaze?: [number, number]; label?: string; pitch?: number; lift?: number }
  /** draw cells, `cols` across, each `w` x `h` */
  const sheet = (shots: Shot[], cols: number, w: number, h: number): void => {
    const rows = Math.ceil(shots.length / cols), W = cols * w, H = rows * h;
    renderer.setSize(W, H, true); renderer.setClearColor(0xb9c8d4, 1); renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true); labels.textContent = '';
    shots.forEach((s, i) => {
      const x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h, c = kit.bank.clips.get(s.clip);
      if (c) { sample(c, s.t, pose); body.setPose(pose); water.visible = !!c.water; floor.visible = grid.visible = !c.water; }
      body.face.set(s.expr ?? 'neutral'); if (s.say) Object.assign(body.face.now, VISEMES[s.say], { clench: 0 }); body.face.gx = s.gaze?.[0] ?? 0; body.face.gy = s.gaze?.[1] ?? 0;
      body.root.position.set(0, 0, s.travel && c ? c.speed * s.t : 0); body.root.updateMatrixWorld(true); body.settle();
      const a = (s.yaw * Math.PI) / 180, d = s.dist ?? 6.6, at = s.at ?? 0.92, pt = ((s.pitch ?? 6) * Math.PI) / 180;
      cam.fov = s.fov ?? 20; cam.aspect = w / h; cam.updateProjectionMatrix();
      const z = body.root.position.z;
      cam.position.set(Math.sin(a) * d * Math.cos(pt), at + Math.sin(pt) * d, z + Math.cos(a) * d * Math.cos(pt)); cam.lookAt(0, at, z);
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam);
      const el = document.createElement('div'); el.textContent = s.label ?? `${s.clip} ${s.t.toFixed(2)}${c ? (footDown(c, s.t, true) ? ' L' : '') + (footDown(c, s.t, false) ? ' R' : '') : ''}`; el.style.cssText = `position:absolute;left:${x + 5}px;top:${H - y - h + 3}px`; labels.append(el);
    });
  };
  /** a clip as a strip: n frames across, a row a view */
  const strip = (clip: string, o: { n?: number; yaws?: number[]; w?: number; h?: number; from?: number; to?: number; dist?: number; at?: number; weapon?: string | null; pitch?: number } = {}): [number, number] => {
    const c = kit.bank.clips.get(clip)!; hold(o.weapon ?? null);
    const n = o.n ?? 8, yaws = o.yaws ?? [90, 25], w = o.w ?? 190, h = o.h ?? 250, a = o.from ?? 0, b = o.to ?? c.dur, shots: Shot[] = [];
    for (const yaw of yaws) for (let i = 0; i < n; i++) shots.push({ clip, t: a + ((b - a) * i) / (c.loop && o.to === undefined ? n : n - 1), yaw, dist: o.dist, at: o.at, pitch: o.pitch });
    sheet(shots, n, w, h); return [n * w, yaws.length * h];
  };
  Object.assign(window, { __lab: { ready: true, kit, body, sheet, strip, hold, renderer, scene, cam, U, exprs: Object.keys(EXPR), visemes: Object.keys(VISEMES), clips: [...kit.bank.clips.keys()], facts: (n: string) => { const { q: _q, p: _p, ...f } = kit.bank.clips.get(n)!; return f; } } });
}
