// The drawn face (V3): lids, brows and mouth are curves the shader draws (charMat.ts), so an expression is a row of
// numbers and any two blend: a blink closes, a mouth opens through every shape between. Visemes are mouths alone.

export interface FaceNums {
  /** upper lid 0 shut .. 1 open .. 1.25 wide; lower lid raised 0..1; the shut line's curve (-1 a smile's arch, +1 a sleeping dip) */
  lid: number; low: number; arc: number;
  /** brow lift (head units), tilt (+ the inner end up: worry; - down: a scowl), and the one-sided lift of his left brow */
  brow: number; tilt: number; cock: number;
  /** mouth: half width, opening, corner lift, roundness 0..1, teeth 0..1 (upper row), clench 0..1 (both rows), sideways smirk */
  mw: number; mo: number; mc: number; mr: number; mt: number; clench: number; smirk: number;
  /** pupil size, blush */
  iris: number; blush: number;
}
const N: FaceNums = { lid: 0.9, low: 0, arc: 0.6, brow: 0, tilt: -0.14, cock: 0.25, mw: 0.72, mo: 0, mc: 0.55, mr: 0, mt: 0, clench: 0, smirk: 0.35, iris: 1, blush: 0.5 };
const X = (o: Partial<FaceNums>): FaceNums => ({ ...N, ...o });
export const EXPR = {
  neutral: N,
  smile: X({ mw: 0.85, mc: 0.75, low: 0.15, brow: 0.1, smirk: 0.45, blush: 0.7 }),
  grin: X({ mw: 1.05, mo: 0.42, mc: 0.9, mt: 1, clench: 1, low: 0.25, brow: 0.12, cock: 0.55, tilt: -0.14, smirk: 0.5, blush: 0.7 }),
  laugh: X({ lid: 0, arc: -1, low: 0.4, mw: 1.0, mo: 1.0, mc: 0.7, mt: 1, brow: 0.3, tilt: 0.05, smirk: 0, blush: 1 }),
  shout: X({ mw: 0.85, mo: 1.25, mc: -0.1, mt: 1, brow: -0.15, tilt: -0.42, cock: 0, smirk: 0.1, lid: 0.95, low: 0.2, iris: 0.9 }),
  grit: X({ mw: 0.85, mo: 0.36, mc: -0.15, mt: 1, clench: 1, brow: -0.2, tilt: -0.42, cock: 0, smirk: 0.2, lid: 0.78, low: 0.3 }),
  worry: X({ mw: 0.55, mo: 0.22, mc: -0.55, mt: 0.8, clench: 1, brow: 0.22, tilt: 0.42, cock: 0, smirk: 0, lid: 1.05, iris: 0.88 }),
  hurt: X({ lid: 0, arc: 0.2, low: 0.6, mw: 0.7, mo: 0.55, mc: -0.5, mt: 1, clench: 1, brow: -0.1, tilt: 0.3, cock: 0, smirk: 0 }),
  surprise: X({ lid: 1.25, brow: 0.5, tilt: 0.1, cock: 0, mw: 0.42, mo: 0.85, mc: 0, mr: 1, smirk: 0, iris: 0.78 }),
  stern: X({ lid: 0.84, brow: -0.14, tilt: -0.34, cock: 0, mw: 0.55, mc: -0.12, smirk: 0.15 }),
  /** what a villain wears: a grin that means it, and a stare */
  sneer: X({ mw: 0.95, mo: 0.36, mc: 0.55, mt: 1, clench: 1, low: 0.34, lid: 0.74, brow: -0.26, tilt: -0.46, cock: 0.30, smirk: 0.8, blush: 0 }),
  glare: X({ lid: 0.70, low: 0.28, brow: -0.24, tilt: -0.46, cock: 0, mw: 0.62, mc: -0.22, smirk: 0.25, blush: 0 }),
  /** eyes shut, and everything all right */
  content: X({ lid: 0, arc: -0.7, low: 0.2, mw: 0.8, mc: 0.8, brow: 0.12, tilt: 0.12, cock: 0, smirk: 0, blush: 0.9 }),
  wink: X({ mw: 0.9, mo: 0.3, mc: 0.9, mt: 1, brow: 0.15, cock: 0.5, smirk: 0.7, blush: 0.8 }),
  down: X({ lid: 0, arc: 0.9, mw: 0.45, mo: 0.08, mc: -0.3, brow: 0.05, tilt: 0.25, cock: 0, smirk: 0 }),
  sad: X({ lid: 0.75, brow: 0.12, tilt: 0.5, cock: 0, mw: 0.5, mc: -0.6, smirk: 0 }),
} satisfies Record<string, FaceNums>;
export type ExprName = keyof typeof EXPR;

/** mouth shapes for speech: width, opening, corners, roundness, teeth. Laid over any expression's eyes and brows. */
export const VISEMES = {
  rest: { mo: 0, mw: 0.62, mr: 0, mt: 0 }, MBP: { mo: 0, mw: 0.55, mr: 0, mt: 0 }, FV: { mo: 0.16, mw: 0.6, mr: 0, mt: 1 },
  AA: { mo: 0.95, mw: 0.78, mr: 0.15, mt: 1 }, EH: { mo: 0.55, mw: 0.85, mr: 0, mt: 1 }, IY: { mo: 0.30, mw: 1.0, mr: 0, mt: 1 },
  OH: { mo: 0.72, mw: 0.50, mr: 0.9, mt: 0 }, UW: { mo: 0.40, mw: 0.32, mr: 1, mt: 0 }, L: { mo: 0.42, mw: 0.7, mr: 0, mt: 1 }, S: { mo: 0.22, mw: 0.8, mr: 0, mt: 1 },
} as const;
export type Viseme = keyof typeof VISEMES;

export const FACE_KEYS = Object.keys(N) as (keyof FaceNums)[];

export class FaceRig {
  /** what is on show now */
  readonly now: FaceNums = { ...N };
  private to: FaceNums = N;
  /** 0..1 how shut a blink holds the lids, on top of the expression; `wink` shuts his left eye */
  blink = 0; wink = 0;
  /** gaze, in eye widths */
  gx = 0; gy = 0;
  private vis: Viseme | null = null; private visK = 0;
  private name: ExprName = 'neutral';

  /** at once (tools, the lab) */
  set(e: ExprName): void { this.ease(e); Object.assign(this.now, this.to); this.wink = e === 'wink' ? 1 : 0; }
  /** over the next few frames */
  ease(e: ExprName): void { this.name = e; this.to = EXPR[e]; }
  get expr(): ExprName { return this.name; }
  /** a mouth shape for speech (null hands the mouth back to the expression) */
  say(v: Viseme | null): void { this.vis = v; }

  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 18), m = 1 - Math.exp(-dt * 30), n = this.now, v = this.vis ? VISEMES[this.vis] : null;
    this.visK += ((v ? 1 : 0) - this.visK) * m;
    for (const c of FACE_KEYS) {
      const t = v && c in v ? (v as Partial<FaceNums>)[c]! : c === 'clench' && v ? 0 : this.to[c];
      n[c] += (t - n[c]) * (c[0] === 'm' || c === 'clench' ? m : k);
    }
    this.wink += ((this.name === 'wink' ? 1 : 0) - this.wink) * k;
  }
}
