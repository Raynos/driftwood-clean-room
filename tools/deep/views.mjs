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
    quarry: { eye: [176, -180, 4], to: [176, -196, -226], hero: [178, -185] },
    keep: { eye: [118, -167, 4], to: [146, -108, -150], hero: [121, -163.5] },
    'sky-from-throne': { eye: [40, 20, 2], to: [70, -120, 60], hero: [43, 23] },
  },
  // the great shape of each place, from where a player first sees it whole
  shapes: {
    'shape-lanternroot': { around: [-103, 108, 34, 34] }, 'shape-kelpwood': { around: [-180, -178, 50, 44] }, 'shape-dunes': { around: [-60, 226, 28, 38] },
    'shape-fleet': { around: [76, -157, 44, 46] }, 'shape-bonefields': { around: [98, 66, 30, 34] }, 'shape-forge': { around: [204, 4, 44, 46] },
    'shape-hollow': { around: [-230, 156, 28, 34] }, 'shape-quarry': { around: [162, -234, 34, 40] },
  },
  // the same shapes from the middle of their places: what the skyline says from there
  skyline: {
    'sky-dunes': { eye: [-13, 162, 3], to: [-60, -178, 226], hero: [-16, 166] }, 'sky-fleet': { eye: [28, -112, 4], to: [76, -182, -157], hero: [31.5, -114] },
    'sky-lanternroot': { eye: [-66, 82, 3], to: [-103, -154, 108], hero: [-70, 84.4] }, 'sky-hollow': { eye: [-176, 196, 3], to: [-230, -168, 156], hero: [-180, 192] },
    'sky-throne': { eye: [-30, -36, 3], to: [76, -178, -157], hero: [-28, -40] }, 'sky-road': { eye: [-46, 92, 3], to: [0, -196, 0], hero: [-43, 88] },
  },
  descent: {
    'trench-lip': { eye: [172, 168, -30], to: [160, -62, 149], hero: [169, 163, -36], abs: true, fov: 66, tallFov: 78 },
    'trench-mid': { eye: [173, 170, -112], to: [160, -140, 149], hero: [169.5, 164, -118], abs: true, fov: 66, tallFov: 78 },
    'trench-head': { eye: [165, 163, -144], to: [158, -146, 148], hero: [163, 157, -148], abs: true, fov: 60, tallFov: 72 },
    'trench-foot': { eye: [172, 172, -192], to: [161, -209, 150], hero: [169, 166, -198], abs: true, fov: 66, tallFov: 78 },
    'maw-yard': { eye: [131, -157, 6.5], to: [143, -117, -132], hero: [135, -151], fov: 66, tallFov: 78 },
    'maw-table': { eye: [133, -138, 2.4], to: [124, -118.4, -143], hero: [131, -141], fov: 60, tallFov: 72 },
    'maw-gate': { eye: [123, -162, 3.2], to: [146, -115, -150], hero: [128, -157], fov: 62, tallFov: 74 },
  },
  cabin: {
    'cabin-wide': { eye: [-169.6, 54.2, -0.9], to: [-174.8, -1.4, 49.2], hero: [-171.2, 51.6, -2.6], abs: true, fov: 52, tallFov: 66, isle: 'wreck', layer: 'up', low: true },
    'cabin-near': { eye: [-172.9, 51.6, -1.1], to: [-174.75, -1.35, 49.3], hero: [-168, 56, -2.6], abs: true, fov: 50, tallFov: 64, isle: 'wreck', layer: 'up', low: true },
  },
  palace: {
    'court-in': { eye: [153.5, 153.5, -240.2], to: [169, -241, 169], hero: [157.5, 156.5, -243.5], abs: true, fov: 64, tallFov: 78 },
    'court-row': { eye: [168, 156, -240.6], to: [156, -240.8, 174], hero: [163, 160.5, -243.5], abs: true, fov: 62, tallFov: 76 },
    'court-one': { eye: [162.2, 169.2, -240.5], to: [157, -240.6, 174.8], hero: [168, 160, -243.5], abs: true, fov: 50, tallFov: 62 },
  },
  lanterns: {
    'lantern-falls': { eye: [-98, 14, 5], to: [-142, -190, -12], hero: [-103, 11] },
    'lantern-kelp': { eye: [-126, -122, 5], to: [-150, -196, -150], hero: [-129, -126] },
    'lantern-dunes': { eye: [18, 128, 3], to: [-16, -182, 172], hero: [15, 133] },
    'lantern-far': { eye: [-60, 70, 4], to: [-140, -130, -20], hero: [-63, 66] },
  },
};
