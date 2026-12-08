// The remastered humanoid body (the anime cel look): one smooth skinned mesh on the same bones
// as ever, built from a look. Five builds (teen, child, slim, broad, elder) so people do not
// share one body; a clean head for the painted face (face.ts); hair sculpted as a cap and locks;
// costume as layers with trims, sashes, pouches, cuffs and hats.
// Everything is modelled in the rest pose in model space (+Z forward, the model's left is +X).

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import { pageTier } from '../tier';
import { charMaterial, faceUniforms, outlineMaterial, type FaceUniforms } from './charMaterial';
import { BakeJob, bakeLater } from './bake';
import { costumeAtlas, TILE, type CostumeSpec } from './costume';
import { FACE, browRest, faceAtlas, type FaceLook } from './face';
import type { FullLook } from './humanoid';
import { M, Sculpt, cr, lerp, mix, sstep, type Col, type Ring, type Skin, type SkinOut } from './sculpt';

export type BuildName = 'teen' | 'child' | 'slim' | 'broad' | 'elder';

export interface Build {
  hipH: number; legU: number; legL: number; neck: number; headR: number; headY: number;
  shW: number; shY: number; armU: number; armL: number; hipW: number;
  /** half width, depth to the front, depth to the back */
  chest: [number, number, number]; waist: [number, number]; hips: [number, number];
  /** radii at shoulder, elbow, wrist; at thigh, knee, ankle */
  arm: [number, number, number]; leg: [number, number, number];
  neckR: number; hand: number; foot: number;
}

// hipH = 0.04 + legU + legL + 0.07 (the ankle's height): the feet stand on the ground
export const BUILDS: Record<BuildName, Build> = {
  teen: { hipH: 0.74, legU: 0.33, legL: 0.3, neck: 0.4, headR: 0.228, headY: 0.205, shW: 0.205, shY: 0.3, armU: 0.22, armL: 0.2, hipW: 0.094, chest: [0.172, 0.118, 0.108], waist: [0.145, 0.102], hips: [0.168, 0.118], arm: [0.058, 0.05, 0.043], leg: [0.09, 0.068, 0.056], neckR: 0.05, hand: 1.08, foot: 1.12 },
  child: { hipH: 0.66, legU: 0.29, legL: 0.26, neck: 0.36, headR: 0.262, headY: 0.232, shW: 0.185, shY: 0.26, armU: 0.19, armL: 0.17, hipW: 0.088, chest: [0.158, 0.122, 0.112], waist: [0.148, 0.116], hips: [0.162, 0.124], arm: [0.054, 0.047, 0.042], leg: [0.08, 0.063, 0.053], neckR: 0.05, hand: 1.06, foot: 1.02 },
  slim: { hipH: 0.8, legU: 0.36, legL: 0.33, neck: 0.4, headR: 0.212, headY: 0.19, shW: 0.19, shY: 0.3, armU: 0.23, armL: 0.21, hipW: 0.086, chest: [0.155, 0.106, 0.096], waist: [0.118, 0.088], hips: [0.152, 0.106], arm: [0.049, 0.041, 0.035], leg: [0.075, 0.054, 0.043], neckR: 0.045, hand: 0.94, foot: 0.94 },
  broad: { hipH: 0.72, legU: 0.32, legL: 0.29, neck: 0.42, headR: 0.222, headY: 0.195, shW: 0.275, shY: 0.32, armU: 0.23, armL: 0.21, hipW: 0.118, chest: [0.248, 0.165, 0.148], waist: [0.21, 0.155], hips: [0.212, 0.15], arm: [0.084, 0.07, 0.058], leg: [0.108, 0.08, 0.064], neckR: 0.068, hand: 1.26, foot: 1.2 },
  elder: { hipH: 0.64, legU: 0.28, legL: 0.25, neck: 0.37, headR: 0.25, headY: 0.222, shW: 0.198, shY: 0.27, armU: 0.2, armL: 0.18, hipW: 0.098, chest: [0.182, 0.138, 0.124], waist: [0.18, 0.148], hips: [0.196, 0.15], arm: [0.057, 0.05, 0.043], leg: [0.084, 0.064, 0.052], neckR: 0.052, hand: 1, foot: 1 },
};

export interface Body { rig: Rig; face: FaceUniforms; build: Build; /** the head's centre and radius in the head bone's space */ headY: number; headR: number }

const PHONE_Q = 0.58;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/** a loft's rings kept so details can be laid on its surface */
class Prof {
  private ys: number[]; private rx: number[]; private rz: number[]; private rb: number[]; private cx: number[]; private cz: number[];
  constructor(readonly rings: Ring[]) {
    this.ys = rings.map((r) => r.y); this.rx = rings.map((r) => r.rx); this.rz = rings.map((r) => r.rz ?? r.rx); this.rb = rings.map((r) => r.rb ?? r.rz ?? r.rx);
    this.cx = rings.map((r) => r.cx ?? 0); this.cz = rings.map((r) => r.cz ?? 0);
  }
  private v(y: number): number {
    const down = this.ys[0] > this.ys[this.ys.length - 1];
    let a = 0, b = 1;
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if ((cr(this.ys, m) > y) === down) a = m; else b = m; }
    return (a + b) / 2;
  }
  /** the surface point at height y and angle th (0 front, a quarter turn = the model's left), pushed out by off */
  pt(y: number, th: number, off = 0, out = new THREE.Vector3()): THREE.Vector3 {
    const v = this.v(y), s = Math.sin(th), c = Math.cos(th);
    return out.set(cr(this.cx, v) + s * (cr(this.rx, v) + off), y, cr(this.cz, v) + c * ((c >= 0 ? cr(this.rz, v) : cr(this.rb, v)) + off));
  }
  /** the half width at y */
  w(y: number): number { return cr(this.rx, this.v(y)); }
  /** the ring at y, grown by off: what wraps the body there */
  ring(y: number, off = 0, at = y): Ring { const v = this.v(y); return { y: at, rx: cr(this.rx, v) + off, rz: cr(this.rz, v) + off, rb: cr(this.rb, v) + off, cx: cr(this.cx, v), cz: cr(this.cz, v) }; }
}

export function buildBody(L: FullLook): Body {
  const b0 = BUILDS[L.build], k = 1 + (L.bulk - 1) * 0.55, kb = 1 + (L.belly ?? 0);
  // this body's own measure of the build
  const b: Build = { ...b0, shW: b0.shW * (1 + (k - 1) * 0.8), hipW: b0.hipW * (1 + (k - 1) * 0.6), chest: [b0.chest[0] * k, b0.chest[1] * k, b0.chest[2] * k], waist: [b0.waist[0] * k * kb, b0.waist[1] * k * kb], hips: [b0.hips[0] * k * (1 + (kb - 1) * 0.6), b0.hips[1] * k * (1 + (kb - 1) * 0.6)], arm: [b0.arm[0] * k, b0.arm[1] * k, b0.arm[2] * k], leg: [b0.leg[0] * k, b0.leg[1] * k, b0.leg[2] * k], neckR: b0.neckR * k, hand: b0.hand * (1 + (k - 1) * 0.5), foot: b0.foot * (1 + (k - 1) * 0.5) };
  const R = b.headR;
  const rb = new RigBuilder();
  rb.bone('root', null, 0, 0, 0)
    .bone('body', 'root', 0, b.hipH, 0)
    .bone('hips', 'body', 0, 0, 0)
    .bone('spine', 'hips', 0, 0.08, 0)
    .bone('head', 'spine', 0, b.neck, 0)
    .bone('eyes', 'head', 0, b.headY, R * 0.9)
    .bone('armL', 'spine', b.shW, b.shY, 0).bone('foreL', 'armL', 0, -b.armU, 0).bone('handL', 'foreL', 0, -b.armL, 0)
    .bone('armR', 'spine', -b.shW, b.shY, 0).bone('foreR', 'armR', 0, -b.armU, 0).bone('handR', 'foreR', 0, -b.armL, 0)
    .bone('legL', 'hips', b.hipW, -0.04, 0).bone('shinL', 'legL', 0, -b.legU, 0).bone('footL', 'shinL', 0, -b.legL, 0)
    .bone('legR', 'hips', -b.hipW, -0.04, 0).bone('shinR', 'legR', 0, -b.legU, 0).bone('footR', 'shinR', 0, -b.legL, 0)
    .bone('tail', 'spine', 0, b.shY + 0.06, -(b.chest[2] + 0.015));
  // cloth that hangs free has a bone of its own at its root, under the part it is tied to: the two tails of a sash at
  // its knot, a bandana's tails at theirs, the two back panels of a coat at the hips, long hair at the nape. Each
  // rests at zero; x swings it fore and aft, z across (as `tail` does). Only the bones a costume has are made.
  const hasKnot = L.hat === 'bandana', hasCoat = L.coat != null && L.robe == null, hasFall = L.hairStyle === 'long';
  const sashAt = new THREE.Vector3(Math.sin(0.95) * (b.hips[0] + 0.03), 0.08, Math.cos(0.95) * (b.hips[1] + 0.035));
  if (L.sash != null) rb.bone('sashL', 'hips', sashAt.x + 0.01, sashAt.y, sashAt.z).bone('sashR', 'hips', sashAt.x - 0.01, sashAt.y, sashAt.z);
  if (hasKnot) rb.bone('knot', 'head', R * 0.1, b.headY + R * 0.3, -R * 1.12);
  if (hasCoat) rb.bone('coatL', 'hips', b.hips[0] * 0.6, -0.04, -b.hips[1]).bone('coatR', 'hips', -b.hips[0] * 0.6, -0.04, -b.hips[1]);
  if (hasFall) rb.bone('hairTail', 'spine', 0, b.shY + 0.05, -(b.chest[2] + 0.03));
  const B = (n: string): number => rb.boneIndex(n);
  const yHip = b.hipH, ySp = yHip + 0.08, ySh = ySp + b.shY, yNk = ySp + b.neck, yHd = yNk + b.headY;
  const yEl = ySh - b.armU, yWr = yEl - b.armL, yHj = yHip - 0.04, yKn = yHj - b.legU, yAn = yKn - b.legL;

  const face: FaceLook = L.face;
  const atlas = faceAtlas(face, pageTier().name === 'phone' ? 256 : 512);
  // the costume's paint: a print for the cloth, a band for hems, the hat's weave, an emblem for the chest
  const hx = (c: THREE.Color): number => c.getHex();
  const cloth = L.skirt ?? L.robe ?? L.shirt;
  const paint: CostumeSpec = {
    print: L.print ?? null, printA: hx(mix(L.trim, 0xffffff, 0.12)), printB: hx(mix(L.trim, 0xe8402a, 0.6)),
    band: L.band ?? 'blossom', bandBg: hx(L.skirt != null || L.robe != null ? mix(cloth, 0x1a1030, 0.32) : mix(cloth, L.trim, 0.1)), bandA: L.trim, bandB: L.skirt != null || L.robe != null ? 0x5a9a4a : hx(mix(L.trim, 0xe8402a, 0.5)),
    weaveA: L.hatColor, weaveB: hx(mix(L.hatColor, 0x7a4a14, 0.5)),
    emblem: L.emblem ?? null, emblemCol: L.trim,
  };
  const cost = costumeAtlas(paint, pageTier().name === 'phone' ? 256 : 512);

  const make = (q: number, fine: boolean, ink = false): THREE.BufferGeometry => {
    const S = new Sculpt(q);
    const skin = L.skin, skinD = mix(skin, 0x8a3a2a, 0.2), shirt = L.shirt, shirtD = mix(shirt, 0x2a2440, 0.22), pants = L.pants, pantsD = mix(pants, 0x1a1830, 0.25);
    const trim = L.trim, boots = L.boots, hair = L.hair, hairD = mix(hair, 0x2a1830, 0.3), hairL = mix(hair, 0xffffff, 0.18);
    // ---- skin weights
    const torsoSkin: Skin = (p, o) => { o.a = B('spine'); o.b = B('hips'); o.w = sstep(ySp - 0.05, ySp + 0.07, p.y); };
    const neckSkin: Skin = (p, o) => { o.a = B('head'); o.b = B('spine'); o.w = sstep(yNk - 0.045, yNk + 0.015, p.y); };
    const armSkin = (s: number): Skin => { const arm = B(s > 0 ? 'armL' : 'armR'), fore = B(s > 0 ? 'foreL' : 'foreR'), sp = B('spine'); return (p, o) => {
      if (p.y > yEl + 0.06) { o.a = arm; o.b = sp; o.w = sstep(-0.035, 0.06, ySh + 0.025 - p.y + Math.max(0, s * p.x - b.shW) * 0.9); }
      else { o.a = arm; o.b = fore; o.w = sstep(yEl - 0.04, yEl + 0.04, p.y); }
    }; };
    const legSkin = (s: number): Skin => { const leg = B(s > 0 ? 'legL' : 'legR'), shin = B(s > 0 ? 'shinL' : 'shinR'), hp = B('hips'); return (p, o) => {
      if (p.y > yKn + 0.07) { o.a = leg; o.b = hp; o.w = sstep(yHj + 0.045, yHj - 0.06, p.y); }
      else { o.a = leg; o.b = shin; o.w = sstep(yKn - 0.045, yKn + 0.045, p.y); }
    }; };
    /** cloth hung from the hips that the legs push about (skirts, coat tails, robes) */
    const hangSkin = (top: number, hem: number, amt = 0.72): Skin => (p, o) => {
      const leg = sstep(top, hem, top + (top - p.y) * 1.0) * amt * Math.min(1, Math.abs(p.x) / 0.07);
      if (p.y > ySp - 0.02) { o.a = B('spine'); o.b = B('hips'); o.w = sstep(ySp - 0.05, ySp + 0.07, p.y); }
      else { o.a = B('hips'); o.b = B(p.x > 0 ? 'legL' : 'legR'); o.w = 1 - leg; }
    };
    const HEAD = B('head'), SPINE = B('spine'), HIPS = B('hips');
    /** a tilt about the head's middle */
    const tilt = (rx: number): THREE.Matrix4 => M(0, yHd, 0, rx).multiply(M(0, -yHd, 0));
    const facePlane = (p: THREE.Vector3, out: THREE.Vector4): void => { out.x = p.x / R; out.y = (p.y - yHd) / R; out.z = sstep(0.02, 0.32, p.z / R); };
    /** hair: the height on the head, for the shine band */
    const hairPlane = (p: THREE.Vector3, out: THREE.Vector4): void => { out.x = p.x / R; out.y = (p.y - yHd) / R; };

    // ---- torso: one loft from the neck's base to the crotch, chest on the spine, the rest on the hips
    const [cw, cf, cb] = b.chest, [ww, wd] = b.waist, [hw, hd] = b.hips;
    const robe = L.robe != null, coat = L.coat != null;
    const torso = new Prof([
      { y: ySh + 0.075, rx: b.neckR * 1.15 },
      { y: ySh + 0.04, rx: cw * 0.8, rz: cf * 0.7, rb: cb * 0.8 },
      { y: ySh - 0.045, rx: cw, rz: cf * 0.98, rb: cb },
      { y: ySh - 0.14, rx: cw * 0.985, rz: cf * 1.06, rb: cb * 0.98 },
      { y: ySp + 0.03, rx: ww, rz: wd * (1 + (kb - 1) * 0.5), rb: wd * 0.94 },
      { y: yHip - 0.02, rx: hw, rz: hd, rb: hd * 1.03 },
      { y: yHip - 0.115, rx: hw * 0.86, rz: hd * 0.88 },
      { y: yHip - 0.155, rx: hw * 0.3, rz: hd * 0.4 },
    ]);
    const beltY = yHip + 0.055;
    const topCol = L.top === 'bare' ? skin : shirt;
    const printOn = L.print != null && L.top !== 'bare', emblemOn = L.emblem != null && L.top !== 'bare';
    S.loft(torso.rings, S.n(16, 8), { rows: S.n(13, 7), facet: true, skin: torsoSkin,
      tex: (p, u, _v, out, q) => {
        if (q.y > ySh + 0.045 || q.y < beltY + 0.01) return;
        if (emblemOn) { if (q.z > 0) out.set(0.5 + ((u < 0.5 ? u : u - 1) * TAU) / 1.3, (p.y - (ySh - 0.2)) / 0.22, TILE.emblem); }
        else if (printOn) out.set(u * 6, (ySh - p.y) / 0.16, TILE.print);
      },
      col: (p) => (p.y > ySh + 0.055 ? skin : p.y > beltY - 0.01 ? (p.y < ySp + 0.06 ? mix(topCol, shirtD, L.top === 'bare' ? 0 : 0.5) : topCol) : pants) });
    // neck
    S.loft([{ y: yNk + 0.06, rx: b.neckR * 0.96 }, { y: yNk - 0.02, rx: b.neckR }, { y: ySh + 0.05, rx: b.neckR * 1.12 }], S.n(10, 6), { rows: 3, skin: neckSkin, col: (p) => (p.y < yNk - 0.01 ? skinD : skin) });
    // collar and neckline: skin shows inside a trimmed opening
    if (L.top !== 'bare' && fine && L.scarf == null && !robe) {
      const sq = L.top === 'blouse', nw = sq ? 0.4 : 0.3, depth = sq ? 0.085 : L.top === 'tunic' ? 0.13 : 0.1, yT = ySh + 0.052;
      // the bib of skin
      S.grid(3, 4, (u, v, out) => { torso.pt(yT - v * depth, (u - 0.5) * nw * 2 * (sq ? 1 : 1 - v * 0.95), 0.004, out); }, { col: skin, skin: SPINE });
      // its trim
      const e = (y: number, th: number): THREE.Vector3 => torso.pt(y, th, 0.007);
      const edge = sq ? [e(yT + 0.014, -nw), e(yT - depth, -nw), e(yT - depth, 0), e(yT - depth, nw), e(yT + 0.014, nw)] : [e(yT + 0.014, -nw), e(yT - depth * 0.55, -nw * 0.42), e(yT - depth, 0), e(yT - depth * 0.55, nw * 0.42), e(yT + 0.014, nw)];
      S.tube(edge, () => 0.0085, 5, S.n(12, 6), { col: trim, skin: SPINE });
      // a band round the back of the neck
      S.torus([b.neckR * 1.22, b.neckR * 1.2], [0.012, 0.012], S.n(10, 6), 4, { col: sq ? trim : shirt, skin: SPINE, m: M(0, ySh + 0.062, -0.004, 0.12) });
    }

    // ---- arms: one loft each from the shoulder cap to the wrist
    const [a0, a1, a2] = b.arm;
    const sleeves = L.sleeves, longSl = sleeves === 'long';
    for (const s of [1, -1]) {
      const cx = s * b.shW, sk = armSkin(s);
      const sleeveEnd = sleeves === 'none' ? 9 : longSl ? yWr + 0.03 : sleeves === 'rolled' ? yEl + 0.045 : ySh - b.armU * 0.5;
      const slCol = coat ? L.coat! : robe ? L.robe! : shirt;
      // shoulder cap, upper arm, the point of the elbow, a forearm that swells and tapers to the wrist
      const big = L.build === 'broad';
      S.loft([
        { y: ySh + a0 * 0.95, rx: 0.006, cx: cx - s * 0.012 }, { y: ySh + a0 * 0.5, rx: a0 * 0.92, cx }, { y: ySh - 0.03, rx: a0 * 1.06, cx },
        { y: ySh - b.armU * 0.5, rx: lerp(a0, a1, 0.4) * (big ? 1.14 : 1.04), cx, cz: 0.004 },
        { y: yEl + 0.032, rx: a1 * 0.97, cx }, { y: yEl, rx: a1 * 1.05, cx, cz: -0.007 }, { y: yEl - 0.032, rx: a1 * 1.02, cx },
        { y: yEl - b.armL * 0.4, rx: a1 * (big ? 1.17 : 1.08), cx, cz: 0.003 }, { y: yWr + 0.03, rx: a2 * 0.94, cx }, { y: yWr - 0.004, rx: a2 * 0.78, cx },
      ], S.n(10, 6), { rows: S.n(13, 7), facet: true, skin: sk, col: (p) => (p.y > sleeveEnd ? (p.y < sleeveEnd + 0.03 && longSl ? mix(slCol, 0x000000, 0.15) : slCol) : skin) });
      const slTex = printOn && !coat && !robe ? (p: THREE.Vector3, u: number, _v: number, out: THREE.Vector3): void => { out.set(u * 3, (ySh - p.y) / 0.16, TILE.print); } : undefined;
      if (sleeves === 'short' || sleeves === 'rolled') {
        // the sleeve stands a little off the arm and ends in a hem (a trim band, or the roll of a rolled sleeve)
        const y1 = sleeveEnd, roll = sleeves === 'rolled', r1 = lerp(a0, a1, roll ? 0.9 : 0.5) * (roll ? 1.14 : 1.3);
        S.loft([{ y: ySh + a0 * 1.06, rx: 0.006, cx: cx - s * 0.012 }, { y: ySh + a0 * 0.62, rx: a0 * 1.0, cx: cx - s * 0.006 }, { y: ySh - 0.01, rx: a0 * (roll ? 1.16 : 1.26), cx }, { y: y1 + 0.02, rx: r1, cx }, { y: y1, rx: r1 * 1.02, cx }, { y: y1 + 0.006, rx: r1 * 0.8, cx }], S.n(10, 6), { rows: S.n(6, 4), skin: sk, col: slCol, tex: slTex });
        if (!roll && L.band != null && !coat && !robe) S.loft([{ y: y1 + 0.052, rx: r1 * 1.035 + 0.004, cx }, { y: y1 + 0.012, rx: r1 * 1.02 + 0.004, cx }], S.n(10, 6), { rows: 1, exact: true, skin: sk, col: slCol, tex: (_p, u, v, out) => { out.set(u * 5, 1 - v, TILE.band); } });
        S.torus(r1, roll ? [0.015, 0.022] : [0.008, 0.015], S.n(10, 6), 4, { col: roll ? mix(slCol, 0x000000, 0.14) : trim, skin: sk, m: M(cx, y1 + (roll ? 0.02 : 0.014), 0) });
      } else if (sleeves === 'puff') {
        const y1 = ySh - b.armU * 0.62;
        S.loft([{ y: ySh + a0 * 1.3, rx: 0.006, cx: cx - s * 0.015 }, { y: ySh + a0 * 1.0, rx: a0 * 1.1, cx: cx - s * 0.008 }, { y: ySh + 0.005, rx: a0 * 1.85, cx: cx + s * 0.012 }, { y: y1 + 0.05, rx: a0 * 1.8, cx: cx + s * 0.01 }, { y: y1 + 0.012, rx: a0 * 1.2, cx }], S.n(10, 6), { rows: S.n(6, 4), skin: sk, col: shirt, tex: slTex, wave: (u, v) => 1 + 0.035 * Math.sin(u * TAU * 5) * Math.sin(v * Math.PI) });
        S.torus(a0 * 1.2, [0.014, 0.02], S.n(10, 6), 4, { col: trim, skin: sk, m: M(cx, y1 + 0.005, 0) });
      } else if (longSl && fine) {
        S.torus(a2 * 1.25, [0.012, 0.022], S.n(8, 6), 4, { col: trim, skin: B(s > 0 ? 'foreL' : 'foreR'), m: M(cx, yWr + 0.035, 0) });
      }
      if (L.bracelets != null) S.torus(a2 * 1.22, [0.013, 0.02], S.n(9, 6), 4, { col: (_p, _u, v) => (Math.abs(v - 0.25) < 0.14 ? mix(L.bracelets!, 0xffffff, 0.35) : L.bracelets!), skin: B(s > 0 ? 'foreL' : 'foreR'), m: M(cx, yWr + 0.04, 0) });
      // ---- the hand, a mitten: the back of the hand runs down from the wrist, turns at the knuckles and curls in
      // under the grip (which runs along +Z through the palm); the thumb stands apart in front
      const hb = B(s > 0 ? 'handL' : 'handR'), hs = b.hand * 1.12, hm = M(cx, yWr, 0);
      const tip = (t: number, n: number): number => (t > 1 - 0.5 / n ? 0.08 : t > 1 - 1.5 / n ? 0.82 : 1);
      if (q > 0.7 && fine) {
        // a hand with fingers: the back of the hand and the heel of the palm, four fingers from a knuckle line (the
        // middle one longest), each bent at its two joints and curled a little toward the palm, and the thumb apart
        S.ball([s * 0.003 * hs, -0.04 * hs, -0.002 * hs], [0.019 * hs, 0.045 * hs, 0.042 * hs], 9, 7, { col: (pp) => (pp.y < -0.07 * hs ? mix(skin, skinD, 0.5) : skin), skin: hb, m: hm, shape: (d, pp) => { if (d.x * s < 0) pp.x *= 0.72; if (d.y > 0.2) { pp.x *= 0.82; pp.z *= 0.7; } } });
        const fz = [0.03, 0.0105, -0.0095, -0.028], fl = [0.05, 0.056, 0.052, 0.041], fr = [0.0108, 0.0112, 0.0106, 0.0094];
        for (let f = 0; f < 4; f++) {
          const z = fz[f] * hs, len = fl[f] * hs, y0 = (-0.071 - (f === 0 || f === 3 ? -0.003 : 0)) * hs, curl = 0.9 + 0.1 * f;
          S.tube([V(s * 0.006 * hs, y0 + 0.012 * hs, z), V(s * 0.0075 * hs, y0 - len * 0.34, z * 1.03), V(s * 0.001 * hs, y0 - len * 0.7, z * 1.03), V(-s * 0.012 * hs * curl, y0 - len * 0.96, z)],
            (t) => fr[f] * hs * (1 - 0.2 * t) * (1 + 0.09 * Math.exp(-(((t - 0.36) / 0.07) ** 2)) + 0.07 * Math.exp(-(((t - 0.7) / 0.07) ** 2))) * tip(t, 6),
            5, 6, { col: (_p, _u, v) => (v > 0.8 ? mix(skin, skinD, 0.45) : skin), skin: hb, m: hm });
        }
        S.tube([V(s * 0.002 * hs, -0.02 * hs, 0.026 * hs), V(-s * 0.004 * hs, -0.043 * hs, 0.05 * hs), V(-s * 0.014 * hs, -0.064 * hs, 0.054 * hs), V(-s * 0.023 * hs, -0.08 * hs, 0.044 * hs)], (t) => hs * 0.0148 * (1 - t * 0.22) * (1 + 0.1 * Math.exp(-(((t - 0.5) / 0.08) ** 2))) * tip(t, 6), 6, 6, { col: (_p, _u, v) => (v > 0.8 ? mix(skin, skinD, 0.45) : skin), skin: hb, m: hm });
      } else if (ink) {
        // the ink line's hand: the palm and one slab where the four fingers lie, so the line runs round the hand and not through it
        S.ball([s * 0.003 * hs, -0.04 * hs, -0.002 * hs], [0.019 * hs, 0.045 * hs, 0.042 * hs], 7, 5, { col: skin, skin: hb, m: hm });
        S.tube([V(s * 0.006 * hs, -0.06 * hs, 0), V(s * 0.0075 * hs, -0.09 * hs, 0), V(s * 0.001 * hs, -0.11 * hs, 0), V(-s * 0.012 * hs, -0.124 * hs, 0)], (t) => [0.039 * hs * tip(t, 5), 0.0105 * hs * tip(t, 5)], 6, 5, { col: skin, skin: hb, m: hm, side: V(0, 0, 1) });
        S.tube([V(s * 0.002 * hs, -0.02 * hs, 0.026 * hs), V(-s * 0.004 * hs, -0.043 * hs, 0.05 * hs), V(-s * 0.014 * hs, -0.064 * hs, 0.054 * hs), V(-s * 0.023 * hs, -0.08 * hs, 0.044 * hs)], (t) => hs * 0.0148 * (1 - t * 0.22) * tip(t, 4), 5, 4, { col: skin, skin: hb, m: hm });
      } else {
        const hr = S.n(8, 5);
      S.tube([V(s * 0.003, 0.006, 0), V(s * 0.017 * hs, -0.034 * hs, 0), V(s * 0.021 * hs, -0.07 * hs, 0), V(s * 0.006 * hs, -0.099 * hs, 0), V(-s * 0.015 * hs, -0.088 * hs, 0)],
        (t) => { const w = hs * (t < 0.15 ? lerp(0.021, 0.034, t / 0.15) : t < 0.62 ? lerp(0.034, 0.041, (t - 0.15) / 0.47) : lerp(0.041, 0.03, (t - 0.62) / 0.38)) * tip(t, hr); return [w, hs * (t < 0.62 ? 0.0175 : lerp(0.0175, 0.014, (t - 0.62) / 0.38)) * tip(t, hr)]; },
        S.n(8, 5), hr, { col: (_p, _u, v) => (v > 0.7 ? skinD : skin), skin: hb, m: hm, side: V(0, 0, 1) });
      S.tube([V(s * 0.006, -0.02 * hs, 0.024 * hs), V(-s * 0.001, -0.046 * hs, 0.045 * hs), V(-s * 0.012 * hs, -0.066 * hs, 0.047 * hs), V(-s * 0.02 * hs, -0.078 * hs, 0.036 * hs)], (t) => hs * 0.0145 * (1 - t * 0.25) * tip(t, S.n(5, 4)), S.n(6, 4), S.n(5, 4), { col: skin, skin: hb, m: hm });
      }
    }

    // ---- legs
    const [l0, l1, l2] = b.leg;
    const legsKind = L.legs, bootTop = yAn + (L.bootH ?? 0.13);
    const hemY = legsKind === 'shorts' ? yKn + 0.035 : legsKind === 'bare' ? yHj - 0.05 : yAn + 0.02;
    for (const s of [1, -1]) {
      const cx = s * b.hipW, sk = legSkin(s), shin = B(s > 0 ? 'shinL' : 'shinR'), foot = B(s > 0 ? 'footL' : 'footR');
      S.loft([
        { y: yHj + 0.05, rx: l0 * 0.84, cx }, { y: yHj - 0.04, rx: l0 * 1.04, cx }, { y: yKn + b.legU * 0.45, rx: lerp(l0, l1, 0.45), cx, cz: 0.004 },
        { y: yKn + 0.036, rx: l1 * 0.99, cx }, { y: yKn, rx: l1 * 1.06, cx, cz: 0.008 }, { y: yKn - 0.036, rx: l1 * 0.97, cx },
        { y: yKn - b.legL * 0.38, rx: l1 * 1.1, cx, cz: -0.01 }, { y: yAn + 0.05, rx: l2 * 0.92, cx }, { y: yAn - 0.01, rx: l2 * 0.86, cx },
      ], S.n(10, 6), { rows: S.n(12, 6), facet: true, skin: sk, col: (p) => (p.y > hemY ? pants : skin) });
      if (legsKind === 'shorts') {
        // the leg of the shorts hangs off the thigh, to a stitched hem
        const r1 = l1 * 1.5;
        S.loft([{ y: yHj + 0.03, rx: l0 * 1.02, cx }, { y: yHj - 0.06, rx: l0 * 1.2, cx: cx + s * 0.004 }, { y: hemY + 0.03, rx: r1, cx: cx + s * 0.006 }, { y: hemY, rx: r1 * 1.01, cx: cx + s * 0.006 }, { y: hemY + 0.008, rx: r1 * 0.78, cx: cx + s * 0.006 }], S.n(10, 6), { rows: S.n(6, 4), facet: true, skin: sk, col: (p) => (p.y < hemY + 0.026 ? mix(pants, 0xffffff, 0.16) : p.y < hemY + 0.04 ? pantsD : pants) });
        if (q > 0.7) S.loft([{ y: hemY + 0.05, rx: r1 * 1.0, cx: cx + s * 0.006 }, { y: hemY + 0.046, rx: r1 * 1.075, cx: cx + s * 0.006 }, { y: hemY + 0.004, rx: r1 * 1.085, cx: cx + s * 0.006 }, { y: hemY - 0.002, rx: r1 * 1.0, cx: cx + s * 0.006 }], S.n(10, 6), { rows: 3, exact: true, skin: sk, col: mix(pants, 0xffffff, 0.2) });
      }
      if (L.barefoot) {
        S.ball([cx, yAn - 0.04, 0.05 * b.foot], [0.046 * b.foot, 0.034, 0.105 * b.foot], S.n(8, 5), S.n(5, 3), { col: (p) => (p.y < yAn - 0.055 ? skinD : skin), skin: foot, shape: (d, p) => { if (d.z > 0) p.x *= 1.15; p.y = Math.max(p.y, -0.03); } });
        continue;
      }
      // the sole: a slab a finger wider than the boot all round (the welt), and a heel under the back of it
      S.ball([cx, 0.017, 0.047 * b.foot], [0.076 * b.foot, 0.017, 0.142 * b.foot], S.n(12, 5), S.n(4, 3), { skin: foot, col: mix(L.boots, 0x1a1020, 0.55), shape: (_d, p) => { p.y = Math.max(-0.0165, Math.min(0.012, p.y * 2.2)); } });
      if (q > 0.7) S.rbox([cx, 0.012, -0.05 * b.foot], [0.058 * b.foot, 0.012, 0.045 * b.foot], 3, 5, 3, { skin: foot, col: mix(L.boots, 0x1a1020, 0.65) });
      // the boot: a shaft on the shin with a turned cuff, the foot on its own bone
      const br = l2 * 1.5, fs = b.foot, bootD = mix(boots, 0x1a1020, 0.35), bootL = mix(boots, 0xf0c090, 0.3);
      S.loft([{ y: bootTop + 0.004, rx: br * 0.86, cx }, { y: bootTop, rx: br * 1.16, cx }, { y: bootTop - 0.035, rx: br * 1.14, cx }, { y: bootTop - 0.04, rx: br * 1.0, cx }, { y: yAn + 0.02, rx: br * 0.98, cx }, { y: yAn - 0.03, rx: br * 1.0, cx, cz: 0.01 }], S.n(10, 6), { rows: S.n(6, 4), facet: true, skin: shin, col: (p) => (p.y > bootTop - 0.038 ? bootL : boots) });
      if (q > 0.7) S.torus(br * 1.17, [0.011, 0.014], S.n(10, 6), 4, { col: mix(bootL, 0xffffff, 0.12), skin: shin, m: M(cx, bootTop - 0.002, 0) });
      S.ball([cx, 0.058, 0.045 * fs], [0.068 * fs, 0.06, 0.132 * fs], S.n(12, 6), S.n(7, 4), { facet: true, skin: foot, col: (p) => (p.z > 0.108 * fs && p.y < 0.075 ? bootL : boots), shape: (d, p) => { p.y = Math.max(p.y, -0.05); if (d.z > 0.2) { p.x *= 1.08; p.y *= d.y > 0 ? 0.86 : 1; } if (d.z < -0.3) p.x *= 0.86; } });
    }

    // ---- belt, sash, pouch
    const waistAt = (y: number, th: number, off = 0): THREE.Vector3 => torso.pt(y, th, off);
    if (L.sash != null) {
      const sash = L.sash, sashD = mix(sash, 0x8a3a1a, 0.3);
      S.loft([torso.ring(beltY + 0.066, 0.004), torso.ring(beltY + 0.05, 0.017), torso.ring(beltY + 0.005, 0.02), torso.ring(beltY - 0.016, 0.008)], S.n(16, 8), { rows: S.n(4, 3), facet: true, skin: HIPS, col: (p) => (p.y < beltY + 0.012 ? sashD : sash) });
      // the knot at the left hip and its two tails
      const kp = waistAt(beltY + 0.025, 0.95, 0.04);
      S.ball([kp.x, kp.y, kp.z], [0.04, 0.034, 0.04], S.n(8, 5), S.n(5, 3), { col: sash, skin: HIPS });
      for (const [dx, len, w, bone] of [[0.02, 0.3, 0.036, 'sashL'], [-0.03, 0.24, 0.03, 'sashR']] as const) {
        const tb = B(bone);
        S.tube([V(kp.x, kp.y, kp.z), V(kp.x + dx + 0.03, kp.y - len * 0.45, kp.z + 0.03), V(kp.x + dx * 1.6 + 0.03, kp.y - len, kp.z + 0.03)], (t) => [w * (0.55 + 0.6 * t) * (t > 0.92 ? 0.55 : 1), 0.008], 6, S.n(5, 3), { col: (_p, _u, v) => (v > 0.8 ? sashD : sash), skin: (pp, o) => { o.a = tb; o.b = HIPS; o.w = sstep(kp.y + 0.005, kp.y - 0.06, pp.y); }, side: V(0.9, 0, -0.4) });
      }
    } else if (!robe) {
      S.loft([torso.ring(beltY + 0.032, 0.002), torso.ring(beltY + 0.03, 0.011), torso.ring(beltY - 0.012, 0.011), torso.ring(beltY - 0.014, 0.002)], S.n(16, 8), { exact: true, skin: HIPS, col: L.belt ?? trim });
      if (fine) { const bp = waistAt(beltY + 0.008, 0, 0.013); S.rbox([bp.x, bp.y, bp.z], [0.036, 0.031, 0.009], 4, 6, 4, { col: mix(L.buckle ?? 0xd9a03a, 0xffffff, 0.2), skin: HIPS }); if (q > 0.7) S.rbox([bp.x, bp.y, bp.z + 0.006], [0.02, 0.016, 0.006], 4, 5, 3, { col: mix(L.belt ?? trim, 0x000000, 0.25), skin: HIPS }); }
    }
    if (L.pouch) {
      const pp = waistAt(beltY - 0.05, -0.75, L.skirt != null ? 0.07 : 0.032), pc = L.pouchCol ?? 0x8a5a36;
      const pm = M(pp.x, pp.y, pp.z, 0, -0.75, 0), pcD = mix(pc, 0x000000, 0.25);
      S.rbox([0, 0, 0], [0.056, 0.054, 0.032], 3.2, S.n(8, 5), S.n(6, 4), { col: pc, skin: HIPS, m: pm });
      S.rbox([0, 0.022, 0.004], [0.06, 0.036, 0.033], 3, S.n(8, 5), S.n(5, 3), { col: pcD, skin: HIPS, m: pm });
      if (fine) S.ball([0, 0.0, 0.036], [0.011, 0.011, 0.006], 5, 3, { col: 0xe8c060, skin: HIPS, m: pm });
    }

    // ---- skirt, robe, coat
    if (L.skirt != null) {
      const sk = L.skirt, skD = mix(sk, 0x1a1030, 0.5), hem = yKn - (L.skirtLen ?? 0.06), flare = L.skirtFlare ?? 1.75, top = beltY + 0.0;
      const hs = hangSkin(yHip - 0.02, hem);
      const rings: Ring[] = [torso.ring(top + 0.01, 0.008), { y: yHip - 0.08, rx: hw * 1.22, rz: hd * 1.3, rb: hd * 1.34 }, { y: lerp(yHip, hem, 0.6), rx: hw * lerp(1.2, flare, 0.72), rz: hd * lerp(1.3, flare * 1.08, 0.72) }, { y: hem, rx: hw * flare, rz: hd * flare * 1.08 }];
      // pleats: every other point of the round stands in, more toward the hem
      const pleat = (u: number, v: number): number => 1 + 0.065 * v * Math.cos(u * TAU * 12);
      S.loft(rings, S.n(12, 8) * 2, { rows: S.n(6, 4), skin: hs, wave: pleat, col: (_p, u, v) => mix(sk, skD, 0.85 * sstep(0.05, 0.6, v) * (0.5 - 0.5 * Math.cos(u * TAU * 12))) });
      // the hem band, embroidered (the costume's band tile), and a ruffle standing out under it
      const nb = S.n(12, 8) * 2, reps = Math.max(6, Math.round(hw * flare * 44));
      S.loft([{ y: hem + 0.115, rx: hw * lerp(1.2, flare, 0.85) + 0.005, rz: hd * lerp(1.3, flare * 1.08, 0.85) + 0.005 }, { y: hem + 0.012, rx: hw * flare + 0.007, rz: hd * flare * 1.08 + 0.007 }], nb, { rows: 2, exact: false, skin: hs, wave: (u) => pleat(u, 0.95), col: mix(sk, 0x1a1030, 0.32), tex: (_p, u, v, out) => { out.set(u * reps, 1 - v, TILE.band); } });
      S.loft([{ y: hem + 0.016, rx: hw * flare + 0.004, rz: hd * flare * 1.08 + 0.004 }, { y: hem - 0.012, rx: hw * flare * 1.05, rz: hd * flare * 1.13 }, { y: hem - 0.04, rx: hw * flare * 1.1, rz: hd * flare * 1.19 }], nb, { rows: 2, exact: true, skin: hs, wave: (u, v) => 1 + (0.05 + 0.07 * v) * Math.cos(u * TAU * 12), col: (_p, u, v) => mix(mix(sk, 0xffffff, 0.16), skD, 0.6 * v * (0.5 - 0.5 * Math.cos(u * TAU * 12))) });
      // the inside of the hem, so a low lens does not look through
      S.loft([{ y: hem, rx: hw * flare, rz: hd * flare * 1.08 }, { y: hem + 0.06, rx: hw * 0.5, rz: hd * 0.5 }], S.n(24, 12), { rows: 1, exact: true, skin: hs, wave: (u, v) => pleat(u, 1 - v), col: skD, flip: true });
    }
    if (robe || coat) {
      const cc = robe ? L.robe! : L.coat!, ccD = mix(cc, 0x10102a, 0.3), hem = robe ? yAn + 0.08 : yKn + 0.02;
      const hs0 = hangSkin(yHip - 0.02, hem, robe ? 0.8 : 0.6) as (p: THREE.Vector3, o: SkinOut, u: number, v: number) => void, open = robe ? 0 : 0.055;
      const hs: Skin = !hasCoat ? hs0 : (pp, o) => {
        const back = sstep(0.01, -0.05, pp.z) * sstep(yHip - 0.05, yHip - 0.16, pp.y);
        if (back > 0.02) { o.a = B(pp.x > 0 ? 'coatL' : 'coatR'); o.b = HIPS; o.w = back * 0.9; } else hs0(pp, o, 0, 0);
      };
      const o = 0.012;
      const rings: Ring[] = [
        torso.ring(ySh + 0.058, o), torso.ring(ySh - 0.03, o + 0.006), torso.ring(ySh - 0.14, o), torso.ring(ySp + 0.03, o + 0.004), torso.ring(yHip - 0.03, o + 0.012),
        { y: lerp(yHip, hem, 0.55), rx: hw * 1.16 + o, rz: hd * 1.2 + o, rb: hd * 1.34 + o }, { y: hem, rx: hw * (robe ? 1.42 : 1.26), rz: hd * (robe ? 1.5 : 1.25), rb: hd * (robe ? 1.6 : 1.5) },
      ];
      S.loft(rings, S.n(18, 9), { rows: S.n(11, 6), skin: hs, arc: [open, 1 - open], wave: (u, v) => 1 + 0.02 * v * Math.sin(u * TAU * 7), col: (p, u) => ((u < 0.035 || u > 0.965) && !robe ? trim : p.y < hem + 0.035 ? (robe ? trim : ccD) : p.y < hem + 0.06 && robe ? mix(trim, cc, 0.5) : cc) });
      // the lining, seen through the opening and under the hem
      S.loft(rings.map((r) => ({ ...r, rx: r.rx - 0.008, rz: (r.rz ?? r.rx) - 0.008, rb: (r.rb ?? r.rz ?? r.rx) - 0.008 })), S.n(18, 9), { rows: S.n(6, 4), skin: hs, arc: [open, 1 - open], col: ccD, flip: true });
      if (robe) {
        S.loft([{ y: hem + 0.13, rx: hw * 1.36 + 0.004, rz: hd * 1.43 + 0.004, rb: hd * 1.54 + 0.004 }, { y: hem + 0.02, rx: hw * 1.42 + 0.005, rz: hd * 1.5 + 0.005, rb: hd * 1.6 + 0.005 }], S.n(18, 9), { rows: 1, exact: true, skin: hs, col: ccD, tex: (_p, u, v, out) => { out.set(u * 8, 1 - v, TILE.band); } });
        // a sash of cord and a line of stars down the front
        S.torus([torso.w(beltY) + 0.024, hd + 0.03], [0.011, 0.013], S.n(14, 8), 4, { col: trim, skin: HIPS, m: M(0, beltY + 0.01, 0) });
      } else if (fine) {
        for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const p = torso.pt(ySh - 0.1 - i * 0.085, s * 0.5, o + 0.006); S.ball([p.x, p.y, p.z], 0.012, 4, 3, { col: L.buckle ?? 0xe8c060, skin: SPINE }); }
        // the collar: two lapels turned back
        for (const s of [1, -1]) S.tube([torso.pt(ySh + 0.05, s * 0.5, o + 0.004), torso.pt(ySh - 0.04, s * 0.42, o + 0.012), torso.pt(ySh - 0.15, s * 0.36, o + 0.006)], (t) => [0.034 * (1 - t * 0.6), 0.008], 5, 4, { col: mix(cc, 0xffffff, 0.12), skin: SPINE, side: V(1, 0, 0) });
      }
    }
    if (L.apron != null) {
      const ap = L.apron, apD = mix(ap, 0x000000, 0.25), top = ySh - 0.07, bot = yKn + 0.05;
      S.grid(S.n(8, 4), S.n(6, 4), (u, v, out) => { const y = lerp(top, bot, v), w = lerp(0.52, 0.8, sstep(0, 0.35, v)); torso.pt(Math.max(y, yHip - 0.1), (u - 0.5) * 2 * w, 0.014 + (y < yHip - 0.1 ? 0.012 : 0), out); out.y = y; if (y < yHip - 0.1) out.z += (yHip - 0.1 - y) * 0.12; }, { col: (_p, _u, v) => (v > 0.93 || v < 0.05 ? apD : ap), skin: hangSkin(yHip - 0.02, bot, 0.5) });
      for (const s of [1, -1]) S.tube([torso.pt(top, s * 0.42, 0.014), torso.pt(ySh + 0.03, s * 0.5, 0.012), torso.pt(ySh + 0.045, s * 2.4, 0.012)], () => [0.016, 0.006], 4, 4, { col: apD, skin: SPINE, side: V(1, 0, 0) });
    }

    // ---- scarf: a bandana round the neck, its tails on the tail bone so they fly
    if (L.scarf != null) {
      const sc = L.scarf, scD = mix(sc, 0x40102a, 0.3), TAILB = B('tail');
      S.torus([b.neckR * 1.5, b.neckR * 1.42], [0.03, 0.03], S.n(12, 7), S.n(5, 4), { col: (p) => (p.y < ySh + 0.05 ? scD : sc), skin: SPINE, m: M(0, ySh + 0.068, 0.002, 0.14) });
      // the point of the bandana on the chest
      S.ball([0, ySh + 0.012, cf * 0.74], [0.07, 0.062, 0.03], S.n(8, 5), S.n(5, 3), { col: sc, skin: SPINE, shape: (d, p) => { if (d.y < 0) p.x *= 1 + d.y * 0.75; } });
      const tb = rb.rest('tail');
      S.ball([tb.x + 0.02, tb.y - 0.005, tb.z + 0.012], [0.03, 0.027, 0.027], 6, 4, { col: scD, skin: SPINE });
      // the tails hang over the left shoulder blade and lift on the tail bone with speed
      const tail = (dx: number, dy: number, dz: number, w: number, col: Col): void => { S.tube([V(tb.x + 0.02, tb.y, tb.z), V(tb.x + 0.02 + dx * 0.45, tb.y + dy * 0.3, tb.z + dz * 0.6), V(tb.x + 0.02 + dx, tb.y + dy, tb.z + dz)], (t) => [w * (0.5 + 0.7 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62)) * (t > 0.9 ? 0.5 : 1), 0.008], 6, S.n(6, 4), { col, skin: TAILB, side: V(0.5, 0.6, 0.6) }); };
      tail(0.17, -0.2, -0.13, 0.05, (_p, _u, v) => (v > 0.7 ? scD : sc)); tail(0.07, -0.17, -0.16, 0.04, scD);
    }
    // ---- pack: a satchel with a flap and a bedroll, straps over the shoulders
    if (L.pack) {
      const pk = 0x9a6238, pkD = 0x6e4226, pkL = 0xbe8450, gold = 0xe8c060, z0 = -(cb + 0.078);
      // the satchel, and its flap over the top and down the back with a paler stitched edge
      S.rbox([0, ySh - 0.155, z0], [0.118, 0.122, 0.072], 3.4, S.n(10, 6), S.n(8, 5), { col: pk, skin: SPINE });
      S.rbox([0, ySh - 0.09, z0 - 0.01], [0.125, 0.072, 0.073], 3.2, S.n(10, 6), S.n(6, 4), { facet: true, col: (p) => (p.y < -0.04 ? pkL : pkD), skin: SPINE });
      // two straps down the flap, each with a buckle (the phone's body keeps the flap and the roll)
      if (q > 0.7) for (const sx of [1, -1]) {
        S.rbox([sx * 0.058, ySh - 0.115, z0 - 0.086], [0.014, 0.085, 0.006], 3, 5, 4, { col: pkL, skin: SPINE });
        S.rbox([sx * 0.058, ySh - 0.175, z0 - 0.09], [0.022, 0.019, 0.008], 4, 5, 3, { col: gold, skin: SPINE });
      }
      // the bedroll across the top, tied with two straps, its ends wound
      S.loft([{ y: -0.226, rx: 0.001 }, { y: -0.22, rx: 0.064 }, { y: 0.22, rx: 0.064 }, { y: 0.226, rx: 0.001 }], S.n(10, 6), { exact: true, facet: true, skin: SPINE, col: (p) => (Math.abs(p.y) > 0.215 ? 0xc8ae7e : 0xeee2c6), m: M(0, ySh + 0.04, z0 + 0.008, 0, 0, Math.PI / 2) });
      if (q > 0.7) for (const sx of [1, -1]) S.torus(0.066, [0.006, 0.014], S.n(10, 6), 4, { col: pkD, skin: SPINE, m: M(sx * 0.1, ySh + 0.04, z0 + 0.008, 0, 0, Math.PI / 2) });
      if (fine) {
        for (const s of [1, -1]) {
          S.tube([torso.pt(ySh - 0.2, Math.PI - s * 0.55, 0.012), torso.pt(ySh + 0.03, Math.PI - s * 0.75, 0.014), torso.pt(ySh + 0.045, s * 0.75, 0.014), torso.pt(ySh - 0.08, s * 0.72, 0.012), torso.pt(ySh - 0.21, s * 0.95, 0.012)], () => [0.019, 0.007], 4, 8, { col: pkD, skin: SPINE, side: V(1, 0, 0) });
          if (q > 0.7) { const bp = torso.pt(ySh - 0.09, s * 0.72, 0.02); S.rbox([bp.x, bp.y, bp.z], [0.018, 0.016, 0.006], 4, 5, 3, { col: gold, skin: SPINE }); }
        }
      }
    }

    // ---- head: a clean ball with a soft chin and full cheeks, the face painted on by the material
    const headSkin = L.headSkin ?? skin;
    S.ball([0, yHd, 0], R, S.n(22, 12), S.n(14, 8), { skin: HEAD, face: facePlane, col: (p) => (p.y < yHd - R * 0.82 ? mix(headSkin, skinD, 0.7) : headSkin), shape: (d, p) => {
      const low = Math.max(0, -d.y);
      p.x *= 1 - 0.2 * low * low;
      if (d.y < 0) p.y *= 0.94;
      p.z *= d.z > 0 ? 0.955 - 0.04 * low : 1.02;
      const ck = Math.exp(-((d.y + 0.38) ** 2) / 0.05) * Math.max(0, d.z) * Math.abs(d.x);
      p.x *= 1 + 0.1 * ck; p.z += 0.03 * R * ck;
    } });
    for (const s of [1, -1]) {
      S.ball([s * R * 0.97, yHd - R * 0.17, -R * 0.05], [R * 0.1, R * 0.23, R * 0.16], S.n(8, 4), S.n(6, 3), { skin: HEAD, col: (p) => (s * p.x > R * 1.035 && Math.abs(p.y - (yHd - R * 0.17)) < R * 0.13 && Math.abs(p.z + R * 0.03) < R * 0.09 ? mix(L.headSkin ?? L.skin, 0x9a3a3a, 0.32) : headSkin) });
      if (L.earrings != null && fine) S.ball([s * R * 0.99, yHd - R * 0.42, -R * 0.04], R * 0.07, 5, 4, { col: L.earrings, skin: HEAD });
    }
    // the nose: a small rise the face plane paints over
    S.ball([0, yHd - R * 0.36, R * 0.925], [R * 0.05, R * 0.045, R * 0.065], S.n(8, 5), S.n(5, 3), { col: headSkin, skin: HEAD, face: (p, out) => { facePlane(p, out); out.z = 2; } });

    // ---- hair
    const hat = L.hat, hc = L.hatColor;
    const lock = (root: THREE.Vector3, mid: THREE.Vector3, tip: THREE.Vector3, w: number, th: number, side: THREE.Vector3, col: Col = hair, band = true): void => {
      S.tube([root, mid, tip], (t) => { const k2 = t < 0.22 ? lerp(0.62, 1, t / 0.22) : Math.pow(1 - (t - 0.22) / 0.78, 0.8); return [Math.max(0.002, w * k2), Math.max(0.002, th * k2)]; }, S.n(6, 4), S.n(5, 3), { col, skin: HEAD, side, hair: band, face: hairPlane });
    };
    /** a point on the skull: az 0 = front, a quarter turn (in radians) = the model's left; el = radians up from the level */
    const sk = (az: number, el: number, r = 1): THREE.Vector3 => V(Math.sin(az) * Math.cos(el) * R * r, yHd + Math.sin(el) * R * r, Math.cos(az) * Math.cos(el) * R * r);
    const sd = (az: number): THREE.Vector3 => V(Math.cos(az), 0, -Math.sin(az));
    const hairCol: Col = (p) => (p.y > yHd + R * 0.55 ? hairL : p.y < yHd - R * 0.1 ? hairD : hair);
    /** a spike: a chunky cone from inside the cap out to a point, thrown out from the head's middle */
    const spike = (az: number, el: number, len: number, w: number, lift = 0.14): void => {
      const r0 = sk(az, el, 0.78), dir = r0.clone().sub(V(0, yHd, 0)).normalize(); dir.y += lift; dir.normalize();
      const L1 = R * (0.3 + len), tip = r0.clone().addScaledVector(dir, L1), mid = r0.clone().addScaledVector(dir, L1 * 0.5); mid.y += R * 0.06;
      S.tube([r0, mid, tip], (t) => { const k2 = Math.pow(1 - t, 0.72); return [Math.max(0.002, R * w * k2), Math.max(0.002, R * w * 0.8 * k2)]; }, S.n(7, 4), S.n(4, 2), { col: (_p, _u, v) => (v < 0.4 ? hairD : v > 0.75 ? hairL : hair), skin: HEAD, side: sd(az) });
    };
    const style = L.hairStyle, covered = hat !== 'none' && hat !== 'crown';
    if (style !== 'bald') {
      // the cap: the scalp's own shell, cut along a hairline that is high at the brow and low at the nape
      const front = style === 'mohawk' ? 0.2 : L.hairline ?? 0.29, back = style === 'mohawk' ? 0.3 : style === 'long' ? 0.8 : 0.72, Rh = R * (style === 'mohawk' ? 1.025 : style === 'spiky' ? 1.12 : 1.07);
      S.grid(S.n(8, 5), S.n(20, 10), (u, v, out) => {
        const th = u * TAU, f = (1 - Math.cos(th)) / 2, vm = lerp(front, back, sstep(0.12, 0.7, f)) + 0.05 * Math.sin(th) ** 2 * (1 - f);
        const ph = v * vm * Math.PI, r = v > 0.9 ? lerp(Rh, R * 0.985, (v - 0.9) / 0.1) : Rh, sr = Math.max(1e-4, Math.sin(ph));
        out.set(Math.sin(th) * sr * r, yHd + R * 0.03 + Math.cos(ph) * r * 0.99, Math.cos(th) * sr * r * 1.02 - R * 0.035);
      }, { col: style === 'mohawk' ? mix(hair, skin, 0.55) : hairCol, skin: HEAD, hair: style !== 'mohawk', face: hairPlane });
      if (style === 'spiky') {
        const sp = L.hairSpike ?? 1;
        // chunky bangs that stop above the brows, the middle one down between the eyes
        for (const [az, len, sw, w] of [[-0.8, 0.28, -0.1, 0.3], [-0.4, 0.33, 0.1, 0.34], [0.04, 0.47, -0.06, 0.36], [0.46, 0.33, 0.1, 0.34], [0.84, 0.27, 0.05, 0.3]] as const)
          lock(sk(az, 0.92, 1.1), sk(az + sw, 0.58, 1.22), sk(az + sw * 2 + 0.04, 0.58 - len, 1.12), R * w, R * 0.13, sd(az), hair);
        for (const s of [1, -1]) lock(sk(s * 1.2, 0.5, 1.1), sk(s * 1.27, 0.05, 1.2), sk(s * 1.1, -0.45, 1.1), R * 0.24, R * 0.1, sd(s * 1.2), hairD);
        // the mane: spikes thrown up, out to the sides and back
        const mane: [number, number, number, number, number?][] = [
          [0.15, 1.2, 0.85, 0.36], [1.0, 0.95, 0.9, 0.36], [-0.9, 1.0, 0.85, 0.36], [1.5, 0.4, 0.95, 0.36], [-1.5, 0.4, 0.95, 0.36], [1.9, -0.1, 0.7, 0.32], [-1.9, -0.1, 0.7, 0.32],
          [2.5, 0.95, 0.8, 0.38], [-2.5, 0.95, 0.8, 0.38], [Math.PI, 1.25, 0.75, 0.38],
        ];
        if (!covered) for (const [az, el, len, w, lift] of mane) spike(az, el, len * sp, w, lift);
        // the back of the head: broad locks laid over one another, pointing down and out
        for (const [az, el, w] of [[Math.PI, 0.75, 0.42], [2.45, 0.55, 0.4], [-2.45, 0.55, 0.4], [Math.PI - 0.35, 0.2, 0.4], [-Math.PI + 0.35, 0.2, 0.4], [2.15, 0.1, 0.36], [-2.15, 0.1, 0.36], [Math.PI, -0.2, 0.42], [2.6, -0.3, 0.34], [-2.6, -0.3, 0.34]] as const)
          lock(sk(az, el + 0.4, 1.06), sk(az, el, 1.24), sk(az * 1.02, el - 0.5, 1.36), R * w, R * 0.15, sd(az), el > 0.4 ? hair : hairD, false);
      } else if (style === 'tousled' || style === 'tuft') {
        const sp = L.hairSpike ?? 1;
        // bangs: a sweep of pointed locks over the brow, the middle one longest
        for (const [az, len, sw] of [[-0.62, 0.26, -0.1], [-0.32, 0.32, 0.06], [0.0, 0.4, -0.04], [0.3, 0.32, 0.1], [0.6, 0.26, 0.04]] as const) lock(sk(az, 0.86, 1.05), sk(az + sw, 0.56, 1.14), sk(az + sw * 2.2 + 0.05, 0.56 - len, 1.08), R * 0.25, R * 0.1, sd(az), hair);
        // side locks in front of the ears
        for (const s of [1, -1]) lock(sk(s * 1.15, 0.5, 1.05), sk(s * 1.2, 0.05, 1.14), sk(s * 1.02, -0.42, 1.08), R * 0.2, R * 0.08, sd(s * 1.15), hairD);
        if (style === 'tousled') {
          // a ruffled head: broad locks laid over one another from the crown, their points turned out
          if (!covered) for (const [az, el, w] of [[0.5, 1.15, 0.4], [-0.6, 1.1, 0.4], [1.5, 0.75, 0.4], [-1.5, 0.75, 0.4], [2.6, 0.9, 0.42], [-2.6, 0.9, 0.42]] as const)
            lock(sk(az, el + 0.3, 1.02), sk(az, el, 1.22), sk(az * 1.04, el - 0.42, 1.3 * sp), R * w, R * 0.16, sd(az), hairL, false);
          for (const [az, el, w] of [[Math.PI, 0.45, 0.42], [2.3, 0.25, 0.4], [-2.3, 0.25, 0.4], [1.75, 0.0, 0.34], [-1.75, 0.0, 0.34], [Math.PI - 0.4, -0.15, 0.38], [-Math.PI + 0.4, -0.15, 0.38]] as const)
            lock(sk(az, el + 0.4, 1.04), sk(az, el, 1.2), sk(az * 1.02, el - 0.45, 1.28), R * w, R * 0.14, sd(az), el > 0.2 ? hair : hairD, false);
        } else {
          for (const [az, el, len] of [[0.1, 1.15, 0.75], [-0.5, 1.05, 0.5], [0.7, 1.0, 0.45]] as const) { const r0 = sk(az, el, 1.0); lock(r0, r0.clone().add(V(0.02, R * len * 0.6, R * 0.06)), r0.clone().add(V(0.06 * Math.sign(az + 0.01), R * len, R * 0.3)), R * 0.2, R * 0.13, sd(az), hairL, false); }
        }
      } else if (style === 'bun' || style === 'long') {
        // swept bangs parted off-centre, and waves at the temples
        for (const [az, len, sw, w] of [[-0.5, 0.5, -0.5, 0.36], [-0.12, 0.44, -0.62, 0.36], [0.28, 0.5, 0.55, 0.36], [0.66, 0.5, 0.42, 0.32]] as const) lock(sk(az, 0.95, 1.03), sk(az + sw * 0.55, 0.62, 1.17), sk(az + sw * 1.5, 0.62 - len, 1.12), R * w, R * 0.13, sd(az), hairL);
        for (const s of [1, -1]) {
          lock(sk(s * 1.05, 0.55, 1.05), sk(s * 1.24, 0.0, 1.2), sk(s * 1.06, style === 'long' ? -0.95 : -0.62, 1.1), R * 0.3, R * 0.13, sd(s * 1.1), hair);
          if (q > 0.7) lock(sk(s * 1.45, 0.5, 1.05), sk(s * 1.62, -0.05, 1.22), sk(s * 1.42, style === 'long' ? -0.9 : -0.72, 1.14), R * 0.3, R * 0.14, sd(s * 1.5), hairD);
          if (q > 0.7) lock(sk(s * 0.82, 0.7, 1.04), sk(s * 1.02, 0.28, 1.17), sk(s * 0.98, -0.2, 1.1), R * 0.22, R * 0.1, sd(s * 0.9), hairL);
        }
        if (style === 'bun') {
          const by = L.bunY ?? -0.1, bz = by > 0.3 ? -0.66 : -1.02, br = R * 0.52;
          // hair drawn back over the skull gives the head its depth
          S.ball([0, yHd + R * 0.1, -R * 0.4], [R * 0.99, R * 0.86, R * 0.74], S.n(12, 7), S.n(7, 4), { col: hairCol, skin: HEAD, hair: true, face: hairPlane });
          S.ball([0, yHd + R * by, R * bz], [br, br * 0.9, br * 0.86], S.n(12, 7), S.n(8, 5), { col: (p) => mix(hair, hairD, 0.5 + 0.5 * Math.sin((p.y - yHd) / br * 9 + p.x / br * 4)), skin: HEAD });
          S.torus(br * 0.62, [br * 0.16, br * 0.14], S.n(10, 6), 4, { col: L.hairband ?? trim, skin: HEAD, m: M(0, yHd + R * by + br * 0.1, R * bz + br * 0.62, Math.PI / 2 - 0.2) });
        } else {
          // the fall of long hair down the back: on the head at the top, on the spine below, with a scalloped hem
          const y0 = yHd - R * 0.35, y1 = ySh - (L.hairLen ?? 0.16);
          S.loft([{ y: y0 + R * 0.5, rx: R * 0.88, rz: R * 0.5, rb: R * 1.0 }, { y: y0, rx: R * 1.0, rz: R * 0.3, rb: R * 1.02 }, { y: lerp(y0, y1, 0.55), rx: R * 0.98, rz: R * 0.2, rb: cb + 0.07, cz: -0.02 }, { y: y1, rx: R * 0.78, rz: R * 0.14, rb: cb + 0.05, cz: -0.03 }, { y: y1 - 0.04, rx: R * 0.3, rz: R * 0.1, rb: cb + 0.02, cz: -0.04 }], S.n(14, 8), { rows: S.n(8, 5), arc: [0.22, 0.78], wave: (u, v) => 1 + 0.05 * v * Math.sin(u * TAU * 9), col: (p) => (p.y < y1 + 0.08 ? hairD : hair), skin: (p, o) => { if (p.y > ySh + 0.03) { o.a = HEAD; o.b = SPINE; o.w = sstep(ySh + 0.0, yNk + 0.02, p.y); } else { o.a = B('hairTail'); o.b = SPINE; o.w = sstep(ySh + 0.03, ySh - 0.05, p.y); } } });
        }
      } else if (style === 'mohawk') {
        // a crest of flat locks along the middle of the skull
        for (let i = 0; i < 7; i++) { const el = 0.5 + i * 0.36, az = el > Math.PI / 2 ? Math.PI : 0, e2 = el > Math.PI / 2 ? Math.PI - el : el; const r0 = sk(az, e2, 0.98), dir = r0.clone().sub(V(0, yHd, 0)).normalize(); dir.z -= 0.35; dir.normalize(); const len = R * (0.62 + 0.3 * Math.sin((i / 6) * Math.PI)) * (L.hairSpike ?? 1); lock(r0, r0.clone().addScaledVector(dir, len * 0.5), r0.clone().addScaledVector(dir, len), R * 0.22, R * 0.32, V(1, 0, 0), i % 2 ? hair : hairL, false); }
      }
    }
    if (L.beard != null) {
      const bc = L.beard, bcD = mix(bc, 0x2a1830, 0.3), len = L.beardLen ?? 0.45;
      S.ball([0, yHd - R * 0.86, R * 0.2], [R * 0.86, R * 0.5, R * 0.8], S.n(14, 8), S.n(9, 5), { hair: true, skin: HEAD, col: (p) => (p.y < yHd - R * (1.0 + len * 0.5) ? bcD : bc), shape: (d, p) => { p.y -= 0.42 * p.z; if (d.y < 0) { p.y *= 1 + len * 1.6; p.x *= 1 + d.y * 0.45; p.z *= 1 + d.y * 0.25; } if (d.y < -0.2) p.x *= 1 + 0.06 * Math.sin(d.x * 9); } });
      // the moustache: two locks from under the nose
      for (const s of [1, -1]) lock(V(s * R * 0.02, yHd - R * 0.47, R * 0.97), V(s * R * 0.2, yHd - R * 0.5, R * 0.95), V(s * R * 0.42, yHd - R * (0.56 + len * 0.2), R * 0.84), R * 0.085, R * 0.07, V(0, 1, 0), bc);
    }
    if (L.eyepatch) {
      // a patch over the model's right eye and its strap
      S.ball([0, 0, 0], [R * 0.27, R * 0.25, R * 0.06], S.n(8, 5), S.n(4, 3), { col: 0x1c1a24, skin: HEAD, m: M(-R * FACE.eyeX * 0.98, yHd + R * FACE.eyeY, R * 0.9, 0, -0.4, 0) });
      S.torus([R * 1.045, R * 1.045], [R * 0.012, R * 0.035], S.n(16, 8), 4, { col: 0x1c1a24, skin: HEAD, m: M(0, yHd + R * 0.08, -R * 0.02, 0.1, 0, -0.22) });
    }

    // ---- hats
    if (hat === 'straw') {
      // a wide cone of woven straw, its weave two tones of straw in checks, with a darker underside
      const flat = L.hatShape === 'flat', y0 = yHd + R * (flat ? 0.62 : 0.44), rr = R * (flat ? 1.7 : 2.3), hm = tilt(-0.06), straw2 = mix(hc, 0x7a4a14, 0.42), straw3 = mix(hc, 0xffffff, 0.3);
      const rings: Ring[] = flat
        ? [{ y: y0 + R * 0.62, rx: 0.01 }, { y: y0 + R * 0.6, rx: R * 0.66 }, { y: y0 + R * 0.12, rx: R * 0.8 }, { y: y0 + R * 0.06, rx: R * 0.86 }, { y: y0, rx: rr }]
        : [{ y: y0 + R * 1.0, rx: 0.01 }, { y: y0 + R * 0.93, rx: R * 0.3 }, { y: y0 + R * 0.66, rx: R * 0.98 }, { y: y0 + R * 0.34, rx: R * 1.68 }, { y: y0 + R * 0.04, rx: rr * 0.985 }, { y: y0, rx: rr }];
      const nr = flat ? rings.length - 1 : fine ? S.n(6, 4) : 3, ns = S.n(22, 16);
      S.loft(rings, ns, { exact: flat, rows: nr, skin: HEAD, m: hm, col: mix(hc, straw3, 0.3), tex: (_p, u, v, out) => { out.set(u * (flat ? 9 : 12), v * (flat ? 3 : 5), TILE.weave); } });
      S.loft([{ y: y0, rx: rr }, { y: y0 + R * 0.02, rx: rr * 0.985 }, { y: y0 + (flat ? R * 0.05 : R * 0.3), rx: R * (flat ? 0.86 : 1.6) }, { y: y0 + R * (flat ? 0.3 : 0.62), rx: R * (flat ? 0.5 : 0.9) }], S.n(22, 16), { exact: true, skin: HEAD, m: hm, col: (_p, _u, v) => (v < 0.3 ? mix(hc, 0x6a4a1a, 0.35) : mix(hc, 0x5a3a1a, 0.55)), flip: true });
      S.torus(rr, [0.022, 0.017], S.n(22, 16), S.n(5, 4), { col: mix(hc, straw2, 0.35), tex: (_p, u, v, out) => { out.set(u * 36, v * 2, TILE.weave); }, skin: HEAD, m: tilt(-0.06).multiply(M(0, y0, 0)) });
      if (flat) S.loft([{ y: y0 + R * 0.24, rx: R * 0.79 }, { y: y0 + R * 0.1, rx: R * 0.83 }], S.n(14, 8), { exact: true, skin: HEAD, m: hm, col: L.hatBand ?? trim });
    } else if (hat === 'bandana') {
      // tied round the brow: a band with a knot and two tails at the back
      S.grid(S.n(6, 4), S.n(18, 9), (u, v, out) => { const th = u * TAU, ph = v * 0.45 * Math.PI, r = R * 1.11, sr = Math.max(1e-4, Math.sin(ph)); out.set(Math.sin(th) * sr * r, yHd + R * 0.02 + Math.cos(ph) * r, Math.cos(th) * sr * r - R * 0.02); }, { facet: true, col: (_p, _u, v) => (v > 0.8 ? mix(hc, 0xffffff, 0.22) : hc), skin: HEAD, m: tilt(-0.2) });
      const kz = -R * 1.12, ky = yHd + R * 0.3;
      S.ball([R * 0.1, ky, kz], [R * 0.13, R * 0.11, R * 0.11], 6, 4, { col: hc, skin: HEAD });
      for (const [dx, dy] of [[0.3, -0.42], [-0.05, -0.5]] as const) S.tube([V(R * 0.1, ky, kz), V(R * (0.1 + dx * 0.6), ky + R * dy * 0.4, kz - R * 0.2), V(R * (0.1 + dx), ky + R * dy, kz - R * 0.22)], (t) => [R * 0.12 * (0.5 + 0.6 * t) * (t > 0.9 ? 0.5 : 1), R * 0.025], 5, 4, { col: mix(hc, 0x000000, 0.14), skin: (pp, o) => { o.a = B('knot'); o.b = HEAD; o.w = sstep(ky + R * 0.02, ky - R * 0.14, pp.y); }, side: V(1, 0, 0) });
    } else if (hat === 'tricorn' || hat === 'captain') {
      const y0 = yHd + R * 0.4, hcD = mix(hc, 0x000000, 0.35), gold = L.hatBand ?? 0xe8c060;
      S.loft([{ y: y0 + R * 0.72, rx: 0.01 }, { y: y0 + R * 0.68, rx: R * 0.6 }, { y: y0 + R * 0.4, rx: R * 1.0 }, { y: y0 - R * 0.02, rx: R * 1.13 }], S.n(14, 8), { rows: S.n(5, 3), facet: true, skin: HEAD, col: (p) => (p.y < y0 + R * 0.12 ? gold : hc) });
      // the brim: wide at three corners (one to the front), folded up against the crown between them
      const brim = (u: number, v: number, out: THREE.Vector3, under: boolean): void => {
        const th = u * TAU, c3 = 0.5 + 0.5 * Math.cos(th * 3), fold = (1 - c3) * v;
        const r = R * lerp(1.1, 1.5 + 0.5 * c3, v) * (1 - 0.3 * fold), up = R * (0.55 * fold * v + 0.03 * v) - (under ? 0.007 : 0);
        out.set(Math.sin(th) * r, y0 + up, Math.cos(th) * r);
      };
      S.grid(S.n(4, 3), S.n(24, 12), (u, v, out) => brim(u, v, out, false), { facet: true, col: (_p, _u, v) => (v > 0.8 ? gold : hc), skin: HEAD });
      S.grid(2, S.n(24, 12), (u, v, out) => brim(u, v, out, true), { col: hcD, skin: HEAD, flip: true });
      if (hat === 'captain') {
        lock(V(R * 0.7, y0 + R * 0.3, -R * 0.2), V(R * 0.95, y0 + R * 0.9, -R * 0.5), V(R * 0.7, y0 + R * 1.3, -R * 0.95), R * 0.16, R * 0.05, V(0, 0, 1), L.feather ?? 0xff5a4a, false);
        S.ball([0, y0 + R * 0.2, R * 1.1], R * 0.12, 6, 4, { col: mix(gold, 0xffffff, 0.3), skin: HEAD });
      }
    } else if (hat === 'hood') {
      // a cowl: round the head with a peak behind, open at the face, and a collar on the shoulders
      S.grid(S.n(8, 5), S.n(20, 10), (u, v, out) => {
        const th = u * TAU, f = (1 - Math.cos(th)) / 2, vm = lerp(0.3, 0.86, sstep(0.05, 0.55, f)), ph = v * vm * Math.PI, r = R * 1.16 * (1 + 0.1 * sstep(0.5, 1, f) * Math.sin(ph)), sr = Math.max(1e-4, Math.sin(ph));
        out.set(Math.sin(th) * sr * r, yHd + R * 0.06 + Math.cos(ph) * r, Math.cos(th) * sr * r * 1.04 - R * 0.06);
      }, { col: (p) => (p.z > R * 0.55 ? mix(hc, 0xffffff, 0.14) : p.y < yHd - R * 0.5 ? mix(hc, 0x000000, 0.2) : hc), skin: HEAD });
      S.grid(2, S.n(20, 10), (u, v, out) => { const th = u * TAU, f = (1 - Math.cos(th)) / 2, vm = lerp(0.3, 0.86, sstep(0.05, 0.55, f)), ph = lerp(vm, vm * 0.6, v) * Math.PI, r = R * 1.1, sr = Math.max(1e-4, Math.sin(ph)); out.set(Math.sin(th) * sr * r, yHd + R * 0.06 + Math.cos(ph) * r, Math.cos(th) * sr * r * 1.04 - R * 0.06); }, { col: mix(hc, 0x000000, 0.42), skin: HEAD, flip: true });
      lock(sk(Math.PI, 0.75, 1.1), sk(Math.PI, 0.6, 1.5), sk(Math.PI, 0.15, 1.75), R * 0.3, R * 0.24, V(1, 0, 0), hc);
      S.torus([cw * 0.82, cf * 0.9], [0.035, 0.03], S.n(14, 8), S.n(5, 4), { col: hc, skin: SPINE, m: M(0, ySh + 0.05, -0.01, 0.1) });
    } else if (hat === 'helmet') {
      const hcL = mix(hc, 0xffffff, 0.3);
      S.ball([0, yHd + R * 0.08, -R * 0.02], [R * 1.1, R * 1.04, R * 1.12], S.n(16, 8), S.n(7, 4), { v0: 0, v1: 0.52, col: (p) => (p.y < yHd + R * 0.12 ? hcL : hc), skin: HEAD });
      S.torus([R * 1.11, R * 1.13], [R * 0.045, R * 0.06], S.n(16, 8), 4, { col: hcL, skin: HEAD, m: M(0, yHd + R * 0.03, -R * 0.02) });
      for (let i = 0; i < 5; i++) { const el = 0.75 + i * 0.4, az = el > Math.PI / 2 ? Math.PI : 0, e2 = el > Math.PI / 2 ? Math.PI - el : el, r0 = sk(az, e2, 1.1); lock(r0, r0.clone().add(V(0, R * 0.2, -R * 0.05)), r0.clone().add(V(0, R * 0.42, -R * 0.2)), R * 0.06, R * 0.2, V(1, 0, 0), L.feather ?? hcL); }
      S.rbox([0, yHd - R * 0.12, R * 1.02], [R * 0.07, R * 0.26, R * 0.04], 3, 5, 4, { col: hcL, skin: HEAD });
    } else if (hat === 'crown') {
      S.loft([{ y: yHd + R * 1.0, rx: R * 0.62 }, { y: yHd + R * 0.8, rx: R * 0.66 }], S.n(14, 8), { exact: true, col: hc, skin: HEAD, wave: () => 1 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; lock(V(Math.sin(a) * R * 0.62, yHd + R * 0.98, Math.cos(a) * R * 0.62), V(Math.sin(a) * R * 0.66, yHd + R * 1.15, Math.cos(a) * R * 0.66), V(Math.sin(a) * R * 0.7, yHd + R * 1.36, Math.cos(a) * R * 0.7), R * 0.12, R * 0.05, V(Math.cos(a), 0, -Math.sin(a)), hc); }
    }
    if (L.hairband != null && style !== 'bun') S.torus([R * 1.085, R * 1.09], [R * 0.03, R * 0.07], S.n(16, 8), 4, { col: L.hairband, skin: HEAD, m: M(0, yHd + R * 0.5, -R * 0.06, -0.3) });
    return S.build();
  };

  // the phone's body is a little lighter; the far body is the same figure in a third of the triangles
  const phone = pageTier().name === 'phone';
  const near = make(phone ? PHONE_Q : 1, true), far = make(0.45, false);
  // the ink line needs the figure, not its buttons: a lighter hull, without the fine parts
  const hull = make(phone ? 0.42 : 0.72, false, !phone);
  // the bake (creases, contact, edges) arrives in idle slices; with no page there is nobody to see it
  if (typeof document === 'undefined') { new BakeJob(near); new BakeJob(far); }
  else { bakeLater(near, { rays: phone ? 10 : 16 }); bakeLater(far, { rays: 8 }); }
  const fu = faceUniforms(atlas);
  fu.uFaceEye.value.set(FACE.eyeX * face.eyeGap, FACE.eyeY * face.eyeY, FACE.eyeR * face.eyeScale, FACE.eyeR * face.eyeScale);
  fu.uFaceMouth.value.set(0, FACE.mouthY, FACE.mouthR, FACE.mouthR);
  fu.uFaceSt.value.w = L.eyepatch ? 1 : 0;
  fu.uFaceGaze.value.z = face.glow != null ? 0.45 : 0;
  fu.uFaceBrow.value.x = browRest(face);
  fu.uCostMap.value = cost;
  // each body owns its face state; the atlas and the program are shared
  const cloneFace = (): FaceUniforms => ({ uFaceMap: fu.uFaceMap, uFaceEye: { value: fu.uFaceEye.value.clone() }, uFaceMouth: { value: fu.uFaceMouth.value.clone() }, uFaceSt: { value: fu.uFaceSt.value.clone() }, uFaceGaze: { value: fu.uFaceGaze.value.clone() }, uFaceBrow: { value: fu.uFaceBrow.value.clone() }, uCostMap: fu.uCostMap });
  const rig = rb.skinned(near, {
    material: () => { const f = cloneFace(); const m = charMaterial(f); m.userData.face = f; return m; },
    far, farAt: 25, outline: outlineMaterial(), outlineTo: 16, hull,
    bounds: new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.7),
  });
  return { rig, face: rig.material.userData.face as FaceUniforms, build: b, headY: b.headY, headR: R };
}
