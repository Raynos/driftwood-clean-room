// The arrival: a small boat runs before a storm, a swell throws her at the beach, and the game begins the morning after.

import * as THREE from 'three';
import type { Game } from '../game/game';
import { LIFTS } from '../game/traversal';
import { BoatView } from '../render/boatView';
import { sailIn } from '../game/shots/scenes';
import { PT } from '../render/vfx';
import { DAY_FRACTION } from '../world/env';
import { h, type Hud } from './hud';
import './title.css';

/** where the waterspouts stand round the boat: metres astern, and to one side */
const SPOUTS = [[46, -30], [70, 34], [-4, 78], [18, -84]] as const;
/** the cut from his shout to the sky's answer (s; shots/scenes.ts `sailIn`) */
const TURN = 2.7;

const sstep = (t: number) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export function playIntro(g: Game, hud: Hud, done: () => void): void {
  const p = g.player.pos.clone(), home = p.clone(), w = g.world;
  // seaward: the bearing with the most deep water in front of the beach
  let best = 0, bd = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    let sum = 0;
    for (const d of [25, 45, 70, 95, 125]) sum += Math.max(-12, w.groundAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 400));
    if (sum < bd) { bd = sum; best = a; }
  }
  const dx = Math.sin(best), dz = Math.cos(best);
  // come ashore clear of any root-lift station, so the first look up the beach is an open one
  {
    const sx = dz, sz = -dx;
    const clear = (o: number) => LIFTS.every((l) => {
      const e = l.path[l.path.length - 1], rx = e.x - p.x, rz = e.z - p.z, along = rx * dx + rz * dz;
      return Math.abs(e.y - p.y) > 20 || along < -12 || along > 60 || Math.abs(rx * sx + rz * sz - o) > 8;
    });
    const o = [0, 9, -9, 14, -14].find(clear) ?? 0;
    p.x += sx * o; p.z += sz * o;
  }
  // run in from far enough out for the three lines, until the keel would touch
  let land = 6;
  for (let d = 95; d > 2; d -= 1) if (w.groundAt(p.x + dx * d, p.z + dz * d, 400) > -0.7) { land = d + 1.5; break; }
  const SPEED = 12.5, T1 = 9, D0 = land + SPEED * T1;
  const yaw = Math.atan2(-dx, -dz);

  const view = new BoatView(g.vfx, g.gfx.scene, (x, z) => w.sea.surfaceAt(x, z));
  g.gfx.scene.add(view.root);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const boat = {
    pos, quat, yaw, speed: SPEED, sailAmount: 1, wake: 1, bigSail: false, grounded: false, airborne: false,
    local(f: number, r: number, u: number, out: THREE.Vector3) { return out.set(-r, u, f).applyQuaternion(quat).add(pos); },
  };
  const el = h('h intro', '<div class="out-cold"></div>', g.ui);
  el.dataset.ui = '';
  const cold = el.querySelector('.out-cold') as HTMLElement;
  hud.cine = true;
  g.musicOverride = 'title';
  // night has just fallen, and the storm is over them from the first frame
  const env = w.env, morning = env.dayPhase, S = g.setPieces;
  env.dayPhase = DAY_FRACTION + 0.02;
  g.setpieceFx.stormHeld = 1;
  S.startFront(p.x + dx * 55, p.z + dz * 55, 0, 0, 1, 120, 30);
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), seat = new THREE.Vector3(), tmp = new THREE.Vector3();
  const finish = (skipped: boolean) => {
    if (skipped) cold.style.transition = 'none'; // (dark at once: the beach is never seen to jump)
    cold.classList.add('on');
    g.scenePose = null; hud.cine = false; g.musicOverride = null;
    // the storm has blown over (a front of no length is spent at once), and it is morning
    env.dayPhase = morning; g.setpieceFx.stormHeld = 0; S.startFront(0, 0, 0, 0, 0, 0);
    // you come to on the first dry sand past where she struck (not on a jetty), looking up the beach at the camp
    {
      let d = land; while (d > 1 && w.terrain.groundAt(p.x + dx * d, p.z + dz * d, 400) < 1.1) d -= 0.5;
      const bx = p.x + dx * d, bz = p.z + dz * d, far = Math.hypot(home.x - bx, home.z - bz) > 4, face = far ? Math.atan2(home.x - bx, home.z - bz) : yaw;
      g.player.teleport(bx, w.groundAt(bx, bz, 400) + 0.1, bz, face); g.cam.snapBehind(face);
    }
    g.gfx.scene.remove(view.root);
    view.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry) m.geometry.dispose(); });
    el.classList.add('out');
    setTimeout(() => el.remove(), 900);
    done();
  };
  const strike = () => {
    const x = p.x + dx * land, z = p.z + dz * land, y = w.sea.surfaceAt(x, z);
    g.cam.shake(0.9);
    g.bus.emit('sfx', { name: 'splash_big', vol: 1 });
    g.vfx.splash(x - dx * 2, y, z - dz * 2, 2.6);
    g.vfx.dust(x - dx * 3, y + 0.2, z - dz * 3, 10, 0.5);
    setTimeout(() => cold.classList.add('on'), 260);
  };

  /** the sky answers him, close; the second shows the island */
  const bolt = (n: number) => {
    const d = n === 1 ? 26 : 60, s = n === 1 ? -20 : 34;
    S.strikeAt(pos.x - dx * d - dz * s, pos.z - dz * d + dx * s);
  };

  // the boat, the hero at her helm and the lens, `t` seconds in
  const frame = (t: number, dt: number) => {
    const port = innerHeight > innerWidth;
    const k = Math.min(1, t / T1), d = D0 - (D0 - land) * k;
    const x = p.x + dx * d, z = p.z + dz * d;
    const y0 = w.sea.surfaceAt(x, z), yf = w.sea.surfaceAt(x - dx * 2.5, z - dz * 2.5), yb = w.sea.surfaceAt(x + dx * 2.5, z + dz * 2.5);
    const crash = sstep((t - T1) / 0.45);
    pos.set(x, y0 + 0.05 + crash * 0.5, z);
    eul.set(-Math.atan2(yf - yb, 5) * 0.8 - crash * 0.42 + Math.sin(t * 2.1) * 0.03, yaw + crash * 0.5, Math.sin(t * 1.7) * 0.07 + crash * 0.5);
    quat.setFromEuler(eul);
    boat.speed = t < T1 ? SPEED : 0; boat.grounded = t >= T1;
    view.update(dt, boat, Math.sin(t * 0.8) * 0.2, true);
    // the hero rides the helm until the crash throws them clear
    boat.local(-1.0, 0, 0.45, seat);
    const hr = g.hero.root;
    hr.visible = true;
    // he shouts it at the storm behind him, on his feet, and then has a boat to steer
    const defiant = t < TURN;
    g.scenePose = defiant ? 'cheer' : 'sail';
    hr.position.copy(seat); hr.rotation.set(0, defiant ? yaw + Math.PI : yaw, 0);
    // the waterspouts come after him, and never through the lens
    S.storm.spouts.forEach((sp, i) => {
      const [b, r] = SPOUTS[i % SPOUTS.length];
      sp.x = x + dx * b - dz * r; sp.z = z + dz * b + dx * r; sp.vx = sp.vz = 0;
    });
    if (t < T1 && Math.random() < dt * 26) { boat.local(2.3, (Math.random() - 0.5) * 1.6, 0.2, tmp); g.vfx.p(PT.drop, tmp.x, tmp.y, tmp.z, dx * 2 + (Math.random() - 0.5) * 3, 2.5 + Math.random() * 2.5, dz * 2 + (Math.random() - 0.5) * 3, 0.7, 0xffffff, 0.14, 0.03, 14, 0.4, false); }
    // camera: a long chase that swings from the quarter to the beam as the island grows
    const sw = sstep(k), side = (port ? 3.2 : 7) - sw * 1.2, back = (port ? 11.5 : 9) - sw * 3, up = 3.6 - sw * 1.2;
    camPos.set(x + dx * back - dz * side, Math.max(y0 + 1.2, y0 + up), z + dz * back + dx * side);
    camLook.set(x - dx * (port ? 9 : 16) - dz * (port ? 0.6 : 0), y0 + (port ? 6.2 : 4.2) - sw * 1.6, z - dz * (port ? 9 : 16) + dx * (port ? 0.6 : 0));
  };
  const at = (v: THREE.Vector3) => (_t: number, o: THREE.Vector3) => o.copy(v);
  frame(0, 0);
  const on = g.director.play(sailIn(T1), {
    origin: { x: p.x, y: 0, z: p.z, yaw }, points: { lens: at(camPos), ahead: at(camLook), kit: at(seat), boat: at(pos) },
    frame, do: (e, n) => (e === 'bolt' ? bolt(Number(n)) : strike()), done: (why) => finish(why !== 'end'),
  });
  if (!on) finish(true);
}
