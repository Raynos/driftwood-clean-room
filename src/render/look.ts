// The V2 look, in one place (bible §1.8b). Every new look term is a named GLSL string spliced
// into the shared chunks (toon.ts) and the other hand-written materials. Under `?look=old`
// each splice is the empty string (or the old text), so the old path compiles as it was.

/** false under `?look=old`: the picture as it was before the remaster */
export const LOOK_NEW: boolean = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'old');
if (typeof document !== 'undefined') document.documentElement.dataset.look = LOOK_NEW ? 'new' : 'old';

/** a splice: the GLSL under the new look, `old` (default nothing) under `?look=old` */
export const lk = (glsl: string, old = ''): string => (LOOK_NEW ? glsl : old);

// ---- §10.5 the bloom mark. The scene target's alpha is 1 - mark: a cleared pixel and every
// opaque or blended material leave it unmarked by default, so only what writes a low alpha
// (an emitter) reaches the bloom's prefilter. Law 9: emitters are lamps, not neon.

/** after gl_FragColor in an opaque lit material: `glow` is the light it gives off itself */
export const MARK_GLOW = (glow: string): string => lk(/* glsl */ `
  gl_FragColor.a = 1.0 - smoothstep(0.05, 0.6, max(${glow}.r, max(${glow}.g, ${glow}.b)));`);

// ---- §2.8 lamp pools: the baked lamp map (lampMap.ts) read as irradiance. Left half of the
// texture is the surface, right half the Dry Deep; alpha is the floor the pool was baked on.

export const LAMP_PARS = (ceilY: number, span: number, n: number, y0Upper: number, y0Lower: number, ySpan: number): string => lk(/* glsl */ `
uniform sampler2D uLampMap;
uniform float uLampK;
/** baked lamp irradiance at a world point with a world normal's y */
vec3 lampPool(vec3 wp, float ny) {
  float deep = step(wp.y, ${(ceilY - 0.5).toFixed(1)});
  vec2 uv = clamp((wp.xz + ${(span / 2).toFixed(1)}) / ${span.toFixed(1)}, ${(0.5 / n).toFixed(6)}, ${(1 - 0.5 / n).toFixed(6)});
  vec4 lm = texture2D(uLampMap, vec2((uv.x + deep) * 0.5, uv.y));
  vec3 e = lm.rgb * 2.0;
  e /= max(1.0 - 0.25 * e, vec3(0.05));
  float dy = wp.y - (mix(${y0Upper.toFixed(1)}, ${y0Lower.toFixed(1)}, deep) + lm.a * ${ySpan.toFixed(1)});
  float near = 1.0 / (dy * dy * 0.012 + 1.0);
  // the map has no roofs: a face that looks up from above the lamp (a roof, a cap) is not lit by it
  float above = max(dy - 2.5, 0.0);
  near /= 1.0 + above * above * 0.2 * smoothstep(0.0, 0.7, ny);
  float facing = mix(0.4, 1.0, smoothstep(-0.7, 0.7, ny));
  // by day the sun washes a lamp out; the Dry Deep never sees the sun
  return e * (near * facing * mix(uLampK, 1.0, deep));
}`);
/** in the lit sum, after the carried lamp */
export const LAMP_READ = lk(/* glsl */ `
  tCol += diffuseColor.rgb * lampPool(vWPos, tNw.y);`);
/** §4.10: an emitter is a lamp, not neon: its own light is bounded at a peak of 3 (a lantern reads about 3 : 2 : 1) */
export const GLOW_BOUND = lk(/* glsl */ `
  tGlow *= min(1.0, 3.0 / max(max(tGlow.r, max(tGlow.g, tGlow.b)), 1e-3));`);
