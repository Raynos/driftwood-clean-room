// The hero in the bag: a live 3D portrait of the castaway as they stand now, with what they hold
// and wear, turned with a drag (showcase-zone's src/ui/portrait.ts, made live). The game's own
// renderer draws the hero alone (their own layer, the scene's lights, no sky, no world) into a
// small offscreen target; the pixels are read back, encoded to sRGB and put on a 2D canvas in the
// panel. About a frame's worth of one character, a few times a second while the panel is open.

import * as THREE from 'three';
import type { Game } from '../game/game';

const LAYER = 29;
let rt: THREE.WebGLRenderTarget | null = null;
let cam: THREE.PerspectiveCamera | null = null;
let px: Uint8Array | null = null;
const lut = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  // linear to sRGB with a soft shoulder (the game's grade is not in this pass)
  const v = i / 255, t = (v * 1.7) / (1 + v * 0.7);
  lut[i] = Math.round(255 * Math.min(1, t <= 0.0031308 ? t * 12.92 : 1.055 * Math.pow(t, 1 / 2.4) - 0.055));
}
const _col = new THREE.Color();

/** Draw the hero into `canvas` turned `turn` radians from facing the viewer. False if it could not be drawn. */
export function drawHero(g: Game, canvas: HTMLCanvasElement, turn: number): boolean {
  const W = canvas.width, H = canvas.height, gl = g.gfx.renderer, root = g.hero.root;
  if (!W || !H) return false;
  if (!rt || rt.width !== W || rt.height !== H) {
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true, samples: 4 });
    px = new Uint8Array(W * H * 4);
  }
  cam ??= new THREE.PerspectiveCamera(26, 1, 0.2, 30);
  cam.aspect = W / H; cam.updateProjectionMatrix();
  // full length (the castaway stands about 2.3 m to the tip of the hair), turned round the hero,
  // far enough back that both the height and a sword's width fit the canvas
  const p = root.position, yaw = root.rotation.y + turn, fov = 26, t = Math.tan((fov * Math.PI) / 360);
  const hgt = 2.55, wide = 1.0, mid = p.y + 1.12;
  const dist = Math.max(hgt / 2 / t, wide / 2 / (t * cam.aspect));
  cam.fov = fov; cam.updateProjectionMatrix();
  cam.position.set(p.x + Math.sin(yaw) * dist, mid + 0.25, p.z + Math.cos(yaw) * dist);
  cam.lookAt(p.x, mid, p.z);
  cam.layers.set(LAYER);
  const scene = g.gfx.scene, touched: THREE.Object3D[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Light).isLight) { o.layers.enable(LAYER); touched.push(o); } });
  scene.traverse((o) => { if ((o as THREE.Light).isLight && !o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); touched.push(o); } });
  const shown = root.visible; root.visible = true; // drawn even while first person hides the body
  const bg = scene.background, target = gl.getRenderTarget(), shadows = gl.shadowMap.autoUpdate, alpha = gl.getClearAlpha();
  gl.getClearColor(_col);
  let ok = true;
  try {
    scene.background = null;
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(rt);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    gl.readRenderTargetPixels(rt, 0, 0, W, H, px!);
  } catch {
    ok = false;
  } finally {
    scene.background = bg;
    root.visible = shown;
    gl.shadowMap.autoUpdate = shadows;
    gl.setRenderTarget(target);
    gl.setClearColor(_col, alpha);
    for (const o of touched) o.layers.disable(LAYER);
  }
  if (!ok) return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const img = ctx.createImageData(W, H), out = img.data, src = px!;
  for (let y = 0; y < H; y++) {
    const a = (H - 1 - y) * W * 4, b = y * W * 4;
    for (let x = 0; x < W * 4; x += 4) {
      const r = lut[src[a + x]], gg = lut[src[a + x + 1]], bb = lut[src[a + x + 2]], l = 0.3 * r + 0.59 * gg + 0.11 * bb;
      out[b + x] = l + (r - l) * 1.2; out[b + x + 1] = l + (gg - l) * 1.2; out[b + x + 2] = l + (bb - l) * 1.2; out[b + x + 3] = src[a + x + 3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return true;
}

/**
 * A live portrait in `canvas`: it turns slowly by itself, a drag turns it by hand, and it redraws
 * a few times a second (so a new sword shows the moment it is equipped). Stops when the canvas
 * leaves the page.
 */
export function livePortrait(g: Game, canvas: HTMLCanvasElement): void {
  let turn = 0.35, drag = NaN, idle = 0, last = performance.now(), lastDraw = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); idle = 0; });
  canvas.addEventListener('pointermove', (e) => { if (!Number.isNaN(drag)) { turn -= (e.clientX - drag) * 0.012; drag = e.clientX; idle = 0; } });
  const up = () => { drag = NaN; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const fit = () => {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = Math.min(w, 520); canvas.height = Math.round(Math.min(w, 520) * (h / w)); }
  };
  const tick = (now: number) => {
    if (!canvas.isConnected) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    idle += dt;
    if (Number.isNaN(drag) && idle > 2.5) turn += dt * 0.35;
    // dragging: every frame; otherwise ten times a second
    if (!Number.isNaN(drag) || now - lastDraw > 100) { fit(); drawHero(g, canvas, turn); lastDraw = now; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame((t) => { last = t; fit(); drawHero(g, canvas, turn); tick(t); });
}
