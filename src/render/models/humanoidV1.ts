// The first humanoid body: chunky, big-headed, faceted, one bone per part. Kept as it was for
// `?look=old` (the picture before the remaster); the game draws models/body.ts.

import * as THREE from 'three';
import { Builder, T, mixc } from '../geo';
import { type Rig, RigBuilder } from '../rig';
import type { FullLook } from './humanoid';

export function buildRigV1(L: FullLook): Rig {
  const rb = new RigBuilder();
  const k = L.bulk;
  rb.bone('root', null, 0, 0, 0)
    .bone('body', 'root', 0, 0.74, 0)       // pivot for whole-body rolls
    .bone('hips', 'body', 0, 0, 0)
    .bone('spine', 'hips', 0, 0.08, 0)
    .bone('head', 'spine', 0, 0.4, 0)
    .bone('eyes', 'head', 0, 0.24, 0.215)
    .bone('armL', 'spine', 0.235 * k, 0.3, 0).bone('foreL', 'armL', 0, -0.22, 0).bone('handL', 'foreL', 0, -0.2, 0)
    .bone('armR', 'spine', -0.235 * k, 0.3, 0).bone('foreR', 'armR', 0, -0.22, 0).bone('handR', 'foreR', 0, -0.2, 0)
    .bone('legL', 'hips', 0.11 * k, -0.04, 0).bone('shinL', 'legL', 0, -0.33, 0).bone('footL', 'shinL', 0, -0.3, 0)
    .bone('legR', 'hips', -0.11 * k, -0.04, 0).bone('shinR', 'legR', 0, -0.33, 0).bone('footR', 'shinR', 0, -0.3, 0)
    .bone('tail', 'spine', 0, 0.36, -0.14);  // scarf / hair tail / cape

  const b = (seed = L.seed) => new Builder(seed);
  const shirtD = mixc(L.shirt, 0x000000, 0.22), pantsD = mixc(L.pants, 0x000000, 0.2), skinD = mixc(L.skin, 0x8a3a2a, 0.22);

  // hips + belt
  rb.part('hips', b().cyl(0.17 * k, 0.15 * k, 0.2, 6, L.pants, T(0, -0.1, 0, 0, 0, 0, 1, 1, 0.8), { jitter: 0.04 }).cyl(0.185 * k, 0.185 * k, 0.065, 6, L.trim, T(0, 0.05, 0, 0, 0, 0, 1, 1, 0.82)));
  if (L.skirt != null) rb.part('hips', b().cyl(0.19 * k, 0.3 * k, 0.34, 7, (p) => mixc(L.skirt!, 0x000000, p.y < -0.2 ? 0.18 : 0), T(0, -0.3, 0, 0, 0, 0, 1, 1, 0.85), { jitter: 0.05 }));
  if (L.coat != null) rb.part('hips', b().box(0.36 * k, 0.5, 0.05, L.coat, T(0, -0.3, -0.13, 0.12, 0, 0), { jitter: 0.05 }).box(0.07, 0.46, 0.2, L.coat, T(0.18 * k, -0.28, -0.03, 0, 0, -0.06)).box(0.07, 0.46, 0.2, L.coat, T(-0.18 * k, -0.28, -0.03, 0, 0, 0.06)));
  // chest
  const chest = b().lathe([[0.15 * k, 0], [0.2 * k, 0.12], [0.225 * k, 0.28], [0.16 * k, 0.38], [0.07, 0.42]], 6, (p) => (p.y > 0.3 ? L.shirt : p.y < 0.1 ? shirtD : L.shirt), T(0, 0, 0, 0, Math.PI / 6, 0, 1, 1, 0.78), { jitter: 0.05 });
  chest.cyl(0.07, 0.08, 0.07, 5, L.skin, T(0, 0.37, 0));
  if (L.coat != null) chest.box(0.47 * k, 0.4, 0.3, L.coat, T(0, 0.2, -0.03), { jitter: 0.04 }).box(0.1, 0.34, 0.03, L.trim, T(0.1 * k, 0.2, 0.135)).box(0.1, 0.34, 0.03, L.trim, T(-0.1 * k, 0.2, 0.135));
  if (L.pack) chest.box(0.26, 0.26, 0.14, 0x8a5a36, T(0, 0.2, -0.2), { jitter: 0.06 }).cyl(0.075, 0.075, 0.28, 5, 0xd9c7a0, T(0, 0.36, -0.2, 0, 0, Math.PI / 2));
  if (L.scarf != null) chest.cyl(0.13, 0.15, 0.09, 6, L.scarf, T(0, 0.36, 0.0, 0.1, 0, 0), { jitter: 0.05 });
  rb.part('spine', chest);
  if (L.scarf != null) rb.part('tail', b().box(0.1, 0.035, 0.3, L.scarf, T(0.03, 0, -0.14, 0.25, 0.2, 0), { jitter: 0.06 }).box(0.085, 0.03, 0.24, mixc(L.scarf, 0x000000, 0.15), T(-0.04, -0.03, -0.3, 0.5, -0.25, 0)));

  // head
  const head = b();
  head.ico(0.25, 1, (p) => (p.y < 0.12 ? skinD : L.skin), T(0, 0.24, 0, 0, 0, 0, 1, 0.96, 0.95), { jitter: 0.02 });
  head.ico(0.05, 0, skinD, T(0.245, 0.22, 0)).ico(0.05, 0, skinD, T(-0.245, 0.22, 0));               // ears
  head.cone(0.035, 0.07, 4, skinD, T(0, 0.2, 0.25, Math.PI / 2, 0, 0));                               // nose
  head.box(0.07, 0.014, 0.02, 0x7a3030, T(0, 0.125, 0.225));                                           // mouth
  head.ico(0.045, 0, 0xff9a8a, T(0.15, 0.165, 0.185, 0, 0, 0, 1, 0.6, 0.4)).ico(0.045, 0, 0xff9a8a, T(-0.15, 0.165, 0.185, 0, 0, 0, 1, 0.6, 0.4)); // cheeks
  const hairD = mixc(L.hair, 0x000000, 0.25);
  if (L.hairStyle !== 'bald') {
    head.ico(0.268, 1, (p) => (p.y > 0.36 ? L.hair : hairD), T(0, 0.275, -0.035, 0, 0, 0, 1.02, 0.88, 1.0), { jitter: 0.06, wobble: 0.02 });
    if ((L.hairStyle === 'tousled' || L.hairStyle === 'spiky')) {
      const sp: [number, number, number, number, number][] = [[0, 0.5, 0.12, -0.9, 0], [0.13, 0.49, 0.06, -0.6, -0.5], [-0.13, 0.49, 0.06, -0.6, 0.5], [0.07, 0.52, -0.08, 0.3, -0.3], [-0.08, 0.51, -0.1, 0.4, 0.4], [0.2, 0.36, 0.1, -0.3, -1.1], [-0.2, 0.36, 0.1, -0.3, 1.1], [0, 0.4, -0.25, 1.5, 0], [0.14, 0.33, -0.2, 1.3, -0.6], [-0.14, 0.33, -0.2, 1.3, 0.6]];
      for (const [x, y, z, rx, rz] of sp) head.cone(0.085, 0.2, 4, L.hair, T(x, y, z, rx, 0, rz), { jitter: 0.07 });
      head.cone(0.07, 0.17, 4, L.hair, T(0.06, 0.4, 0.2, -1.9, 0, -0.3)).cone(0.07, 0.15, 4, L.hair, T(-0.07, 0.41, 0.2, -1.9, 0, 0.4));
    } else if (L.hairStyle === 'bun') head.ico(0.11, 0, L.hair, T(0, 0.5, -0.14), { jitter: 0.06 });
    else if (L.hairStyle === 'long') head.box(0.4, 0.34, 0.12, hairD, T(0, 0.12, -0.2, 0.15, 0, 0), { jitter: 0.06 });
    else if (L.hairStyle === 'mohawk') for (let i = 0; i < 5; i++) head.cone(0.06, 0.2, 4, L.hair, T(0, 0.5 - i * 0.02, 0.14 - i * 0.085, -0.5 + i * 0.3, 0, 0));
    else if (L.hairStyle === 'tuft') head.cone(0.08, 0.2, 4, L.hair, T(0, 0.52, 0.05, -0.4, 0, 0));
  }
  if (L.beard != null) head.cone(0.17, 0.26, 5, L.beard, T(0, 0.12, 0.13, Math.PI * 0.94, 0, 0), { jitter: 0.06 });
  const hc = L.hatColor;
  if (L.hat === 'bandana') head.cyl(0.262, 0.262, 0.1, 7, hc, T(0, 0.34, -0.01, -0.12, 0, 0), { jitter: 0.04 }).cone(0.05, 0.2, 4, hc, T(0.1, 0.33, -0.3, 1.9, 0, 0.3));
  else if (L.hat === 'straw') head.cyl(0.46, 0.5, 0.03, 9, hc, T(0, 0.4, 0, -0.08, 0, 0), { jitter: 0.06 }).cone(0.24, 0.2, 8, mixc(hc, 0xffffff, 0.12), T(0, 0.42, 0, -0.08, 0, 0), { jitter: 0.05 });
  else if (L.hat === 'tricorn' || L.hat === 'captain') {
    head.cyl(0.2, 0.27, 0.15, 6, hc, T(0, 0.41, 0), { jitter: 0.04 }).cone(0.42, 0.1, 3, hc, T(0, 0.4, -0.03, Math.PI, Math.PI / 6, 0), { jitter: 0.04 });
    if (L.hat === 'captain') head.cone(0.03, 0.4, 4, 0xff5a4a, T(0.16, 0.5, -0.05, -0.5, 0, -0.4)).octa(0.05, 0xffd24a, T(0, 0.45, 0.22));
  } else if (L.hat === 'hood') head.ico(0.3, 1, hc, T(0, 0.27, -0.05, 0, 0, 0, 1, 0.98, 1.02), { jitter: 0.05 }).cone(0.12, 0.25, 4, hc, T(0, 0.5, -0.2, 1.1, 0, 0));
  else if (L.hat === 'helmet') head.ico(0.275, 1, hc, T(0, 0.3, -0.01, 0, 0, 0, 1, 0.8, 1), { jitter: 0.04 }).cone(0.05, 0.16, 4, mixc(hc, 0xffffff, 0.3), T(0, 0.55, 0)).box(0.05, 0.16, 0.04, hc, T(0, 0.22, 0.25));
  else if (L.hat === 'crown') { head.cyl(0.2, 0.19, 0.08, 7, hc, T(0, 0.46, 0)); for (let i = 0; i < 5; i++) head.cone(0.045, 0.12, 4, hc, T(Math.cos(i * 1.2566) * 0.18, 0.5, Math.sin(i * 1.2566) * 0.18)); }
  rb.part('head', head);

  // eyes: on their own bone so they can blink
  const eyes = b();
  const ec = L.glowEyes != null ? new THREE.Color(1 + ((L.glowEyes >> 16) & 255) / 255 * 1.4, 1 + ((L.glowEyes >> 8) & 255) / 255 * 1.4, 1 + (L.glowEyes & 255) / 255 * 1.4) : new THREE.Color(L.eyes);
  eyes.ico(0.05, 1, ec, T(0.098, 0, 0, 0, 0, 0, 0.82, 1.2, 0.3), { jitter: 0 });
  if (!L.eyepatch) eyes.ico(0.05, 1, ec, T(-0.098, 0, 0, 0, 0, 0, 0.82, 1.2, 0.3), { jitter: 0 });
  else eyes.box(0.12, 0.1, 0.03, 0x1a1a22, T(-0.1, 0, 0.0)).box(0.5, 0.025, 0.02, 0x1a1a22, T(0, 0.045, -0.02, 0, 0, 0.18));
  if (L.glowEyes == null) { eyes.octa(0.018, 0xffffff, T(0.112, 0.022, 0.016), { jitter: 0 }); if (!L.eyepatch) eyes.octa(0.018, 0xffffff, T(-0.084, 0.022, 0.016), { jitter: 0 }); }
  eyes.box(0.085, 0.018, 0.02, hairD, T(0.1, 0.085, 0.0, 0, 0, 0.12)).box(0.085, 0.018, 0.02, hairD, T(-0.1, 0.085, 0.0, 0, 0, -0.12));
  rb.part('eyes', eyes);

  // arms (sleeve, forearm, hand)
  for (const s of ['L', 'R'] as const) {
    rb.part('arm' + s, b().cyl(0.062 * k, 0.085 * k, 0.24, 5, (p) => (p.y > -0.15 ? L.shirt : L.skin), T(0, -0.24, 0), { jitter: 0.04 }).ico(0.095 * k, 0, L.shirt, T(0, -0.01, 0)));
    rb.part('fore' + s, b().cyl(0.06 * k, 0.058 * k, 0.2, 5, L.skin, T(0, -0.2, 0), { jitter: 0.03 }).cyl(0.07 * k, 0.07 * k, 0.05, 5, L.trim, T(0, -0.19, 0)));
    rb.part('hand' + s, b().ico(0.082 * k, 0, L.skin, T(0, -0.045, 0, 0, 0, 0, 1, 1.1, 1), { jitter: 0.03 }));
    rb.part('leg' + s, b().cyl(0.085 * k, 0.105 * k, 0.33, 5, (p) => (p.y > -0.27 ? L.pants : pantsD), T(0, -0.33, 0), { jitter: 0.04 }));
    rb.part('shin' + s, b().cyl(0.066 * k, 0.076 * k, 0.3, 5, L.skin, T(0, -0.3, 0), { jitter: 0.03 }).cyl(0.082 * k, 0.086 * k, 0.13, 5, L.boots, T(0, -0.3, 0), { jitter: 0.04 }));
    rb.part('foot' + s, b().box(0.14 * k, 0.1, 0.27, L.boots, T(0, -0.0, 0.055), { jitter: 0.04 }).box(0.13 * k, 0.07, 0.1, mixc(L.boots, 0xffffff, 0.12), T(0, -0.015, 0.2)));
  }
  return rb.build();
}

