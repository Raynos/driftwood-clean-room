// The cel look's sky dressing (docs/LOOK.md "Sky and air"; bible §3.4, law 4: construct, don't hope
// noise finds a shape). Cumulus are heaps of round lobes on a level base, each lobe carrying smaller
// ones on its shoulders, lit as one mass in three crisp values with a sun-side lining. Wind streaks
// are ribbons that run straight and end in a curl. Everything is baked into a few meshes by bearing
// (one draw each, culled by the frustum), so the sky costs fewer draws than the old instanced clouds.

import * as THREE from 'three';
import { rng } from '../world/noise';

/** how many bearing sectors the cumulus are baked into: a lens sees two or three of them */
const SECTORS = 8;

interface Ball { pos: Float32Array; idx: Uint32Array }

/** a unit icosphere, welded and indexed */
function ball(detail: number): Ball {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const at = new Map<string, number>();
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let k = at.get(key);
    if (k === undefined) { k = pos.length / 3; at.set(key, k); pos.push(x, y, z); }
    idx.push(k);
  }
  g.dispose();
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

interface Lobe { x: number; y: number; z: number; r: number; fine: boolean }

/** One cumulus in its own unit space: about 2.4 wide, base at y = 0.1. The first draws match the old cloud's, so each sits where it sat. */
function cumulus(seed: number, tower: boolean): Lobe[] {
  const r = rng(seed);
  const out: Lobe[] = [];
  const n = tower ? 7 : 5 + Math.floor(r() * 2);
  const shoulder = (px: number, py: number, pz: number, pr: number, k: number, depth: number) => {
    for (let i = 0; i < k; i++) {
      // up and out, mostly in the plane the lens sees edge on
      const polar = 0.15 + r() * 1.15, az = r() * Math.PI * 2;
      const dx = Math.sin(polar) * Math.cos(az), dy = Math.cos(polar), dz = Math.sin(polar) * Math.sin(az) * 0.7;
      const cr = pr * (0.44 + r() * 0.2);
      const cx = px + dx * pr * 0.82, cy = py + dy * pr * 0.82, cz = pz + dz * pr * 0.82;
      out.push({ x: cx, y: cy, z: cz, r: cr, fine: depth === 0 });
      if (depth === 0) shoulder(cx, cy, cz, cr, 1 + Math.floor(r() * 2), 1);
    }
  };
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const rad = (tower ? 0.5 : 0.42) * (1 - Math.abs(t) * 0.9) + 0.14 + r() * 0.12;
    const x = t * (tower ? 1.5 : 2.3) + (r() - 0.5) * 0.2;
    const y = rad * 0.55 + (tower ? r() * 0.9 * (1 - Math.abs(t) * 1.6) : r() * 0.16);
    const z = (r() - 0.5) * 0.6;
    out.push({ x, y, z, r: rad, fine: true });
    shoulder(x, y, z, rad, tower ? 3 : 2 + Math.floor(r() * 2), 0);
  }
  return out;
}

class Soup {
  pos: number[] = []; nrm: number[] = []; heap: number[] = []; idx: number[] = [];
  /** add a cumulus (its lobes in unit space) under matrix `m` (yaw and scale only) */
  add(lobes: Lobe[], m: THREE.Matrix4, yaw: number, scale: THREE.Vector3, balls: [Ball, Ball], seed: number): void {
    let top = 0.2, half = 0.5;
    for (const l of lobes) { top = Math.max(top, l.y + l.r * 0.8); half = Math.max(half, Math.abs(l.x) + l.r); }
    const v = new THREE.Vector3(), nn = new THREE.Vector3(), hn = new THREE.Vector3();
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const turn = (a: THREE.Vector3) => { const x = a.x * cy + a.z * sy, z = -a.x * sy + a.z * cy; a.x = x; a.z = z; return a; };
    lobes.forEach((l, li) => {
      const b = balls[l.fine ? 1 : 0], base = this.pos.length / 3;
      const ph = seed * 1.7 + li * 2.3;
      for (let i = 0; i < b.pos.length; i += 3) {
        const ux = b.pos[i], uy = b.pos[i + 1], uz = b.pos[i + 2];
        // a lumpy ball: two slow waves over its surface (the outline, not the light, carries them)
        const lump = 1 + 0.07 * Math.sin(ux * 4.1 + uy * 2.7 + ph) + 0.05 * Math.sin(uz * 6.3 - uy * 5.1 + ph * 1.9);
        let x = l.x + ux * l.r * lump, y = l.y + uy * l.r * 0.86 * lump, z = l.z + uz * l.r * lump;
        nn.set(ux, uy / 0.86, uz);
        // a level base: everything under it is pressed nearly flat and faces down
        if (y < 0.1) { y = 0.1 + (y - 0.1) * 0.3; nn.set(ux * 0.5, -1, uz * 0.5); }
        // the heap's own normal: out from a spine that runs along the cloud a little above its base
        hn.set((x - THREE.MathUtils.clamp(x, -half * 0.55, half * 0.55)) * 1.0, (y - top * 0.3) * 1.5, z * 1.6);
        v.set(x, y, z).applyMatrix4(m);
        this.pos.push(v.x, v.y, v.z);
        turn(nn.set(nn.x / scale.x, nn.y / scale.y, nn.z / scale.z).normalize());
        turn(hn.normalize());
        this.nrm.push(Math.round(nn.x * 127), Math.round(nn.y * 127), Math.round(nn.z * 127));
        this.heap.push(Math.round(hn.x * 127), Math.round(hn.y * 127), Math.round(hn.z * 127), Math.round(THREE.MathUtils.clamp((y - 0.1) / (top - 0.1), 0, 1) * 127));
      }
      for (let i = 0; i < b.idx.length; i++) this.idx.push(base + b.idx[i]);
    });
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nrm), 3, true));
    g.setAttribute('aHeap', new THREE.BufferAttribute(new Int8Array(this.heap), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

export interface CloudUniforms { [k: string]: THREE.IUniform }

/**
 * The cumulus, baked by bearing. `haze` is the shared haze GLSL (look.ts HAZE_PARS): the clouds fade
 * into the same air as the far isles, a third as fast (they are lit from inside the sky).
 */
export function buildCumulus(uniforms: CloudUniforms, haze: string, fine: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cumulus';
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aHeap;
      varying vec3 vWPos; varying vec3 vN; varying vec4 vHeap;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vN = mat3(modelMatrix) * normal;
        vHeap = vec4(mat3(modelMatrix) * aHeap.xyz, aHeap.w);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWPos; varying vec3 vN; varying vec4 vHeap;
      uniform vec3 uSunDir, uFogColor, uFogSun, uSunColor, uCloudLit, uCloudShade;
      uniform float uFogDensity, uSkyNight;
      ${haze}
      void main() {
        vec3 N = normalize(vN), H = normalize(vHeap.xyz);
        vec3 toC = vWPos - cameraPosition;
        float dist = length(toC);
        vec3 V = -toC / dist;
        // lit as one mass: the heap's normal leads, each lobe adds its own turn, height in the heap lifts it
        float l = dot(normalize(mix(N, H, 0.5)), uSunDir) * 0.38 + 0.5 + (vHeap.w - 0.45) * 0.5 + N.y * 0.14;
        float e = clamp(fwidth(l) * 1.5, 0.008, 0.05);
        float mid = smoothstep(0.4 - e, 0.4 + e, l), top = smoothstep(0.62 - e, 0.62 + e, l);
        vec3 col = mix(uCloudShade, mix(uCloudShade, uCloudLit, 0.5), mid);
        col = mix(col, uCloudLit, top);
        // bases share one floor and read a step darker
        col = mix(col, uCloudShade * 0.86, (1.0 - smoothstep(0.02, 0.1, vHeap.w)) * (1.0 - top));
        // the sun behind a cloud lines its edge
        float fr = 1.0 - abs(dot(N, V));
        float back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
        col += uSunColor * smoothstep(0.62, 0.74, fr) * (0.06 + 0.94 * back) * 0.36 * (1.0 - uSkyNight * 0.6);
        float f = hazeAmount(dist * 0.3, cameraPosition.y, vWPos.y, 0.85);
        float sunAmt = pow(max(dot(-V, uSunDir), 0.0), 6.0);
        col = mix(col, mix(uFogColor, uFogSun, sunAmt * 0.6), f);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const coarse = ball(1), balls: [Ball, Ball] = [coarse, ball(fine ? 2 : 1)];
  const soups = Array.from({ length: SECTORS }, () => new Soup());
  // the same draws, in the same order, as the old instanced clouds: every cloud keeps its place in the sky
  const r = rng(77);
  const variants = [cumulus(1, false), cumulus(2, false), cumulus(3, false), cumulus(4, true)];
  const counts = [13, 13, 12, 12];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  variants.forEach((lobes, vi) => {
    for (let i = 0; i < counts[vi]; i++) {
      const tower = vi === 3;
      const ang = r() * Math.PI * 2;
      const dist = tower ? 3200 + r() * 1800 : 420 + Math.pow(r(), 0.7) * 2300;
      const sc = tower ? 380 + r() * 420 : 55 + r() * 110 + dist * 0.03;
      const alt = tower ? 60 + r() * 120 : 230 + r() * 260 + dist * 0.05;
      pv.set(Math.cos(ang) * dist, alt, Math.sin(ang) * dist);
      const yaw = r() * Math.PI * 2;
      q.setFromEuler(new THREE.Euler(0, yaw, 0));
      s.set(sc, sc * (tower ? 0.9 : 0.6 + r() * 0.25), sc * (0.8 + r() * 0.4));
      // a cloud that stays small in the lens takes the coarse ball throughout (law 5)
      soups[Math.floor((ang / (Math.PI * 2)) * SECTORS) % SECTORS].add(lobes, m4.compose(pv, q, s), yaw, s, sc / dist < 0.11 ? [coarse, coarse] : balls, vi * 31 + i);
    }
  });
  for (const soup of soups) {
    if (!soup.idx.length) continue;
    const mesh = new THREE.Mesh(soup.build(), mat);
    mesh.renderOrder = -5;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

/**
 * Wind streaks and swirl clouds: thin white ribbons high on the sky's dome, each a long stroke that ends
 * in a curl (its heading is integrated, so the curl is a true spiral). One mesh, one blended draw.
 */
export function buildStreaks(uniforms: CloudUniforms): THREE.Mesh {
  const r = rng(909);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const R = 5200, SEG = 56;
  const ribbon = (az0: number, el0: number, len: number, width: number, bend: number, curl: number, dir: number) => {
    // a path in the dome's own angles: u along the bearing, v up
    let u = 0, v = 0, head = (r() - 0.5) * 0.5;
    const wav = r() * 6.28, wamp = 0.5 + r() * 0.9;
    const base = pos.length / 3, step = len / SEG;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const c = Math.max(0, (t - 0.62) / 0.38);
      head += (bend + curl * c * c * 7.5 + Math.cos(t * 9 + wav) * wamp) * (1 / SEG);
      // the stroke thins to nothing at both ends, and its curl is finer than its run
      const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 1.3) * (1 - 0.5 * c) * 0.5;
      const sx = Math.cos(head), sy = Math.sin(head);
      for (const side of [-1, 1]) {
        const pu = u - sy * w * side, pw = v + sx * w * side;
        const el = THREE.MathUtils.clamp(el0 + pw, 0.03, 1.5), az = az0 + (dir * pu) / Math.cos(el0);
        pos.push(Math.cos(el) * Math.cos(az) * R, Math.sin(el) * R, Math.cos(el) * Math.sin(az) * R);
        uv.push(t, side);
      }
      u += sx * step * (1 - 0.45 * c); v += sy * step * (1 - 0.45 * c);
      if (i < SEG) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  };
  for (let i = 0; i < 22; i++) {
    const az = (i / 22) * Math.PI * 2 + r() * 0.25, el = 0.22 + r() * 0.6, len = 0.2 + r() * 0.26, dir = r() < 0.5 ? -1 : 1;
    const curl = r() < 0.7 ? (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5) : 0, bend = (r() - 0.5) * 1.1;
    ribbon(az, el, len, 0.008 + r() * 0.009, bend, curl, dir);
    // a finer stroke runs beside most of them
    if (r() < 0.7) ribbon(az + (r() - 0.5) * 0.08, el + 0.012 + r() * 0.02, len * (0.45 + r() * 0.3), 0.003 + r() * 0.003, bend, 0, dir);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vEl;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vEl = normalize(wp.xyz).y;
        // on the dome: it follows the lens, so it never draws near
        gl_Position = projectionMatrix * viewMatrix * vec4(wp.xyz + cameraPosition, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vEl;
      uniform vec3 uCloudLit, uHorizon;
      uniform float uSkyNight;
      void main() {
        // a brush stroke: one edge crisp, the other feathered, fading out along its length
        float across = vUv.y * 0.5 + 0.5;
        float a = smoothstep(0.0, 0.12, across) * (1.0 - smoothstep(0.45, 1.0, across));
        a *= smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        a *= smoothstep(0.04, 0.2, vEl) * (0.7 - 0.4 * uSkyNight);
        gl_FragColor = vec4(mix(uHorizon, uCloudLit, 0.8), a);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'wind-streaks';
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  return mesh;
}
