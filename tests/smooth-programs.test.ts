// A shader is compiled for each different text, and a phone stops for it the first time it is drawn. So what differs
// only by a number (how strong the rim is, how far a creature's ink line shows) shares one, and one of each kind that
// comes into the world later is compiled behind the loading screen (src/render/specimens.ts).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { toonMaterial } from '../src/render/toon';
import { foeHull, foeSkin } from '../src/render/foes/mat';
import { specimens } from '../src/render/specimens';
import { everybody, Ready } from '../src/render/ready';
import { ROSTER } from '../src/data/roster';

const key = (m: THREE.Material): string => m.customProgramCacheKey();
/** the shader's text as three would be given it, and its uniforms */
function made(m: THREE.Material): { text: string; uniforms: Record<string, THREE.IUniform> } {
  const L = THREE.ShaderLib[(m as THREE.MeshBasicMaterial).isMeshBasicMaterial ? 'basic' : 'lambert'], sh = { vertexShader: L.vertexShader, fragmentShader: L.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return { text: sh.vertexShader + sh.fragmentShader, uniforms: sh.uniforms };
}

describe('shaders shared', () => {
  it('props with rims of any strength share one, and keep their own rim', () => {
    const a = toonMaterial({ rim: 0.4 }), b = toonMaterial({ rim: 0.9 });
    expect(key(a)).toBe(key(b));
    expect(made(a).text).toBe(made(b).text);
    expect([made(a).uniforms.uRim.value, made(b).uniforms.uRim.value]).toEqual([0.4, 0.9]);
  });
  it('every creature shares one, and its line another', () => {
    const a = foeSkin(null, 22, 0xff0000).material, b = foeSkin(null, 170, 0x00ff00).material, h = foeHull(null, 22, 0.013), i = foeHull(null, 170, 0.15);
    expect(key(a)).toBe(key(b)); expect(made(a).text).toBe(made(b).text);
    expect(key(h)).toBe(key(i)); expect(made(h).text).toBe(made(i).text);
    expect(made(h).text).toContain('uInkTo * 0.75'); expect(made(a).text).toContain('uRim * fRimK');
    expect([made(i).uniforms.uInkTo.value, made(i).uniforms.uMost.value]).toEqual([170, 0.15]);
  });
  it('the same words give the same key, other words another', () => {
    const flag = (k: number) => toonMaterial({ vertexExtra: `transformed.x += ${k}.0;` });
    expect(key(flag(1))).toBe(key(flag(1))); expect(key(flag(1))).not.toBe(key(flag(2)));
    for (const o of [{ noWater: true }, { noFog: true }, { far: true }, { leaf: true }, { sway: 0.1 }, { wrap: 0.2 }, { fragPars: 'float q;' }]) expect(key(toonMaterial(o)), JSON.stringify(o)).not.toBe(key(toonMaterial()));
  });
  it('one of each kind waits in the world, never culled, casting a shadow', () => {
    const all = specimens().children as THREE.Mesh[], keys = new Set(all.map((m) => key(m.material as THREE.Material)));
    expect(all.every((m) => m.castShadow && !m.frustumCulled)).toBe(true);
    for (const m of [toonMaterial(), foeSkin(null, 9, 0).material, foeHull(null, 9, 0.1)]) expect(keys.has(key(m))).toBe(true);
  });
});

describe('bodies built ahead', () => {
  it('everybody Kit can meet, once each, the first met first', () => {
    const l = everybody(['marin', 'nana', 'marin', 'nobody_known']), ids = l.map((k) => `${k.arch}:${k.look}`);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of ROSTER) expect(ids).toContain(`${r.archetype}:${r.look}`);
    expect(ids.indexOf('crab:sand')).toBeLessThan(ids.indexOf('humanoid:marin')); expect(ids).toContain('humanoid:villager_a');
  });
  it('never two in one frame, and far apart in play', () => {
    const R = new Ready(everybody([])); let at = R.left; const gaps: number[] = []; let since = 0;
    for (let i = 0; i < 90; i++) { R.frame(true); since++; if (R.left < at) { expect(at - R.left).toBe(1); at = R.left; gaps.push(since); since = 0; } }
    expect(gaps.length).toBeGreaterThan(1); expect(Math.min(...gaps)).toBeGreaterThanOrEqual(30);
  });
});
