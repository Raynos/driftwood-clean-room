// The world's ink line (bible §10.12; docs/LOOK.md "Shading"): the drawn edge of the anime cel look on
// silhouettes, cliff lips, roofs, rocks and props, from the depth buffer alone. No normal pass, no extra
// target, no draw: five depth reads spliced into the post chain's final pass (post.ts). Characters keep
// their own ink hull (models/charMaterial.ts outlineMaterial); the line here falls on the hull, not beside it.
//
// The line: w = near/z is linear across the screen on any plane, so its second difference is 0 except at
// a silhouette (kept on the nearer side only, so a blade of grass is not ringed) or at a fold. Thin and
// dark, tinted by the colour beneath, gone with distance and haze.
//
// The veil: what the line must not cross. The scene target's alpha already carries 1 - glow mark
// (look.ts MARK_GLOW), so an emitter (alpha 0) takes no line. Blended things write no depth, so the line
// would run through them: `veilBlend()` makes every alpha-blended draw add its coverage to the target's
// alpha instead of leaving it at 1, and the line is veiled by what is over 1. Water hides the sea bed's
// lines by its own opacity, a waterfall the cliff behind it, smoke the wall behind it. The bloom's
// prefilter clamps alpha to 0..1, so the mark reads as it did. The sky clears depth to far: no line.
//
// Off under `?look=old`. `?ink=0` leaves it off to compare; `?ink=only` shows the line alone on paper.

import * as THREE from 'three';
import { LOOK_NEW } from './look';

const ASK = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('ink') : null;
export const INK = LOOK_NEW && ASK !== '0';
const ONLY = ASK === 'only';

/** fragment head of the final pass. `wide`: the target is multisampled, so the veil is read at the line's own taps */
export const INK_PARS = (wide: boolean): string => /* glsl */ `
      uniform sampler2D tDepth;
      uniform vec4 uInk;     // near, far, one device pixel in uv (x, y)
      uniform vec4 uInkK;    // haze density, device pixels per css pixel, far fade start and end (m)
      float inkW(vec2 p) { return 1.0 - texture2D(tDepth, p).r * (1.0 - uInk.x / uInk.y); }
      float inkVeil(float a) { return clamp(1.0 - abs(a - 1.0), 0.0, 1.0); }
      float inkLine(vec2 uv, float sceneA) {
        float wc = inkW(uv);
        float z = uInk.x / max(wc, 1e-7);
        float hz = z * z / (z + 160.0);
        float fade = (1.0 - smoothstep(uInkK.z, uInkK.w, z)) * exp(-hz * uInkK.x * 2.5) * inkVeil(sceneA);
        if (fade < 0.01) return 0.0;
        // a hand's pressure along the stroke, from the screen and the depth (it rides with the surface)
        float wob = sin(uv.y * 173.0 + z * 0.9) * sin(uv.x * 131.0 - z * 0.7);
        float r = mix(2.6, 1.3, smoothstep(4.0, 50.0, z)) * uInkK.y;
        vec2 dx = vec2(uInk.z * r, 0.0), dy = vec2(0.0, uInk.w * r);
        float xa = inkW(uv - dx), xb = inkW(uv + dx), ya = inkW(uv - dy), yb = inkW(uv + dy);
        float ex = (2.0 * wc - xa - xb) / wc, ey = (2.0 * wc - ya - yb) / wc;
        float sil = smoothstep(0.02, 0.045, max(ex, ey));
        // a fold (a roof's ridge, a cliff's lip, a step's nose): the same difference, smaller, and only where the
        // slope itself turns by more than half: ground seen at a glancing angle is one long slope whose facets
        // each turn it a little, and those are the mesh, not the drawing
        float fold = max(ex - 0.5 * abs(xb - xa) / wc, ey - 0.5 * abs(yb - ya) / wc);
        float crease = smoothstep(0.003, 0.008, fold) * (1.0 - smoothstep(60.0, 160.0, z)) * 0.75;${wide ? /* glsl */ `
        vec4 va = vec4(texture2D(tScene, uv - dx).a, texture2D(tScene, uv + dx).a, texture2D(tScene, uv - dy).a, texture2D(tScene, uv + dy).a);
        va = clamp(1.0 - abs(va - 1.0), 0.0, 1.0);
        fade *= min(min(va.x, va.y), min(va.z, va.w));` : ''}
        return max(sil, crease) * (0.9 + 0.2 * wob) * fade;
      }`;

/** fragment body of the final pass, after the grade and before the vignette: `c` the graded colour, `sc` the scene texel, `uv` its place */
export const INK_APPLY = /* glsl */ `
        {
          float line = clamp(inkLine(uv, sc.a), 0.0, 1.0);
          // the ink is the colour beneath, darkened: never lighter than a dark scene (it would glow at night)
          vec3 ink = min(vec3(0.05, 0.03, 0.045) + c * 0.10, c * 0.32);
          c = mix(${ONLY ? 'vec3(0.86, 0.82, 0.72)' : 'c'}, ink, line * 0.95);
        }`;

export function inkUniforms(): Record<string, THREE.IUniform> {
  return { tDepth: { value: null }, uInk: { value: new THREE.Vector4(0.3, 9500, 1, 1) }, uInkK: { value: new THREE.Vector4(0.0016, 1, 110, 340) } };
}

/** each frame, before the final pass. `deep`: 0..1 the camera is in the Dry Deep, where the air is water-thick and the line goes sooner */
export function inkUpdate(u: Record<string, THREE.IUniform>, camera: THREE.PerspectiveCamera, rt: THREE.WebGLRenderTarget, pixelRatio: number, haze: number, deep: number): void {
  u.tDepth.value = rt.depthTexture;
  (u.uInk.value as THREE.Vector4).set(camera.near, camera.far, 1 / rt.width, 1 / rt.height);
  (u.uInkK.value as THREE.Vector4).set(haze, pixelRatio, 110 + (45 - 110) * deep, 340 + (150 - 340) * deep);
}

/**
 * The veil (see the head of this file): from here on, every alpha-blended draw adds its coverage to the
 * target's alpha, and an additive draw leaves alpha alone (its alpha is a weight, not a coverage). One
 * place, for every material of every lane: three sets its blend through `blendFuncSeparate`, and its
 * normal blend's alpha factors (ONE, ONE_MINUS_SRC_ALPHA) leave a covered pixel's alpha at 1, which
 * tells the line nothing. Colour factors are passed through untouched: the picture does not change.
 */
export function veilBlend(gl: WebGLRenderingContext | WebGL2RenderingContext): void {
  const base = gl.blendFuncSeparate.bind(gl);
  gl.blendFuncSeparate = (src: number, dst: number, srcA: number, dstA: number): void => {
    if (srcA === gl.ONE && dstA === gl.ONE_MINUS_SRC_ALPHA) base(src, dst, gl.ONE, gl.ONE);
    else if (srcA === gl.ONE && dstA === gl.ONE && dst === gl.ONE) base(src, dst, gl.ZERO, gl.ONE);
    else base(src, dst, srcA, dstA);
  };
}

/**
 * Last in the fragment shader of a thing that carries its own ink hull (a character, a creature): within
 * `reach` metres, where its hull is drawn, the world's line leaves it alone (alpha 2 is "veiled, not
 * glowing"); past that the hull is gone and the world's line takes over. A glowing pixel keeps its mark.
 */
export const inkOwnLine = (reach: number): string => (INK ? /* glsl */ `
  if (gl_FragColor.a > 0.999) gl_FragColor.a = 2.0 - smoothstep(${(reach * 0.75).toFixed(1)}, ${(reach * 1.1).toFixed(1)}, 1.0 / gl_FragCoord.w);` : '');
