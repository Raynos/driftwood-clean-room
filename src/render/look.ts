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
/** how lit by lamps this point of the Deep is, 0..1 (0 on the surface): the ground between pools falls back by it */
float lampLit = 1.0;
/** the baked pool's own strength at this point of the Deep (0 on the surface): where lamps flood, the sea's net of light gives way */
float lampFlood = 0.0;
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
  // (and there a lantern is the answer to the sea's blue, so its pool is pushed and drawn: a lit disc with an
  // edge, brighter inside than the glow round it)
  float pk = max(e.r, max(e.g, e.b));
  e *= mix(1.0, 0.75 + 0.85 * smoothstep(0.3, 0.36, pk), deep);
  lampLit = mix(1.0, smoothstep(0.06, 0.34, pk * near), deep);
  lampFlood = deep * smoothstep(0.12, 0.5, pk * near);
  return e * (near * facing * mix(uLampK, 1.7, deep));
}`);
/** in the lit sum, after the carried lamp */
export const LAMP_READ = lk(/* glsl */ `
  vec3 tLamp = lampPool(vWPos, tNw.y);
  #ifndef TOON_LIFT
  // a value drop between pools (critic r4 F2): what no lamp reaches in the Deep keeps the sea's blue a step down
  tCol *= mix(0.62, 1.0, lampLit);
  #endif
  // on the Deep's blue stone a warm lamp would turn grey: there (and only on what is blue) a pool keeps more of its own hue
  float tBlue = clamp((diffuseColor.b - max(diffuseColor.r, diffuseColor.g)) * 5.0, 0.0, 1.0) * step(vWPos.y, CEIL_Y - 0.5);
  tCol += mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.35, 0.45, 0.2)) * 1.15), 0.6 * tBlue) * tLamp;`);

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

/** §6.5: foliage breaks the light step into dabs: clumps of leaf catch the sun past the edge and fall into
 *  shade before it, so a crown's terminator is leafy, not a ruled line. Defined by leaf materials only. */
export const LEAF_PARS = /* glsl */ `
#define TOON_DAB ((texture2D(uNoiseTex, vWPos.xz * 0.37 + vWPos.y * vec2(0.29, 0.33)).r - 0.5) * 0.9)`;
/** Plants built with chosen normals (veg.ts) keep them on both faces of a leaf. */
export const LEAF_NORMAL = /* glsl */ `
  normal *= faceDirection;`;

/** §6.4: wind by height squared, in world metres, the same way for every plant whichever way it was turned:
 *  a slow gust front and a quick flutter. `wind` is metres of sway per metre of height squared. `tread` lays
 *  blades down before the lens and round the hero and the foes near him (uTread), so a fight reads; `duck`
 *  drops a whole clump out of the line from the lens to the hero. */
export const WIND_PARS = /* glsl */ `
uniform vec4 uTread[6];`;
export const windGlsl = (wind: number, tread: boolean, duck: boolean): string => /* glsl */ `{
          vec3 ip = vec3(0.0); vec3 iy = vec3(0.0, 1.0, 0.0); mat3 im = mat3(1.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix[3].xyz; iy = instanceMatrix[1].xyz; im = mat3(instanceMatrix);
          #endif
          float sc = length(iy);
          ${tread ? /* glsl */ `vec3 cd = cameraPosition - ip;
          float lie = smoothstep(0.9, 3.4, length(cd.xz) + max(0.0, cd.y - 2.0) * 0.6);
          for (int i = 0; i < 6; i++) lie = min(lie, 0.22 + 0.78 * smoothstep(uTread[i].z * 0.55, uTread[i].z, length(ip.xz - uTread[i].xy) + abs(ip.y - uTread[i].w) * 0.5));
          transformed.y *= lie;` : ''}
          ${duck ? /* glsl */ `// §9.4: a clump that stands between the lens and the hero drops whole into its root; foliage is never dithered
          vec3 dh = vec3(uTread[0].x, uTread[0].w + 1.0, uTread[0].y) - cameraPosition;
          float dl = length(dh);
          vec3 dp = ip + vec3(0.0, 0.5 * sc, 0.0) - cameraPosition;
          float da = dot(dp, dh / dl);
          transformed *= (da > 0.0 && da < dl - 0.5) ? smoothstep(0.35 + 0.45 * sc, 0.8 + 0.7 * sc, length(dp - dh / dl * da)) : 1.0;` : ''}
          float h = max(transformed.y, 0.0) * sc;
          float ph = ip.x * 0.13 + ip.z * 0.17;
          float gust = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.4;
          float flutter = sin(uTime * 7.0 + (ip.x + position.x) * 2.1 + (ip.z + position.z) * 1.7) * 0.12;
          float amt = ${wind.toFixed(4)} * h * h;
          vec3 push = vec3((gust + flutter) * amt * 0.8, 0.0, -(gust * 0.6 + flutter) * amt * 0.5);
          transformed += (push * im) / (sc * sc);
        }`;

// ---- §2.6 the Dry Deep (toon.ts splices; each is the old line under `?look=old`)
/** which haze a fragment reads: the Dry Deep keeps its own close air; the surface reads the one haze (§3.2) */
export const HAZE_PICK = lk(/* glsl */ `float hf = (cameraPosition.y < CEIL_Y || wpos.y < CEIL_Y) ? 1.0 - exp(-airDist * uFogDensity) : hazeAmount(airDist, cameraPosition.y, wpos.y, 0.9);`,
  /* glsl */ `float hf = 1.0 - exp(-airDist * uFogDensity);`);
/** the Deep's air: teal where the eye looks across and up at the sea standing round it, violet below the eye */
export const DEEP_AIR = lk(/* glsl */ `
  if (cameraPosition.y < CEIL_Y) fogC = mix(uFogColor * vec3(0.8, 0.42, 1.12), uFogColor, smoothstep(-45.0, 12.0, wpos.y - cameraPosition.y));`);
/** the net of light on the Deep's floor is drawn, like the sea bed's (CAUSTIC_NET) */
export const DEEP_NET = lk(/* glsl */ `
    cDeep = smoothstep(0.5, 0.68, cDeep) * 0.75 + cDeep * 0.25;`);
/** §6.6 in the Deep: the net of light the sea's ceiling throws is the floor's material: cells about 3 m across
 *  with thin bright edges that wander (cell noise whose points drift, its domain bent a little so no edge is
 *  ruled), a soft glow round each edge and a white knot at each corner, on everything that faces up: floor,
 *  tiers, rock tops. Where lamps flood the ground the lamp is the light and the net gives way. No draw. */
export const DEEP_CAUSTIC_PARS = lk(/* glsl */ `
/** x: distance to the nearest cell edge, y: to the nearest corner (both in cells) */
vec2 deepCell(vec2 p, float t) {
  p += 0.34 * sin(p.yx * 2.1 + t * 0.6) + 0.19 * sin(p.yx * 4.3 - t * 0.9 + 1.7) + 0.08 * sin((p.x + p.y) * 7.1 + t * 1.3);
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0, d3 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 h = fract(sin(vec2(dot(ip + g, vec2(127.1, 311.7)), dot(ip + g, vec2(269.5, 183.3)))) * 43758.5453);
    vec2 o = g + 0.5 + 0.4 * sin(t + 6.2832 * h) - fp;
    float d = dot(o, o);
    if (d < d1) { d3 = d2; d2 = d1; d1 = d; } else if (d < d2) { d3 = d2; d2 = d; } else if (d < d3) { d3 = d; }
  }
  d1 = sqrt(d1);
  return vec2(sqrt(d2) - d1, sqrt(d3) - d1);
}`);
export const DEEP_CAUSTIC = lk(/* glsl */ `
  #ifndef TOON_NO_WATER
  if (deepAir > 0.5 && tNw.y > 0.3) {
    float cUp = smoothstep(0.5, 0.82, tNw.y);
    float cDist = length(vWPos - cameraPosition);
    float cFar = 1.0 - smoothstep(90.0, 230.0, cDist);
    if (cFar > 0.0) {
      vec2 cc = deepCell((vWPos.xz + vWPos.y * vec2(0.31, 0.17)) / 2.5, uTime * 0.55);
      float cw = clamp(fwidth(cc.x) * 1.2, 0.012, 0.2);
      float cLine = 1.0 - smoothstep(0.028, 0.028 + cw + 0.028, cc.x);
      float cHalo = 1.0 - smoothstep(0.0, 0.34, cc.x);
      float cKnot = (1.0 - smoothstep(0.06, 0.3, cc.y)) * cLine;
      // a line is not one brightness along its length: it swells and nearly breaks, and the breaks drift
      float cBr = 0.5 + 0.5 * sin(vWPos.x * 0.9 + uTime * 0.7 + sin(vWPos.z * 0.7 - uTime * 0.4) * 2.0) * sin(vWPos.z * 1.1 - uTime * 0.5);
      cLine *= 0.3 + 0.7 * smoothstep(0.15, 0.6, cBr);
      // a wide slow swell under the net: it is brighter in places and nearly gone in others, as the ceiling's is
      float cSw = 0.55 + 0.45 * sin(vWPos.x * 0.043 + uTime * 0.21) * sin(vWPos.z * 0.051 - uTime * 0.17);
      float cK = (cLine * 0.5 + cHalo * cHalo * 0.1 + cKnot * 0.34) * (0.55 + 0.45 * cSw) * cFar * cUp * mix(0.4, 1.0, tShadow) * (1.0 - 0.88 * lampFlood) * uCaustics * (1.0 - uNight * 0.6);
      tCol += (diffuseColor.rgb * 0.6 + 0.4) * vec3(0.52, 0.95, 1.0) * cK;
    }
  }
  #endif`);
/** the cave fill on walls: teal from the side the sea's light comes, violet from the other */
export const DEEP_SIDE = lk(/* glsl */ `float tSd = 0.5 + 0.5 * dot(tNw.xz / max(length(tNw.xz), 1e-3), vec2(0.8, 0.6));
    tAmb += tSide * mix(vec3(0.3, 0.16, 0.5), vec3(0.1, 0.4, 0.48), smoothstep(0.25, 0.75, tSd)) * (0.75 + 0.5 * caustic(vWPos.xz * 0.11 + vWPos.y * 0.21, uTime * 0.5)) * (1.0 - uNight * 0.45);`,
  /* glsl */ `tAmb += tSide * vec3(0.17, 0.32, 0.46) * (0.75 + 0.5 * caustic(vWPos.xz * 0.11 + vWPos.y * 0.21, uTime * 0.5)) * (1.0 - uNight * 0.45);`);

/** §2.6c: figures in the dark take a warm fill that grows as the sky dims (uCharLift, set by sky.ts), a little
 *  more from above. Only materials marked by toon.ts markFigure() carry the define. */
export const CHAR_LIFT = lk(/* glsl */ `
  #ifdef TOON_LIFT
    tCol += diffuseColor.rgb * uCharLift * (0.6 + 0.4 * tNw.y);
  #endif`);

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
  #ifdef TOON_DAB
    tNdl += TOON_DAB;
  #endif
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
