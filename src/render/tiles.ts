// Painted surface tiles (plan Phase 4c, lane T): seamless hand-painted tiles (tools/tex) in one texture
// array, sampled by world position (triplanar, or the one face it looks along on a phone) and tinted by the
// surface's own vertex colour, so every palette holds. The tile is stored relative to its mean colour
// (bake.py), so it adds painted form (ripples, blades, grain, joints, strata) without moving the colour.
// Detail fades out by 40 m on a phone, where a tile would shimmer at 402 px across (by 90 m on a desktop). Under `?look=old`, or `?tiles=0`,
// nothing here reaches a shader. The GLSL is the `TILES` chunk that toon.ts splices into a material that
// asks for it (`toonMaterial({ tiles: 'terrain' | 'site' })`).
//
// The `aTile` contract, for any mesh that brings its own tile (lane K's Blender kit pieces, merged into a site
// by placeKit; scatter geometry): a per-vertex BufferAttribute named `aTile`, item size 1, Uint8Array, not
// normalized, the same value on all three corners of a triangle. 0 = no tile (the default for a mesh without
// the attribute); 1-17 = the `TILE` layer below + 1 (planks 8, thatch 9, shingles 10, paving 11, rock 6, ...);
// +128 = on faces that look up, lay the painting's rows along world z instead of world x (a deck running
// north). The material must be a toon material with `tiles: 'site'` (sites.ts's is). Site code tags only its
// own code-built vertices (tagSiteTiles); a kit piece's vertices keep exactly the `aTile` it carries.

import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { LOOK_NEW } from './look';
import { pickTier } from './tier';
import { CEIL, THRONE } from '../world/layout';

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
/** tiles are drawn: the new look and not `?tiles=0` */
export const TILES_ON: boolean = LOOK_NEW && q.get('tiles') !== '0';
const PHONE = pickTier(typeof location !== 'undefined' ? location.search : '', typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches).name === 'phone';

/** Layer of each tile in the array: the order of tools/tex/prompts.py TEX. */
export const TILE = {
  sand: 0, sandwet: 1, grass: 2, meadow: 3, path: 4, rock: 5, cliff: 6, planks: 7, thatch: 8, shingles: 9,
  paving: 10, mushcap: 11, bark: 12, sailcloth: 13, rope: 14, deepstone: 15, coral: 16,
} as const;
export type TileName = keyof typeof TILE;
export const TILE_COUNT = 17;
/** metres of world one tile repeat covers, and how strongly its paint shows (1 = as painted) */
const SPAN: Record<TileName, [number, number]> = {
  sand: [5, 0.9], sandwet: [5, 0.8], grass: [4.2, 1.1], meadow: [4.2, 1.1], path: [3.5, 0.85], rock: [4.5, 1.3], cliff: [6, 1.35],
  planks: [2.2, 0.8], thatch: [1.8, 0.9], shingles: [2.2, 0.85], paving: [4.5, 0.85], mushcap: [3, 0.5], bark: [1.6, 0.8],
  sailcloth: [2, 0.6], rope: [0.7, 0.7], deepstone: [6, 1.15], coral: [3, 0.85],
};

/** The shared array: a neutral one-texel placeholder (paint factor 1) until the baked array lands. */
export const TILE_U = {
  uTiles: { value: placeholder() as THREE.Texture },
  /** 0 until the real array is bound, then 1 */
  uTilesK: { value: 0 },
};

function placeholder(): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(new Uint8Array(4 * TILE_COUNT).fill(128), 1, 1, TILE_COUNT);
  t.needsUpdate = true;
  return t;
}

let started = false;
/** Fetch the array for this tier (256 on a phone, 512 on a desktop) and bind it. Fire and forget. */
export function loadTiles(renderer: THREE.WebGLRenderer): void {
  if (!TILES_ON || started) return;
  started = true;
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const loader = new KTX2Loader().setTranscoderPath(base + 'tex/basis/').detectSupport(renderer);
  loader.loadAsync(`${base}tex/tiles-${PHONE ? 256 : 512}.ktx2`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = PHONE ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    TILE_U.uTiles.value = t;
    TILE_U.uTilesK.value = 1;
    (globalThis as { __dwTiles?: unknown }).__dwTiles = { ...(t.image as { width: number; depth?: number }), format: t.format };
    loader.dispose();
  }).catch((e) => { console.warn('tiles: not loaded', e); (globalThis as { __dwTiles?: unknown }).__dwTiles = String(e); loader.dispose(); });
}

const f = (v: number) => v.toFixed(3);
const spanGlsl = (): string => {
  const names = Object.keys(TILE) as TileName[];
  return `const float TILE_SPAN[${TILE_COUNT}] = float[](${names.map((n) => f(1 / SPAN[n][0])).join(', ')});
const float TILE_K[${TILE_COUNT}] = float[](${names.map((n) => f(SPAN[n][1])).join(', ')});`;
};

/** vertex head and body for a material whose geometry carries `aTile` (layer + 1; 0 = none) */
export const TILES_VERT_PARS = `attribute float aTile;\nvarying float vTile;\n`;
export const TILES_VERT = `vTile = aTile;\n`;

/** fragment head: the array, the per-tile scales, and the sampler (biplanar-free: one face on a phone) */
export const TILES_PARS = (mode: 'terrain' | 'site'): string => /* glsl */ `
uniform highp sampler2DArray uTiles;
uniform float uTilesK;
${mode === 'site' ? 'varying float vTile;' : ''}
${spanGlsl()}
${PHONE ? '#define TILES_PHONE' : ''}
#define TILE_BIAS ${PHONE ? '0.6' : '0.0'}
vec3 tileAt(vec2 uv, float layer) { return texture(uTiles, vec3(uv, layer), TILE_BIAS).rgb * 2.0; }
/** the tile's paint at world point p with world normal n; side faces keep the painting's up as world up, and
 *  a grained tile (wood boards) turns its grain to run up a post or a wall */
vec3 tilePaintT(vec3 p, vec3 n, int layer, bool turnSide, bool turnTop, float s);
vec3 tilePaint(vec3 p, vec3 n, int layer, bool turnSide, float s) { return tilePaintT(p, n, layer, turnSide, false, s); }
/** as tilePaint; turnTop lays the painting's rows along world z on faces that look up (a deck running north) */
vec3 tilePaintT(vec3 p, vec3 n, int layer, bool turnSide, bool turnTop, float s) {
  float L = float(layer);
  vec3 a = abs(n);
  #ifdef TILES_PHONE
    vec2 uv = a.y > max(a.x, a.z) ? (turnTop ? p.zx : p.xz) : (a.x > a.z ? vec2(p.z, -p.y) : vec2(p.x, -p.y));
    if (turnSide && a.y <= max(a.x, a.z)) uv = uv.yx;
    return tileAt(uv * s, L);
  #else
    vec3 w = a * a; w *= w; w /= dot(w, vec3(1.0));
    vec3 c = vec3(0.0); float ws = 0.0;
    if (w.y > 0.03) { c += w.y * tileAt((turnTop ? p.zx : p.xz) * s, L); ws += w.y; }
    if (w.x > 0.03) { vec2 uv = vec2(p.z, -p.y); c += w.x * tileAt((turnSide ? uv.yx : uv) * s, L); ws += w.x; }
    if (w.z > 0.03) { vec2 uv = vec2(p.x, -p.y); c += w.z * tileAt((turnSide ? uv.yx : uv) * s, L); ws += w.z; }
    return c / max(ws, 1e-3);
  #endif
}
/** the near paint at its painted size: ground until its repeat would show (a phone hands over sooner, so a
 *  pixel pays for one tile) */
float tileFade(float d) { return uTilesK * (1.0 - smoothstep(${PHONE ? '26.0, 38.0' : '60.0, 100.0'}, d)); }
/** the far layer: the same painting at three times the size, held to the golden frames' distance (150-250 m)
 *  and gone into the haze by 440 m; on a phone it starts where the near paint ends */
float tileMacro(float d) { return uTilesK * smoothstep(${PHONE ? '36.0, 48.0' : '45.0, 95.0'}, d) * (1.0 - smoothstep(280.0, 440.0, d)); }
/** a site's paint (boards, shingles, dressed stone) keeps its true size and holds as far: mips soften it */
float tileSiteFade(float d) { return uTilesK * (1.0 - smoothstep(220.0, 340.0, d)); }
#define TILE_MACRO_SPAN 0.3
#define TILE_MACRO_K 1.0
/** value noise from arithmetic alone (no fetch: a phone's one fetch is the tile) */
float tileHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tileVN(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tileHash(i), tileHash(i + vec2(1.0, 0.0)), f.x), mix(tileHash(i + vec2(0.0, 1.0)), tileHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** paint strengths over 1 push the painting's own contrast (stone and turf at chase distance) */
vec3 tileMix(vec3 p, float k) { return max(mix(vec3(1.0), p, k), vec3(0.0)); }
`;

/**
 * The `TILES` chunk body, run after a material's own paint (terrain: GROUND_PAINT) and before the light.
 * Terrain picks its tile per pixel: turf (with meadow patches), sand (wet by the waterline), path, and on
 * steep ground the terrain's own rock weight `gpRockW` (GROUND_PAINT) picks rock or cliff (stone in the Dry
 * Deep); the pick is crisp, so a pixel pays for one tile. A site reads its tile from the vertex (`aTile`).
 */
export const TILES_FRAG = (mode: 'terrain' | 'site'): string => mode === 'terrain' ? /* glsl */ `
  {
    float tlD = length(cameraPosition - vWPos), tlF = tileFade(tlD), tlM = tileMacro(tlD);
    if (tlF + tlM > 0.004 && max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) <= 1.0) {
      vec3 tlN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      vec3 tlC = vColor.rgb;
      float tlNs = tileVN(vWPos.xz * 0.03);
      bool tlDeep = vWPos.y < ${f(CEIL - 0.5)};
      int tl;
      // the Throne's cut terraces and arena floor are dressed stone; the Deep's other rock is rock, as above
      bool tlThrone = tlDeep && length(vWPos.xz - vec2(${f(THRONE.x)}, ${f(THRONE.z)})) < 76.0;
      if (tlThrone) tl = ${TILE.deepstone};
      else if (gpRockW > 0.5) tl = tlN.y < 0.55 ? ${TILE.cliff} : ${TILE.rock};
      else {
        float tlTurf = tlC.g - max(tlC.r, tlC.b);
        float tlLum = dot(tlC, vec3(0.3, 0.55, 0.15));
        float tlChroma = max(tlC.r, max(tlC.g, tlC.b)) - min(tlC.r, min(tlC.g, tlC.b));
        // the turf's edge is ragged, as GROUND_PAINT cuts its stone: a noise bends the line
        float tlEdge = (tileVN(vWPos.xz * 0.35) - 0.5) * 0.06;
        if (!tlDeep && vWPos.y < uSeaLevel - 1.5 && tlChroma > 0.42 * max(tlC.r, max(tlC.g, tlC.b))) tl = ${TILE.coral};
        else if (tlTurf > 0.08 + tlEdge) tl = tlNs > 0.6 ? ${TILE.meadow} : ${TILE.grass};
        else if (tlDeep) tl = tlLum < 0.22 ? ${TILE.rock} : ${TILE.sand};
        // earth: dark ground, and olive ground that is no beach (green nearly as strong as red; the atoll's white sand is paler)
        else if (tlLum < 0.36 || (tlC.g > 0.86 * tlC.r && tlLum < 0.6)) tl = ${TILE.path};
        else if (tlLum < 0.75 && (tlC.r - tlC.b) < 0.48 * tlC.r) tl = ${TILE.paving}; // Port Barnacle's paved levels
        else tl = vWPos.y < uSeaLevel + 0.9 + (tlNs - 0.5) * 1.6 ? ${TILE.sandwet} : ${TILE.sand};
      }
      if (tlF > 0.004) diffuseColor.rgb *= tileMix(tilePaint(vWPos, tlN, tl, false, TILE_SPAN[tl]), TILE_K[tl] * tlF);
      // far off the ground keeps the painting's large shapes (dune bands, strata, flagstones, turf strokes), with
      // a slow mottle of light and dark so a wide shot's ground is never one flat colour
      if (tlM > 0.004) {
        bool tlTurfT = tl == ${TILE.grass} || tl == ${TILE.meadow};
        diffuseColor.rgb *= tileMix(tilePaint(vWPos, tlN, tl, false, TILE_SPAN[tl] * TILE_MACRO_SPAN), TILE_K[tl] * TILE_MACRO_K * (tlTurfT ? 0.75 : 1.0) * tlM);
        diffuseColor.rgb *= 1.0 + (tileVN(vWPos.xz * 0.045) + 0.5 * tileVN(vWPos.xz * 0.13) - 0.75) * 0.22 * tlM;
      }
    }
  }` : /* glsl */ `
  if (vTile > 0.5) {
    float tlF = tileSiteFade(length(cameraPosition - vWPos));
    if (tlF > 0.004 && max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) <= 1.0) {
      bool tlTurn = vTile > 127.5;
      int tl = int(vTile - (tlTurn ? 128.0 : 0.0) + 0.5) - 1;
      vec3 tlN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      diffuseColor.rgb *= tileMix(tilePaintT(vWPos, tlN, tl, tl == ${TILE.planks}, tlTurn, TILE_SPAN[tl]), TILE_K[tl] * tlF);
    }
  }`;

// ---- which tile a site triangle wears, from its colour and the way it faces (sites.ts, after build).
// Kit pieces and lane K's baked props carry only vertex colour, so the tile is read off it: the kit's
// palettes (models/kit.ts WOOD, STONE, roofs, cloth) fall in clear hue and saturation families.
const _c = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3();

/** Tile (layer + 1, 0 = none) for one triangle: linear vertex colour and world face normal y. */
export function siteTileOf(r: number, g: number, b: number, ny: number, deep: boolean): number {
  if (Math.max(r, g, b) > 1.0) return 0; // an emitter keeps its glow
  _c.setRGB(r, g, b, THREE.LinearSRGBColorSpace).getHSL(_hsl, THREE.SRGBColorSpace);
  const { h, s, l } = _hsl;
  const hd = h * 360;
  if (l < 0.07 || l > 0.97) return 0;
  const slope = ny > 0.25 && ny < 0.97;
  // stone: grey and near-grey, and the Dry Deep's blue-violet dressed stone
  // the Dry Deep's pale lavender and cream (mushroom stems, gills, palace whites) stay smooth
  if (deep && l > 0.74 && ((hd > 220 && hd < 300) || (hd >= 18 && hd <= 50))) return 0;
  if (s < 0.16 || (deep && hd > 220 && hd < 290 && s < 0.45)) return 1 + (deep ? TILE.deepstone : ny > 0.7 ? TILE.paving : TILE.rock);
  // straw and wood: warm hues; but the port's warm sandstone (STONE.warm: castle, towers, stairs) holds its own
  // linear channel ratios, which no WOOD shade shares, so it is stone
  if (hd >= 18 && hd <= 50 && r > 0 && g / r > 0.655 && g / r < 0.73 && b / r > 0.36 && b / r < 0.45) return 1 + (ny > 0.7 ? TILE.paving : TILE.rock);
  if (hd >= 18 && hd <= 50) {
    if (slope && s > 0.55 && s < 0.72 && l > 0.45) return 1 + TILE.thatch;
    if (l > 0.85) return 0; // lime plaster and whitewash stay smooth
    if (l > 0.8 && s < 0.6) return 1 + TILE.sailcloth;
    if (s < 0.72 && l < 0.82) return 1 + TILE.planks;
  }
  // coloured roofs; in the Dry Deep a coloured dome is a mushroom cap
  if (deep && s > 0.45 && ny > 0.25) return 1 + TILE.mushcap;
  if (slope && s > 0.3) return 1 + TILE.shingles;
  // pale cloth of any tint (tents, awnings, sails)
  if (l > 0.72 && l < 0.86 && s < 0.6) return 1 + TILE.sailcloth;
  return 0;
}

/** Tile for a plant's triangle (scatter.ts trees, palms, rocks): brown wood is bark, the rest is left alone. */
export function plantTileOf(r: number, g: number, b: number): number {
  if (Math.max(r, g, b) > 1.0) return 0;
  _c.setRGB(r, g, b, THREE.LinearSRGBColorSpace).getHSL(_hsl, THREE.SRGBColorSpace);
  const hd = _hsl.h * 360;
  return hd >= 12 && hd <= 45 && _hsl.s > 0.15 && _hsl.s < 0.75 && _hsl.l > 0.12 && _hsl.l < 0.66 ? 1 + TILE.bark : 0;
}

/** `aTile` on a scatter type's geometry (any layout: indexed or not), from `plantTileOf` per vertex. */
export function tagPlantTiles(g: THREE.BufferGeometry): void {
  if (!TILES_ON || g.getAttribute('aTile')) return;
  const c = g.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!c) return;
  const out = new Uint8Array(c.count);
  for (let i = 0; i < c.count; i++) out[i] = plantTileOf(c.getX(i), c.getY(i), c.getZ(i));
  g.setAttribute('aTile', new THREE.BufferAttribute(out, 1));
}

/** Write `aTile` on a built, non-indexed site geometry (layer + 1 per vertex, 0 = untextured). Only the
 *  first `upTo` vertices are read (the code-built part): Blender kit pieces (render/kit/pieces.ts placeKit)
 *  are appended after it with their own baked paint, and stay untiled unless they bring an `aTile` of their own. */
export function tagSiteTiles(g: THREE.BufferGeometry, deep: boolean, upTo = Infinity): void {
  if (!TILES_ON) return;
  const p = g.getAttribute('position') as THREE.BufferAttribute, c = g.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!c) return;
  const out = new Uint8Array(p.count);
  // kit pieces that bring their own `aTile` (the contract in this file's header) keep it
  const own = g.getAttribute('aTile') as THREE.BufferAttribute | undefined;
  if (own) for (let i = Math.min(p.count, upTo); i < p.count; i++) out[i] = own.getX(i);
  for (let i = 0; i + 2 < Math.min(p.count, upTo); i += 3) {
    _a.fromBufferAttribute(p, i + 1).sub(_n.fromBufferAttribute(p, i));
    _b.fromBufferAttribute(p, i + 2).sub(_n);
    _n.crossVectors(_a, _b);
    const ln = _n.length();
    const ny = ln > 0 ? Math.abs(_n.y / ln) : 0;
    const r = (c.getX(i) + c.getX(i + 1) + c.getX(i + 2)) / 3, gg = (c.getY(i) + c.getY(i + 1) + c.getY(i + 2)) / 3, b = (c.getZ(i) + c.getZ(i + 1) + c.getZ(i + 2)) / 3;
    let t = siteTileOf(r, gg, b, ny, deep);
    // a board that looks up runs the way its triangle's longer leg runs (the hypotenuse is the diagonal):
    // boards running nearer world z than x take the turned rows (+128)
    if (t === 1 + TILE.planks && ny > 0.7) {
      _e.subVectors(_b, _a);
      const legs = [_a, _b, _e].sort((u, v) => v.lengthSq() - u.lengthSq());
      const long = legs[1];
      if (Math.abs(long.z) > Math.abs(long.x)) t += 128;
    }
    out[i] = out[i + 1] = out[i + 2] = t;
  }
  g.setAttribute('aTile', new THREE.BufferAttribute(out, 1));
}
