// The one step of farLand.ts that needs the simplifier, which grows to 40 MB and never gives it back: it runs in a
// worker (farWorker.ts) that is ended when the land is done.
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** fewer of the triangles in `idx`, none more than `err` metres out of place, by shape and (where given) by paint */
export type Cut = (idx: Uint32Array, pos: Float32Array, paint: Float32Array | null, err: number) => Uint32Array | Promise<Uint32Array>;

export async function cutter(): Promise<Cut> {
  await S.ready;
  return (idx, pos, paint, err) => (paint
    ? S.simplifyWithAttributes(idx, pos, 3, paint, 3, [0.5, 0.5, 0.5], null, 3, err, ['LockBorder', 'ErrorAbsolute', 'Permissive'])
    : S.simplify(idx, pos, 3, 3, err, ['LockBorder', 'ErrorAbsolute', 'Permissive']))[0];
}
