// The asset lineup (`?lineup=<set>`): each model alone on a neutral turntable under one fixed
// light, drawn by the game's own materials, so a model is judged as a model. Driven headless by
// tools/look/lineup.mjs through `window.__lineup`; nothing here runs in the game.
//
//   ?lineup=hero | npcs | foes | creatures | bosses        &show=<name>  &yaw=<deg>  &pose=<move>

import * as THREE from 'three';
import { BOSSES, ROSTER } from '../../data/roster';
import { U, toonMaterial } from '../toon';
import { makeCreature, type Creature, type CreatureInput } from './creatures';
import { flushBakes } from './bake';
import { Humanoid, type Expression, type MoveAnim } from './humanoid';
import { HERO_LOOK, HUMAN_LOOKS, type HumanDef } from './looks';
import { weaponModel } from './weapons';

/** the named folk of the isles (quests' `look`), Nana Koa first */
export const NPC_LOOKS = ['nana', 'pip', 'fitch', 'odessa', 'tully', 'wren', 'gus', 'lumen', 'mote', 'brakka', 'glimmer_a', 'glimmer_b', 'glimmer_c',
  'pirate_a', 'pirate_b', 'pirate_c', 'villager_a', 'villager_b', 'villager_c', 'villager_d', 'villager_e', 'villager_f'];
const FOE_LOOKS = ['deckhand', 'ghost', 'cutthroat', 'gunner', 'corsair', 'golem', 'marine', 'sentinel'];
const BOSS_HUMANS = ['captain', 'admiral'];

interface Stand { root: THREE.Object3D; height: number; /** a creature's span across, and its input (to hold a state) */ width?: number; face?: number; front?: number; faceY?: number; input?: CreatureInput; human: Humanoid | null; creature: Creature | null; tick(dt: number): void }

const CIN: CreatureInput = { speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 };

function human(def: HumanDef, armed: 'hand' | 'npc' | 'none'): Stand {
  const h = new Humanoid(def.look);
  if (def.weapon && armed !== 'none') {
    const w = weaponModel(def.weapon).mesh;
    if (armed === 'hand' || def.weapon === 'staff') h.handR.add(w);
    else { h.back.add(w); w.position.set(0.1, 0.4, -0.05); w.rotation.set(-Math.PI / 2 - 0.25, 0, 0.5); }
  }
  if (def.offhand && armed === 'hand') h.handL.add(weaponModel(def.offhand).mesh);
  if (def.tint) h.rig.setTint(def.tint[0], def.tint[1]);
  const s = def.scale ?? 1;
  h.root.scale.setScalar(s);
  return { root: h.root, height: 1.78 * s, human: h, creature: null, tick: (dt) => h.update(dt) };
}

function creature(arch: string, look: string, scale = 1): Stand | null {
  // (`&rare`: the rare of each creature, a gold one with what marks it)
  const c = makeCreature(arch, look, typeof location !== 'undefined' && new URLSearchParams(location.search).has('rare'));
  if (!c) return null;
  c.root.scale.setScalar(scale);
  const input = { ...CIN };
  const bs = c.rig.geometry.boundingSphere;
  // what hangs under its own origin (a jellyfish) stands that far over the disc
  const box = new THREE.Box3().setFromBufferAttribute(c.rig.geometry.attributes.position as THREE.BufferAttribute), lowY = box.min.y, lift = lowY < -0.1 ? (0.1 - lowY) * scale : 0, mid = c.mid ?? 0;
  // (and what lies behind its origin, a fish, stands with its middle over the disc's)
  c.root.position.set(0, lift, -mid * scale);
  return { root: c.root, height: c.height * scale + lift, width: (c.span ?? (bs ? (bs.radius + Math.hypot(bs.center.x, bs.center.z) * 0.6) * 2 : c.height * 1.5)) * scale, face: c.faceSpan ? c.faceSpan * scale : undefined, front: c.faceSpan ? (box.max.z - mid) * scale : 0, faceY: c.faceY !== undefined ? c.faceY * scale + lift : undefined, input, human: null, creature: c, tick: (dt) => { input.time += dt; c.update(dt, input); } };
}

function names(set: string): string[] {
  switch (set) {
    case 'hero': return ['hero', 'hero-sword'];
    case 'npcs': return NPC_LOOKS;
    case 'foes': return FOE_LOOKS;
    case 'creatures': return (ROSTER as readonly { id: string; archetype: string }[]).filter((r) => r.archetype !== 'humanoid').map((r) => r.id);
    case 'bosses': return BOSSES.map((b) => b.id);
    default: return [];
  }
}

function make(set: string, name: string): Stand | null {
  if (name === 'hero') return human({ look: HERO_LOOK }, 'none');
  if (name === 'hero-sword') { const s = human({ look: HERO_LOOK }, 'none'); const w = weaponModel('driftSword', 2).mesh; s.human!.handR.add(w); w.position.set(0, -0.05, 0); s.human!.params.armed = true; return s; }
  const d = HUMAN_LOOKS[name];
  if (d) return human(d, set === 'npcs' ? 'npc' : 'hand');
  const r = (ROSTER as readonly { id: string; archetype: string; look: string }[]).find((x) => x.id === name);
  if (r) return r.archetype === 'humanoid' ? human(HUMAN_LOOKS[r.look], 'hand') : creature(r.archetype, r.look);
  const b = BOSSES.find((x) => x.id === name) as { archetype: string; look: string; scale?: number } | undefined;
  if (b) return b.archetype === 'humanoid' || BOSS_HUMANS.includes(b.look) ? human(HUMAN_LOOKS[b.look], 'hand') : creature(b.archetype, b.look, 1);
  return null;
}

export function runLineup(canvas: HTMLCanvasElement, set: string): void {
  document.getElementById('boot')?.remove();
  const q = new URLSearchParams(location.search);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fa3b8);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  // one fixed light: a morning sun from the front left, the sky's fill, a warm bounce
  U.uSunDir.value.set(0.42, 0.72, 0.56).normalize();
  // ?sun=x,y,z: another sun, to see a model lit from the side or from behind
  if (q.has('sun')) { const [sx, sy, sz] = q.get('sun')!.split(',').map(Number); U.uSunDir.value.set(sx, sy, sz).normalize(); }
  U.uSunColor.value.setRGB(1.0, 0.95, 0.86);
  U.uAmbSky.value.setRGB(0.42, 0.55, 0.9);
  U.uAmbGround.value.setRGB(0.55, 0.45, 0.4);
  U.uRimColor.value.setRGB(1.0, 0.95, 0.8);
  U.uFogDensity.value = 0; U.uSeaLevel.value = -1000; U.uCaustics.value = 0; U.uShadowK.value = 0; U.uLampK.value = 0;
  U.uLampMap.value = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); U.uLampMap.value.needsUpdate = true;
  // the turntable: a pale disc with a darker rim, far enough under the feet to read as ground
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.06, 48), toonMaterial({ color: 0xb9c4cf, vertexColors: false, flat: false, rim: 0 }));
  const turn = new THREE.Group();
  scene.add(disc, turn);

  let stand: Stand | null = null, shown = '', yaw = 0, view: 'full' | 'face' | 'top' = 'full', bg = 0x8fa3b8;
  const fit = (): void => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  const draw = (): void => {
    fit();
    const H = stand?.height ?? 1.8;
    (scene.background as THREE.Color).set(bg);
    const dr = Math.max(0.7, H * 0.42, (stand?.width ?? 0) * 0.5);
    disc.scale.set(dr, 1, dr); disc.position.y = -0.03;
    turn.rotation.y = (yaw * Math.PI) / 180;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    if (view === 'face' && stand?.human) {
      // the dialogue lens: the head and shoulders, a little above eye level
      const s = stand.root.scale.x, hy = 1.46 * s, span = 0.95 * s;
      const d = span / (2 * half * Math.min(1, cam.aspect));
      cam.position.set(0, hy + 0.06 * s, d); cam.lookAt(0, hy - 0.02 * s, 0);
    } else if (stand?.creature) {
      // a creature is as often wide as tall: fit its span, from a little above (the game's lens looks down on it)
      const W = stand.width ?? H, face = view === 'face', span = Math.min(face && stand.face ? stand.face : 1e9, Math.max(H * 1.3, W * 1.02) * (face ? 0.62 : 1)), d = span / (2 * half * Math.min(1, cam.aspect * 1.05)), f = face ? stand.front ?? 0 : 0;
      // ('top': from 60 degrees up, the way the game's lens sees a flyer under it or a thing on the ground)
      if (view === 'top') { cam.position.set(0, H * 0.45 + d * 0.87, d * 0.5); cam.lookAt(0, H * 0.45, 0); }
      else if (face && stand.faceY !== undefined) { cam.position.set(0, stand.faceY + span * 0.12, d + f); cam.lookAt(0, stand.faceY, f); }
      else { cam.position.set(0, H * 0.5 + span * (face ? 0.1 : 0.2), d + f); cam.lookAt(0, H * 0.45, f); }
    } else {
      const span = H * 1.22, d = span / (2 * half * Math.min(1, cam.aspect * 1.05));
      cam.position.set(0, H * 0.56, d); cam.lookAt(0, H * 0.47, 0);
    }
    renderer.render(scene, cam);
  };
  const show = (name: string): boolean => {
    if (stand) { turn.remove(stand.root); stand = null; }
    const s = make(set, name);
    shown = name;
    if (!s) { draw(); return false; }
    stand = s; turn.add(s.root);
    flushBakes();
    // one draw tells the model where the lens is; then settle the idle (no blink, the scarf at rest, the eyes on the lens) and hold still
    if (s.human) s.human.nextBlink = 1e9;
    draw();
    for (let i = 0; i < 45; i++) s.tick(1 / 60);
    draw();
    return true;
  };

  const api = {
    set, names: names(set), ready: false,
    get shown() { return shown; },
    show,
    /** turn the table: 0 faces the lens, 180 shows the back */
    yaw(deg: number) { yaw = deg; draw(); },
    view(v: 'full' | 'face' | 'top') { view = v; draw(); },
    bg(hex: number) { bg = hex; draw(); },
    /** hold a move at `secs` in (run, talk, cheer, sit ...), for pose sweeps */
    pose(move: MoveAnim, secs = 0.4, speed = 0) {
      const h = stand?.human; if (!h) return false;
      h.params.speed = speed; h.setMove(move, 0.001);
      const n = Math.max(1, Math.round(secs * 60));
      for (let i = 0; i < n; i++) { h.update(1 / 60); if (i % 6 === 0) draw(); }
      draw(); return true;
    },
    /**
     * hold a creature's state: fields of its input (`{ flip: true }`, `{ sp: 'dazed' }`, `{ dead: 0.4 }`, an attack), then `secs` of it;
     * `lift` (m) raises it first, for a state the sim holds over the ground (a grounded flyer rests 0.6 of its radius up)
     */
    cin(o: Partial<CreatureInput> & { lift?: number }, secs = 0.6) {
      if (!stand?.input) return false;
      const { lift, ...rest } = o;
      if (lift) stand.root.position.y += lift;
      Object.assign(stand.input, rest);
      for (let i = 0; i < Math.round(secs * 60); i++) stand.tick(1 / 60);
      draw();
      return true;
    },
    /** hold a face (idle, talk, smile, surprise, blink), for expression strips */
    expr(e: string) {
      const h = stand?.human; if (!h) return false;
      h.setExpression(e === 'idle' ? null : (e as Expression));
      for (let i = 0; i < 24; i++) { h.update(1 / 60); if (i % 6 === 0) draw(); }
      draw(); return true;
    },
    step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) stand?.tick(dt); draw(); },
    /** triangles and draws of the model shown, as the renderer counts them */
    stats() {
      renderer.info.reset(); disc.visible = false; renderer.render(scene, cam); disc.visible = true;
      const r = { tris: renderer.info.render.triangles, draws: renderer.info.render.calls, bones: 0, verts: 0 };
      stand?.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && m.visible) { r.bones = m.skeleton.bones.length; r.verts += m.geometry.getAttribute('position').count; } });
      draw();
      return r;
    },
    stand: () => stand, scene, cam, renderer, draw,
  };
  (window as unknown as { __lineup: typeof api }).__lineup = api;
  addEventListener('resize', draw);
  if (!api.names.length) { document.body.insertAdjacentHTML('beforeend', `<p style="position:fixed;left:16px;top:8px;font:16px system-ui;color:#fff">no lineup set "${set}" (hero, npcs, foes, creatures, bosses)</p>`); }
  show(q.get('show') ?? api.names[0] ?? '');
  if (q.has('yaw')) api.yaw(Number(q.get('yaw')));
  if (q.get('view') === 'face') api.view('face');
  if (q.has('pose')) api.pose(q.get('pose') as MoveAnim, Number(q.get('t') ?? 0.4), Number(q.get('speed') ?? 0));
  // a slow turn when a person is looking at it; the tool sets ?still and asks for each view
  if (!q.has('still')) { let last = performance.now(); const loop = (now: number): void => { const dt = Math.min(0.05, (now - last) / 1000); last = now; stand?.tick(dt); if (!q.has('yaw')) yaw += dt * 25; draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  api.ready = true;
}
