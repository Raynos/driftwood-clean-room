// The character material: the game's toon material with smooth normals, plus two things a
// character needs that a rock does not. A painted face (face.ts) laid on the head by the face
// plane in `aChar`: base, eye white, iris (moved by the gaze), lids and brows, mouth. And a shine
// band on hair, a ring that follows the view the way an anime highlight does.
// It wraps toonMaterial() at three's own chunk points, so toon.ts needs no change and one
// program serves every character.

import * as THREE from 'three';
import { toonMaterial } from '../toon';
import { inkOwnLine } from '../ink';
import { CELL, FACE, FACE_ROWS } from './face';

export interface FaceUniforms {
  uFaceMap: { value: THREE.Texture | null };
  /** eye cell: centre x, y and half size x, y on the face plane (head radii) */
  uFaceEye: { value: THREE.Vector4 };
  uFaceMouth: { value: THREE.Vector4 };
  /** lid cell, white cell, mouth cell, 1 = the model's right eye is covered */
  uFaceSt: { value: THREE.Vector4 };
  /** iris shift x, y (cell units), eye glow */
  uFaceGaze: { value: THREE.Vector3 };
  /** the brow: its rest height over the eye's middle, its lift (cell units), its tilt (radians, + = the inner end up) */
  uFaceBrow: { value: THREE.Vector3 };
  /** the costume's paint (costume.ts): four tiles */
  uCostMap: { value: THREE.Texture | null };
  /** a rim of coloured light over the body: rgb and strength (a ward, a frenzy); none if left out */
  uGlow?: { value: THREE.Vector4 };
  /** how much of the light a glass body lets through where it faces the lens (0: none; needs a blended material) */
  uGlassA?: { value: number };
}

const PARS_V = /* glsl */ `
attribute vec4 aChar;
attribute vec3 aTex;
attribute vec2 aBake;
varying vec2 vBake;
varying vec4 vChar;
varying vec3 vTex;
varying vec3 vFaceN;`;

/** after <skinnormal_vertex>: the face's own normal for light, nearly one direction (forward and a little up) with a trace of the head's round */
const FACE_N_V = /* glsl */ `
#ifdef USE_SKINNING
  vFaceN = normalize(mat3(modelMatrix) * (skinMatrix * vec4(normalize(mix(normal, vec3(0.0, 0.28, 0.96), 0.84)), 0.0)).xyz);
#else
  vFaceN = normalize(mat3(modelMatrix) * normal);
#endif`;

const PARS_F = /* glsl */ `
varying vec4 vChar;
varying vec3 vTex;
varying vec2 vBake;
varying vec3 vFaceN;
uniform sampler2D uFaceMap;
uniform sampler2D uCostMap;
uniform vec3 uFaceBrow;
uniform vec4 uGlow;
uniform float uGlassA;
// the face does not take the body's light step: its own flat normal, leaning to the lit side, and near the step
// the change is spread over the whole face (a soft cheek shadow, never a line across the nose)
float cFace = 0.0;
float cFaceNdl = 0.0;
float charFaceNdl(float raw, float wrap) { float d = raw + 0.34 - wrap; return wrap + d * mix(0.09, 1.0, smoothstep(0.1, 0.5, abs(d))); }
#ifndef TOON_DAB
  // (a cast shadow, a hat's brim, only shades the face softly: the comma keeps this inside the one hook the ramp offers)
  #define TOON_DAB (tShadow = mix(tShadow, 1.0, cFace * 0.62), cFace * (charFaceNdl(cFaceNdl, TOON_WRAP) - tNdl))
#endif
uniform vec4 uFaceEye;
uniform vec4 uFaceMouth;
uniform vec4 uFaceSt;
uniform vec3 uFaceGaze;
vec4 faceCell(float i, vec2 uv) {
  uv = clamp(uv, 0.03, 0.97);
  return texture2D(uFaceMap, vec2((mod(i, 4.0) + uv.x) * 0.25, 1.0 - (floor(i / 4.0) + 1.0 - uv.y) / ${FACE_ROWS.toFixed(1)}));
}`;

/** after <color_fragment>: the face, layer by layer, into the albedo */
const FACE_F = /* glsl */ `
if (vTex.z > -0.5) {
  // costume paint: tiles 0 print and 2 weave repeat both ways, 1 band along its run, 3 emblem lies once
  float ct = floor(vTex.z + 0.5);
  vec2 cw = vTex.xy;
  vec2 cu = ct > 2.5 ? clamp(cw, 0.0, 1.0) : vec2(fract(cw.x), abs(ct - 1.0) < 0.5 ? clamp(cw.y, 0.0, 1.0) : fract(cw.y));
  cu = (cu * 0.94 + 0.03 + vec2(mod(ct, 2.0), floor(ct * 0.5))) * 0.5;
  vec4 cc = textureGrad(uCostMap, cu, dFdx(cw) * 0.47, dFdy(cw) * 0.47);
  float cin = ct > 2.5 ? step(0.0, cw.x) * step(cw.x, 1.0) * step(0.0, cw.y) * step(cw.y, 1.0) : 1.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, cc.rgb, cc.a * cin);
}
{
  // the bake (bake.ts) paints the albedo, so the light's bands stay flat: a crease or a contact goes darker and
  // toward plum, a groove a little more, a turned edge catches a paler line. The painted face keeps most of it off.
  float bkFace = 1.0 - 0.8 * min(vChar.z, 1.0);
  float bkShade = (1.0 - smoothstep(0.3, 0.96, vBake.x)) * bkFace;
  vec3 bkC = diffuseColor.rgb;
  bkC *= mix(vec3(1.0), vec3(0.5, 0.37, 0.5), bkShade);
  bkC *= 1.0 - 0.2 * smoothstep(0.1, 0.7, -vBake.y) * bkFace;
  bkC = mix(bkC, max(bkC, min(bkC * 1.24 + 0.07, vec3(1.0))), smoothstep(0.26, 0.8, vBake.y) * bkFace);
  diffuseColor.rgb = bkC;
}
{
  float fm = min(vChar.z, 1.0);
  cFace = fm; cFaceNdl = dot(normalize(vFaceN), uSunDir);
  vec2 fp = vChar.xy;
  vec2 bu = (fp - vec2(0.0, ${FACE.baseY.toFixed(3)})) / vec2(${FACE.baseW.toFixed(3)}, ${FACE.baseH.toFixed(3)}) * 0.5 + 0.5;
  vec4 fb = texture2D(uFaceMap, vec2(clamp(bu.x, 0.01, 0.99), clamp(bu.y, 0.02, 0.98) * ${(2 / FACE_ROWS).toFixed(4)}));
  diffuseColor.rgb = mix(diffuseColor.rgb, fb.rgb, fb.a * fm * step(abs(bu.x - 0.5), 0.5) * step(abs(bu.y - 0.5), 0.5));
  float fsx = fp.x < 0.0 ? -1.0 : 1.0;
  vec2 fe = (vec2(abs(fp.x), fp.y) - uFaceEye.xy) / uFaceEye.zw;
  float inE = fm * step(abs(fe.x), 1.0) * step(abs(fe.y), 1.0) * (1.0 - uFaceSt.w * step(fp.x, 0.0));
  vec2 fcu = fe * 0.5 + 0.5;
  vec4 fwh = faceCell(uFaceSt.y, fcu);
  // the iris is not mirrored, so both eyes carry their highlight on the same side, and both look the same way
  vec4 fir = faceCell(${CELL.iris.toFixed(1)}, vec2(fe.x * fsx, fe.y) * 0.5 + 0.5 - uFaceGaze.xy);
  vec4 fld = faceCell(uFaceSt.x, fcu);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(fwh.rgb, fir.rgb, fir.a), fwh.a * inE);
  diffuseColor.rgb += fir.rgb * (fir.a * fwh.a * inE * uFaceGaze.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, fld.rgb, fld.a * inE);
  // the brow, its own layer: lifted and tilted by the expression
  vec2 fbp = vec2(fe.x, fe.y - uFaceBrow.x - uFaceBrow.y);
  float fbs = sin(uFaceBrow.z), fbc = cos(uFaceBrow.z);
  fbp = vec2(fbc * fbp.x - fbs * fbp.y, fbs * fbp.x + fbc * fbp.y);
  vec4 fbr = faceCell(${CELL.brow.toFixed(1)}, fbp * 0.5 + 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, fbr.rgb, fbr.a * fm * step(abs(fbp.x), 1.0) * step(abs(fbp.y), 1.0));
  vec2 fmu = (fp - uFaceMouth.xy) / uFaceMouth.zw;
  vec4 fmo = faceCell(uFaceSt.z, fmu * 0.5 + 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, fmo.rgb, fmo.a * fm * step(abs(fmu.x), 1.0) * step(abs(fmu.y), 1.0));
}`;

/** after <normal_fragment_maps>: the hair's shine band, a jagged ring round the head (aChar.y is the height on the head in head radii) */
const HAIR_F = /* glsl */ `
if (vChar.w > 0.5) {
  vec3 hn = normalize(normal);
  float hph = fract(vChar.w) * 6.2832;
  float hz = sin(hph * 11.0) * 0.05 + sin(hph * 29.0 + 1.3) * 0.022;
  // a ring at one height on the head that rides up and down a little with the view
  float hb = (1.0 - smoothstep(0.04, 0.085, abs(vChar.y - 0.5 - hn.y * 0.22 + hz))) * smoothstep(0.05, 0.5, hn.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.3 + 0.2), hb * 0.8);
}`;

// A hit flash and a tint are light on the body's edge, not paint over all of it (the rig drives both
// through `emissive`); `uGlow` is a second rim of its own colour.
const RIM_F = /* glsl */ `
{
  float cRim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0);
  totalEmissiveRadiance = totalEmissiveRadiance * (0.22 + 2.0 * cRim) + uGlow.rgb * uGlow.a * (0.1 + 1.7 * cRim);
}{
  // glass (a vertex marked below 0 in the hair channel): what faces the lens is paler and, in a blended material,
  // lets what is inside show; the edge that turns away keeps its colour and catches the light
  float cGlass = max(-vChar.w, 0.0);
  if (cGlass > 0.0) {
    float gF = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
    float gIn = (1.0 - smoothstep(0.2, 0.85, gF)) * cGlass;
    diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb, min(diffuseColor.rgb * 1.1 + 0.12, vec3(1.0))), gIn * 0.6);
    diffuseColor.a *= 1.0 - uGlassA * gIn;
    totalEmissiveRadiance += min(diffuseColor.rgb, vec3(1.0)) * (pow(gF, 3.0) * 0.32 * cGlass);
  }
}
`;

export function faceUniforms(map: THREE.Texture | null): FaceUniforms {
  return {
    uFaceMap: { value: map },
    uFaceEye: { value: new THREE.Vector4(FACE.eyeX, FACE.eyeY, FACE.eyeR, FACE.eyeR) },
    uFaceMouth: { value: new THREE.Vector4(0, FACE.mouthY, FACE.mouthR, FACE.mouthR) },
    uFaceSt: { value: new THREE.Vector4(CELL.open, CELL.wOpen, CELL.mIdle, 0) },
    uFaceGaze: { value: new THREE.Vector3(0, 0, 0) },
    uFaceBrow: { value: new THREE.Vector3(1.1, 0, 0) },
    uCostMap: { value: null },
  };
}

/** A character's own material (its own tint, flash and face state; the program is shared). */
export function charMaterial(face: FaceUniforms, rim = 0.75): THREE.MeshLambertMaterial {
  const m = toonMaterial({ rim, flat: false });
  const baseCompile = m.onBeforeCompile, baseKey = m.customProgramCacheKey;
  m.customProgramCacheKey = () => baseKey.call(m) + ':char';
  m.onBeforeCompile = (sh, r) => {
    baseCompile.call(m, sh, r);
    Object.assign(sh.uniforms, face);
    sh.uniforms.uGlow = face.uGlow ?? { value: new THREE.Vector4(0, 0, 0, 0) };
    sh.uniforms.uGlassA = face.uGlassA ?? { value: 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS_V}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vChar = aChar; vTex = aTex; vBake = aBake;`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n${FACE_N_V}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS_F}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FACE_F}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${HAIR_F}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RIM_F}`)
      // the body carries its own ink hull to 16 m: the world's line (ink.ts) leaves it alone inside that
      // (a blended body is veiled by its own blend, and must not blend by the mark, which is an alpha of 2)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>${m.transparent ? '' : inkOwnLine(16)}`);
  };
  return m;
}

let hull: THREE.MeshBasicMaterial | null = null;
/** The ink line: the body again, back faces only, grown along its normals, in a dark of its own colour. One for all. */
export function outlineMaterial(): THREE.MeshBasicMaterial {
  if (hull) return hull;
  hull = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, color: new THREE.Color(0.16, 0.11, 0.13) });
  hull.customProgramCacheKey = () => 'char-outline';
  hull.onBeforeCompile = (sh) => {
    // the rest-pose normal: the skin moves the grown point with the body
    // no line round what is marked above 1 in the face mask (the nose: the face paints its own)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aChar;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      transformed += normalize(normal) * (0.0072 * step(aChar.z, 1.5));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>${inkOwnLine(16)}`);
  };
  return hull;
}
