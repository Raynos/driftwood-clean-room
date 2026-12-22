// Weapons. Hand space: grip at the origin, the business end along +Z, "up" (blade edge) +Y.
// Used in the hand, on the back, on the ground, and as first-person viewmodels.

import * as THREE from 'three';
import { Builder, T, mixc } from '../geo';
import { toonMaterial } from '../toon';
import { glowc } from './flora';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
let mat: THREE.Material | null = null;
const cache = new Map<string, THREE.BufferGeometry>();

export interface WeaponModel { mesh: THREE.Mesh; /** tip in weapon space (trail end / muzzle) */ tip: THREE.Vector3; /** base of the trail */ base: THREE.Vector3; length: number }

function make(key: string, tip: THREE.Vector3, base: THREE.Vector3, f: () => THREE.BufferGeometry): WeaponModel {
  let g = cache.get(key);
  if (!g) { g = f(); cache.set(key, g); }
  mat ??= toonMaterial({ rim: 0.8, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true;
  return { mesh, tip, base, length: tip.z };
}

/** Flat blade in the YZ plane from z0 to z1 with a curved edge. */
function blade(b: Builder, z0: number, z1: number, w: number, thick: number, col: (t: number, edge: boolean) => THREE.Color | number, curve = 0, wave = 0): void {
  const N = 6;
  const sec = (t: number) => {
    const z = z0 + (z1 - z0) * t, taper = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
    const y = curve * t * t + Math.sin(t * 9) * wave;
    return { z, top: y + w * (0.55 + 0.45 * taper) * (t > 0.98 ? 0.05 : 1), bot: y - w * 0.45 * taper * (t > 0.98 ? 0.05 : 1), y };
  };
  for (let i = 0; i < N; i++) {
    const a = sec(i / N), c = sec((i + 1) / N), t = (i + 0.5) / N;
    for (const s of [1, -1]) {
      const x = thick * s;
      // spine facet + edge facet per side
      const p = [V(x, a.y, a.z), V(x, c.y, c.z), V(0, c.top, c.z), V(0, a.top, a.z)];
      const q = [V(x, a.y, a.z), V(0, a.bot, a.z), V(0, c.bot, c.z), V(x, c.y, c.z)];
      if (s > 0) { b.quad(p[0], p[1], p[2], p[3], col(t, true)); b.quad(q[0], q[1], q[2], q[3], col(t, false)); }
      else { b.quad(p[3], p[2], p[1], p[0], col(t, true)); b.quad(q[3], q[2], q[1], q[0], col(t, false)); }
    }
  }
}

/** The driftwood sword, tier 0 (a plank) to 4 (the living blade). */
export function driftSword(tier: number): WeaponModel {
  const len = 0.92 + tier * 0.085;
  return make('sword' + tier, V(0, 0.02 + tier * 0.012, len), V(0, 0, 0.2), () => {
    const b = new Builder(40 + tier);
    const wood = [0xd9c4a0, 0xcdb890, 0xa8b880, 0x6fb890, 0x58c8b0][tier], woodD = mixc(wood, 0x5a4030, 0.35);
    const edge = tier >= 3 ? glowc(tier === 4 ? 0x5ffff0 : 0x8fffd0, tier === 4 ? 1.1 : 0.55) : mixc(wood, 0xffffff, 0.35);
    // grip, rope wrap, pommel
    b.cyl(0.026, 0.03, 0.2, 5, 0x6a4a34, T(0, 0, -0.1, Math.PI / 2, 0, 0));
    for (let i = 0; i < 3; i++) b.cyl(0.034, 0.034, 0.025, 5, 0xe8dcc0, T(0, 0, -0.07 + i * 0.055, Math.PI / 2, 0, 0));
    b.ico(0.045, 0, tier >= 2 ? 0xff8a7a : 0x8a6a4a, T(0, 0, -0.12));
    // guard: a driftwood crosspiece, later coral
    if (tier < 2) b.box(0.05, 0.24, 0.05, woodD, T(0, 0.02, 0.12, 0.15, 0, 0), { jitter: 0.06 });
    else { b.cone(0.04, 0.2, 4, 0xff7f9a, T(0, 0.09, 0.12, 0.3, 0, 0)).cone(0.04, 0.17, 4, 0xff9a6a, T(0, -0.07, 0.12, Math.PI - 0.3, 0, 0)).ico(0.055, 0, 0xffb07a, T(0, 0.01, 0.12)); }
    blade(b, 0.15, len, 0.075 + tier * 0.012, 0.022, (t, e) => (e ? (tier >= 3 ? edge : mixc(wood, 0xffffff, 0.25 + t * 0.2)) : mixc(woodD, wood, 0.4 + t * 0.4)), 0.03 + tier * 0.012, tier >= 3 ? 0.012 : 0);
    // growth: leaves, then barnacle pearls, then a wave crest at the tip
    if (tier >= 1) for (let i = 0; i < Math.min(tier + 1, 4); i++) {
      const z = 0.3 + i * 0.17, s = i % 2 ? 1 : -1;
      b.quad(V(0.02 * s, -0.03, z), V(0.09 * s, -0.01, z + 0.05), V(0.13 * s, -0.06, z + 0.14), V(0.05 * s, -0.07, z + 0.08), i % 2 ? 0x6fd85a : 0x9be86a, true);
    }
    if (tier >= 2) for (let i = 0; i < 3; i++) b.ico(0.022, 0, tier >= 4 ? glowc(0xbffff5, 0.8) : 0xf0f0ff, T(0.02, -0.02, 0.36 + i * 0.2));
    if (tier >= 4) { b.cone(0.05, 0.2, 4, glowc(0x7ffff5, 1.2), T(0, 0.17, len - 0.2, -0.9, 0, 0)).cone(0.04, 0.14, 4, glowc(0xbffff5, 1.0), T(0, 0.15, len - 0.38, -0.8, 0, 0)); }
    return b.build();
  });
}

export function anchor(): WeaponModel {
  return make('anchor', V(0, 0, 1.42), V(0, 0, 0.5), () => {
    const b = new Builder(51);
    const iron = 0x5a6478, ironL = 0x8a98b0;
    b.cyl(0.04, 0.045, 1.4, 6, (p) => (p.z < 0.25 ? 0x7a5a40 : iron), T(0, 0, -0.18, Math.PI / 2, 0, 0), { jitter: 0.05 });
    b.cyl(0.11, 0.11, 0.035, 8, ironL, T(0, 0, -0.2, Math.PI / 2, 0, 0)); // ring
    b.box(0.07, 0.5, 0.07, iron, T(0, 0, 0.36), { jitter: 0.05 });         // stock
    // flukes: a heavy crescent in the YZ plane, barbed
    const cr: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const t = (i / 8 - 0.5) * 2.5; cr.push(V(0, Math.sin(t) * 0.5, 0.82 + Math.cos(t) * 0.48)); }
    b.tube(cr, 0.075, 0.075, 5, (p) => mixc(iron, ironL, Math.abs(p.y) * 1.2), { jitter: 0.06 });
    for (const s of [1, -1]) b.cone(0.14, 0.3, 4, ironL, T(0, 0.5 * s, 0.9, -Math.PI / 2 - 0.5 * s, 0, 0, 0.6, 1, 1), { jitter: 0.05 });
    b.ico(0.05, 0, 0xcfd8e8, T(0.05, 0.1, 1.08)).ico(0.04, 0, 0xcfd8e8, T(-0.05, -0.16, 1.02)); // barnacles
    return b.build();
  });
}

export function trident(): WeaponModel {
  return make('trident', V(0, 0, 1.55), V(0, 0, 1.0), () => {
    const b = new Builder(52);
    const glass = glowc(0x8fd8ff, 0.5), glassHot = glowc(0xdff6ff, 1.2);
    b.cyl(0.028, 0.032, 1.5, 6, (p) => mixc(0x3a4a7a, 0x6a8ac0, p.z * 0.6 + 0.3), T(0, 0, -0.45, Math.PI / 2, 0, 0), { jitter: 0.05 });
    b.octa(0.06, 0xffd24a, T(0, 0, -0.47)).cyl(0.045, 0.045, 0.05, 6, 0xffd24a, T(0, 0, 0.98, Math.PI / 2, 0, 0)).cyl(0.04, 0.04, 0.04, 6, 0xffd24a, T(0, 0, 0.2, Math.PI / 2, 0, 0));
    b.box(0.05, 0.36, 0.06, 0xffd24a, T(0, 0, 1.08), { jitter: 0.04 });
    b.cone(0.04, 0.5, 4, glassHot, T(0, 0, 1.3, Math.PI / 2, Math.PI / 4, 0), { jitter: 0.05 });
    for (const s of [1, -1]) b.cone(0.036, 0.36, 4, glass, T(0, 0.16 * s, 1.24, Math.PI / 2, Math.PI / 4, 0), { jitter: 0.05 }).cone(0.02, 0.1, 3, glass, T(0, 0.2 * s, 1.2, Math.PI / 2 + 2.4 * s, 0, 0));
    return b.build();
  });
}

/** the Admiral's own: tarnished silver on a black haft, the outer tines curled like a kraken's arms, his jewel's twin at the fork */
export function krakenTrident(): WeaponModel {
  return make('kraken', V(0, 0, 1.72), V(0, 0, 1.0), () => {
    const b = new Builder(61), sil = 0x9a96a6, silD = 0x5c586e, silL = 0xd8d4e0, lamp = glowc(0x4fe6b0, 1.0);
    b.cyl(0.031, 0.036, 1.62, 7, (p) => mixc(0x1c1a30, 0x34304e, p.z * 0.6 + 0.3), T(0, 0, -0.58, Math.PI / 2, 0, 0), { jitter: 0.03 });
    b.cone(0.05, 0.20, 5, sil, T(0, 0, -0.66, -Math.PI / 2, 0, 0)); for (const z of [-0.54, 0.24, 0.98]) b.cyl(0.05, 0.05, 0.045, 8, sil, T(0, 0, z, Math.PI / 2, 0, 0));
    // one weed-thin arm wound up the haft
    b.tube(Array.from({ length: 15 }, (_, i) => { const a = i * 0.95, z = 0.34 + i * 0.044; return V(Math.cos(a) * 0.043, Math.sin(a) * 0.043, z); }), 0.017, 0.008, 4, silD);
    b.ico(0.072, 1, lamp, T(0, 0, 1.08)); for (const s of [1, -1]) b.tube([V(0.052 * s, 0, 0.98), V(0.086 * s, 0, 1.08), V(0.045 * s, 0, 1.17), V(0, 0, 1.21)], 0.018, 0.012, 4, silL);
    // the middle tine: long, four-sided, a dark root and a bright point
    b.cone(0.052, 0.54, 4, (p) => mixc(silD, silL, (p.z - 1.18) * 2), T(0, 0, 1.45, Math.PI / 2, Math.PI / 4, 0));
    // the outer two leave the fork like arms, come forward to points, and curl out at the root
    for (const s of [1, -1]) {
      b.tube([V(0, 0.03 * s, 1.02), V(0, 0.15 * s, 1.03), V(0, 0.235 * s, 1.12), V(0, 0.225 * s, 1.26), V(0, 0.165 * s, 1.40), V(0, 0.150 * s, 1.55)], 0.042, 0.004, 6, (p) => mixc(sil, silL, (p.z - 1.1) * 2.2));
      b.tube([V(0, 0.20 * s, 1.07), V(0, 0.285 * s, 1.03), V(0, 0.335 * s, 1.09), V(0, 0.310 * s, 1.16), V(0, 0.268 * s, 1.125)], 0.027, 0.008, 5, sil);
      for (let i = 0; i < 3; i++) b.ico(0.0135, 0, silD, T(0.026, (0.238 - i * 0.022) * s, 1.17 + i * 0.075));
    }
    return b.build();
  });
}

/** a Maelstrom Marine's boarding fork: three plain steel tines on an oak haft, issued by the hundred */
export function boardingFork(): WeaponModel {
  return make('fork', V(0, 0, 1.55), V(0, 0, 1.0), () => {
    const b = new Builder(62), st = 0x8a869a, stD = 0x56526a, stL = 0xc8c4d6;
    b.cyl(0.027, 0.031, 1.5, 6, (p) => mixc(0x3a2a28, 0x5e463a, p.z * 0.6 + 0.3), T(0, 0, -0.45, Math.PI / 2, 0, 0), { jitter: 0.04 }).cone(0.042, 0.14, 5, st, T(0, 0, -0.50, -Math.PI / 2, 0, 0));
    for (const z of [0.2, 0.96]) b.cyl(0.043, 0.043, 0.05, 7, st, T(0, 0, z, Math.PI / 2, 0, 0));
    b.cone(0.036, 0.52, 4, (p) => mixc(stD, stL, (p.z - 1.0) * 2), T(0, 0, 1.29, Math.PI / 2, Math.PI / 4, 0));
    for (const s of [1, -1]) b.tube([V(0, 0.02 * s, 1.02), V(0, 0.13 * s, 1.03), V(0, 0.17 * s, 1.12), V(0, 0.165 * s, 1.28), V(0, 0.155 * s, 1.44)], 0.030, 0.004, 5, (p) => mixc(st, stL, (p.z - 1.1) * 2.6)).cone(0.018, 0.08, 3, st, T(0, 0.19 * s, 1.14, Math.PI / 2 + 2.4 * s, 0, 0));
    return b.build();
  });
}

export function harpoonGun(): WeaponModel {
  return make('harpoon', V(0, 0.07, 0.86), V(0, 0.07, 0.5), () => {
    const b = new Builder(53);
    b.box(0.07, 0.15, 0.16, 0x7a5236, T(0, -0.07, -0.02, 0.35, 0, 0), { jitter: 0.06 });                 // grip
    b.box(0.085, 0.11, 0.5, 0x9a6a44, T(0, 0.05, 0.2), { jitter: 0.06 });                                 // stock
    b.box(0.07, 0.13, 0.26, 0x7a5236, T(0, 0.02, -0.26, -0.18, 0, 0), { jitter: 0.06 });                  // shoulder
    b.cyl(0.036, 0.04, 0.5, 6, 0x6a7890, T(0, 0.07, 0.2, Math.PI / 2, 0, 0), { jitter: 0.04 });           // barrel
    b.cyl(0.07, 0.07, 0.07, 8, 0xd9a03a, T(0.075, 0.03, 0.12, 0, 0, Math.PI / 2));                         // reel
    b.cyl(0.05, 0.05, 0.075, 6, 0xe8dcc0, T(0.08, 0.03, 0.12, 0, 0, Math.PI / 2));
    b.box(0.3, 0.025, 0.03, 0xd9a03a, T(0, 0.07, 0.44, 0, 0.0, 0)).box(0.03, 0.02, 0.1, 0xd9a03a, T(0.14, 0.07, 0.4, 0, 0.6, 0)).box(0.03, 0.02, 0.1, 0xd9a03a, T(-0.14, 0.07, 0.4, 0, -0.6, 0)); // bow arms
    b.cyl(0.014, 0.014, 0.42, 4, 0xcfd8e8, T(0, 0.07, 0.42, Math.PI / 2, 0, 0));                           // harpoon shaft
    b.box(0.078, 0.15, 0.03, 0xd9a03a, T(0, -0.005, -0.39, -0.18, 0, 0)).box(0.012, 0.04, 0.012, 0xffd870, T(0.022, 0.125, -0.02)).box(0.012, 0.04, 0.012, 0xffd870, T(-0.022, 0.125, -0.02)).box(0.09, 0.02, 0.2, 0xb8845a, T(0, 0.108, 0.02)); // butt cap, rear sight, cheek rail
    b.cone(0.045, 0.16, 4, 0xe8f0ff, T(0, 0.07, 0.78, Math.PI / 2, Math.PI / 4, 0)).cone(0.03, 0.08, 3, 0xcfd8e8, T(0, 0.1, 0.7, -0.9, 0, 0)).cone(0.03, 0.08, 3, 0xcfd8e8, T(0, 0.04, 0.7, Math.PI + 0.9, 0, 0));
    return b.build();
  });
}

export function flintlock(): WeaponModel {
  return make('flintlock', V(0, 0.07, 0.5), V(0, 0.07, 0.3), () => {
    const b = new Builder(54);
    b.box(0.06, 0.17, 0.1, 0x7a4a30, T(0, -0.07, -0.03, 0.5, 0, 0), { jitter: 0.06 });
    b.ico(0.045, 0, 0xd9a03a, T(0, -0.16, -0.075));
    b.box(0.075, 0.09, 0.3, 0x8a5a38, T(0, 0.04, 0.12), { jitter: 0.06 });
    // twin barrels: brass (air) above, sea-green (water) below
    b.cyl(0.026, 0.03, 0.42, 6, 0xe0b050, T(0, 0.09, 0.08, Math.PI / 2, 0, 0), { jitter: 0.04 });
    b.cyl(0.026, 0.03, 0.42, 6, 0x4fc8b8, T(0, 0.035, 0.08, Math.PI / 2, 0, 0), { jitter: 0.04 });
    b.cyl(0.034, 0.034, 0.03, 6, 0xfff0c0, T(0, 0.09, 0.47, Math.PI / 2, 0, 0)).cyl(0.034, 0.034, 0.03, 6, 0xc8fff0, T(0, 0.035, 0.47, Math.PI / 2, 0, 0));
    b.box(0.02, 0.07, 0.05, 0x6a7890, T(0.045, 0.12, 0.03, -0.5, 0, 0)).box(0.085, 0.025, 0.1, 0xd9a03a, T(0, 0.0, 0.16));
    b.cone(0.012, 0.05, 3, 0xffffff, T(0, 0.13, 0.46));
    b.box(0.08, 0.02, 0.12, 0xd9a03a, T(0, 0.088, -0.03)).box(0.012, 0.035, 0.012, 0xffd870, T(0, 0.135, -0.06));
    return b.build();
  });
}

export function blunderbuss(): WeaponModel {
  return make('blunderbuss', V(0, 0.07, 0.8), V(0, 0.07, 0.5), () => {
    const b = new Builder(55);
    b.box(0.07, 0.15, 0.3, 0x7a4a30, T(0, -0.02, -0.2, -0.22, 0, 0), { jitter: 0.06 });
    b.box(0.09, 0.11, 0.42, 0x8a5a38, T(0, 0.04, 0.16), { jitter: 0.06 });
    b.lathe([[0.04, 0], [0.045, 0.4], [0.07, 0.56], [0.125, 0.66], [0.13, 0.68], [0.1, 0.68]], 8, (p) => (p.z > 0.6 ? 0xffd870 : 0xd9a03a), T(0, 0.08, 0.1, Math.PI / 2, 0, 0), { jitter: 0.05 });
    b.cyl(0.05, 0.05, 0.04, 8, 0x6a7890, T(0, 0.08, 0.3, Math.PI / 2, 0, 0)).box(0.02, 0.08, 0.05, 0x6a7890, T(0.05, 0.13, 0.05, -0.5, 0, 0));
    b.box(0.03, 0.06, 0.03, 0x3a2a20, T(0, -0.03, 0.1));
    b.box(0.078, 0.16, 0.03, 0xd9a03a, T(0, -0.055, -0.35, -0.22, 0, 0)).box(0.095, 0.02, 0.24, 0xb8845a, T(0, 0.1, 0.0));
    return b.build();
  });
}

export function weaponModel(id: string, swordTier = 0): WeaponModel {
  switch (id) {
    case 'driftSword': return driftSword(swordTier);
    case 'anchor': return anchor();
    case 'trident': return trident();
    case 'kraken': return krakenTrident();
    case 'fork': return boardingFork();
    case 'harpoon': return harpoonGun();
    case 'flintlock': return flintlock();
    case 'blunderbuss': return blunderbuss();
    case 'cutlass': return make('cutlass', V(0, 0.05, 0.85), V(0, 0, 0.2), () => {
      const b = new Builder(56);
      b.cyl(0.025, 0.028, 0.18, 5, 0x3a2a20, T(0, 0, -0.09, Math.PI / 2, 0, 0)).box(0.03, 0.2, 0.03, 0xd9a03a, T(0, 0, 0.1)).box(0.02, 0.03, 0.16, 0xd9a03a, T(0, -0.09, 0.02));
      blade(b, 0.12, 0.85, 0.06, 0.016, (t, e) => (e ? 0xf0f4ff : mixc(0x8a98b0, 0xc0cce0, t)), 0.1);
      return b.build();
    });
    case 'club': return make('club', V(0, 0, 0.8), V(0, 0, 0.2), () => {
      const b = new Builder(57);
      b.cyl(0.085, 0.03, 0.85, 5, (p) => mixc(0x6a4a34, 0x9a7a54, p.z), T(0, 0, -0.1, Math.PI / 2, 0, 0), { jitter: 0.08, wobble: 0.012 });
      for (let i = 0; i < 4; i++) b.cone(0.03, 0.09, 4, 0xe8f0ff, T(Math.cos(i * 1.57) * 0.08, Math.sin(i * 1.57) * 0.08, 0.62, 0, 0, i * 1.57 - Math.PI / 2));
      return b.build();
    });
    case 'spear': return make('spear', V(0, 0, 1.5), V(0, 0, 1.0), () => {
      const b = new Builder(58);
      b.cyl(0.024, 0.026, 1.6, 5, 0x7a5a40, T(0, 0, -0.4, Math.PI / 2, 0, 0), { jitter: 0.06 }).cone(0.05, 0.3, 4, 0xcfd8e8, T(0, 0, 1.2, Math.PI / 2, Math.PI / 4, 0)).cyl(0.035, 0.035, 0.05, 5, 0xc23a3a, T(0, 0, 1.17, Math.PI / 2, 0, 0));
      return b.build();
    });
    case 'pistol': return flintlock();
    case 'staff': return make('staff', V(0, 0, 1.3), V(0, 0, 0.9), () => {
      const b = new Builder(59);
      b.cyl(0.03, 0.035, 1.5, 5, 0x4a3a5a, T(0, 0, -0.4, Math.PI / 2, 0, 0), { jitter: 0.06, wobble: 0.01 }).ico(0.1, 1, glowc(0x9f8aff, 1.2), T(0, 0, 1.2)).cone(0.05, 0.16, 4, 0x4a3a5a, T(0, 0.09, 1.1, 0.6, 0, 0)).cone(0.05, 0.16, 4, 0x4a3a5a, T(0, -0.09, 1.1, Math.PI - 0.6, 0, 0));
      return b.build();
    });
    default: return driftSword(0);
  }
}
