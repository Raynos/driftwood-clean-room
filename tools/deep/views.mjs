// The fixed views tools/deep/frames.mjs shoots, by set.
export const SETS = {
  throne: {
    'throne-from-the-rim': { eye: [36, 30, 3.2], to: [0, -196, 0], hero: [31, 26.5], fov: 62, tallFov: 74 },
    'throne-at-the-wall': { eye: [13.6, 17, 2.3], to: [0, -209.4, -2.6], hero: [9.4, 11.6], fov: 52, tallFov: 62 },
    'throne-sitter-20m': { eye: [10, 14.4, 1.8], to: [0, -209.4, -3], hero: [22, 26], fov: 50, tallFov: 62 },
    'throne-sitter-close': { eye: [2.4, 3.6, 2.2], to: [0, -209.4, -3.2], hero: [30, 30], fov: 42, tallFov: 52 },
    'throne-across-the-deep': { eye: [-66, 78, 4], to: [0, -160, 0], hero: [-69, 81], fov: 65, tallFov: 78 },
  },
  // one view a region, from where its road comes in, at the height of the player's own lens
  regions: {
    lanternroot: { eye: [-52, 84, 3], to: [-84, -160, 97], hero: [-57, 86] },
    falls: { eye: [-112, 2, 3], to: [-152, -196, -24], hero: [-117, -1] },
    kelpwood: { eye: [-108, -118, 3], to: [-152, -190, -152], hero: [-112, -121] },
    dunes: { eye: [10, 140, 3], to: [-18, -190, 178], hero: [7, 144] },
    fleet: { eye: [2, -80, 3], to: [34, -190, -114], hero: [5, -84] },
    bonefields: { eye: [46, 40, 3], to: [78, -200, 62], hero: [50, 43] },
    forge: { eye: [124, 14, 3], to: [168, -192, 24], hero: [129, 15] },
    hollow: { eye: [-160, 160, 3], to: [-198, -215, 198], hero: [-164, 164] },
    quarry: { eye: [170, -172, 3], to: [202, -210, -208], hero: [174, -176] },
    keep: { eye: [112, -112, 3], to: [142, -128, -147], hero: [115, -115] },
    'sky-from-throne': { eye: [40, 20, 2], to: [70, -120, 60], hero: [43, 23] },
  },
  lanterns: {
    'lantern-falls': { eye: [-98, 14, 5], to: [-142, -190, -12], hero: [-103, 11] },
    'lantern-kelp': { eye: [-126, -122, 5], to: [-150, -196, -150], hero: [-129, -126] },
    'lantern-dunes': { eye: [18, 128, 3], to: [-16, -182, 172], hero: [15, 133] },
    'lantern-far': { eye: [-60, 70, 4], to: [-140, -130, -20], hero: [-63, 66] },
  },
};
