// The Tide Crown: the ring Marin holds on her head, the three pieces Kit finds, and the crown mended.
// One small vertex-coloured mesh each, about 0.62 m across at scale 1: a crown made for somebody larger.
import * as THREE from 'three';
import { Builder, T } from '../geo';
import { glowc } from '../models/flora';
import { toonMaterial } from '../toon';

export type CrownPiece = 'wreck' | 'storm' | 'pearl';
export const CROWN_PIECES: readonly CrownPiece[] = ['wreck', 'storm', 'pearl'];

const GOLD = 0xf2b63c, GOLD_DK = 0xb8772e, OLD = 0xc89a4a, OLD_DK = 0x7a5a48;
/** each piece's own colour: coral from the wreck, storm violet, sea pearl */
export const PIECE_COL: Readonly<Record<CrownPiece, [number, number]>> = { wreck: [0xff7a5c, 0xffc09a], storm: [0x8a6cff, 0xc8b8ff], pearl: [0x5fe0d8, 0xe6fffa] };
const R = 0.29;

/** A breaking wave cut from one plate: the crown's prong. Its foot is at the origin, it curls to +x. */
function wave(b: Builder, h: number, w: number, d: number, face: number | THREE.Color, edge: number | THREE.Color, m: THREE.Matrix4): void {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.bezierCurveTo(-w * 0.46, h * 0.45, -w * 0.3, h * 0.92, w * 0.22, h);
  s.bezierCurveTo(w * 0.62, h * 1.02, w * 0.74, h * 0.72, w * 0.5, h * 0.6);
  s.bezierCurveTo(w * 0.42, h * 0.76, w * 0.2, h * 0.74, w * 0.14, h * 0.56);
  s.bezierCurveTo(w * 0.1, h * 0.34, w * 0.3, h * 0.14, w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -d / 2);
  b.add(g, (_p, n) => (Math.abs(n.z) > 0.7 || n.y < -0.9 ? face : edge) as number, m, { jitter: 0.02 });
}

const at = (a: number, y: number, r = R): THREE.Matrix4 => T(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0);
const SLOT = (k: number): number => (k * Math.PI * 2) / 3;

function piece(b: Builder, p: CrownPiece, m: THREE.Matrix4): void {
  const [c, hi] = PIECE_COL[p];
  wave(b, 0.34, 0.3, 0.055, c, hi, m);
  b.octa(0.05, glowc(hi, 0.7), m.clone().multiply(T(-0.03, 0.09, 0.03, 0, 0, 0, 1, 1.35, 0.6)), { jitter: 0 });
}

export function crownGeometry(kind: 'old' | 'mended'): THREE.BufferGeometry {
  const b = new Builder(1313), old = kind === 'old', face = old ? OLD : GOLD, dk = old ? OLD_DK : GOLD_DK;
  // the band: a rolled hoop, with a rope of darker gold round its foot
  b.lathe([[R - 0.03, 0.0], [R + 0.03, -0.012], [R + 0.042, 0.03], [R + 0.022, 0.052], [R + 0.026, 0.1], [R - 0.006, 0.112], [R - 0.03, 0.1], [R - 0.03, 0.0]], 24, (p) => (p.y < 0.035 ? dk : face), undefined, { jitter: 0.01 });
  // three small crests between the three settings
  for (let k = 0; k < 3; k++) wave(b, old ? 0.25 : 0.2, 0.19, 0.045, face, dk, at(SLOT(k + 0.5), 0.09));
  CROWN_PIECES.forEach((p, k) => {
    const m = at(SLOT(k), 0.085);
    if (old) { // an empty setting: two broken claws
      b.box(0.05, 0.15, 0.045, face, m.clone().multiply(T(-0.1, 0.06, 0, 0, 0, 0.3)), { jitter: 0.02 });
      b.box(0.05, 0.09, 0.045, face, m.clone().multiply(T(0.09, 0.025, 0, 0, 0, -0.35)), { jitter: 0.02 });
    } else piece(b, p, m);
  });
  return b.build();
}

export function pieceGeometry(p: CrownPiece): THREE.BufferGeometry { const b = new Builder(77); piece(b, p, T(0, -0.17, 0)); return b.build(); }

let mat: THREE.Material | null = null;
const crownMat = (): THREE.Material => (mat ??= toonMaterial({ rim: 0.7, side: THREE.DoubleSide }));

/** The crown: `old` is the ring with three empty settings that Marin holds, `mended` has the three pieces back in it. */
export function makeCrown(kind: 'old' | 'mended'): THREE.Mesh { const m = new THREE.Mesh(crownGeometry(kind), crownMat()); m.name = 'tide-crown-' + kind; m.castShadow = true; return m; }
/** One piece of it, centred on its middle, 0.34 m tall. */
export function makeCrownPiece(p: CrownPiece): THREE.Mesh { const m = new THREE.Mesh(pieceGeometry(p), crownMat()); m.name = 'crown-piece-' + p; m.castShadow = true; return m; }
