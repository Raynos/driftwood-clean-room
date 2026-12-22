// The graphics context is gone. three.js makes its own parts anew when it is back, but each geometry, material and
// texture still holds the old parts by its `dispose` listener, and they hold all the rest: megabytes, for good, each time.
// So each is told, while the old parts are still the renderer's own, that it is done with them. Nothing of the game's is
// thrown away: it is sent up again when next drawn.

import * as THREE from 'three';

const done = { type: 'dispose' } as never;

export type Held = THREE.WebGLRenderTarget | THREE.Material | THREE.Texture | null | undefined;
/** `more`: what is drawn with but hangs on nothing in the scene. Returns how many things were told. */
export function forgetLost(root: THREE.Object3D, more: readonly Held[] = []): number {
  const all = new Set<THREE.EventDispatcher>();
  const texture = (v: unknown): void => { if ((v as THREE.Texture | null)?.isTexture) all.add(v as THREE.Texture); };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.geometry) return;
    all.add(m.geometry);
    const lod = m.userData.lod as { near?: THREE.BufferGeometry; far?: THREE.BufferGeometry } | undefined; // (the one of the two that is not on it now: farLand.ts, sites.ts)
    if (lod?.near && lod.far) all.add(lod.near).add(lod.far);
    if ((o as THREE.InstancedMesh).isInstancedMesh) all.add(o);
    texture((o as THREE.SkinnedMesh).skeleton?.boneTexture);
    for (const mat of [m.material, m.customDepthMaterial].flat()) {
      if (!mat || all.has(mat)) continue;
      all.add(mat);
      for (const v of Object.values(mat)) texture(v);
      for (const u of Object.values((mat as THREE.ShaderMaterial).uniforms ?? {})) for (const v of [(u as THREE.IUniform)?.value].flat()) texture(v);
    }
  });
  for (const x of more) {
    if (!x) continue;
    all.add(x);
    const rt = x as THREE.WebGLRenderTarget; if (rt.isWebGLRenderTarget) { rt.textures.forEach(texture); texture(rt.depthTexture); }
  }
  for (const x of all) x.dispatchEvent(done);
  return all.size;
}
