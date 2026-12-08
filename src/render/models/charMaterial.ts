// The character material: the game's toon material with smooth normals, plus two things a
// character needs that a rock does not. A painted face (face.ts) laid on the head by the face
// plane in `aChar`: base, eye white, iris (moved by the gaze), lids and brows, mouth. And a shine
// band on hair, a ring that follows the view the way an anime highlight does.
// It wraps toonMaterial() at three's own chunk points, so toon.ts needs no change and one
// program serves every character.

import * as THREE from 'three';
import { toonMaterial } from '../toon';
import { CELL, FACE } from './face';

export interface FaceUniforms {
  uFaceMap: { value: THREE.Texture | null };
  /** eye cell: centre x, y and half size x, y on the face plane (head radii) */
  uFaceEye: { value: THREE.Vector4 };
  uFaceMouth: { value: THREE.Vector4 };
  /** lid cell, white cell, mouth cell, 1 = the model's right eye is covered */
  uFaceSt: { value: THREE.Vector4 };
  /** iris shift x, y (cell units), eye glow */
  uFaceGaze: { value: THREE.Vector3 };
}

const PARS_V = /* glsl */ `
attribute vec4 aChar;
varying vec4 vChar;`;

const PARS_F = /* glsl */ `
varying vec4 vChar;
uniform sampler2D uFaceMap;
uniform vec4 uFaceEye;
uniform vec4 uFaceMouth;
uniform vec4 uFaceSt;
uniform vec3 uFaceGaze;
vec4 faceCell(float i, vec2 uv) {
  uv = clamp(uv, 0.03, 0.97);
  return texture2D(uFaceMap, vec2((mod(i, 4.0) + uv.x) * 0.25, 1.0 - (floor(i / 4.0) + 1.0 - uv.y) / 6.0));
}`;

/** after <color_fragment>: the face, layer by layer, into the albedo */
const FACE_F = /* glsl */ `
{
  float fm = min(vChar.z, 1.0);
  vec2 fp = vChar.xy;
  vec2 bu = (fp - vec2(0.0, ${FACE.baseY.toFixed(3)})) / vec2(${FACE.baseW.toFixed(3)}, ${FACE.baseH.toFixed(3)}) * 0.5 + 0.5;
  vec4 fb = texture2D(uFaceMap, vec2(clamp(bu.x, 0.01, 0.99), clamp(bu.y, 0.02, 0.98) / 3.0));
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

export function faceUniforms(map: THREE.Texture | null): FaceUniforms {
  return {
    uFaceMap: { value: map },
    uFaceEye: { value: new THREE.Vector4(FACE.eyeX, FACE.eyeY, FACE.eyeR, FACE.eyeR) },
    uFaceMouth: { value: new THREE.Vector4(0, FACE.mouthY, FACE.mouthR, FACE.mouthR) },
    uFaceSt: { value: new THREE.Vector4(CELL.open, CELL.wOpen, CELL.mIdle, 0) },
    uFaceGaze: { value: new THREE.Vector3(0, 0, 0) },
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
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS_V}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vChar = aChar;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS_F}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FACE_F}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${HAIR_F}`);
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
  };
  return hull;
}
