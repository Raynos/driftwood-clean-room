// Staging for the set pieces (src/game/setpieces.ts): the Grinning Gull and her broadsides,
// the Maelstrom ride camera, storm fronts with rain, waterspouts and lightning, the Marigold
// flood, and the finale's beats.

import * as THREE from 'three';
import type { Game } from '../game/game';
import { GULL_SHIP_OPTS, WRECK } from '../game/setpieces';
import { MAELSTROM } from '../world/layout';
import { Builder, T, mixc } from './geo';
import { glowc } from './models/flora';
import { Site } from './models/kit';
import { hasKit } from './kit/pieces';
import { ship } from './models/ship';
import { toonMaterial } from './toon';
import { PT } from './vfx';
import { Wake } from './wake';
import { columnMat } from './worldFx';
import { LOOK_NEW } from './look';
import { noiseTex } from './noiseTex';
import { SEA_SPOUTS, bakeSeaContact, bakeSeaSwell } from './seaSurface';

const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const SPOUT_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** spiral bands of slate water and foam, stepped so they stay faceted */
const SPOUT_FRAG = /* glsl */ `varying vec2 vUv; uniform float uT; uniform float uAlpha;
  void main(){
    float y = floor(vUv.y * 30.0) / 30.0;
    float b = fract(vUv.x * 2.0 + y * 4.5 - uT * 0.8);
    float foam = step(0.66, b), mid = step(0.3, b);
    vec3 c = mix(vec3(0.16, 0.3, 0.7), vec3(0.4, 0.62, 0.94), mid);
    c = mix(c, vec3(0.94, 0.98, 1.0), foam);
    c *= 0.72 + 0.28 * vUv.y;
    float edge = smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
    gl_FragColor = vec4(c, (0.86 + foam * 0.14) * edge * uAlpha);
    #include <colorspace_fragment>
  }`;
/**
 * The cel look's waterspout (docs/LOOK.md, storms): a body of blue water in three flat values by how it
 * faces the lens, wound with ribbons of white water. The ribbons are unequal: each has its own pitch,
 * width and speed, is thrown up from the foot, tapers to a point as it climbs and is torn along its
 * edges by the shared noise. No steps, no lattice. The foot is a torn skirt of spray.
 */
const SPOUT_VERT_CEL = /* glsl */ `attribute float aShell; varying vec2 vUv; varying float vFace; varying float vShell;
  void main(){ vUv = uv; vShell = aShell; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFace = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * mv; }`;
const SPOUT_FRAG_CEL = /* glsl */ `varying vec2 vUv; varying float vFace; varying float vShell; uniform float uT; uniform float uAlpha; uniform sampler2D uNoiseTex;
  float ribbon(float pitch, float w, float speed, float ph, float n) {
    // across the ribbon (in turns), and along its own life: born at the foot, pointed where it dies
    float x = fract(vUv.x + vUv.y * pitch - uT * speed + ph) - 0.5;
    float l = fract(vUv.y * 0.9 - uT * speed * 0.6 + ph * 3.7);
    float taper = smoothstep(0.0, 0.1, l) * pow(1.0 - l, 0.8);
    float e = clamp(fwidth(vUv.x) * 1.5 + fwidth(vUv.y) * pitch, 0.002, 0.03);
    return 1.0 - smoothstep(-e, e, abs(x) - w * taper * (0.55 + 0.9 * n));
  }
  void main(){
    float n = texture2D(uNoiseTex, vec2(vUv.x * 3.0 + vUv.y * 2.0, vUv.y * 5.0 - uT * 0.5)).r;
    float n2 = texture2D(uNoiseTex, vec2(vUv.x * 2.0 - vUv.y, vUv.y * 2.3 - uT * 0.3)).g;
    if (vShell > 1.5) {
      // the crown of spray thrown up and out where the spout meets the sea: whole at the water, torn into teeth above
      // torn into many fine jets of spray, the more so the higher it flies
      float n3 = texture2D(uNoiseTex, vec2(vUv.x * 13.0, vUv.y * 1.6 - uT * 0.7)).b;
      float v = vUv.y + (0.5 - n) * 0.6 + (0.5 - n2) * 0.3 + (0.5 - n3) * 0.7 * vUv.y;
      float a = (1.0 - smoothstep(0.5, 0.6, v)) * mix(1.0, smoothstep(0.35, 0.55, n3), smoothstep(0.15, 0.5, vUv.y));
      vec3 c = mix(vec3(0.62, 0.8, 0.98), vec3(0.9, 0.96, 1.0), smoothstep(0.25, 0.1, v));
      gl_FragColor = vec4(c, a * 0.95 * uAlpha);
      #include <colorspace_fragment>
      return;
    }
    if (vShell > 0.5) {
      // ragged sheets of water peeled off the spout and wound round it: three, of unequal pitch and width, each
      // torn along both edges and shredded where it thins; the gaps between them show the body behind
      float tear = n * 0.65 + n2 * 0.5;
      float sheet = max(ribbon(1.5, 0.11, 0.26, 0.11, tear), max(ribbon(2.3, 0.075, 0.36, 0.52, n2), ribbon(3.1, 0.05, 0.5, 0.83, n)));
      // (combed along its winding into strands, not a flat sheet)
      sheet *= 0.35 + 0.65 * smoothstep(0.42, 0.55, texture2D(uNoiseTex, vec2((vUv.x + vUv.y * 1.9) * 9.0, vUv.y * 0.8 - uT * 0.1)).b);
      float shred = smoothstep(0.34, 0.46, tear + sheet * 0.2);
      float rim = max(ribbon(1.5, 0.03, 0.26, 0.17, n), ribbon(2.3, 0.02, 0.36, 0.56, n2));
      vec3 c = mix(vec3(0.3, 0.52, 0.9), vec3(0.62, 0.8, 0.98), smoothstep(0.45, 0.75, vFace + (n - 0.5) * 0.3));
      c = mix(c, vec3(0.88, 0.95, 1.0), rim);
      float edge = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
      gl_FragColor = vec4(c, sheet * shred * 0.9 * edge * uAlpha);
      #include <colorspace_fragment>
      return;
    }
    // (thin, and storm-lit rather than white: the lighthouse lamp is the brightest thing in a storm, critic r3 F3)
    float foam = max(max(ribbon(2.6, 0.058, 0.42, 0.0, n), ribbon(3.4, 0.032, 0.6, 0.31, n2)), max(ribbon(1.8, 0.08, 0.3, 0.63, n), ribbon(4.3, 0.02, 0.75, 0.84, n2)));
    foam = max(foam, max(ribbon(2.2, 0.042, 0.5, 0.47, n2), ribbon(3.0, 0.022, 0.66, 0.16, n)));
    // the light water that follows each ribbon, a wider band of the same winding
    float band = max(ribbon(2.6, 0.12, 0.42, 0.04, n2), ribbon(1.8, 0.15, 0.3, 0.68, n2));
    float face = vFace + (n - 0.5) * 0.25;
    vec3 c = mix(vec3(0.05, 0.17, 0.56), vec3(0.11, 0.33, 0.8), smoothstep(0.3, 0.36, face));
    c = mix(c, vec3(0.24, 0.5, 0.9), max(smoothstep(0.8, 0.86, face) * 0.6, band * 0.8));
    c *= 0.8 + 0.2 * vUv.y;
    float skirt = smoothstep(0.075, 0.03, vUv.y - (n2 - 0.5) * 0.09);
    c = mix(c, vec3(0.6, 0.78, 0.97), foam);
    c = mix(c, vec3(0.84, 0.92, 1.0), skirt);
    foam = max(foam, skirt);
    // gap list r3 (the storm: "translucent sheets round an open core"): the spout is water seen through. Where
    // its wall faces the lens the eye looks through two thin walls and the core between, and the sky and the
    // tower show through it; at its sides the eye runs along the wall, which thickens to a lit edge
    float sil = smoothstep(0.3, 0.06, face);
    c = mix(c, vec3(0.66, 0.84, 1.0), sil * 0.75);
    float body = mix(0.92, 0.42, smoothstep(0.42, 0.9, face));
    float edge = smoothstep(0.0, 0.015, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
    gl_FragColor = vec4(c, max(body, max(foam * 0.95, sil)) * edge * uAlpha);
    #include <colorspace_fragment>
  }`;

/**
 * The cel waterspout's body, one draw: a funnel that tapers to a third of its width at the sea, with a lazy S in
 * it and a slow corkscrew in its outline; a looser shell round it that the shader tears into sheets; and a crown
 * of spray flaring out of the sea at its foot. \`aShell\` tells them apart (0, 1, 2).
 */
function spoutGeometry(): THREE.BufferGeometry {
  const SEG = 28, pos: number[] = [], uv: number[] = [], shell: number[] = [], idx: number[] = [];
  const sway = (y: number): [number, number] => [Math.sin(y * 4.2) * 0.9 * y * (1 - y * 0.5), Math.cos(y * 3.1 + 1) * 0.6 * y * (1 - y * 0.5)];
  const tube = (rows: number, which: number, y0: number, y1: number, radius: (y: number, a: number) => number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows, y = y0 + (y1 - y0) * v, [sx, sz] = sway(y);
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2, r = radius(y, a);
        pos.push(Math.sin(a) * r + sx, y, Math.cos(a) * r + sz);
        uv.push(i / SEG, which === 2 ? v : y); shell.push(which);
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < SEG; i++) {
      const p0 = base + j * (SEG + 1) + i, p1 = p0 + 1, q0 = p0 + SEG + 1, q1 = q0 + 1;
      idx.push(p0, p1, q0, p1, q1, q0);
    }
  };
  const body = (y: number) => 0.34 + 0.22 * y + 1.75 * Math.pow(y, 1.7);
  tube(36, 0, 0, 1, (y, a) => body(y) * (1 + 0.1 * Math.sin(a * 2 + y * 15) * Math.min(1, y * 6)));
  tube(36, 1, 0.01, 1, (y, a) => body(y) * (1.16 + 0.1 * Math.sin(a * 3 - y * 11)) + 0.1);
  // (gap list r3, the storm: spray flying where a spout strikes the sea) the crown stands an eighth of the
  // spout's own height at the foot, flaring out to three times its girth
  tube(6, 2, -0.004, LOOK_NEW ? 0.13 : 0.06, (y, a) => LOOK_NEW ? 0.45 + y * 8.5 * (1 + 0.2 * Math.sin(a * 5) + 0.1 * Math.sin(a * 13)) : 0.5 + y * 26 * (1 + 0.18 * Math.sin(a * 5)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aShell', new THREE.Float32BufferAttribute(shell, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Rain in three curtains (the critic saw it at one depth): three rings round the storm's middle, at 0.36, 0.6
 * and 0.86 of its reach, one draw. Each is long slanted strokes of rain in lanes, every stroke its own length
 * and brightness and pointed at its tail, gathered into sheets a few lanes wide with thin air between; each
 * ring slants and falls at its own rate, so the three slide over each other as the lens moves.
 */
const RAIN_RINGS = [0.36, 0.6, 0.86];
function rainGeometry(): THREE.BufferGeometry {
  const SEG = 40, pos: number[] = [], uv: number[] = [], lay: number[] = [], idx: number[] = [];
  RAIN_RINGS.forEach((r, k) => {
    const base = pos.length / 3;
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, rr = r * (j ? 0.94 : 1);
      pos.push(Math.sin(a) * rr, j - 0.5, Math.cos(a) * rr); uv.push(i / SEG, j); lay.push(k);
    }
    for (let i = 0; i < SEG; i++) { const p0 = base + i, p1 = p0 + 1, q0 = p0 + SEG + 1, q1 = q0 + 1; idx.push(p0, p1, q0, p1, q1, q0); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(lay, 1));
  g.setIndex(idx);
  return g;
}
const RAIN_VERT = /* glsl */ `attribute float aLayer; varying vec2 vUv; varying float vLayer; varying float vDist;
  void main(){ vUv = uv; vLayer = aLayer; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
const RAIN_FRAG = /* glsl */ `varying vec2 vUv; varying float vLayer; varying float vDist; uniform float uT; uniform float uAlpha; uniform sampler2D uNoiseTex;
  float rh(float n) { return fract(sin(n * 91.7 + 2.3) * 43758.5453); }
  float strokes(float lanes, float slant, float len, float speed, float w) {
    float h = vUv.x * lanes + vUv.y * slant;
    float lane = floor(h), f = fract(h) - 0.5, r = rh(lane + lanes);
    float v = vUv.y * len * (0.7 + 0.6 * r) + uT * speed * (0.8 + 0.5 * r) + r * 11.0;
    float k = floor(v), q = v - k, r2 = rh(lane * 3.1 + k * 17.3);
    // each stroke falls head first: bright and blunt below, drawn out to a point above
    float taper = smoothstep(0.0, 0.12, q) * pow(1.0 - q, 0.7) * step(r2, 0.5);
    float e = clamp(fwidth(vUv.x) * lanes, 0.02, 0.5);
    return (1.0 - smoothstep(w * taper - e, w * taper + e, abs(f + (r - 0.5) * 0.5))) * taper * (0.5 + 0.8 * r2);
  }
  void main(){
    // lanes by the ring's girth, so a stroke is as wide on each; each ring its own slant and fall
    float girth = mix(0.36, 0.86, vLayer * 0.5);
    float lanes = floor(girth * 520.0);
    float slant = lanes * mix(0.045, 0.07, vLayer * 0.5);
    float rain = max(strokes(lanes, slant, 5.0, 0.09 + 0.02 * vLayer, 0.2), strokes(floor(lanes * 0.37), slant * 0.37, 2.6, 0.06, 0.16) * 0.8);
    // sheets: the rain comes in curtains a few lanes wide that drift round the ring
    float sheet = texture2D(uNoiseTex, vec2(vUv.x * girth * 9.0 + uT * 0.004 + vLayer * 0.37, vUv.y * 0.35 + vLayer * 0.21)).r;
    float curtain = smoothstep(0.34, 0.62, sheet);
    // (a curtain the lens stands in is not drawn against the glass: the streaks round the lens are particles)
    float a = (rain * (0.2 + 0.8 * curtain) + curtain * 0.08) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.82, vUv.y) * smoothstep(22.0, 70.0, vDist);
    gl_FragColor = vec4(mix(vec3(0.42, 0.56, 0.9), vec3(0.8, 0.88, 1.0), rain), a * uAlpha);
    #include <colorspace_fragment>
  }`;
const CLOUD_Y = 104;

export class SetpieceFx {
  /** HUD hides and input blocks while a set piece holds the camera */
  cine = false;
  private wasRiding = false;
  /** title cards the HUD should show: [kicker, title, line] */
  readonly cards: [string, string, string][] = [];

  private gull: THREE.Mesh;
  private gullWake: Wake;
  private balls: THREE.Mesh[] = [];
  private cloud: THREE.Mesh;
  private rain: THREE.Mesh; private rainMat: THREE.ShaderMaterial;
  private spouts: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; top: THREE.Mesh }[] = [];
  private bolts: { mesh: THREE.Mesh; t: number }[] = [];
  private stormK = 0; private rainAcc = 0;
  /** a scene that opens in the thick of a storm: this dark from its first frame, not four seconds in (0: the weather's own) */
  stormHeld = 0;
  private t = 0;
  private shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 78 };
  private camPos = new THREE.Vector3(); private camLook = new THREE.Vector3(); private camInit = false;
  private v = new THREE.Vector3();

  constructor(private g: Game) {
    // the sea's foam knows what stands in it: every collider through the tide's range (seaSurface.ts, contact)
    if (LOOK_NEW) bakeSeaSwell(g.world.sea);
    if (LOOK_NEW) bakeSeaContact(g.gfx.sites.filter((s) => s.layer === 'upper' && s.collision).map((s) => s.collision!.getAttribute('position').array), g.gfx.scatter.colliders);
    const scene = g.gfx.scene, S = g.setPieces, vfx = g.vfx;
    const mat = toonMaterial({ rim: 0.5, side: THREE.DoubleSide });

    // ---- the Grinning Gull
    const site = new Site('gull', 77);
    // (kit, lane KF: with the rig piece loaded the ship is built bare-poled and the piece brings her sails in
    // cloths, yards, shrouds and ratlines, stays, a gunwale rail and the stern lantern; tools/blender/sets/port.py)
    // and with the hull piece she is built without her skin: the piece planks her through ship()'s own stations
    ship(site, T(), { ...GULL_SHIP_OPTS, ...(hasKit('gull-rig') ? { sail: null } : {}), ...(hasKit('gull-hull') ? { skin: false } : {}) });
    site.piece('gull-rig', T(), () => {});
    site.piece('gull-hull', T(), () => {});
    // (her masts, sails and shrouds open before the lens as every other place's timbers do: they stood between it and the fight on her deck)
    this.gull = new THREE.Mesh(site.build().geometry, toonMaterial({ rim: 0.5, side: THREE.DoubleSide, screenDoor: true }));
    this.gull.castShadow = true; this.gull.receiveShadow = true; this.gull.frustumCulled = false;
    scene.add(this.gull);
    this.gullWake = new Wake(scene, (x, z) => g.world.sea.surfaceAt(x, z), 2.2, 5, 2.2);
    const ballGeo = new Builder(91).ico(0.42, 1, 0x1a1a22).octa(0.16, glowc(0xff8a2a, 1.4), T(0, 0.4, 0)).build();
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(ballGeo, mat); m.visible = false; scene.add(m); this.balls.push(m); }
    S.onCannonWarn.push((sh) => vfx.telegraph({ kind: 'circle', r: 3.4 }, sh.to as THREE.Vector3, 0, sh.warn, null, 0xff7a2a));
    S.onCannonFire.push((sh) => {
      const p = sh.from as THREE.Vector3;
      vfx.explosion(p, 1.3, 0xffc86a);
      for (let i = 0; i < 6; i++) vfx.p(PT.puff, p.x, p.y, p.z, (sh.to.x - p.x) * 0.08 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (sh.to.z - p.z) * 0.08 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), 0xd8d8e4, 0.5, 1.6, 0, 1.5, false);
      g.bus.emit('sfx', { name: 'cannon', pos: p.clone() });
    });
    S.onSplash.push((e) => {
      const p = e.pos;
      vfx.splash(p.x, p.y, p.z, e.kind === 'cannon' ? 3.2 : 2.4);
      for (let i = 0; i < 14; i++) vfx.p(PT.drop, p.x + (Math.random() - 0.5) * 2, p.y + 0.3, p.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5, 9 + Math.random() * 9, (Math.random() - 0.5) * 5, 1.5, 0xffffff, 0.3, 0.06, 16, 0.2, false);
      if (e.hit) { g.cam.shake(0.6); g.hitStop = 0.05; } else if (p.distanceTo(g.player.pos as THREE.Vector3) < 30) g.cam.shake(0.18);
      g.bus.emit('sfx', { name: 'splash_big', pos: p.clone() });
    });

    // ---- storm: a slate thunderhead you can see from across the zone, a veil of rain under it
    const cb = new Builder(92);
    // a thunderhead: a shelf cloud. Its rim is a ring of round rolls hanging lowest, a second ring stands inside and
    // above it and the middle is higher again, so from under it is tiers of scallops going up, not a slab; lumps are
    // piled on it, and a tall anvil catches the light. Each roll has a dark belly and flanks of a middle value, as
    // the sky's own storm heaps have (clouds.ts): the shelf sits with their ring, and its rim does not reach over it
    const ccol = (p: THREE.Vector3) => mixc(mixc(0x161c58, 0x4a57b8, sat(p.y * 2.2 + 0.25)), 0xb4c0ff, sat(p.y * 1.6 - 0.55));
    const roll = (x: number, y: number, z: number, sz: number, ys: number, turn: number) => {
      const hv = sz * ys;
      cb.ico(sz, 1, (p: THREE.Vector3) => mixc(mixc(0x10164a, 0x4050a8, sat(((p.y - y) / hv + 0.95) * 1.2)), 0xb4c0ff, sat(p.y * 1.6 - 0.55)), T(x, y, z, 0, turn, 0, 1, ys, 1), { jitter: 0.06, wobble: 0.06 });
    };
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2, r = 0.74 + (i % 2) * 0.09 + ((i * 5) % 3) * 0.02; roll(Math.cos(a) * r, ((i * 3) % 4) * 0.012, Math.sin(a) * r, 0.2 + ((i * 7) % 4) * 0.022, 0.62, i); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.9, r = 0.43 + (i % 3) * 0.05; roll(Math.cos(a) * r, 0.075 + (i % 2) * 0.02, Math.sin(a) * r, 0.25 + (i % 3) * 0.025, 0.55, i * 2); }
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; roll(Math.cos(a) * 0.14, 0.14, Math.sin(a) * 0.14, 0.27, 0.5, i * 3); }
    for (let i = 0; i < 10; i++) { const a = i * 1.9, r = 0.16 + (i % 4) * 0.11; cb.ico(0.2 + (i % 3) * 0.04, 1, ccol, T(Math.cos(a) * r, 0.2 + (i % 3) * 0.07, Math.sin(a) * r, 0, i, 0, 1, 0.9, 1), { jitter: 0.06, wobble: 0.06 }); }
    for (let i = 0; i < 6; i++) { const a = i * 1.1; cb.ico(0.17, 1, ccol, T(Math.cos(a) * 0.14, 0.44 + (i % 2) * 0.1, Math.sin(a) * 0.14, 0, i, 0, 1.2, 1.1, 1.2), { jitter: 0.05, wobble: 0.05 }); }
    cb.ico(0.34, 1, ccol, T(0, 0.68, 0, 0, 0.4, 0, 1.5, 0.3, 1.5), { jitter: 0.05, wobble: 0.05 });
    this.cloud = new THREE.Mesh(cb.build(), toonMaterial({ rim: 0.9, noWater: true, noFog: true, emissive: 0x161c58 }));
    this.cloud.visible = false; this.cloud.frustumCulled = false;
    scene.add(this.cloud);
    this.rainMat = LOOK_NEW
      ? new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uAlpha: { value: 0.2 }, uNoiseTex: { value: noiseTex() } }, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG })
      : columnMat(0x4a6ad0, 0xbcd4ff, 3.5, -1, 900, 0.2);
    this.rain = new THREE.Mesh(LOOK_NEW ? rainGeometry() : new THREE.CylinderGeometry(0.8, 0.86, 1, 28, 1, true), this.rainMat);
    this.rain.renderOrder = 12; this.rain.visible = false; this.rain.frustumCulled = false;
    scene.add(this.rain);
    for (let i = 0; i < 4; i++) {
      // the cel look draws the near side only: the far side's ribbons wind the other way, and the two together are chevrons
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: LOOK_NEW ? THREE.FrontSide : THREE.DoubleSide, uniforms: { uT: { value: 0 }, uAlpha: { value: 1 }, uNoiseTex: { value: LOOK_NEW ? noiseTex() : null } }, vertexShader: LOOK_NEW ? SPOUT_VERT_CEL : SPOUT_VERT, fragmentShader: LOOK_NEW ? SPOUT_FRAG_CEL : SPOUT_FRAG });
      // a funnel with a lazy S in it, so it reads as a twister, not a pipe (round under the cel look, ten-sided before)
      const geo = LOOK_NEW ? spoutGeometry() : new THREE.CylinderGeometry(1, 1, 1, 10, 18, true);
      const p = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; !LOOK_NEW && k < p.count; k++) { const y = p.getY(k) + 0.5, r = 0.5 + 1.6 * Math.pow(y, 2.2); p.setXYZ(k, p.getX(k) * r + Math.sin(y * 4.2) * 0.9 * y * (1 - y * 0.5), y, p.getZ(k) * r + Math.cos(y * 3.1 + 1) * 0.6 * y * (1 - y * 0.5)); }
      const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 13; mesh.visible = false; mesh.frustumCulled = false;
      const top = new THREE.Mesh(new Builder(93 + i).ico(1, 1, (q) => mixc(0x232c58, 0x6a7ab0, sat(q.y + 0.4)), T(0, 0, 0, 0, 0, 0, 3.4, 0.7, 3.4), { jitter: 0.07, wobble: 0.3 }).build(), this.cloud.material);
      top.position.y = 1; mesh.add(top);
      scene.add(mesh); this.spouts.push({ mesh, mat: m, top });
    }
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.4, 4), side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 15; scene.add(m); this.bolts.push({ mesh: m, t: 0 });
    }
    S.onStrikeWarn.push((p, secs) => {
      const at = p as THREE.Vector3, me = g.player.pos as THREE.Vector3, swims = g.player.mode === 'swim';
      vfx.telegraph({ kind: 'circle', r: 3 }, swims ? at.clone().setY(at.y + 0.25) : at, 0, secs, null, swims ? 0xffe45a : 0xbfe0ff);
      if (!swims || Math.hypot(at.x - me.x, at.z - me.z) > 12 || this.t < this.divedAt) return;
      this.divedAt = this.t + 45;
      g.bus.emit('toast', { text: 'Lightning! Dive, and it breaks on the water', kind: 'warn' });
    });
    S.onStrike.push((p, hit) => this.strike(p as THREE.Vector3, hit));
    S.onSpoutLaunch.push((e) => {
      vfx.splash(e.pos.x, e.pos.y, e.pos.z, 3);
      // (she is thrown about at her mooring too, a zone away: only who is at her tiller feels it, and is told once a minute)
      if (e.boat && !g.systems.sailing) return;
      g.cam.shake(0.5);
      if (!e.boat || this.t < this.thrownAt) return;
      this.thrownAt = this.t + 60;
      g.bus.emit('toast', { text: 'The waterspout throws the Sandpiper!', kind: 'warn' });
    });

    // ---- the Maelstrom
    S.onMaelstrom.push((e) => {
      if (e === 'captured') { this.camInit = false; g.bus.emit('sfx', { name: 'tide_rush' }); }
      if (e === 'landed') this.cards.push(['Mini Dungeon', 'Maelstrom Keep', 'Walled in by a spinning sea.']);
      if (e === 'fling') { g.cam.shake(0.5); g.gfx.post.fx.flash = 0.55; }
    });
    S.onFloodSweep.push((e) => { if (e === 'start') { g.cam.shake(0.8); g.bus.emit('sfx', { name: 'tide_rush' }); this.cards.push(['', 'The sea is back!', 'Hold on.']); } });
    g.bus.on('boss:start', (e) => { if (e.defId === 'oldHunger') this.cards.push(['Old Hunger, the Tide-Eater', 'The Sea Opens', 'Cut the arms that hold the water back.']); });
    g.bus.on('boss:phase', (e) => {
      if (e.defId !== 'oldHunger') return;
      g.cam.shake(0.9); g.gfx.post.fx.flash = 0.6;
      this.cards.push(e.phase === 1 ? ['Old Hunger', 'The Flood', 'The sea falls in. Swim!'] : ['Old Hunger', 'Stranded', 'The eye. Strike the eye!']);
    });
  }

  private strike(p: THREE.Vector3, hit: boolean): void {
    const g = this.g, b = this.bolts.find((q) => q.t <= 0) ?? this.bolts[0];
    // a jagged ribbon from the cloud to the mark, with one fork
    const pts: number[] = [], idx: number[] = [];
    let x = p.x + (Math.random() - 0.5) * 30, z = p.z + (Math.random() - 0.5) * 30;
    const N = 11, cam = g.gfx.camera.position, sx = -(p.z - cam.z), sz = p.x - cam.x, sl = Math.hypot(sx, sz) || 1;
    for (let i = 0; i <= N; i++) {
      const k = i / N, y = CLOUD_Y + (p.y - CLOUD_Y) * k, w = (0.9 - k * 0.45) * (i % 2 ? 1 : 0.7);
      const jx = i === N ? 0 : (Math.random() - 0.5) * 7, jz = i === N ? 0 : (Math.random() - 0.5) * 7;
      const px = x + (p.x - x) * k + jx, pz = z + (p.z - z) * k + jz;
      pts.push(px - (sx / sl) * w, y, pz - (sz / sl) * w, px + (sx / sl) * w, y, pz + (sz / sl) * w);
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const geo = b.mesh.geometry;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setIndex(idx);
    b.mesh.visible = true; b.t = 0.22;
    const d = p.distanceTo(g.player.pos as THREE.Vector3);
    g.gfx.post.fx.flash = Math.max(g.gfx.post.fx.flash, d < 60 ? 0.6 : 0.22 * Math.max(0, 1 - (d - 60) / 110)); // (far off, the bolt lights its own cloud: a grey veil over a clear noon is a fault)
    g.cam.shake(hit ? 0.9 : d < 40 ? 0.45 : 0.12);
    g.vfx.spark(p, 0xdff4ff, 14, 12);
    g.vfx.p(PT.ring, p.x, p.y + 0.2, p.z, 0, 0, 0, 0.4, 0xdff4ff, 1, 9);
    for (let i = 0; i < 8; i++) g.vfx.p(PT.drop, p.x, p.y + 0.3, p.z, (Math.random() - 0.5) * 12, 6 + Math.random() * 8, (Math.random() - 0.5) * 12, 1, 0xffffff, 0.22, 0.05, 18, 0.2, false);
    g.bus.emit('sfx', { name: 'thunder', pos: p.clone(), vol: d < 80 ? 1 : 0.5 });
  }

  /** (the words about diving come once a storm) */
  private divedAt = 0; private thrownAt = 0;
  update(dt: number): void {
    this.t += dt;
    const g = this.g, S = g.setPieces, vfx = g.vfx, cam = g.gfx.camera.position, fx = g.gfx.post.fx;
    fx.flash = Math.max(0, fx.flash - dt * 3.2);

    // ---- the Gull
    const G = S.gull;
    this.gull.position.copy(G.pos); this.gull.quaternion.copy(G.quat);
    this.gull.visible = cam.y > -60;
    S.gullToWorld(this.v.set(0, 0, -11), this.v);
    this.gullWake.update(dt, this.v.x, this.v.z, G.yaw, sat(G.speed / 7), G.speed > 0.5 && this.gull.visible);
    if (this.gull.visible && G.speed > 1 && Math.random() < dt * 22) {
      // the bow shoulders the swell aside
      S.gullToWorld(this.v.set((Math.random() - 0.5) * 3, 0.2, 11.5), this.v);
      vfx.p(PT.drop, this.v.x, this.v.y, this.v.z, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.8, 0xffffff, 0.22, 0.05, 12, 0.3, false);
    }
    let bi = 0;
    for (const sh of G.shots) {
      if (sh.phase !== 'fly' || bi >= this.balls.length) continue;
      const m = this.balls[bi++];
      m.visible = true; m.position.copy(sh.pos); m.rotation.x += dt * 9;
      if (Math.random() < dt * 40) vfx.p(PT.puff, sh.pos.x, sh.pos.y, sh.pos.z, 0, 0.4, 0, 0.5, 0x8a8a98, 0.3, 0.05, 0, 1, false);
    }
    for (; bi < this.balls.length; bi++) this.balls[bi].visible = false;

    // where a bolt is coming down the air is charged: sparks climb out of the ring, seen over the swell and from under it
    for (const s of S.storm.strikes) {
      if (Math.hypot(s.x - g.player.pos.x, s.z - g.player.pos.z) > 60) continue;
      const k = sat(s.t / s.warn), n = dt * (30 + 90 * k);
      for (let i = Math.floor(n + Math.random()); i > 0; i--) {
        const a = Math.random() * 6.283, r = 3 * Math.sqrt(Math.random()) * (1 - k * 0.6);
        vfx.p(PT.star, s.x + Math.sin(a) * r, s.y - 1.6 + Math.random() * 1.6, s.z + Math.cos(a) * r, 0, 5 + 9 * k, 0, 0.45, 0xbfe0ff, 0.16 + 0.12 * k, 0.03, 0, 0.2);
      }
    }

    // ---- weather
    const W = S.storm;
    if (this.stormHeld > 0) this.stormK = this.stormHeld;
    else this.stormK += ((cam.y > -40 ? W.local : 0) - this.stormK) * Math.min(1, dt * 0.8);
    g.storm = this.stormK;
    g.gfx.sky.storm = this.stormK;
    const cell = W.active ? W.intensity : 0;
    this.cloud.visible = cell > 0.02 && cam.y > -60; this.rain.visible = this.cloud.visible && !g.gfx.camUnder;
    if (this.cloud.visible) {
      const r = W.r * (0.75 + 0.25 * sat(cell * 2));
      this.cloud.position.set(W.x, CLOUD_Y, W.z); this.cloud.scale.set(r, r * (0.55 + cell * 0.35), r); this.cloud.rotation.y = this.t * 0.02;
      this.rain.position.set(W.x, CLOUD_Y / 2 - 1, W.z); this.rain.scale.set(W.r, CLOUD_Y, W.r);
      this.rainMat.uniforms.uT.value = this.t * 5; this.rainMat.uniforms.uAlpha.value = (LOOK_NEW ? 0.36 : 0.2) * sat(cell * 1.6) * (1 - this.stormK * (LOOK_NEW ? 0.4 : 0.7));
    }
    // rain around the lens
    if (this.stormK > 0.08 && cam.y > g.world.sea.surfaceAt(cam.x, cam.z)) { // (no rain falls under water)
      this.rainAcc += dt * this.stormK * 420;
      const f = g.cam.yaw;
      while (this.rainAcc > 1) {
        this.rainAcc -= 1;
        const a = f + (Math.random() - 0.5) * 2.6, d = 2 + Math.random() * 16;
        vfx.p(PT.streak, cam.x - Math.sin(a) * -d, cam.y + 3 + Math.random() * 7, cam.z - Math.cos(a) * -d, 5, -34, 2.5, 0.42, 0xcfe4ff, 0.07, 0.05, 0, 0, false);
      }
    }
    for (let i = 0; i < this.spouts.length; i++) {
      const sp = this.spouts[i], s = W.spouts[i];
      sp.mesh.visible = !!s && cam.y > -60;
      // the sea churns under each spout that stands (seaSurface.ts)
      if (s && sp.mesh.visible) SEA_SPOUTS.value[i].set(s.x, s.z, s.r); else SEA_SPOUTS.value[i].set(0, 0, 0);
      if (!s || !sp.mesh.visible) continue;
      const base = g.world.sea.level;
      sp.mesh.position.set(s.x, base - 0.5, s.z);
      sp.mesh.scale.set(s.r, Math.max(s.h, CLOUD_Y - base), s.r);
      sp.mesh.rotation.y = -this.t * 1.3 + i * 2;
      sp.top.scale.set(1, s.r / Math.max(s.h, CLOUD_Y - base), 1);
      sp.mat.uniforms.uT.value = this.t;
      if (Math.abs(cam.x - s.x) + Math.abs(cam.z - s.z) < 220) {
        for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283, r = s.r * (0.8 + Math.random()); vfx.p(PT.drop, s.x + Math.cos(a) * r, base + 0.3, s.z + Math.sin(a) * r, -Math.sin(a) * 9, 4 + Math.random() * 7, Math.cos(a) * 9, 0.9, 0xffffff, 0.3, 0.05, 12, 0.3, false); }
        if (Math.random() < dt * 9) { const a = Math.random() * 6.283; vfx.p(PT.puff, s.x + Math.cos(a) * s.r * 1.4, base + 0.5, s.z + Math.sin(a) * s.r * 1.4, -Math.sin(a) * 6, 2, Math.cos(a) * 6, 1.1, 0xe8f4ff, 0.8, 2.2, 0, 1, false); }
      }
    }
    for (const b of this.bolts) if (b.t > 0) { b.t -= dt; (b.mesh.material as THREE.MeshBasicMaterial).opacity = b.t > 0.12 ? 1 : (Math.sin(b.t * 90) > 0 ? 0.9 : 0.25); if (b.t <= 0) b.mesh.visible = false; }

    // ---- the Maelstrom ride: inboard and behind, looking down the throat
    const M = S.maelstrom, boat = g.systems.boat;
    const riding = M.phase !== 'idle' && !!boat;
    if (riding && boat) {
      const rx = boat.pos.x - MAELSTROM.x, rz = boat.pos.z - MAELSTROM.z, rl = Math.hypot(rx, rz) || 1, nx = rx / rl, nz = rz / rl;
      const tx = nz * M.spin, tz = -nx * M.spin;
      const port = innerHeight > innerWidth, k = M.phase === 'landing' ? 1 : sat(M.u * 1.4);
      const back = (port ? 10.5 : 9) - k * 1.5, inb = 1.6 + k * 1.6, up = 4.4 + k * 2.2;
      this.v.set(boat.pos.x - tx * back - nx * inb, boat.pos.y + up, boat.pos.z - tz * back - nz * inb);
      if (!this.camInit) { this.camPos.copy(g.gfx.camera.position); this.camLook.copy(boat.pos); this.camInit = true; }
      this.camPos.lerp(this.v, Math.min(1, dt * 9));
      // the boat stays low in the frame; the throat opens up beyond her bow
      this.v.set(boat.pos.x + tx * 5 - nx * (1.4 + k * 2.6), boat.pos.y + (port ? 1.2 : 0.2) - k * 2.2, boat.pos.z + tz * 5 - nz * (1.4 + k * 2.6));
      this.camLook.lerp(this.v, Math.min(1, dt * 10));
      this.shot.pos.copy(this.camPos); this.shot.look.copy(this.camLook); this.shot.fov = (port ? 84 : 66) + sat(M.speed / 28) * 8;
      g.director.show('maelstrom', this.shot, { rank: 'ride' });
      if (M.phase === 'spiral') {
        g.cam.shake(dt * 0.5);
        for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) vfx.p(PT.drop, boat.pos.x + nx * (1 + Math.random() * 2) + tx * (Math.random() - 0.5) * 8, boat.pos.y + Math.random() * 3, boat.pos.z + nz * (1 + Math.random() * 2) + tz * (Math.random() - 0.5) * 8, -tx * 12 - nx * 5, 3 + Math.random() * 4, -tz * 12 - nz * 5, 0.6, 0xffffff, 0.11, 0.02, 10, 0.2, false);
      }
    } else if (this.wasRiding) { this.camInit = false; g.director.hide('maelstrom'); g.cam.snapBehind(g.player.yaw + Math.PI * 0.42); } // along the quay: the Sandpiper lies right behind the landing
    this.wasRiding = riding;
    this.cine = riding;

    // ---- the Marigold flood: white water through her ribs
    const F = S.flood;
    if (F.active) {
      g.cam.shake(dt * (0.25 + F.fill * 0.6));
      if (Math.abs(cam.x - WRECK.x) + Math.abs(cam.z - WRECK.z) < 120) for (let i = 0; i < 5; i++) {
        // spray only where the sea has come to: along its edge as it climbs the sand, higher as it fills
        const a = Math.random() * 6.283, r = 5 + Math.random() * 19, x = WRECK.x + Math.cos(a) * r, z = WRECK.z + Math.sin(a) * r;
        const y = g.world.sea.surfaceAt(x, z), deep = y - g.world.terrain.upperAt(x, z);
        if (deep < 0.05 || deep > 2.2) continue;
        if (Math.random() < 0.16) vfx.p(PT.spray, x, y - 0.05, z, -Math.cos(a) * 1.6, 0, -Math.sin(a) * 1.6, 0.5 + Math.random() * 0.25, 0xffffff, 0.4 + Math.random() * 0.5, 0, 0, 1, false);
        vfx.p(PT.fleck, x, y + 0.1, z, -Math.cos(a) * 3, 2 + Math.random() * 3.5, -Math.sin(a) * 3, 0.6, 0xffffff, 0.12, 0.05, 11, 0.4, false);
      }
    }
  }
}
