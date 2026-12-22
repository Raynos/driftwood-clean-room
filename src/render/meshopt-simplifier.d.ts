// (three.js ships the file; its types do not come with it)
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    simplify(indices: Uint32Array, positions: Float32Array, positionStride: number, targetIndexCount: number, targetError: number, flags?: ('LockBorder' | 'ErrorAbsolute' | 'Permissive')[]): [Uint32Array, number];
    simplifyWithAttributes(indices: Uint32Array, positions: Float32Array, positionStride: number, attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null, targetIndexCount: number, targetError: number, flags?: ('LockBorder' | 'ErrorAbsolute' | 'Permissive')[]): [Uint32Array, number];
  };
}
