// The V3 characters' files (public/chars): a body per tier, one clip set for both.
// `?hero=old` brings back V2's hero: then nothing here is fetched.

import type * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pageTier } from '../tier';
import { clipBank, type ClipBank } from './clips';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const HERO_V3: boolean = Q.get('hero') !== 'old';

export interface CharKit { body: GLTF; bank: ClipBank; map: THREE.Texture | null }

let kit: CharKit | null = null;
export const heroKit = (): CharKit | null => kit;

export async function loadChar(name: string, tier: 'phone' | 'desktop', clips = 'hero', skin = true): Promise<CharKit> {
  const [{ GLTFLoader }, { MeshoptDecoder }, T] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'), import('three')]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = `${import.meta.env.BASE_URL ?? '/'}chars/`, p = tier === 'phone' ? '.phone' : '';
  const [body, cg, map] = await Promise.all([
    loader.loadAsync(`${base}${name}${p}.glb`), fetch(`${base}${clips}.clips.glb`).then((r) => { if (!r.ok) throw new Error(`${clips}.clips.glb: ${r.status}`); return r.arrayBuffer(); }),
    skin ? new T.TextureLoader().loadAsync(`${base}${name}${p}.webp`) : Promise.resolve(null),
  ]);
  if (map) { map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; }
  return { body, bank: clipBank(cg), map };
}

/** Fetch the hero. A failed download leaves V2's in play. */
export async function loadHeroV3(): Promise<void> {
  if (!HERO_V3 || kit) return;
  const who = Q.get('body') ?? 'hero';
  try { kit = await loadChar(who, who === 'plain' ? 'desktop' : pageTier().name, 'hero', who !== 'plain'); } catch (e) { console.warn('[dw] the V3 hero did not load', e); }
}
