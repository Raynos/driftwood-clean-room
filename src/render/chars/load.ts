// The V3 characters' files (public/chars): a body per tier, one clip set for both.
// `?hero=old` brings back V2's hero: then nothing here is fetched.

import type * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HERO_FACE, type FacePlace } from './charMat';
import { pageTier } from '../tier';
import { clipBank, type ClipBank } from './clips';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const HERO_V3: boolean = Q.get('hero') !== 'old';

export interface CharKit {
  body: GLTF; bank: ClipBank; map: THREE.Texture | null;
  /** where the face is drawn on this head (the GLB's extras; Kit's own when it has none) */
  face: FacePlace;
  /** the far model: a shorter index list over the same vertices */
  far: THREE.BufferAttribute | null;
}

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
  const x = (body.parser.json as { extras?: { face?: FacePlace; far?: number } }).extras, far = x?.far !== undefined ? ((await body.parser.getDependency('accessor', x.far)) as THREE.BufferAttribute) : null;
  return { body, bank: clipBank(cg), map, face: x?.face ?? HERO_FACE, far };
}

/** Fetch the hero. A failed download leaves V2's in play. */
export async function loadHeroV3(): Promise<void> {
  if (!HERO_V3 || kit) return;
  const who = Q.get('body') ?? 'hero';
  try { kit = await loadChar(who, who === 'plain' ? 'desktop' : pageTier().name, 'hero', who !== 'plain'); } catch (e) { console.warn('[dw] the V3 hero did not load', e); }
}

// ---- the folk: fetched one by one as somebody first comes near, so none of them costs the first load anything
/** who has a V3 body, by the look the quest data gives them (render/models/looks.ts) */
export const FOLK: ReadonlySet<string> = new Set(['marin', 'nana', 'pip', 'fitch', 'lumen']);
/** the people Kit fights, by the look the roster gives them (chars/foe.ts) */
export const FOES: ReadonlySet<string> = new Set(['deckhand', 'cutthroat', 'ghost', 'captain', 'admiral']);
export const FOLK_V3: boolean = Q.get('folk') !== 'old';
const folk = new Map<string, CharKit | 'coming' | 'failed'>();
/** their files, once they are in */
export function folkKit(look: string): CharKit | null { const k = folk.get(look); return k && typeof k === 'object' ? k : null; }
/** ask for somebody's files; a failed download leaves V2's figure in play */
export function wantFolk(look: string): void {
  if (!FOLK_V3 || !(FOLK.has(look) || FOES.has(look)) || folk.has(look)) return;
  folk.set(look, 'coming');
  loadChar(look, pageTier().name, look).then((k) => folk.set(look, k), (e) => { folk.set(look, 'failed'); console.warn(`[dw] ${look}'s V3 body did not load`, e); });
}
