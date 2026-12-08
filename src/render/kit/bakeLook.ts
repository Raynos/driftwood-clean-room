/**
 * The bake's look, tuned in the game rather than in Blender (kit/pieces.ts per vertex, kit/atlas.ts per pixel): occlusion darkens toward a cool shade (never grey),
 * the bevel band is painted lighter (the edge highlight), glow follows glowc's convention (colour above 1
 * is light the thing gives off: toon.ts TOON_LIGHT).
 */
export const KIT_BAKE = { aoFloor: 0.42, aoCool: [0.86, 0.9, 1.0] as const, edge: 0.26, edgeAdd: 0.015 };
