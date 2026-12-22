// The V3 characters' skin: the game's toon material over a painted atlas, plus what a drawn character needs.
//  - The face is drawn here, not painted: lids, lashes, iris, brows and mouth are curves on the head's rest place,
//    fed by faceRig.ts, so they stay sharp at any distance and every expression blends into every other.
//  - The face takes the light with one flat normal, so no shadow line crosses the nose.
//  - Skin goes warm and red where the light leaves it; hair carries a band of shine that follows the view; gold glints.
//  - The ink line is the same geometry drawn again, back faces only, grown along a welded normal (`_hull`, w its weight).
// `_mark` says what a vertex is: face, hair, skin, gold. A body without it (the plain figure) is plain toon.

import * as THREE from 'three';
import { toonMaterial } from '../toon';
import { inkOwnLine } from '../ink';
import type { FaceRig } from './faceRig';

/** Where a face is drawn, on the head as sculpted (m): eye centre x, y; eye half width, half height; mouth height, scale; brow height over the eye; blush height */
export type FaceMark = 'gap' | 'gold' | 'patch' | 'blank' | 'grill' | 'glow';
const MARKS: Record<FaceMark, number> = { gap: 1, gold: 2, patch: 3, blank: 4, grill: 5, glow: 6 };
export interface FacePlace { eye: [number, number, number, number]; mouth: [number, number]; brow: number; plaster: [number, number] | null; iris: [THREE.ColorRepresentation, THREE.ColorRepresentation]; line: THREE.ColorRepresentation;
  /** what one person's face has: two front teeth and a gap; a gold tooth; a patch over the left eye; every tooth gold; eyes that are lamps; blank bright eyes (and a body that ends in mist) */ mark?: FaceMark;
  /** how heavy the brows are drawn (1 = Kit's) */ browW?: number;
  /** the brows' own colour (the line's when left out): grey, white */ brows?: THREE.ColorRepresentation;
  /** the head as worn: its chin as drawn, its chin on the body, its size */ fit: [number, number, number] }
export const HERO_FACE: FacePlace = { eye: [0.0400, 1.5275, 0.0300, 0.0290], mouth: [1.4645, 0.0335], brow: 0.0405, plaster: [-0.0600, 1.4960], iris: [0x34160c, 0xb5662a], line: 0x34180f, fit: [1.424, 1.414, 1.12] };

export interface SkinUniforms {
  /** eyes: upper lid (his right, his left), lower lid, the shut line's curve */
  uF0: { value: THREE.Vector4 };
  /** gaze x, y, iris size, blush */
  uF1: { value: THREE.Vector4 };
  /** brows: lift, tilt, the left's own lift, 0 */
  uF2: { value: THREE.Vector4 };
  /** mouth: half width, opening, corners, roundness */
  uF3: { value: THREE.Vector4 };
  /** teeth, clench, smirk, 0 */
  uF4: { value: THREE.Vector4 };
  uPEye: { value: THREE.Vector4 }; uPMouth: { value: THREE.Vector4 }; uPPlaster: { value: THREE.Vector3 }; uFit: { value: THREE.Vector3 };
  uIris0: { value: THREE.Color }; uIris1: { value: THREE.Color }; uLine: { value: THREE.Color }; uBrowW: { value: number }; uBrow: { value: THREE.Color };
  /** a rim of coloured light (rgb, strength) */
  uGlow: { value: THREE.Vector4 };
  /** 0..1 how much of a drowned man the mist has taken: it climbs from his feet and closes over his head */
  uGone: { value: number };
}

const PARS_V = /* glsl */ `
attribute vec4 _mark;
varying vec4 vMark;
varying vec3 vRest;
varying vec3 vFaceN;
uniform vec3 uFit;`;
const FACE_N_V = /* glsl */ `
#ifdef USE_SKINNING
  vFaceN = normalize(mat3(modelMatrix) * (skinMatrix * vec4(normalize(mix(normal, vec3(0.0, 0.26, 0.97), 0.86)), 0.0)).xyz);
#else
  vFaceN = normalize(mat3(modelMatrix) * normal);
#endif`;

const PARS_F = /* glsl */ `
varying vec4 vMark;
varying vec3 vRest;
varying vec3 vFaceN;
uniform vec4 uF0; uniform vec4 uF1; uniform vec4 uF2; uniform vec4 uF3; uniform vec4 uF4;
uniform vec4 uPEye; uniform vec4 uPMouth; uniform vec3 uPPlaster;
uniform vec3 uIris0; uniform vec3 uIris1; uniform vec3 uLine; uniform vec3 uBrow; uniform float uBrowW;
uniform vec4 uGlow; uniform float uGone;
uniform vec3 uFit;
float cLit = 0.0; float cRimK = 1.0; float cFace = 0.0; float cFaceNdl = 0.0; float cSkin = 0.0;
float charFaceNdl(float raw, float wrap) { float d = raw + 0.34 - wrap; return wrap + d * mix(0.09, 1.0, smoothstep(0.1, 0.5, abs(d))); }
// skin: a red edge where the light turns away, and a warm shade past it (never grey)
float charWarm(inout vec3 c, float ndl, float sh) {
  float lit = smoothstep(-0.10, 0.16, ndl) * mix(0.35, 1.0, sh), edge = lit * (1.0 - lit) * 4.0;
  c = mix(c, c * mix(vec3(1.12, 0.90, 0.84), vec3(1.0), lit), cSkin);
  c = mix(c, c * vec3(1.08, 0.86, 0.80), edge * 0.5 * cSkin);
  return 0.0;
}
#ifndef TOON_DAB
  #define TOON_DAB (tShadow = mix(tShadow, 1.0, cFace * 0.82), charWarm(diffuseColor.rgb, mix(tNdl, charFaceNdl(cFaceNdl, TOON_WRAP), cFace), tShadow) + cFace * (charFaceNdl(cFaceNdl, TOON_WRAP) - tNdl))
#endif
float cIn(float d, float aa) { return smoothstep(-aa, aa, d); }
vec3 cHex(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }
/** distance (m, + inside) to a stroke from a to b, half widths wa to wb */
float cStroke(vec2 p, vec2 a, vec2 b, float wa, float wb) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return mix(wa, wb, t) - length(p - a - d * t); }

vec3 drawFace(vec3 col, vec2 p) {
  float aa = max(length(fwidth(p)) * 0.6, 1e-5), sd = p.x < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(p.x * sd, p.y);
  // blush: a soft round and three short hatches
  { vec2 b = (q - vec2(uPEye.x * 1.40, uPEye.y - 0.030)) / vec2(0.019, 0.0105); float s = exp(-dot(b, b) * 1.3);
    col = mix(col, col * vec3(1.06, 0.70, 0.62), s * 0.62 * uF1.w);
    float h = 0.0; for (int i = 0; i < 3; i++) { vec2 o = vec2(uPEye.x * 1.34 + float(i) * 0.0058, uPEye.y - 0.0275); h = max(h, cIn(cStroke(q, o + vec2(-0.0016, -0.0026), o + vec2(0.0016, 0.0026), 0.0006, 0.0003), aa)); }
    col = mix(col, cHex(0.86, 0.38, 0.28), h * 0.55 * uF1.w * clamp(1.6 - aa * 900.0, 0.0, 1.0)); }
  // the nose: a short shade on one side of its tip and a touch of light on it
  { float s = cIn(cStroke(p, vec2(0.0060, 1.4950), vec2(0.0010, 1.4928), 0.0007, 0.0014), aa * 1.4); col = mix(col, cHex(0.70, 0.36, 0.22), s * 0.75);
    float l = exp(-dot((p - vec2(-0.0015, 1.4995)) / vec2(0.0035, 0.0030), (p - vec2(-0.0015, 1.4995)) / vec2(0.0035, 0.0030))); col = mix(col, min(col * 1.22 + 0.05, vec3(1.0)), l * 0.55); }
  // ---- the mouth
  {
    float sc = uPMouth.y, w = max(uF3.x, 0.05) * mix(1.0, 0.82, uF3.w);
    vec2 m = (p - vec2(uF4.z * 0.0050, uPMouth.x)) / sc; m.y -= m.x * uF4.z * 0.20;
    float t = clamp(m.x / w, -1.0, 1.0), t2 = t * t, side = w - abs(m.x), ma = aa / sc;
    float cor = uF3.z * 0.34 * w * (t2 - 0.45);
    float arch = pow(max(1.0 - t2, 0.0), mix(0.62, 0.5, uF3.w));
    float top = cor + uF3.y * mix(0.10, 0.42, uF3.w) * arch, bot = cor - uF3.y * mix(0.74, 0.52, uF3.w) * arch;
    float open = smoothstep(0.02, 0.12, uF3.y);
    float in_ = min(min(top - m.y, m.y - bot), side), body = cIn(in_, ma) * open;
    vec3 mc = mix(cHex(0.36, 0.07, 0.06), cHex(0.52, 0.12, 0.10), smoothstep(top, bot, m.y));
    vec2 tg = (m - vec2(0.0, bot - 0.02)) / vec2(w * 0.62, max(uF3.y * 0.40, 0.02)); mc = mix(mc, cHex(0.90, 0.40, 0.34), cIn(1.0 - length(tg), 0.08) * (1.0 - uF4.y));
    float th = mix(min(0.26, uF3.y * 0.46), 9.0, uF4.y); float tooth = cIn(m.y - (top - th), ma) * uF4.x;
    if (uPMouth.w == 1.0) tooth = cIn(min(m.y - (top - mix(max(th, min(0.40, uF3.y * 0.55)), 9.0, uF4.y)), min(0.30 - abs(m.x), abs(m.x) - 0.036)), ma) * uF4.x;   // two front teeth and a gap
    mc = mix(mc, cHex(0.99, 0.97, 0.93) * mix(1.0, 0.86, smoothstep(top - 0.09, top, m.y)), tooth);
    if (uPMouth.w == 2.0) mc = mix(mc, cHex(0.93, 0.68, 0.20) * mix(1.25, 0.8, smoothstep(top - 0.26, top, m.y)), tooth * cIn(0.105 - abs(m.x + 0.26), ma));   // one of gold
    if (uPMouth.w == 5.0) mc = mix(mc, cHex(0.95, 0.70, 0.20) * mix(1.28, 0.72, smoothstep(top - 0.26, top, m.y)) * mix(1.0, 0.62, cIn(0.016 - abs(fract(m.x / 0.17) - 0.5) * 0.17, ma)), tooth);   // he smiles so you can count them
    float bite = cIn(0.012 - abs(m.y - mix(bot, top, 0.46)), ma) * uF4.y * smoothstep(1.0, 0.7, abs(t)); mc = mix(mc, cHex(0.66, 0.50, 0.46), bite * 0.8);
    if (uPMouth.w == 4.0) mc = mix(cHex(0.07, 0.22, 0.25), cHex(0.80, 0.95, 0.88), tooth * 0.8);   // no red in a drowned mouth
    col = mix(col, mc, body);
    // its line: heavier above, ticks at the corners
    float lw = 0.048 * (1.0 - 0.45 * t2), up = lw - abs(m.y - top), lo = lw * 0.62 - abs(m.y - bot);
    float ln = max(cIn(min(up, side + 0.03), ma), cIn(min(lo, side + 0.02), ma) * open);
    vec2 c0 = vec2(w * sign(m.x), cor); ln = max(ln, cIn(cStroke(m, c0 - vec2(0.0, 0.03), c0 + vec2(sign(m.x) * 0.045, 0.045 * uF3.z + 0.01), 0.032, 0.012), ma) * (1.0 - uF3.w));
    col = mix(col, uLine, ln * 0.92);
    float lip = exp(-pow((m.y - bot + 0.24) / 0.07, 2.0)) * smoothstep(0.55, 0.0, abs(t)); col = mix(col, col * vec3(0.90, 0.74, 0.68), lip * 0.5);
  }
  // ---- the eyes
  vec2 e = (q - uPEye.xy) / uPEye.zw; float ea = aa / uPEye.w;
  float open = sd > 0.0 ? uF0.y : uF0.x, x = clamp(e.x, -1.0, 1.0), ax = abs(x);
  float shut = -0.16 - uF0.w * 0.34 * (1.0 - x * x) + 0.10 * x;
  float hi = (1.0 - pow(ax, 2.7)) * 0.98 + 0.13 * x - 0.06, loC = -(1.0 - pow(ax, 2.3)) * 0.94 + 0.10 * x;
  float upY = mix(shut, hi, clamp(open, 0.0, 1.3)), loY = mix(shut, loC, clamp(open * 3.0, 0.0, 1.0)); loY = mix(loY, max(loY, -0.40 + 0.1 * x), uF0.z * step(0.05, open));
  float inE = cIn(min(min(upY - e.y, e.y - loY), 1.0 - abs(e.x)), ea);
  // the fold over the lid
  { float f = 0.032 - abs(e.y - (mix(hi, upY, 0.35) + 0.36 - 0.10 * x * x)); col = mix(col, uLine * 1.8 + 0.04, cIn(min(f, 0.72 - abs(e.x - 0.12)), ea) * 0.55 * smoothstep(0.1, 0.5, open)); }
  vec3 wc = cHex(1.0, 0.985, 0.965); wc *= mix(vec3(1.0), vec3(0.70, 0.66, 0.78), smoothstep(-0.38, -0.02, e.y - upY));
  vec2 g = vec2(e.x * sd - uF1.x, e.y - uF1.y * 0.8 - 0.0);
  g.x -= -0.05 * sd; vec2 ir = g / vec2(0.60, 0.87) / uF1.z; float r = length(ir), ia = ea / 0.6;
  vec3 ic = mix(uIris1, uIris0, smoothstep(-0.55, 0.42, ir.y));
  ic = mix(ic, uIris1 * 1.45 + vec3(0.06, 0.03, 0.0), smoothstep(0.62, 0.0, length((ir - vec2(0.0, -0.56)) / vec2(0.78, 0.46))) * 0.85);
  ic = mix(ic, uIris0 * 0.34, cIn(0.40 - length(ir / vec2(0.92, 1.0)), ia));             // pupil
  ic = mix(ic, uIris0 * 0.42, smoothstep(0.80, 0.93, r));                                  // its dark ring
  ic *= mix(1.0, 0.55, smoothstep(-0.42, 0.0, e.y - upY));                                 // the lid's shadow
  ic = mix(ic, vec3(1.0), cIn(0.30 - length((ir - vec2(-0.32, 0.38)) / vec2(0.92, 1.0)), ia));
  ic = mix(ic, vec3(1.0, 0.93, 0.82), cIn(0.15 - length(ir - vec2(0.36, -0.40)), ia) * 0.9);
  if (uPMouth.w == 4.0) { wc = mix(vec3(0.62, 0.94, 0.84), vec3(0.93, 1.0, 0.96), smoothstep(1.0, 0.2, length(e))); cLit = inE; }
  else if (uPMouth.w == 6.0) { wc = mix(uIris0, uIris1, smoothstep(0.95, 0.15, length(e))); cLit = inE; }
  else wc = mix(wc, ic, cIn(1.0 - r, ia));
  col = mix(col, wc, inE);
  // lashes: a heavy upper band with a flick at its outer end, a light lower line
  float band = mix(0.12, 0.30, smoothstep(-1.0, 0.75, e.x)) * mix(0.62, 1.0, clamp(open * 1.6, 0.0, 1.0));
  float ub = min(min(e.y - upY + 0.05, upY + band - e.y), 0.99 - abs(e.x)); float lash = cIn(ub, ea);
  float ey = mix(shut + 0.02, 0.40, clamp(open, 0.0, 1.0)); lash = max(lash, cIn(cStroke(e, vec2(0.80, ey + 0.055), vec2(1.26, ey - 0.06 * clamp(open, 0.0, 1.0) + 0.03), 0.150, 0.014), ea));
  lash = max(lash, cIn(cStroke(e, vec2(-0.98, mix(shut, -0.18, clamp(open, 0.0, 1.0))), vec2(-0.86, mix(shut, 0.10, clamp(open, 0.0, 1.0))), 0.018, 0.055), ea));
  col = mix(col, uLine * 0.75, lash);
  float ll = cIn(min(min(0.036 - abs(e.y - loY + 0.02), e.x + 0.35), 0.98 - e.x), ea) * smoothstep(0.1, 0.4, open); col = mix(col, uLine, ll * 0.8);
  // ---- the brow
  {
    float lift = uF2.x + (sd > 0.0 ? uF2.z : 0.0); vec2 b = (q - vec2(uPEye.x + 0.0005, uPEye.y + uPMouth.z + lift * 0.0115)) / uPEye.z;
    float a = uF2.y * 0.95; b = vec2(cos(a) * b.x - sin(a) * b.y, sin(a) * b.x + cos(a) * b.y);
    float bt = clamp((b.x + 1.04) / 2.24, 0.0, 1.0), mid = 0.17 * sin(bt * 3.1416 * 0.82) - 0.10 * bt, hw = mix(0.235, 0.045, pow(bt, 1.5)) * smoothstep(-0.02, 0.10, bt + 0.05) * uBrowW;
    float d = min(hw - abs(b.y - mid), min(b.x + 1.04 + (b.y - mid) * 0.35, 1.20 - b.x)); col = mix(col, uBrow * vec3(1.25, 1.1, 1.0), cIn(d, aa / uPEye.z));
  }
  // ---- a patch over his left eye, its strap up over the brow and back under the ear
  if (uPMouth.w == 3.0) {
    vec2 c = uPEye.xy + vec2(0.0005, 0.0015); float st = max(cStroke(p, c + vec2(-0.010, 0.012), vec2(-0.052, 1.612), 0.0030, 0.0026), cStroke(p, c + vec2(0.018, 0.010), vec2(0.100, 1.556), 0.0030, 0.0026)); col = mix(col, cHex(0.17, 0.11, 0.13), cIn(st, aa));
    vec2 b = (p - c) / vec2(0.0268, 0.0232); b.y += 0.10; float pd = 1.0 - pow(pow(abs(b.x), 2.5) + pow(abs(b.y) * (b.y > 0.0 ? 1.22 : 1.0), 2.2), 0.42), pa = aa / 0.024;
    vec3 pc = mix(cHex(0.20, 0.13, 0.15), cHex(0.40, 0.29, 0.31), smoothstep(0.55, 0.0, length(b - vec2(-0.25, 0.30)))); pc = mix(pc, cHex(0.10, 0.06, 0.08), cIn(0.10 - pd, pa)); col = mix(col, pc, cIn(pd, pa));
  }
  // ---- the plaster on his cheek
  if (uPPlaster.z > 0.5) {
    vec2 b = p - uPPlaster.xy; float a = 0.30; b = vec2(cos(a) * b.x + sin(a) * b.y, -sin(a) * b.x + cos(a) * b.y);
    vec2 h = abs(b) - vec2(0.0118, 0.0050) + 0.0026; float d = 0.0026 - length(max(h, 0.0)) - min(max(h.x, h.y), 0.0);
    vec3 pc = mix(cHex(0.95, 0.76, 0.52), cHex(0.98, 0.86, 0.66), cIn(0.0046 - abs(b.x), aa)); vec2 dt = abs(abs(b) - vec2(0.0078, 0.0020)); pc = mix(pc, cHex(0.74, 0.48, 0.30), cIn(0.0006 - length(dt), aa));
    col = mix(col, cHex(0.62, 0.34, 0.20), cIn(d + 0.0009, aa) * 0.85); col = mix(col, pc, cIn(d, aa));
  }
  return col;
}`;

/** after <color_fragment> */
const COLOR_F = /* glsl */ `
{
  // a drowned man's legs go to mist
  if (uPMouth.w == 4.0) { float my = (vRest.y - uFit.x) * uFit.z + uFit.y - uGone * 2.5; if (smoothstep(0.02, 0.46, my) * 0.86 + 0.14 * step(0.46, my) < fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard; }
  // the rim is for what curves away from the eye: a flat panel of coat seen edge-on would be rim all over (1/m)
  float cCurve = length(fwidth(vNormal)) / max(length(fwidth(vViewPosition)), 1e-6);
  cRimK = (1.0 - 0.8 * vMark.y) * smoothstep(2.2, 6.0, cCurve); cFace = vMark.x * smoothstep(0.030, 0.052, vRest.z); cSkin = vMark.z; cFaceNdl = dot(normalize(vFaceN), uSunDir);
  if (cFace > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, drawFace(diffuseColor.rgb, vRest.xy), smoothstep(0.0, 0.4, cFace));
}`;

/** after <normal_fragment_maps>: hair shine, a broken band that slides with the view; gold's two-tone glint */
const SHINE_F = /* glsl */ `
if (vMark.y > 0.5 && vMark.w > 0.5) cLit = 1.0;      // hair and gold at once: a lamp's glass
else if (vMark.y > 0.5) {
  vec3 hn = normalize(normal); float hz = sin(vRest.x * 95.0 + vRest.z * 60.0) * 0.007 + sin(vRest.x * 260.0 - vRest.z * 190.0) * 0.003;
  float hb = (1.0 - smoothstep(0.006, 0.013, abs(vRest.y - 1.640 - hn.y * 0.030 + hz))) * smoothstep(0.15, 0.6, hn.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.55 + vec3(0.13, 0.07, 0.03)), hb * 0.72);
}
if (vMark.w > 0.5 && vMark.y < 0.5) {
  vec3 gn = normalize(normal), gv = normalize(vViewPosition); vec3 gr = reflect(-gv, gn);
  float g1 = smoothstep(0.32, 0.40, gr.y) * (1.0 - smoothstep(0.86, 0.92, gr.y)), g2 = 1.0 - smoothstep(-0.32, -0.16, gr.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.35 + vec3(0.16, 0.12, 0.03)), g1 * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.50, 0.40), g2 * 0.7);
}`;

// a hit's flash is light on the edge, not paint over all of him
const RIM_F = /* glsl */ `
{
  float cRim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0);
  totalEmissiveRadiance = totalEmissiveRadiance * (0.22 + 2.0 * cRim) + uGlow.rgb * uGlow.a * (0.1 + 1.7 * cRim) + diffuseColor.rgb * cLit * 0.9;
}`;

export function charSkin(map: THREE.Texture | null, vertexColors: boolean, marked = false, f: FacePlace = HERO_FACE): { material: THREE.MeshLambertMaterial; uniforms: SkinUniforms } {
  const m = toonMaterial({ rim: 0.75, flat: false, vertexColors }), v4 = () => ({ value: new THREE.Vector4() }); m.map = map;
  const uniforms: SkinUniforms = {
    uF0: { value: new THREE.Vector4(1, 1, 0, 0.6) }, uF1: { value: new THREE.Vector4(0, 0, 1, 0.5) }, uF2: v4(), uF3: { value: new THREE.Vector4(0.62, 0, 0.35, 0) }, uF4: v4(),
    uPEye: { value: new THREE.Vector4(...f.eye) }, uPMouth: { value: new THREE.Vector4(f.mouth[0], f.mouth[1], f.brow, f.mark ? MARKS[f.mark] : 0) }, uPPlaster: { value: new THREE.Vector3(f.plaster?.[0] ?? 0, f.plaster?.[1] ?? 0, f.plaster ? 1 : 0) }, uFit: { value: new THREE.Vector3(...f.fit) },
    uIris0: { value: new THREE.Color(f.iris[0]) }, uIris1: { value: new THREE.Color(f.iris[1]) }, uLine: { value: new THREE.Color(f.line) }, uBrowW: { value: f.browW ?? 1 }, uBrow: { value: new THREE.Color(f.brows ?? f.line) }, uGlow: v4(), uGone: { value: 0 },
  };
  if (!marked) return { material: m, uniforms };
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => key.call(m) + ':char9';
  m.onBeforeCompile = (sh, r) => {
    compile.call(m, sh, r); Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PARS_V}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMark = _mark; vRest = vec3(position.x, position.y - uFit.y, position.z) / uFit.z + vec3(0.0, uFit.x, 0.0);')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n${FACE_N_V}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${PARS_F}`)
      // (seen end-on a lock is all edge: hair keeps a fifth of the rim)
      .replace(/#define TOON_RIM ([\d.]+)/, '#define TOON_RIM ($1 * cRimK)')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOR_F}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SHINE_F}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RIM_F}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>${inkOwnLine(16)}`);
  };
  return { material: m, uniforms };
}

/** The ink line: a dark of the paint under it, about two pixels of a thousand-line screen, never fatter than 7 mm. */
export function charHull(map: THREE.Texture | null, mist = false): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, color: mist ? new THREE.Color(0.24, 0.42, 0.42) : new THREE.Color(0.17, 0.095, 0.10) });
  m.customProgramCacheKey = () => 'char4-hull' + (mist ? ':mist' : ''); const gone = m.userData.gone = { value: 0 };
  m.onBeforeCompile = (sh) => {
    if (mist) sh.uniforms.uGone = gone;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _hull;${mist ? ' varying float vMistY;' : ''}`).replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      transformed += normalize(_hull.xyz) * _hull.w * clamp(length(cameraPosition - modelMatrix[3].xyz - vec3(0.0, 1.0, 0.0)) * 0.0040 / projectionMatrix[1][1], 0.0016, 0.0070);${mist ? ' vMistY = position.y;' : ''}`);
    if (mist) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMistY; uniform float uGone;').replace('#include <color_fragment>', '#include <color_fragment>\n  if (vMistY < 0.44 + uGone * 2.5) discard;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>${inkOwnLine(16)}`);
  };
  return m;
}

export function faceBind(u: SkinUniforms, f: FaceRig): void {
  const n = f.now, k = 1 - f.blink;
  u.uF0.value.set(n.lid * k, n.lid * k * (1 - f.wink), n.low, f.blink > 0.5 && n.lid > 0.3 ? 0.6 : f.wink > 0.5 ? -0.8 : n.arc);
  u.uF1.value.set(f.gx, f.gy, n.iris, n.blush); u.uF2.value.set(n.brow, n.tilt, n.cock, 0);
  u.uF3.value.set(n.mw, n.mo, n.mc, n.mr); u.uF4.value.set(n.mt, n.clench, n.smirk, 0);
}
