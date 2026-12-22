// What the mend lane looks at. See shoot.mjs for the fields.
/** Marin's chest (mq04, last step) while the sea comes back into the wreck: the flood's white water, seen by the player */
const FLOOD = `A.tide(0.5); A.place(-171.5, 56, 2.4, -2); await PK.run(40); const F = g.setPieces.flood; F.active = true; F.fill = 0; window.__flood?.(); window.__flood = PK.each(() => { F.active = true; F.fill = 0.15; });`;
export const SETS = {
  puffs: {
    'puff-chest': { js: FLOOD, strip: [20, 14, 8], hour: 10 },
    'puff-kill': { js: `A.place(-88, 78, 2.4); await PK.run(40); const e = A.spawn('sandCrab', -86.4, 76.2, { aggro: false }); await PK.run(50); g.cam.snapBehind(2.9); await PK.run(10); g.vfx.poof(new V(e.pos.x, e.pos.y + 0.5, e.pos.z), 1.4); g.vfx.poof(new V(e.pos.x - 1.6, e.pos.y + 0.5, e.pos.z + 1), 1);`, strip: [1, 5, 8] },
    'puff-dust': { js: `A.place(-88, 78, 2.4); await PK.run(40); const D = (x, z, n, k) => g.vfx.dust(x, W.groundAt(x, z, 60), z, n, k); D(-86, 78, 12, 0.45); D(-86, 74.5, 20, 0.7); D(-88, 78, 3, 0.2);`, strip: [1, 5, 8] },
    'puff-splash': { js: `A.place(-52, 118, 1.2, 3.5); await PK.run(60); g.cam.snapBehind(1.2); const S = (k, dx) => { const x = -44, z = 122 + dx; g.vfx.splash(x, W.sea.surfaceAt(x, z), z, k); }; S(3.2, 0); S(1.4, 5); S(0.6, -4);`, strip: [1, 6, 8] },
    'puff-boom': { js: `A.place(-88, 78, 2.4); await PK.run(40); g.vfx.explosion(new V(-84.5, g.player.pos.y + 0.6, 74), 2.6);`, strip: [1, 6, 8] },
    'puff-near': { js: `A.place(-88, 78, 2.4); await PK.run(40); window.__near?.(); window.__near = PK.each(() => { const c = g.gfx.camera, d = c.getWorldDirection(new V()); if (__media.frame % 6 === 0) { const at = c.position.clone().addScaledVector(d, 1 + Math.random() * 3); g.vfx.poof(at, 1.4); g.vfx.dust(at.x, at.y, at.z, 4, 0.6); } });`, strip: [10, 9, 4] },
    'puff-storm': { js: `window.__near?.(); A.sail(-20, 40, 2.6); await A.weather({ x: -20, z: 30, peak: 1 }); await PK.run(420);`, strip: [1, 20, 6], cols: 3 },
  },
};

/** three warnings at once, as the fight calls them: a circle, a cone and a line from (x, z) toward `yaw` */
const TELL = (at, yaw) => `const o = ${at}, tell = (shape, p, yaw, id) => g.bus.emit('enemy:telegraph', { id, attackId: 'mend', shape, pos: p.clone(), yaw, duration: 1.2, follow: false });
  tell({ kind: 'circle', r: 3.6 }, o, 0, -5); tell({ kind: 'cone', r: 6.5, angle: 1.5 }, o, ${yaw}, -6); tell({ kind: 'line', len: 9, width: 1.8 }, o, ${yaw} + 2, -7);`;
const GROUND = (x, z, y = 400) => `new V(${x}, W.groundAt(${x}, ${z}, ${y}), ${z})`;
const S = { strip: [12, 24, 3], cols: 3 };
SETS.marks = {
  'mark-wreck': { js: `A.tide(0.5); A.place(-164, 60, -2.2, -2); await PK.run(60); g.cam.snapBehind(-2.2); await PK.run(20); ${TELL(GROUND(-169, 55, -1), -2.2)}`, ...S },
  'mark-gull': { js: `const at = (x, y, z) => g.setPieces.gullToWorld([x, y, z], new V()); g.setPieces.boardGull(1); await PK.run(40); const G = g.setPieces.gull, l = g.setPieces.gullToLocal(P.pos, new V()); const yaw = G.yaw; g.cam.snapBehind(yaw + 0.6); g.cam.pitch = -0.2; await PK.run(30); { const p = at(0, l.y + 0.3, l.z + 5); p.y = W.groundAt(p.x, p.z, p.y); ${TELL('p', 'yaw')} }`, ...S },
  'mark-cliff': { js: `A.place(-85, 80, 2.4); await PK.run(60); g.cam.snapBehind(2.4); g.cam.pitch = -0.45; await PK.run(20); ${TELL(GROUND(-82.5, 77), 2.2)}`, ...S },
  'mark-camp': { js: `A.place(-68, 108, 3.6); await PK.run(60); g.cam.snapBehind(3.6); await PK.run(20); ${TELL(GROUND(-69.5, 104), 3.6)}`, ...S },
  'mark-deep': { js: `A.place(-120, 40, 1, undefined, -84); A.place(20, -96, 0.6, W.groundAt(20, -96, -84)); await PK.run(60); g.cam.snapBehind(0.6); await PK.run(20); ${TELL(GROUND(22, -92, -100), 0.6)}`, ...S },
  'mark-sea': { js: `A.sail(-20, 40, 2.6); await PK.run(60); const o = P.pos.clone().add(new V(3, 0, -7)); o.y = W.sea.surfaceAt(o.x, o.z); g.vfx.telegraph({ kind: 'circle', r: 3 }, o, 0, 1.2, null, 0xbfe0ff);`, ...S },
};

/** #11: up from the Deep by a sudden move, as Unstuck does it: the frames after */
const UP = (x, z) => ({ js: `const y = W.groundAt(-80, 95, -84); A.place(-80, 95, 0, y); await PK.run(150); g.player.teleport(${x}, W.groundAt(${x}, ${z}, 60) + 0.1, ${z}, 0.4); g.cam.snapBehind(0.4); g.cam.pitch = 0.25;`, strip: [2, 14, 6], cols: 3 });
SETS.fire = { 'fire-camp': { js: `A.place(-70, 107.6, 3.14); await PK.run(60); g.cam.snapBehind(3.14); await PK.run(20);`, strip: [2, 9, 4] }, 'fire-disc': { turn: [-70, 103] } };
SETS.sky = { 'sky-up-camp': UP(-70, 106), 'sky-up-ember': UP(150, 22) };

const W8 = (x, z, y) => ({ turn: [x, z, y], swim: true });
SETS.sea = { 'sea-shelf': W8(119, 166, -18), 'sea-trench': W8(160, 165, -30), 'sea-stilt': W8(-197, -40, -7), 'sea-coral': W8(70, 80, -14) };
SETS.rock = {
  'rock-gullwing': { turn: [-69, -47, 3] }, 'rock-ember': { turn: [165, 46, 10] }, 'rock-lastlight': { turn: [222, 225, 7] }, 'rock-teeth': { turn: [211, -213, 8] },
  'rock-meadow': { turn: [-78, 76, 11] }, 'rock-slope': { turn: [-80, 97, 5] }, 'rock-halo': { turn: [99, 106, 2] }, 'rock-ravine': { turn: [-48, 91] }, 'rock-lagoon': { turn: [-58.5, 66] }, 'rock-arch': { turn: [-66, 31] },
};
