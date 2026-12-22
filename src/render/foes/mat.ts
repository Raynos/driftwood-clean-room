// The V3 creatures' skin: the game's toon material over a painted atlas whose alpha carries light and wounds
// (tools/blender/foes/kit.py): 0.78 nothing, up to 1 how much it shines by itself, down to 0.56 how soon a wound opens
// there. `_mark` says what a vertex is: a lamp that can flare, a soft edge (fins), mother-of-pearl, gold.

import * as THREE from 'three';
import { toonMaterial } from '../toon';
import { inkOwnLine } from '../ink';
import { DOOR_NEAR, DOOR_NEAR_CUT } from '../screenDoor';

export interface FoeUniforms {
  /** wounds 0..1, light of its own (1 as painted), the flare of its lamp 0.., 0 */
  uFoe: { value: THREE.Vector4 };
  /** a rim of coloured light (rgb, strength): an elite's ward or frenzy */
  uGlow: { value: THREE.Vector4 };
  uWound: { value: THREE.Color };
}

const COLOR_F = /* glsl */ `
{
  float fA = diffuseColor.a; diffuseColor.a = 1.0; fRimK = 1.0 - 0.75 * vMark.y;
  float w = (0.78 - fA) / 0.22, open = smoothstep(0.0, 0.10, w - (1.0 - uFoe.x)) * step(0.06, w);
  float core = smoothstep(0.06, 0.24, w - (1.0 - uFoe.x)) * step(0.06, w);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.22, 0.12, 0.24), open);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWound * (1.5 + 0.35 * sin(uTime * 5.0)), core);
  float glow = smoothstep(0.80, 0.99, fA);
  fFill = diffuseColor.rgb * (0.07 + 0.12 * vMark.y + glow * uFoe.y * 0.7) + max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) * vec3(0.17, 0.14, 0.58) * 0.8 * vMark.y * (1.0 - glow);
  fFill += mix(diffuseColor.rgb, vec3(1.0, 0.94, 1.0), 0.55) * vMark.x * (0.22 + uFoe.z * 0.8) * uFoe.y;
}`;

const SHINE_F = /* glsl */ `
{
  vec3 fn = normalize(normal), fv = normalize(vViewPosition); float nv = clamp(dot(fn, fv), 0.0, 1.0);
  vec3 iri = 0.5 + 0.5 * cos(6.2832 * (nv * 1.1 + fn.y * 0.25 + vec3(0.02, 0.36, 0.68)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.84 + 0.32 * iri), vMark.z * 0.55);
  if (vMark.w > 0.5) {
    vec3 gr = reflect(-fv, fn);
    float g1 = smoothstep(0.32, 0.40, gr.y) * (1.0 - smoothstep(0.86, 0.92, gr.y)), g2 = 1.0 - smoothstep(-0.32, -0.16, gr.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.35 + vec3(0.10, 0.08, 0.02)), g1 * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.50, 0.46), g2 * 0.55);
  }
}`;

// thin fins let the light through and shade never goes to mud: a little of the paint's own colour, whatever the light.
// a blow's flash is light on the edge, not paint over all of it
const RIM_F = /* glsl */ `
{
  float cRim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0);
  totalEmissiveRadiance = totalEmissiveRadiance * (0.22 + 2.0 * cRim) + uGlow.rgb * uGlow.a * (0.1 + 1.7 * cRim) + fFill;
}`;

export function foeSkin(map: THREE.Texture | null, inkTo: number, wound: THREE.ColorRepresentation): { material: THREE.MeshLambertMaterial; uniforms: FoeUniforms } {
  const m = toonMaterial({ rim: 0.75, flat: false, vertexColors: false, side: THREE.DoubleSide }); m.map = map; m.shadowSide = THREE.DoubleSide;
  const uniforms: FoeUniforms = { uFoe: { value: new THREE.Vector4(0, 1, 0, 0) }, uGlow: { value: new THREE.Vector4() }, uWound: { value: new THREE.Color(wound) } };
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => key.call(m) + ':foe3d'; // (reach and line width are uniforms: one program for every creature)
  m.onBeforeCompile = (sh, r) => {
    compile.call(m, sh, r); Object.assign(sh.uniforms, uniforms, DOOR_NEAR, { uInkTo: { value: inkTo } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _mark;\nvarying vec4 vMark;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMark = _mark;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMark;\nuniform float uInkTo, uDoorNear; uniform vec4 uFoe; uniform vec4 uGlow; uniform vec3 uWound;\nfloat fRimK = 1.0; vec3 fFill = vec3(0.0);')
      .replace('#define TOON_RIM uRim', '#define TOON_RIM (uRim * fRimK)')
      .replace('#include <clipping_planes_fragment>', `${DOOR_NEAR_CUT('length(vViewPosition)')}#include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOR_F}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SHINE_F}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RIM_F}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>${inkOwnLine('uInkTo')}`);
  };
  return { material: m, uniforms };
}

/** The ink line: about two pixels of a thousand-line screen, never fatter than `most` metres. */
export function foeHull(map: THREE.Texture | null, inkTo: number, most: number): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, color: new THREE.Color(0.13, 0.08, 0.13) });
  m.customProgramCacheKey = () => 'foe3-hullb';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, DOOR_NEAR, { uInkTo: { value: inkTo }, uMost: { value: +most.toFixed(4) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _hull; uniform float uMost; varying float vNearD;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      transformed += normalize(_hull.xyz) * _hull.w * clamp(length(cameraPosition - modelMatrix[3].xyz) * 0.0042 / projectionMatrix[1][1], 0.0016, uMost) / max(length(modelMatrix[0].xyz), 0.01);`)
      // fins are sheets with their line painted on: they have no hull
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vNearD = length(mvPosition.xyz);\n  if (_hull.w < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uInkTo, uDoorNear; varying float vNearD;').replace('#include <clipping_planes_fragment>', `${DOOR_NEAR_CUT('vNearD')}#include <clipping_planes_fragment>`).replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a = 1.0;').replace('#include <dithering_fragment>', `#include <dithering_fragment>${inkOwnLine('uInkTo')}`);
  };
  return m;
}
