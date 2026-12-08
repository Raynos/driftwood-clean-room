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

// ---- §3.2 one haze, read by every solid, the sea, the clouds and the far isles. The first strides
// stay clear (the cel look keeps its colour to the middle distance), the air thins with height
// (scale 140 m, integrated along the ray, so a peak stands clearer than its foot), and it is capped
// under 1 so far land keeps a little of itself. Its colour is the sky's own horizon (sky.ts).
/** §6.6: the net of light on a bed under the sea is drawn, not blurred: bright lines with a soft glow round them. */
export const CAUSTIC_NET = /* glsl */ `
    tC = smoothstep(0.5, 0.68, tC) * 0.7 + tC * 0.3;`;

export const HAZE_PARS = /* glsl */ `
float hazeAmount(float dist, float camY, float y, float cap) {
  float d = dist * dist / (dist + 160.0);
  float t = (y - camY) / 140.0;
  float k = abs(t) < 0.01 ? 1.0 : min((1.0 - exp(-t)) / t, 3.0);
  return min(1.0 - exp(-d * uFogDensity * exp(-max(camY, 0.0) / 140.0) * k), cap);
}`;

// ---- the cel core (docs/LOOK.md "Shading"; bible §10.13, §2.10, §4.1). Smooth normals come from the
// mesh (geo.ts creasedNormals, the terrain's own); these splices turn them into anime cel.

/** one hard light step, its edge about two pixels soft at any distance; TOON_WRAP moves the step round the form (leaves, cloth) */
export const CEL_RAMP = lk(/* glsl */ `
  float tE = clamp(fwidth(tNdl) * 1.5, 0.018, 0.1);
  float tBand = smoothstep(TOON_WRAP - tE, TOON_WRAP + tE, tNdl);
  float tLit = tBand * tShadow * (0.8 + 0.2 * smoothstep(0.05, 0.85, tNdl));`, /* glsl */ `
  float tBand = smoothstep(-0.04, 0.06, tNdl) * 0.78 + smoothstep(0.5, 0.62, tNdl) * 0.22;
  float tLit = tBand * tShadow * (0.66 + 0.34 * smoothstep(0.05, 0.95, tNdl));`);

/** shade is the sky's colour and nearly flat; what faces down takes the ground's warm bounce */
export const CEL_FILL = lk(/* glsl */ `
  vec3 tAmb = uAmbSky * (0.84 + 0.16 * tNw.y) + uAmbGround * (0.5 - 0.5 * tNw.y);`, /* glsl */ `
  vec3 tAmb = mix(uAmbGround, uAmbSky, tNw.y * 0.5 + 0.5);`);

/** the lit sum: a gradient inside each colour (warm where it faces up, cooler toward its base), and shade that keeps its chroma */
export const CEL_SUM = lk(/* glsl */ `
  vec3 tGrad = mix(vec3(0.94, 0.97, 1.05), vec3(1.04, 1.015, 0.95), tNw.y * 0.5 + 0.5);
  float tInShade = 1.0 - clamp(tLit, 0.0, 1.0);
  vec3 tAlb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.18)) * 1.06, tInShade);
  vec3 tCol = tAlb * tGrad * (tAmb + tSun * tLit);`, /* glsl */ `
  vec3 tCol = diffuseColor.rgb * (tAmb + tSun * tLit);`);

/** a coloured rim: a crisp band on the sun side of every curved edge (flat ground at a grazing angle turns no normal, so it is no edge), over a faint soft one */
export const CEL_RIM = lk(/* glsl */ `
  float tFr = 1.0 - max(dot(tNw, tV), 0.0);
  float tCurv = length(fwidth(tNw)) / max(length(fwidth(vWPos)), 1e-5);
  float tEdge = smoothstep(0.6, 0.67, tFr) * smoothstep(0.04, 0.22, tCurv) * smoothstep(-0.15, 0.2, tNdl);
  float tRim = (tEdge * 0.6 + pow(tFr, 3.0) * 0.2 * (0.25 + 0.75 * smoothstep(-0.3, 0.3, tNdl))) * TOON_RIM;
  tCol += uRimColor * tRim * (0.3 + 0.7 * tShadow) * (0.35 + 0.65 * diffuseColor.rgb);`, /* glsl */ `
  float tRim = pow(1.0 - max(dot(tNw, tV), 0.0), 3.0) * (0.25 + 0.75 * smoothstep(-0.3, 0.3, tNdl)) * TOON_RIM;
  tCol += uRimColor * tRim * (0.3 + 0.7 * tShadow) * (0.35 + 0.65 * diffuseColor.rgb);`);
