// The V3 creatures' files (public/foes, made by tools/blender/foes): a body and an atlas a tier, one clip set for both.
// Each is fetched when the hero first comes near one of its kind; until then, and if the download fails, V2's model
// stands in. `?foes=old` keeps V2's.

import * as THREE from 'three';
import { fetchPacked, loadGlb, within } from '../fetchPacked';
import { pageTier } from '../tier';
import { clipBank, type ClipBank } from '../chars/clips';

/** a picture that has not come by now is not coming (ms) */
const PICTURE = 30_000;
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const FOES_V3 = Q.get('foes') !== 'old' && Q.get('look') !== 'old';

export interface FoeKit { nodes: { name: string; children?: number[]; translation?: number[] }[]; joints: number[]; geometry: THREE.BufferGeometry; map: THREE.Texture | null; bank: ClipBank }

/** (a number: the download failed, and is tried again after that time) */
const kits = new Map<string, FoeKit | 'loading' | number>(), AGAIN = 20_000;

export async function loadFoe(file: string, tier: 'phone' | 'desktop'): Promise<FoeKit> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const base = `${import.meta.env.BASE_URL ?? '/'}foes/${file}`, p = tier === 'phone' ? '.phone' : '';
  const [body, cg, map] = await Promise.all([
    loadGlb(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), `${base}${p}.glb`),
    fetchPacked(`${base}.clips.glb`),
    within(new THREE.TextureLoader().loadAsync(`${base}${p}.webp`), PICTURE),
  ]);
  await within((map.image as HTMLImageElement).decode?.() ?? Promise.resolve(), 3000).catch(() => {}); // (unpacked off the thread, not as it is first drawn)
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  let geometry: THREE.BufferGeometry | null = null;
  body.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) geometry = m.geometry; });
  const j = body.parser.json as { nodes: FoeKit['nodes']; skins: { joints: number[] }[] };
  return { nodes: j.nodes, joints: j.skins[0].joints, geometry: geometry!, map, bank: clipBank(cg) };
}

/** The kit if it is here; the first ask sends for it. */
export function foeKit(file: string): FoeKit | null {
  const k = kits.get(file);
  if (k === undefined || (typeof k === 'number' && performance.now() > k)) {
    kits.set(file, 'loading');
    loadFoe(file, pageTier().name).then((v) => kits.set(file, v), (e) => { kits.set(file, performance.now() + AGAIN); console.warn(`[dw] the V3 ${file} did not load`, e); });
  }
  return typeof k === 'object' ? k : null;
}
