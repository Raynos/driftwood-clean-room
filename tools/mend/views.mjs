import { readFileSync } from 'node:fs';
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
  'mark-floor': { js: `A.place(60, 80, 0.6, W.groundAt(60, 80, -84)); await PK.run(90); const yaw = 0.6; g.cam.snapBehind(yaw); g.cam.pitch = 0.42; await PK.run(20); ${TELL('new V(P.pos.x + Math.sin(yaw) * 5, W.groundAt(P.pos.x + Math.sin(yaw) * 5, P.pos.z + Math.cos(yaw) * 5, P.pos.y + 3), P.pos.z + Math.cos(yaw) * 5)', 0.6)}`, ...S },
  'mark-deep': { js: `A.place(-120, 40, 1, undefined, -84); A.place(20, -96, 0.6, W.groundAt(20, -96, -84)); await PK.run(60); g.cam.snapBehind(0.6); await PK.run(20); ${TELL(GROUND(22, -92, -100), 0.6)}`, ...S },
  'mark-sea': { js: `A.sail(-20, 40, 2.6); await PK.run(60); const o = P.pos.clone().add(new V(3, 0, -7)); o.y = W.sea.surfaceAt(o.x, o.z); g.vfx.telegraph({ kind: 'circle', r: 3 }, o, 0, 1.2, null, 0xbfe0ff);`, ...S },
};

/** #11: up from the Deep by a sudden move, as Unstuck does it: the frames after */
const UP = (x, z) => ({ js: `const y = W.groundAt(-80, 95, -84); A.place(-80, 95, 0, y); await PK.run(150); g.player.teleport(${x}, W.groundAt(${x}, ${z}, 60) + 0.1, ${z}, 0.4); g.cam.snapBehind(0.4); g.cam.pitch = 0.25;`, strip: [2, 14, 6], cols: 3 });
SETS.fire = { 'fire-camp': { js: `A.place(-70, 107.6, 3.14); await PK.run(60); g.cam.snapBehind(3.14); await PK.run(20);`, strip: [2, 9, 4] }, 'fire-disc': { turn: [-70, 103] } };
SETS.sky = { 'sky-up-camp': UP(-70, 106), 'sky-up-ember': UP(150, 22) };

const W8 = (x, z, y) => ({ turn: [x, z, y], swim: true });
SETS.sea = { 'sea-shelf': W8(119, 166, -18), 'sea-trench': W8(160, 165, -30), 'sea-stilt': W8(-197, -40, -7), 'sea-coral': W8(70, 80, -14) };
SETS.stone = {
  'stone-hand': { chase: [-60, -30, -69, -52] }, 'stone-hand-s': { eye: [-84, 9, -36], to: [-69, 6.5, -52], hero: [-76, -44] }, 'stone-palm': { chase: [-69, -49.5, -69, -58, 7.2] }, 'stone-hand-far': { eye: [-40, 14, -28], to: [-69, 5, -50], hero: [-69, -47] },
  'stone-arch-side': { eye: [-48, 7, 34], to: [-66, 9, 31], hero: [-66, 31] }, 'stone-arch-under': { eye: [-76, 2.5, 26], to: [-66, 9, 31], hero: [-66, 31] }, 'stone-lastlight': { eye: [238, 9, 212], to: [224, 12, 224], hero: [222, 225] }, 'stone-teeth': { eye: [190, 10, -190], to: [212, 8, -214], hero: [208.5, -215] },
};
/** #20: held at a height in the shaft, as the current carries you, the lens where the game puts it */
const DIVE = (y, yaw, a = 0) => ({ js: `const at = new V(166 + Math.sin(${a}) * 8, ${y}, 166 + Math.cos(${a}) * 8); window.__pin?.(); g.cam.shot = null; A.place(at.x, at.z, 0, ${y}); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); P.vel.set(0, 0, 0); g.bus.emit('trigger', { id: 'breath:refill' }); }); g.cam.snapBehind(${yaw}); await PK.run(50); g.cam.snapBehind(${yaw}); await PK.run(6); return DEAR(12);` });
SETS.dive = {
  'dive-lip': DIVE(-14, 0.4), 'dive-60': DIVE(-56, 0.3), 'dive-82': DIVE(-78, 0.2), 'dive-100': DIVE(-100, 4.2, 3), 'dive-116': DIVE(-114, 2.5, 5), 'dive-125': DIVE(-122, 5.6, 2.5), 'dive-150': DIVE(-146, 4.6), 'dive-164': DIVE(-161, 5.5, 2.4), 'dive-190': DIVE(-190, 0.35, 3.5), 'dive-206': DIVE(-203, 1, 4),
  'dive-angler': { js: `window.__pin?.(); g.cam.shot = null; let y = -112; const D = g.trenchDive; D.reset(); A.place(166, 174, 0, y); window.__pin = PK.each(() => { y -= 11 / 60; const a = y * 0.16, at = new V(166 + Math.sin(a) * 8, Math.max(y, -205), 166 + Math.cos(a) * 8); P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); g.cam.yaw = 4.5; g.bus.emit('trigger', { id: 'breath:refill' }); });`, strip: [90, 14, 16], cols: 4 },
  'dive-down': { js: `const at = new V(160, -30, 165); window.__pin?.(); A.place(160, 165, 0, -30); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); g.bus.emit('trigger', { id: 'breath:refill' }); }); g.cam.shot = { pos: new V(160, -28, 180), look: new V(163, -80, 163), fov: innerHeight > innerWidth ? 72 : 60 }; g.cam.shotK = 1; await PK.run(90); return DEAR();` },
};
// (what is that? and what does it cost?)
const SPOT = (x, z, yaw, picks, y = 'undefined') => ({ js: `A.place(${x}, ${z}, 0, ${y}); await PK.run(60); g.cam.snapBehind(${yaw}); await PK.run(16); return [${picks.map(([u, v]) => `PICK(${u}, ${v}, true)`)}];` });
SETS.ask = {
  'ask-hole': SPOT(-58.5, 66, -Math.PI / 4, [[0.728, 0.278], [0.735, 0.27]]),
  'ask-holew': SPOT(-58.5, 66, -Math.PI / 2, [[0.385, 0.33], [0.4, 0.34]]),
  'ask-hole2': SPOT(-48, 91, -Math.PI / 2, [[0.5, 0.5]]),
  'ask-slab': SPOT(99, 106, Math.PI / 2, [[0.46, 0.6], [0.42, 0.6], [0.95, 0.6], [0.99, 0.55]]),
  'ask-slab2': SPOT(165, 46, -Math.PI / 4, [[0.2, 0.62], [0.25, 0.65]]),
  'ask-goblet': { eye: [190, 10, -190], to: [212, 8, -214], hero: [208.5, -215], js: `return [PICK(0.52, 0.22), PICK(0.525, 0.3)];` },
  'ask-lip': { js: `const at = new V(160, -12, 165); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); g.bus.emit('trigger', { id: 'breath:refill' }); }); A.place(160, 165, 0, -12); g.cam.shot = { pos: new V(160, -8, 176), look: new V(160, -60, 162), fov: innerHeight > innerWidth ? 72 : 60 }; g.cam.shotK = 1; await PK.run(90); return DEAR();` },
};
// the ruled slabs in the sea: which drawing makes them? each view turns one thing off
const OFF = (what) => ({ js: `A.place(99, 106, 0); await PK.run(60); g.cam.snapBehind(Math.PI / 2); ${what}; await PK.run(10); return g.gfx.scene.children.filter((o) => o.visible).map((o) => o.name + ':' + o.type + o.children.length).join(' ');` });
SETS.off2 = {
  'off-pick': { js: `A.place(99, 106, 0); await PK.run(60); g.cam.snapBehind(Math.PI / 2); await PK.run(10); return [0.3, 0.42, 0.46, 0.5, 0.6, 0.75, 0.88, 0.95].map((u) => u + ' ' + PICK(u, 0.62).slice(0, 4).join(' | '));` },
  ...Object.fromEntries(['grass|fern|kelp|coral|weed', 'cliffRocks', 'scatter', 'site', 'chunks'].map((k, i) => ['off-u' + i, OFF(`window.__pin?.(); const U = g.gfx.terrain.upper; U.position.y = 0; for (const c of U.children) c.position.y = 0; for (const c of U.children) { const k = c === g.gfx.scatter.upper ? 'scatter' : c.name === 'cliffRocks' ? 'cliffRocks' : g.gfx.sites.some((q) => q.mesh === c) ? 'site' : 'chunks'; if (k === ${JSON.stringify(k)}) { c.position.y = -4000; c.matrixAutoUpdate = true; } } window.__pin = PK.each(() => {})`)])),
};
SETS.off = {
  'off-none': OFF(''), 'off-shadow': OFF('window.__pin?.(); window.__pin = PK.each(() => { g.gfx.sky.sunLight.castShadow = false; })'), 'off-sea': OFF('window.__pin?.(); window.__pin = PK.each(() => { g.gfx.water.sea.visible = false; })'),
  'off-lower': OFF('window.__pin?.(); g.gfx.terrain.lower.position.y = -4000; window.__pin = PK.each(() => {})'), 'off-upper': OFF('window.__pin?.(); g.gfx.terrain.lower.position.y = 0; g.gfx.terrain.upper.position.y = -4000; window.__pin = PK.each(() => {})'),
  'off-mael': OFF('window.__pin?.(); g.gfx.terrain.upper.position.y = 0; window.__pin = PK.each(() => { g.gfx.water.maelWall.visible = g.gfx.water.ceiling.visible = false; })'),
  'off-rest': OFF('window.__pin?.(); window.__pin = PK.each(() => { for (const o of g.gfx.scene.children) if (![g.gfx.water.group, g.gfx.terrain.upper, g.gfx.terrain.lower].includes(o) && !o.isLight && o.type !== "Object3D") o.position.y = -5000; })'),
};
SETS.rock = {
  'rock-gullwing': { turn: [-69, -47, 3] }, 'rock-ember': { turn: [165, 46, 10] }, 'rock-lastlight': { turn: [222, 225, 7] }, 'rock-teeth': { turn: [211, -213, 8] },
  'rock-meadow': { turn: [-78, 76, 11] }, 'rock-slope': { turn: [-80, 97, 5] }, 'rock-halo': { turn: [99, 106, 2] }, 'rock-ravine': { turn: [-48, 91] }, 'rock-lagoon': { turn: [-58.5, 66] }, 'rock-arch': { turn: [-66, 31] },
};
/** every named place and a point on the ways between them, turned right round (made from the chart) */
SETS.tour = JSON.parse(readFileSync(new URL('./tour.json', import.meta.url), 'utf8'));
/** the pictures kept in docs/v3/art/mend-world, before and after */
const KEEP = 'puff-chest puff-kill puff-storm mark-wreck mark-gull mark-camp mark-deep sea-shelf sea-trench sea-stilt stone-hand stone-hand-s stone-arch-side rock-gullwing rock-ember rock-lastlight rock-teeth rock-meadow rock-slope rock-lagoon ask-slab ask-slab2 dive-60 dive-82 dive-116 dive-150 dive-164 dive-190 dive-down sky-up-camp'.split(' ');
SETS.art = Object.fromEntries(KEEP.map((k) => [k, Object.values(SETS).map((s) => s[k]).find(Boolean)]));
/** #20: the lip of the Trench, looking down, from where a diver may be (for its cost) */
const LIP = (x, y, z, tx, ty, tz) => ({ js: `const at = new V(${x}, ${y}, ${z}); window.__pin?.(); A.place(${x}, ${z}, 0, ${y}); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); g.bus.emit('trigger', { id: 'breath:refill' }); }); g.cam.shot = { pos: new V(${x}, ${y} + 2, ${z}), look: new V(${tx}, ${ty}, ${tz}), fov: innerHeight > innerWidth ? 72 : 60 }; g.cam.shotK = 1; await PK.run(90); return DEAR(8);` });
SETS.lip = { 'lip-review': { js: `const at = new V(169, -36, 163); window.__pin?.(); A.place(169, 163, 0, -36); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); g.bus.emit('trigger', { id: 'breath:refill' }); }); g.cam.shot = { pos: new V(172, -30, 168), look: new V(160, -62, 149), fov: innerHeight > innerWidth ? 78 : 66 }; g.cam.shotK = 1; await PK.run(90); return DEAR(30);` }, 'lip-down': LIP(160, -30, 165, 160.5, -200, 164), 'lip-e': LIP(150, -30, 165, 175, -70, 165), 'lip-w': LIP(170, -30, 165, 140, -70, 165), 'lip-s': LIP(160, -30, 155, 160, -70, 185), 'lip-n': LIP(160, -30, 178, 160, -70, 150), 'lip-top': LIP(160, -12, 165, 166, -90, 160), 'lip-rim': LIP(118, -40, 160, 166, -90, 166) };
/** what is that? the tour's oddities, named (`PICK` with the instanced plants and stones too) */
SETS.what = {
  'what-pool': SPOT(-150, -10, Math.PI, [[0.5, 0.8]], -214), 'what-ember': { eye: [206, 226, 14], to: [213, 222, 5], hero: [208, 12] }, 'what-quarry': { eye: [208, -221, -192], to: [198, -223, -208], hero: [203, -198, -225] },
  'what-box': SPOT(-76, 61, 0, [[0.66, 0.48], [0.68, 0.47], [0.7, 0.5]]), 'what-spikes': SPOT(205, 8, Math.PI * 0.75, [[0.5, 0.35], [0.61, 0.35], [0.7, 0.47]]),
  'what-plate': SPOT(140, -145, Math.PI, [[0.28, 0.69], [0.3, 0.7], [0.6, 0.69]], -119.9), 'what-flap': SPOT(40.2, -206.4, Math.PI, [[0.45, 0.72], [0.55, 0.72], [0.4, 0.85], [0.6, 0.9]]),
  'what-floor': SPOT(70, 105, 0, [[0.4, 0.9], [0.6, 0.9]]), 'what-lines': { js: SETS.dive['dive-60'].js.replace('return DEAR(12)', 'return [PICK(0.1, 0.1, true), PICK(0.3, 0.1, true), PICK(0.5, 0.1, true), PICK(0.8, 0.1, true)]') },
};
/** the dark hairs over the Trench's rim: which drawing makes them? each view takes one thing away */
const HAIR = (what) => ({ js: SETS.dive['dive-60'].js.replace('return DEAR(12);', `${what}; return DEAR(24);`) });
SETS.hair = {
  'hair-none': HAIR(''), 'hair-scat': HAIR('g.gfx.scatter.lower.position.y = 3000; g.gfx.scatter.lower.updateMatrixWorld(true)'), 'hair-sites': HAIR('g.gfx.scatter.lower.position.y = 0; g.gfx.scatter.lower.updateMatrixWorld(true); for (const q of g.gfx.sites) q.mesh.visible = false; for (const q of g.gfx.sites) q.mesh.scale.setScalar(0), q.mesh.matrix.makeScale(0, 0, 0)'),
};
/** what a turn round at the lip costs, way by way, and what the dearest way draws */
const TURN = (x, y, z) => ({ js: `const at = new V(${x}, ${y}, ${z}); window.__pin?.(); g.cam.shot = null; A.place(${x}, ${z}, 0, ${y}); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); P.vel.set(0, 0, 0); g.bus.emit('trigger', { id: 'breath:refill' }); }); await PK.run(40); let top = [0]; const all = []; for (let i = 0; i < 8; i++) { g.cam.snapBehind(i * Math.PI / 4); await PK.run(20); DRAW(); const s = __dw.stats(), k = Math.round((s.main.tris + s.shadow.tris + s.post.tris) / 1000); all.push(k); if (k > top[0]) top = [k, i * Math.PI / 4]; } g.cam.snapBehind(top[1]); await PK.run(20); return [all.join(' '), ...DEAR(26)];` });
SETS.turncost = { 'cost-trench': TURN(160, -30, 165), 'cost-shelf': TURN(119, -18, 166), 'cost-quarry': TURN(200, -225.4, -205), 'cost-teeth': TURN(208.5, 10.9, -215) };
/** the smaller things: the sign over a giver and the shop's purse from close by; rain, with the lens under water */
SETS.small = {
  'small-mark': { js: `A.place(-70, 104, 3.14); await PK.run(60); const n = [...g.actors.npcs?.values?.() ?? []]; const c = g.gfx.camera; g.cam.snapBehind(3.14); await PK.run(30);` },
  'small-rain': { js: `await A.weather({ x: -20, z: 30, peak: 1 }); const at = new V(-20, -9, 30); A.place(-20, 30, 0, -9); window.__pin = PK.each(() => { P.pos.copy(at); g.cur.copy(at); g.prev.copy(at); P.vel.set(0, 0, 0); g.bus.emit('trigger', { id: 'breath:refill' }); }); g.cam.snapBehind(0.4); await PK.run(200);` },
};
/** down the Maelstrom's throat, from over it and from its edge: the Deep must show where it can be seen */
SETS.mael = { 'mael-over': { eye: [140, 34, -108], to: [140, -60, -147], hero: [208.5, -215] }, 'mael-edge': { eye: [140, 6, -84], to: [140, -30, -145], hero: [208.5, -215] } };
SETS.crown = { 'crown-root': W8(-20, 30, -9), 'crown-under': { eye: [-14, -22, 28], to: [10, -14, 50], hero: [-20, 30, -9] } };
