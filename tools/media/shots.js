// The still shot list for docs/media (see shoot.mjs and readme.mjs). Staged
// through adapter.js; the conventions (axes, yaws, camera holds) are written
// at its top. Captions: what is in the frame, where it is, and why.

/** staging helpers shared by shots.js and clips.js */
const MS = {
  // Every helper's options may carry per-view overrides under p, l and d, and
  // a shot's own `lens: { l: {...}, d: {...} }` is laid over them (runner.js,
  // M.lens), so a take that frames badly in one view is fixed per view.
  /** yaw facing from (x, z) toward (tx, tz) (body and camera alike) */
  ang(x, z, tx, tz) { return Math.atan2(tx - x, tz - z); },
  /** below the water ceiling: search for ground from here */
  DEEP: -84,
  /**
   * A fight: the hero at (x, z) facing (tx, tz), invulnerable; foes as
   * [kind, ahead, side, opts] in the hero's frame (opts.y / opts.up for swimmers
   * and flyers). The game's camera behind, turned by o.turn.
   */
  async fight(M, A, x, z, tx, tz, foes = [], o = {}) {
    o = M.lens(o);
    A.clear(); A.god(true);
    const yaw = MS.ang(x, z, tx, tz), dx = Math.sin(yaw), dz = Math.cos(yaw);
    const gy = A.place(x, z, yaw, o.y ?? null, o.from ?? 400);
    const out = [];
    for (const [kind, ahead, side, fo = {}] of foes) {
      const fx = x + dx * ahead + dz * side, fz = z + dz * ahead - dx * side;
      const y = fo.y ?? (fo.up !== undefined ? gy + fo.up : undefined);
      const e = A.spawn(kind, fx, fz, { aggro: true, ...fo, y, from: o.y !== undefined ? o.y + 6 : (o.from ?? gy + 10) });
      e.yaw = Math.atan2(x - fx, z - fz);
      out.push(e);
    }
    if (o.storm) MS.storm(A, x, z, o.storm);
    M.cam({ yaw: yaw + (o.turn ?? 0.5), pitch: o.pitch ?? -0.12, zoom: o.zoom ?? 1 });
    await M.secs(o.settle ?? 0.5);
    A.hideClutter();
    if (out[0]) A.g.actors.focus = out[0];
    return out;
  },
  /** the hero at (x, z) looking toward (tx, tz), the game's camera behind, no enemies */
  async vista(M, A, x, z, tx, tz, o = {}) {
    o = M.lens(o);
    if (!o.keepFoes) A.clear();
    const yaw = MS.ang(x, z, tx, tz);
    if (o.swim) A.place(x, z, yaw, A.sea(x, z) - 0.9);
    else A.place(x, z, yaw, o.y ?? null, o.from ?? 400);
    if (o.storm) MS.storm(A, x, z, o.storm);
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? -0.12, zoom: o.zoom ?? 1 });
    await M.secs(o.secs ?? 1.5);
    if (o.storm) A.g.setpieceFx.stormK = A.g.setPieces.storm.local;
    await M.frames(4);
    A.hideClutter();
  },
  /** a fixed lens from pos to at (absolute world points); the hero at o.hero [x, z] */
  async lens(M, A, pos, at, o = {}) {
    o = M.lens(o);
    if (!o.keepFoes) A.clear();
    if (o.hero) {
      const face = o.face ?? MS.ang(o.hero[0], o.hero[1], pos[0], pos[2]);
      if (o.swim) A.place(o.hero[0], o.hero[1], face, A.sea(o.hero[0], o.hero[1]) - 0.9);
      else A.place(o.hero[0], o.hero[1], face, o.y ?? null, o.from ?? 400);
    } else A.place(at[0], at[2], 0, o.y ?? null, o.from ?? 400);
    if (o.storm) MS.storm(A, o.stormAt ? o.stormAt[0] : at[0], o.stormAt ? o.stormAt[1] : at[2], o.storm);
    M.cam({ pos, at, fov: o.fov });
    await M.secs(o.secs ?? 1.5);
    if (o.storm) A.g.setpieceFx.stormK = Math.max(A.g.setPieces.storm.local, 0.8);
    await M.frames(4);
    A.hideClutter();
  },
  /** a lens a few metres behind and above the hero at (x, z), looking past them toward (tx, tz) */
  async behind(M, A, x, z, tx, tz, o = {}) {
    o = M.lens(o);
    if (!o.keepFoes) A.clear();
    const yaw = MS.ang(x, z, tx, tz), dx = Math.sin(yaw), dz = Math.cos(yaw);
    const y = o.swim !== undefined ? o.swim : null;
    const gy = A.place(x, z, yaw, y, o.from ?? 400);
    const b = o.back ?? 7, up = o.up ?? 3.2, ahead = o.ahead ?? 12;
    if (o.storm) MS.storm(A, x, z, o.storm);
    M.cam({ pos: [x - dx * b + (o.side ?? 0) * dz, gy + up, z - dz * b - (o.side ?? 0) * dx], at: [x + dx * ahead, gy + (o.lookUp ?? 1.6), z + dz * ahead], fov: o.fov });
    await M.secs(o.secs ?? 1.5);
    if (o.storm) A.g.setpieceFx.stormK = Math.max(A.g.setPieces.storm.local, 0.8);
    await M.frames(4);
    A.hideClutter();
  },
  /** the hero at the helm of the Sandpiper at (x, z) heading toward (tx, tz), the game's camera behind */
  async sailing(M, A, x, z, tx, tz, o = {}) {
    o = M.lens(o);
    A.clear();
    const yaw = MS.ang(x, z, tx, tz);
    A.sail(x, z, yaw);
    if (o.storm) MS.storm(A, o.stormAt ? o.stormAt[0] : x, o.stormAt ? o.stormAt[1] : z, o.storm);
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? -0.1, zoom: o.zoom ?? 1 });
    await M.secs(o.secs ?? 1.5);
    if (o.storm) A.g.setpieceFx.stormK = Math.max(A.g.setPieces.storm.local, 0.8);
    await M.frames(4);
    A.hideClutter();
  },
  /** a lens over a place: from bearing o.b (radians, 0 = south) at o.k radii out and o.h metres up, looking at its middle */
  async over(M, A, x, z, r, o = {}) {
    o = M.lens(o);
    const deep = !!o.deep, gy = MS.gy(A, x, z, deep);
    const d = r * (o.k ?? 1.3);
    let b = o.b ?? 0.6, cx = x + Math.sin(b) * d, cz = z + Math.cos(b) * d;
    let cy = gy + (o.h ?? 22);
    if (deep) cy = Math.min(-84, cy);
    // In the Dry Deep a bearing can put the lens inside the bowl wall (the Bonefields did, 90 m
    // in): if the ground under the lens rises above it, swing to the nearest bearing that is clear.
    // A pose is clear when the ground under the lens and under the sight line stays below it.
    const ty = gy + (o.look ?? 2);
    const clear = (px, pz) => {
      if (MS.gy(A, px, pz, true) > cy - 6) return false;
      for (let t = 0.15; t < 0.9; t += 0.15) {
        if (MS.gy(A, px + (x - px) * t, pz + (z - pz) * t, true) > cy + (ty - cy) * t - 1.5) return false;
      }
      return true;
    };
    if (deep && o.b == null && !clear(cx, cz)) {
      let found = false;
      // first come closer on the same bearing, then try other bearings at each distance
      for (let k = 1; k >= 0.4 && !found; k -= 0.1) {
        for (let i = 0; i <= 24 && !found; i++) {
          const nb = b + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
          const nx = x + Math.sin(nb) * d * k, nz = z + Math.cos(nb) * d * k;
          if (clear(nx, nz)) { b = nb; cx = nx; cz = nz; found = true; }
        }
      }
    }
    await MS.lens(M, A, [cx, cy, cz], [x, gy + (o.look ?? 2), z], { hero: o.hero ?? [x, z], from: deep ? MS.DEEP : 400, fov: o.fov ?? 70, storm: o.storm, secs: o.secs });
  },
  /** a storm front sitting over (x, z) at full strength */
  storm(A, x, z, peak = 0.95) { A.stormAt(x, z, peak === true ? 0.95 : peak); },
  /** ground height at (x, z) (surface: never below the sea) */
  gy(A, x, z, deep = false) { const y = A.ground(x, z, deep ? MS.DEEP : 400) ?? 0; return deep ? y : Math.max(y, A.sea(x, z)); },
};

/** a zone still: o.q (main quest to reach) / o.step, o.hour, o.weather, o.lens (per-view camera overrides, see runner.js M.lens); cap [what, where, why] */
const ZS = (sec, name, title, o, setup, cap) => ({
  id: sec + '/' + name, title, hour: o.hour, weather: o.weather, views: o.views, single: o.single, lens: o.lens, detail: o.detail, seed: o.seed, tide: o.tide, tideRun: o.tideRun, hud: o.hud, shake: o.shake, natural: o.natural, keep: o.keep, fastPump: o.fastPump,
  async setup(M, A) {
    A.story(o.q ?? 'mq03_lighthouse', o.step ?? 0);
    if (o.gear) A.give(o.gear);
    await setup(M, A);
  },
  what: cap[0], where: cap[1], why: cap[2],
});
const Z = (name, title, o, setup, cap) => ZS('zone', name, title, o, setup, cap);
/** a HUD still */
const H = (name, title, o, setup, cap) => ({ ...ZS('hud', name, title, o, setup, cap), titleCard: o.titleCard });
/** a combat still */
const C = (name, title, o, setup, cap) => ZS('combat', name, title, { tide: 0.5, ...o }, setup, cap);
/** a feature still */
const F = (name, title, o, setup, cap) => ZS('features', name, title, o, setup, cap);
/** a golden frame: HUD off; the lenses are framed wide, so portrait opens to 72 degrees */
const G = (name, title, o, setup, cap) => ZS('golden', name, title, { hud: false, ...o, lens: { p: { fov: 72 }, ...(o.lens || {}) } }, setup, cap);

const MEDIA_SECTIONS = {
  zone: ['The zone, part by part', 'Every part of the map above and below the sea, by day unless the title says otherwise. The top half is the surface: the islands, the sea and the shallows. The bottom half is the Dry Deep, the dry world under a ceiling of held-up water, and the sea between the two. The HUD is on, as a player sees it, with the story stepped to the point where each place matters.'],
  golden: ['Golden frames', 'Fixed lenses, HUD off, in portrait, landscape and desktop: the frames every change to the look is measured against. The lenses are framed for a wide screen, so the portrait takes open each one to 72 degrees.'],
  hud: ['The HUD', 'The HUD in its contexts and every panel, in portrait, landscape and desktop.'],
  combat: ['Combat', 'Weapons, skills, enemies, elites and bosses, staged with the hero kept alive and the camera held.'],
  features: ['Features', 'One showcase per system.'],
  clips: ['Clips', 'Short gameplay videos, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.'],
};

const TODO = ['', '', ''];

const MEDIA_SHOTS = [
  // ================================================================ the surface
  Z('castaway-camp', 'Castaway Camp', { q: 'mq01_ashore' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["The hero at Castaway Camp on Driftwood Isle: the striped market awning, the kettle frame over the fire, Nana Koa under her quest marker and the camp's tents and stalls, the island's grassy hill behind.", "Castaway Camp (-70, 103), the start of the game; main quest Washed Ashore.", "The safe hub where a new game begins: 'A fire, a kettle, a bounty board' (PLACES in src/world/layout.ts; mq01_ashore in src/sim/quests/content/main.ts)."]),
  Z('driftwood-isle-from-the-lookout', 'Driftwood Isle from the lookout', { q: 'mq02_boat' }, async (M, A) => { await MS.lens(M, A, [-96, 26, 76], [-70, 3, 108], { hero: [-93, 80], fov: 72 }); }, ["The hero on the Driftwood lookout, the crow's nest salvaged from the wreck, looking down over the jungle, the beach and the zipline cables; the 'Take in the view' prompt is the vista collectible.", "The Driftwood lookout (-93, 80), y 15; main quest A Boat of Your Own.", "A climb with a payoff: the lookout is a vista and the launch point of the Lookout and Twin Palms ziplines (lookout() in src/render/sitesSurface.ts; ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  Z('driftwood-beach', 'The beach where you wash up', { q: 'mq01_ashore' }, async (M, A) => { await MS.vista(M, A, -58, 128, -20, 150, { pitch: -0.08 }); }, ["The hero at the water's edge on the south beach of Driftwood Isle, turquoise shallows and white foam running out to the open sea.", "South beach of Driftwood Isle (-58, 128).", "Turquoise shallows, white foam and warm sand are the zone's first look (ZONE-DESCRIPTION.md, Look; the shallows shading in src/render/water.ts)."]),
  Z('stepping-sands-high', 'The Stepping Sands at high water', { q: 'mq04_wreck', tide: 0.05 }, async (M, A) => { await MS.lens(M, A, [-108, 18, 92], [-140, 0, 66], { hero: [-112, 88], fov: 70 }); }, ["The Stepping Sands at high water: the bars are under a sheet of turquoise water, the Marigold's wreck and Wrecker's Teeth behind, Stiltwick on the horizon.", "The Stepping Sands (-131, 74), tide phase 0.05 (high).", "'Sandbars that come and go with the planet': this frame and the next are the same lens, one at each end of the tide (TIDE_HIGH / TIDE_LOW in src/world/layout.ts; Env in src/world/env.ts)."]),
  Z('stepping-sands-low', 'The Stepping Sands at low water', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-108, 18, 92], [-140, 0, 66], { hero: [-112, 88], fov: 70 }); }, ["The same lens at low water: the sea has drained off the reef and the sandbars stand bare, a walkable road of sand out toward the Marigold.", "The Stepping Sands (-131, 74), tide phase 0.5 (fully low).", "'The planet moves the sea': as it swings low the sea drops 4.5 m and bares paths you could never walk (ZONE-DESCRIPTION.md; Env.lowness in src/world/env.ts)."]),
  Z('wreckers-teeth', "Wrecker's Teeth and the Marigold", { q: 'mq04_wreck', tide: 0.05 }, async (M, A) => { await MS.lens(M, A, [-140, 22, 72], [-172, 0, 52], { fov: 66 }); }, ["Wrecker's Teeth at high water: the Marigold lies broken on the reef among dark rock teeth, the Stepping Sands behind her and Stiltwick on its stacks on the horizon.", "Wrecker's Teeth (-172, 52), seen from the north-east.", "The first mini dungeon, 'a wreck on the rocks, walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md; wreck() in src/render/sitesSurface.ts)."]),
  Z('marigold-low-tide', 'The Marigold bared at low tide', { q: 'mq04_wreck', step: 2, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-148, 9, 66], [-172, 0, 52], { hero: [-158, 59], face: MS.ang(-158, 59, -172, 52), fov: 66 }); }, ["The Marigold bared at low tide: her broken hull lies on dry sand, cargo spilled along the path through her ribs, the quest marker on the hold.", "The Marigold (-172, 52) at low tide; main quest Low Tide at the Marigold, 'Walk into the Marigold while the sea is out'.", "The tide is a key: ring a bell, wait for the ebb, walk in dry (mq04_wreck in src/sim/quests/content/main.ts)."]),
  Z('stiltwick', 'Stiltwick on its sea stacks', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.lens(M, A, [-190, 16, 20], [-224, 4, -4], { fov: 70 }); }, ["Stiltwick from the sea: stilt houses on sea stacks joined by boardwalks and rope bridges, Granny Wren's prompt at the landing.", "Stiltwick (-222, -4), the west edge island.", "'A village that lives on sea stacks', and one of the four edge islands whose road runs off the cube (ZONE-DESCRIPTION.md, Shape; stiltwick() in src/render/sitesSurface.ts)."]),
  Z('stiltwick-boardwalk', 'On the Stiltwick boardwalks', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -218.5, -5.5, -230, 6, { pitch: -0.1 }); }, ["The hero on the Stiltwick landing before a house under a striped awning, bunting strung overhead, villagers about her and a 'Talk' prompt for Hollis.", "Stiltwick landing (-218, -6).", "A safe village with quests and people to talk to (PLACES 'stiltwick', safe; npcs in src/sim/quests/content/npcs.ts)."]),
  Z('lighthouse-rock', 'Lighthouse Rock', { q: 'mq03_lighthouse', step: 1 }, async (M, A) => { await MS.lens(M, A, [-95, 30, -95], [-125, 30, -135], { fov: 66 }); }, ["Lighthouse Rock under a rain squall: the red-and-white lighthouse on its cliff, the keeper's cottage, the Lighthouse zipline cable running down; Stormwatch's spire stands far off in the rain.", "Lighthouse Rock (-125, -115) by day; main quest The Dark Lamp.", "Lighthouse Rock is within reach of Stormwatch's standing storm, so it is often grey and wet here (LOCAL_STORMWATCH in src/game/setpieces.ts)."]),
  Z('lighthouse-top', 'The keeper\'s cottage at the top of the rock', { q: 'mq03_lighthouse', step: 2 }, async (M, A) => { await MS.behind(M, A, -116, -124, -125, -140, { back: 6, up: 2.6 }); }, ["The hero on the grassy top of Lighthouse Rock, the foot of the tower and the cottage just ahead, flowers and boulders on the slope.", "The top of Lighthouse Rock (-116, -124), y 22; main quest 'Find Keeper Fitch at the top of the rock'.", "Keeper Fitch's rock is the second stop of the main quest (mq03_lighthouse in src/sim/quests/content/main.ts)."]),
  Z('gullwing-shoals', 'Gullwing Shoals', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-40, 20, -25], [-68, 2, -48], { fov: 70 }); }, ["Weak: Gullwing Shoals from above: a ring of reef and a sandbar in clear water with the hero small on it; a green cliffed island fills the top of the frame and the shoals themselves read as plain shallows.", "Gullwing Shoals (-68, -48).", "'Reef teeth and seabird colonies', a level 4-6 stretch between the lighthouse and the Crown Stones (PLACES in src/world/layout.ts)."]),
  Z('port-barnacle', 'Port Barnacle from the harbour', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [10, 22, -160], [0, 6, -214], { fov: 66 }); }, ["Port Barnacle from over the harbour: the quay and market awnings below, the grand stair, the upper town's tall houses, the clock tower and the north gate's arch at the top.", "Port Barnacle (0, -214), the north edge island; main quest The Grinning Gull.", "The zone's free port and the north edge island; its gate is the road to the next zone (port() in src/render/sitesSurface.ts; ZONE-DESCRIPTION.md, Shape)."]),
  Z('port-barnacle-quay', 'The quay and market at Port Barnacle', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, 4, -184, 0, -204, { pitch: -0.1 }); }, ["The hero on Port Barnacle's quay, the market stalls and harbour row houses ahead, the stair to the upper town behind them.", "Port Barnacle quay (4, -184).", "Where Harbourmaster Odessa gives the pirate-ship quest and the traders stand (npcs in src/sim/quests/content/npcs.ts)."]),
  Z('port-upper-town', 'The upper town and the Soggy Biscuit', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, -4, -212, 4, -228, { pitch: 0 }); }, ["The hero in the upper town's plaza: the fountain, tall houses with coloured roofs, the arch of the gate behind.", "Port Barnacle upper town (-4, -212), y 9.", "A town to stand in, not a backdrop: the plaza, the Soggy Biscuit tavern and the clock tower (port() in src/render/sitesSurface.ts)."]),
  Z('port-north-gate', 'The north gate: the road off the edge of the world', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, 0, -236, 0, -270, { pitch: -0.02 }); }, ["The hero under the north gate's arch, the road running on off the edge of the world.", "Port Barnacle north gate (0, -236), y 14.", "Each edge island has 'a road running off the edge to the rest of the world' (ZONE-DESCRIPTION.md, Shape; the north gate in port())."]),
  Z('cutthroat-point', 'Cutthroat Point', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [70, 16, -186], [44, 4, -204], { fov: 66 }); }, ["Cutthroat Point: a rocky headland east of the port in shallow turquoise water, the hero small on its beach, Port Barnacle's roofs at the top left.", "Cutthroat Point (44, -204).", "'Where the port keeps its worst': a level 7-9 pirate band next door to the safe port (PLACES in src/world/layout.ts)."]),
  Z('turtle-rock', 'Turtle Rock', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [48, 12, -112], [32, 3, -128], { fov: 66 }); }, ["Turtle Rock: a small green-topped islet in the shallows, the hero on its crown, Port Barnacle across the water.", "Turtle Rock (32, -128).", "'It has not moved in a thousand years. Probably.' Small islets and reefs fill the sea between the big islands (ZONE-DESCRIPTION.md, Shape)."]),
  Z('crown-stones', 'The Crown Stones', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [0, 42, 82], [0, 0, 0], { fov: 68 }); }, ["The Crown Stones over open sea: the standing stones with their lit runes, the Grinning Gull pirate ship sailing between them, Port Barnacle beyond.", "The Crown Stones (0, 0), seen from the south; main quest The Grinning Gull.", "Nine stones in a ring over the Throne of Tides, and the Gull's usual water (the ring in src/render/sitesSurface.ts; the Gull in src/game/setpieces.ts)."]),
  Z('skull-cove', 'Skull Cove', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [118, 16, -45], [95, 6, -68], { fov: 66 }); }, ["Skull Cove: the carved skull rock, the corsairs' palisade camp with its black flag and crates, a jetty, Port Barnacle on the horizon.", "Skull Cove (95, -68).", "'The Gull Corsairs bury what they steal': a level 10-12 camp with a lever-and-vault side quest (skullCove() in src/render/sitesSurface.ts; sq_skull)."]),
  Z('the-maelstrom', 'The Maelstrom from its rim', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.lens(M, A, [140 + 70, 30, -145 + 40], [140, -20, -145], { fov: 70 }); }, ["The Maelstrom from its rim: a funnel of white-streaked water spinning down out of sight in the open sea, Skull Cove behind.", "The Maelstrom (140, -145); main quest Into the Maelstrom.", "The second mini dungeon: 'a whirlpool far out at sea, which you sail your own boat into' (MAELSTROM in src/world/layout.ts; the spiral in src/game/setpieces.ts)."]),
  Z('emberpeak', 'Emberpeak from the sea', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [-10, 55, 140], [205, 90, 5], { hero: [150, 22], fov: 55 }); }, ["Weak: Emberpeak from the sea: the smoking volcano's flank with its lava seams rises out of the frame; the summit is cut off even from 200 m away.", "Emberpeak (212, 5), the east edge island, from the west.", "The tallest thing in the zone, a 245 m volcano filling the cube to its top (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts)."]),
  Z('emberpeak-landing', 'The Emberpeak landing and the pilgrim stair', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [122, 10, 44], [162, 18, 18], { hero: [146, 26], fov: 64 }); }, ["The Emberpeak landing: the charred dock, warning banners and the pilgrim stair climbing the black slope, a lava seam beside it.", "Emberpeak landing (150, 22).", "Where the climb to the caldera starts: vents throw you from ledge to ledge (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember)."]),
  Z('halo-atoll', 'Halo Atoll', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [100, 22, 135], [70, 1, 105], { fov: 66 }); }, ["Halo Atoll: a ring of sand and palms around a bright lagoon, the white bell platform on its islet in the middle, the Crown Stones and the lighthouse beyond.", "Halo Atoll (70, 105); main quest The Ray in the Net.", "'A ring of sand around a bowl of sky', with a tide bell in the middle and the Coral Gardens around it (atoll() in src/render/sitesSurface.ts)."]),
  Z('twin-palms', 'Twin Palms', { q: 'mq02_boat' }, async (M, A) => { await MS.vista(M, A, -14, 120, -8, 130, { pitch: -0.1 }); }, ["The hero on Twin Palms: two palms, the red hammock between them, the zipline from the Driftwood lookout landing behind.", "Twin Palms (-8, 128).", "'Two palms, one hammock': the end of the Twin Palms zipline (ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  Z('mossback-isle', 'Mossback Isle', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [-5, 40, 112], [-5, 14, 205], { hero: [-3, 172], fov: 66 }); }, ["Mossback Isle from the sea: jungle on steep green peaks, the ruined temple on the plateau, the explorers' camp at the landing.", "Mossback Isle (-5, 208), the south edge island.", "'Jungle, ruins, and a great many teeth': a level 7-9 island and the south road off the cube (mossback() in src/render/sitesSurface.ts)."]),
  Z('mossback-ruins', 'The ruins on Mossback', { q: 'mq06_skimmer', lens: { l: { pitch: -0.2 }, d: { pitch: -0.2 } } }, async (M, A) => { await MS.vista(M, A, -6, 190, 4, 210, { pitch: 0.05 }); }, ["The hero among the ruins on Mossback: a broken colonnade, jungle trees and a glow inside the shrine above.", "Mossback ruins (-6, 190), y 16.", "A place worth climbing to, with the Mossback zipline at the top (mossback() in src/render/sitesSurface.ts)."]),
  Z('stormwatch', 'Stormwatch, where the storms are born', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-160, 22, -168], [-212, 35, -212], { fov: 66 }); }, ["Stormwatch: the dark lightning spire with its copper crown on a small rock, rain falling around it even on a clear day.", "Stormwatch (-212, -212), the north-west corner.", "'The storms are born here': the spire always carries a little storm of its own (LOCAL_STORMWATCH in src/game/setpieces.ts)."]),
  Z('krakens-teeth', "Kraken's Teeth", { q: 'mq12_palace' }, async (M, A) => { await MS.lens(M, A, [185, 14, -190], [212, 6, -214], { fov: 66 }); }, ["Kraken's Teeth: a black rock with the broken masts of three ships sticking up around it.", "Kraken's Teeth (212, -214), the north-east corner.", "'Nobody sails here twice': a level 16-18 corner of the sea (PLACES in src/world/layout.ts)."]),
  Z('last-light', 'Last Light', { q: 'mq12_palace' }, async (M, A) => { await MS.lens(M, A, [200, 14, 200], [224, 8, 224], { fov: 66 }); }, ["Last Light: a bell tower with a lit brazier on a small rock in the south-east corner.", "Last Light (224, 224).", "'The last bell before the dark water': it stands over the Trench, the way down to the Sunken Palace, and is one of the four tide bells (bell_lastlight in src/sim/quests/content/interactables.ts)."]),
  Z('hermits-islet', "Hermit's Islet", { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -200, 190, -208, 198, { pitch: -0.15 }); }, ["The hero on Hermit's Islet, Gus's half-a-rowboat shack and Gerald's pen on the sand behind.", "Hermit's Islet (-208, 198), the south-west corner.", "'Population: one, and a crab named Gerald': a side-quest islet (hermit() in src/render/sitesSurface.ts; sq_gerald)."]),
  Z('open-sea', 'Open sea under the ringed planet', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0.05 }); }, ["The hero sailing the Sandpiper north across open sea between the Crown Stones toward the port, the HUD in sailing mode.", "Open sea near (-40, 30), heading north.", "'Your own small sailboat, sailed anywhere' (ZONE-DESCRIPTION.md; src/game/boat.ts)."]),
  Z('night-camp', 'Castaway Camp at night', { q: 'mq03_lighthouse', hour: 22 }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["Castaway Camp at night: blue moonlit sand, the fire and lanterns glowing warm, stars over the hill.", "Castaway Camp (-70, 103) at 22:00.", "'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look; the night sky in src/render/sky.ts)."]),
  Z('night-port', 'Port Barnacle at night', { q: 'mq09_gull', hour: 22 }, async (M, A) => { await MS.lens(M, A, [10, 22, -160], [0, 6, -214], { fov: 66 }); }, ["Port Barnacle at night: lit windows and lamps along the quay and plaza, the town under a starry sky.", "Port Barnacle (0, -214) at 22:00.", "Night changes the mood, not the readability: blue, with warm lights (src/render/sky.ts, src/render/toon.ts)."]),
  Z('night-lighthouse', 'The lighthouse lit at night', { q: 'mq06_skimmer', hour: 23 }, async (M, A) => { await MS.lens(M, A, [-95, 30, -95], [-125, 30, -135], { fov: 66 }); }, ["The lighthouse lit at night: the lamp burns at the top of the tower, rain and stars over Lighthouse Rock.", "Lighthouse Rock (-125, -135) at 23:00, after Light the Lamp.", "The lit lamp is the reward of main quest 5; its beam points at the Crown Stones (lighthouse_lit flag; setLighthouse in src/render/worldFx.ts)."]),
  Z('dusk-sea', 'Sunset over the sea', { q: 'mq05_lamp', hour: 18.6 }, async (M, A) => { await MS.sailing(M, A, -40, 30, -100, 30, { pitch: 0.05 }); }, ["Sunset over the sea: the hero sails west into a pink and gold sky, the Crown Stones and a distant island in silhouette.", "Open sea near (-40, 30), heading west at 18:36.", "The long day ends in a golden hour before the short night (Env.golden in src/world/env.ts)."]),
  Z('storm-at-sea', 'A storm front at sea', { q: 'mq05_lamp' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0.02, storm: true, stormAt: [-40, -10], secs: 3 }); }, ["A storm front at sea: the Sandpiper under rain, dark sky, foam on the swell, the Crown Stones grey behind.", "Open sea near (-40, 30), a storm front staged over it.", "'Storms you watch come in from far off': ambient fronts drift across the zone with rain, swell, waterspouts and lightning (stepStorm in src/game/setpieces.ts; staged with startFront)."]),
  Z('storm-stormwatch', 'Stormwatch in a storm', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-160, 22, -168], [-212, 35, -212], { fov: 66, storm: true, secs: 3 }); }, ["Stormwatch in a full storm: heavy rain sheets and dark cloud around the spire.", "Stormwatch (-212, -212), a storm front staged over it.", "The spire's own small storm with a full front on top (setpieces.ts storm; the rain in src/render/setpieceFx.ts)."]),
  // ================================================================ the sea
  Z('coral-gardens', 'The Coral Gardens', { q: 'mq06_skimmer', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [130, -7, 68], [104, -11, 92], { hero: [119, 79], y: -10, fov: 70 }); }, ["The hero swimming in the Coral Gardens: sunlit water, coral fans and rocks on the sand, a fish passing below.", "The Coral Gardens around Halo Atoll, (119, -10, 79); main quest The Ray in the Net.", "The sea is a layer of its own: 'Every colour the sea ever thought of' (PLACES 'coral'; underwater shading in src/render/water.ts and src/render/post.ts)."]),
  Z('kelp-shelf', 'The Kelpwood Shelf', { q: 'mq12_palace', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [118, -22, 138], [150, -44, 170], { hero: [127, 147], y: -26, fov: 70 }); }, ["The hero diving over the Kelpwood Shelf, the deep blue dropping away under her toward the Trench's rock wall.", "Kelpwood Shelf (127, -26, 147).", "'Shallow and deep': warm shallows give way to deep blue water that drops into the dark (ZONE-DESCRIPTION.md, Shape)."]),
  Z('the-trench', 'Down into the Trench', { q: 'mq12_palace', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [146, -52, 150], [168, -150, 172], { hero: [154, 158], y: -58, fov: 72 }); }, ["Looking straight down the Trench: a slot of blue water narrowing between rock walls, glowing specks far below.", "The Trench (160, 165), from y -58.", "The one place the water goes all the way down, to y -246, to the Sunken Palace (TRENCH in src/world/layout.ts; docs/DESIGN.md, Space)."]),
  Z('sea-floor-ceiling', 'The floor of the sea, seen from above', { q: 'mq07_below', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [-30, -40, 60], [-60, -82, 40], { hero: [-34, 56], y: -42, fov: 70 }); }, ["Weak: the floor of the sea from above: under the water the ceiling of the Dry Deep shows as a dim surface lit by specks of light; it reads as murky.", "Open water near (-30, -40, 60), above the ceiling at y -80; main quest The Floor of the Sea.", "The sea is held up: below y -80 lies a dry world (CEIL in src/world/layout.ts; docs/DESIGN.md)."]),
  // ================================================================ the Dry Deep
  Z('lanternroot', 'Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -80, 95, 34, { deep: true }); }, ["Lanternroot from above: the Glimmerfolk village round its rune-ringed plaza, mushroom houses and lanterns hung on vines, the island's roots and the water ceiling overhead.", "Lanternroot (-80, 95), y -168, under Driftwood Isle; main quest Three Lanterns.", "The hub of the world under the sea, 'its own places, people, quests' (ZONE-DESCRIPTION.md; lanternroot() in src/render/sitesDeep.ts)."]),
  Z('lanternroot-plaza', 'The plaza at Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.behind(M, A, -74, 110, -80, 92, { from: MS.DEEP, back: 7, up: 3 }); }, ["The hero in the Lanternroot plaza: a lamp post, mushroom roofs, glowing vines, waterfalls pouring from the ceiling of the sea.", "Lanternroot plaza (-74, 110), y -168.", "A dry, glowing world under a ceiling of water (docs/DESIGN.md, the world in one paragraph)."]),
  Z('dry-deep-ceiling', 'The ceiling of the sea from below', { q: 'mq08_beacons' }, async (M, A) => { await MS.lens(M, A, [-50, -160, 50], [-30, -82, 10], { hero: [-46, 46], from: MS.DEEP, fov: 72 }); }, ["Looking up from the Dry Deep: the ceiling of the sea as a sheet of rippling light, an island's root hanging through it.", "Under Driftwood Isle (-46, 46), y about -190, looking up.", "The Dry Deep's sky is the sea itself, with island roots hanging through (docs/DESIGN.md; the ceiling in src/render/water.ts)."]),
  Z('shell-dunes', 'The Shell Dunes', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -15, 170, 60, { deep: true }); }, ["The Shell Dunes: pale dunes and giant shells, a lantern pavilion on a rise, a 'Light Dune Lantern' prompt, falls of water behind.", "The Shell Dunes (-15, 170), y -188; main quest Three Lanterns.", "'Pale sand and shells the size of houses', and one of the three great lanterns (shellDunes() in src/render/sitesDeep.ts)."]),
  Z('glasswater-falls', 'Glasswater Falls', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -150, -20, 50, { deep: true }); }, ["Glasswater Falls: columns of sea pouring down from the ceiling into pools, a domed lantern pavilion between them, a cache prompt.", "Glasswater Falls (-150, -20), y -211.", "'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts)."]),
  Z('standing-kelp', 'The Standing Kelp', { q: 'mq08_beacons', lens: { l: { up: 7, lookUp: -2, back: 7 }, d: { up: 7, lookUp: -2, back: 7 } } }, async (M, A) => { await MS.behind(M, A, -124, -124, -150, -150, { from: MS.DEEP, back: 7, up: 3, lookUp: 5 }); }, ["The hero in the Standing Kelp: tall kelp stems with glowing pods, green fronds and lights all around.", "The Standing Kelp (-124, -124), y -205.", "'A kelp forest that forgot the water left': level 10-12, home of a great lantern and the Kelproot Lift (PLACES 'kelpwood')."]),
  Z('drowned-fleet', 'The Drowned Fleet', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.behind(M, A, 8, -88, 30, -110, { from: MS.DEEP, back: 8, up: 4 }); }, ["The hero among the Drowned Fleet: a wrecked hull on its side, spars and planks lit by glowing edges.", "The Drowned Fleet (8, -88), y -202.", "'Every ship the Maelstrom ever swallowed', set down gently and left to glow (fleet() in src/render/sitesDeep.ts)."]),
  Z('maelstrom-keep', 'Maelstrom Keep inside its wall of water', { q: 'mq10_maelstrom', step: 1, lens: { l: { at: [152, -116, -134] }, d: { at: [152, -116, -134] } } }, async (M, A) => { await MS.lens(M, A, [131, -115, -154], [152, -111, -134], { hero: [138, -146], from: MS.DEEP, fov: 72 }); }, ["Maelstrom Keep: a storm-lamp tower and the curtain wall, the whirlpool's spinning water streaming overhead; the hero stands small on the floor below.", "Maelstrom Keep (140, -145), y -120; main quest Into the Maelstrom.", "'A fortress at the bottom, walled in by spinning water' (keep() in src/render/sitesDeep.ts)."]),
  Z('emberroot-forge', 'Emberroot Forge', { q: 'mq11_ember', step: 3, lens: { l: { k: 1.0, h: 30, fov: 60 }, d: { k: 1.0, h: 30, fov: 60 } } }, async (M, A) => { await MS.over(M, A, 165, 22, 55, { deep: true }); }, ["Emberroot Forge from above: the mountain's root bleeding fire down into the dark, the forge's roof and chimney lit orange at its foot.", "Emberroot Forge (165, 22), y -204, under Emberpeak. The landscape and desktop takes look from closer in and higher, past a rock that fills the wider frame.", "Smith Brakka's forge, where the Ember Heart is fed (forge() in src/render/sitesDeep.ts; mq11_ember)."]),
  Z('bonefields', 'The Bonefields', { q: 'mq11_ember' }, async (M, A) => { await MS.over(M, A, 75, 60, 55, { deep: true, b: 0.6 + (7 * Math.PI) / 12 /* the bearing the clear-pose search found before the near bank was cut (lane K5): the lens stays put */ }); }, ["The Bonefields: the skeleton of a leviathan lying on the pale floor, ribs you can walk under, glow-moss lamps between the bones.", "The Bonefields (75, 60), y -214.", "'Something enormous came here to die' (bonefields() in src/render/sitesDeep.ts)."]),
  Z('throne-of-tides', 'The Throne of Tides', { q: 'mq13_crown', step: 1 }, async (M, A) => { await MS.over(M, A, 0, 0, 62, { deep: true }); }, ["The Throne of Tides: the stepped dais, the fluted shell seat with the crystal sockets, the rune ring and nine pillars under the water ceiling; the 'Set the shards' prompt.", "The Throne of Tides (0, 0), y -212; main quest Crown the Tide.", "The final arena, under the Crown Stones (throne() in src/render/sitesDeep.ts; THRONE in src/world/layout.ts)."]),
  Z('anglers-hollow', "Anglers' Hollow", { q: 'mq12_palace' }, async (M, A) => { await MS.over(M, A, -195, 195, 60, { deep: true, b: 2.4, k: 0.7, h: 14 }); }, ["Anglers' Hollow: lure stalks glowing pink and white in the dark between steep walls.", "Anglers' Hollow (-195, 195), y -231.", "'Follow the pretty lights. Go on.' A level 16-18 trap of a place (hollow() in src/render/sitesDeep.ts)."]),
  Z('stormglass-quarry', 'Stormglass Quarry', { q: 'mq12_palace', lens: { l: { up: 7, lookUp: -4, back: 7 }, d: { up: 7, lookUp: -4, back: 7 } } }, async (M, A) => { await MS.behind(M, A, 180, -186, 200, -205, { from: MS.DEEP, back: 8, up: 3.5, lookUp: 8 }); }, ["The hero in Stormglass Quarry: frozen bolts of lightning reaching down from the ceiling, blue crystal on the terraces.", "Stormglass Quarry (180, -186), y -226.", "'Lightning, frozen where it struck' (quarry() in src/render/sitesDeep.ts)."]),
  Z('sunken-palace', 'The Sunken Palace', { q: 'mq12_palace', step: 1, gear: ['breather', 'pressureLamp'], lens: { l: { at: [168, -247, 168] }, d: { at: [168, -247, 168] } } }, async (M, A) => { await MS.lens(M, A, [146, -236, 146], [168, -240, 168], { hero: [152, 152], y: -242, fov: 72 }); }, ["Weak: the Sunken Palace floor in the Trench's water: pale tiles, a colonnade and a lit pearl, the hero small at the bottom; dim and blue.", "The Sunken Palace (152, -242, 152); main quest The Drowned Court.", "The third mini dungeon, 'swum through entirely under water by the glow of the things that live there' (palace() in src/render/sitesDeep.ts)."]),
  // ================================================================ golden frames (HUD off)
  G('the-whole-zone', 'The whole zone from outside the cube', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-250, 170, 300], [0, -10, 0], { hero: [-70, 108], fov: 55 }); }, ["The zone from outside its south-west corner: islands, reefs and sandbars spread across the sea in haze, Emberpeak's cone rising at the far side.", "A lens at (-250, 170, 300), looking at the middle of the cube.", "One zone in a 500 m cube, 'ocean and islands of every shape and size fill the full footprint' (ZONE-DESCRIPTION.md, Shape; ISLES in src/world/layout.ts)."]),
  G('driftwood-isle', 'Driftwood Isle', { q: 'mq02_boat' }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Driftwood Isle from the south: the camp on the beach, the jungle hill and lookout, the zipline cable to Twin Palms, Lighthouse Rock and the Crown Stones far behind.", "A lens at (-10, 34, 165) on Driftwood Isle (-80, 95).", "The starting island: everything a new player needs in one view (sitesSurface.ts lookout(); the camp pad in src/world/layout.ts)."]),
  G('castaway-camp', 'Castaway Camp', { q: 'mq01_ashore' }, async (M, A) => { await MS.lens(M, A, [-52, 9, 122], [-70, 3, 101], { hero: [-64, 108], fov: 50 }); }, ["Castaway Camp by day: the striped stall, the flag, tents, palms and the jetty on the beach under the green hill.", "A lens at (-52, 9, 122) on Castaway Camp (-70, 103), 10:00.", "The look reference for the surface: toon shading, coloured shadows, warm sand and turquoise shallows (src/render/toon.ts; ZONE-DESCRIPTION.md, Look)."]),
  G('castaway-camp-night', 'Castaway Camp at night', { q: 'mq03_lighthouse', hour: 22 }, async (M, A) => { await MS.lens(M, A, [-52, 9, 122], [-70, 3, 101], { hero: [-64, 108], fov: 50 }); }, ["The same lens at 22:00: the camp lit by its fire and lanterns, the hill blue under a starry sky, the lit lighthouse on the horizon.", "As above, 22:00.", "Night is 'moonlit, blue, never black' (ZONE-DESCRIPTION.md, Look; night in src/render/sky.ts)."]),
  G('stepping-sands-low', 'The Stepping Sands at low water', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-104, 20, 96], [-158, 0, 58], { hero: [-112, 88], fov: 50 }); }, ["The Stepping Sands drained at low water: a long bare bar of sand running out toward Wrecker's Teeth, the Marigold on the rocks, Stiltwick on the horizon.", "A lens at (-104, 20, 96), tide phase 0.5.", "The planet-driven tide (Env in src/world/env.ts; TIDE_LOW in src/world/layout.ts)."]),
  G('lighthouse-rock', 'Lighthouse Rock', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-75, 40, -75], [-125, 28, -135], { fov: 50 }); }, ["Lighthouse Rock: the striped tower and its cottage on a grassy cliff over the open sea, a squall of rain over the rock.", "A lens at (-75, 40, -75) on Lighthouse Rock (-125, -135).", "A landmark you can see from Driftwood Isle (lighthouse() in src/render/sitesSurface.ts)."]),
  G('port-barnacle', 'Port Barnacle', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [14, 30, -150], [0, 8, -220], { fov: 50 }); }, ["Port Barnacle from the south: the quay, the piers and market stalls, the grand stair, the upper town and the north gate on the island's crown.", "A lens at (14, 30, -150).", "The free port and the north edge island (port() in src/render/sitesSurface.ts)."]),
  G('crown-stones', 'The Crown Stones and the Grinning Gull', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [0, 42, 82], [0, 0, 0], { fov: 55 }); }, ["The Crown Stones from the south: the standing stones in the sea, the Grinning Gull sailing between them, Port Barnacle, Skull Cove and Lighthouse Rock round the horizon.", "A lens at (0, 42, 82) over the Crown Stones (0, 0).", "The middle of the zone, over the Throne of Tides; the pirate ship roams here (src/game/setpieces.ts)."]),
  G('the-maelstrom', 'The Maelstrom', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.lens(M, A, [215, 42, -88], [140, -20, -145], { fov: 55 }); }, ["The Maelstrom from the east: the whirlpool's funnel cut into the sea, white water spiralling down, rings of foam around it.", "A lens at (215, 42, -88) over (140, -145).", "The whirlpool dungeon you sail into (MAELSTROM in src/world/layout.ts)."]),
  G('emberpeak', 'Emberpeak', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [-30, 70, 160], [205, 110, 5], { hero: [150, 22], fov: 50 }); }, ["Emberpeak from far out at sea: the volcano's steep cone, the lava seam of the pilgrim stair and a smoke plume drifting off its top.", "A lens at (-30, 70, 160) on Emberpeak (212, 5).", "The highest point of the cube (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts)."]),
  G('halo-atoll', 'Halo Atoll', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [104, 26, 140], [70, 0, 105], { fov: 50 }); }, ["Halo Atoll: the ring of sand and palms around its lagoon, the bell platform on the islet in the middle, the Crown Stones and Driftwood Isle beyond.", "A lens at (104, 26, 140) on Halo Atoll (70, 105).", "One of the four tide bells, in the middle of the Coral Gardens (atoll() in src/render/sitesSurface.ts)."]),
  G('storm-front', 'A storm front over Stormwatch', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-150, 24, -160], [-212, 35, -212], { fov: 55, storm: true, secs: 3 }); }, ["A storm front over Stormwatch: a sheet of rain and a waterspout of white water around the spire, the sea grey.", "A lens at (-150, 24, -160) on Stormwatch (-212, -212), a storm front staged over it.", "Storms you watch come in from far off, with waterspouts and lightning (stepStorm in src/game/setpieces.ts)."]),
  G('sunset-sea', 'Sunset at sea', { q: 'mq05_lamp', hour: 18.6 }, async (M, A) => { await MS.sailing(M, A, -40, 30, -100, 30, { pitch: 0.05 }); }, ["Sunset at sea: the Sandpiper sails into a pink and gold sky, an island in silhouette, a Crown Stone at the right edge.", "Open sea near (-40, 30), 18:36.", "The golden hour between the long day and the short night (Env.golden in src/world/env.ts)."]),
  G('coral-gardens', 'The Coral Gardens under water', { q: 'mq06_skimmer', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [130, -7, 68], [104, -11, 92], { hero: [119, 79], y: -10, fov: 55 }); }, ["The Coral Gardens under water: sunlit sand and coral, a turquoise rock, fish, the hero swimming in the distance.", "A lens at (130, -7, 68) in the Coral Gardens.", "The water as a place of its own, with caustics and colour (src/render/water.ts, src/render/post.ts)."]),
  G('lanternroot', 'Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -80, 95, 34, { deep: true, fov: 55 }); }, ["Lanternroot in the Dry Deep: coloured mushroom houses round the rune-ringed plaza, lanterns and waterfalls from the ceiling of the sea.", "A lens over Lanternroot (-80, 95), y about -150.", "The world under the sea, as big as the one above (lanternroot() in src/render/sitesDeep.ts)."]),
  G('dry-deep-ceiling', 'The ceiling of the sea from below', { q: 'mq08_beacons' }, async (M, A) => { await MS.lens(M, A, [-50, -160, 50], [-30, -82, 10], { hero: [-46, 46], from: MS.DEEP, fov: 60 }); }, ["The ceiling of the sea seen from below: rippling sheets of light with dark island roots hanging through, glints of life in them.", "A lens at (-50, -160, 50) looking up.", "The Dry Deep's sky is the held-up sea (docs/DESIGN.md, the world in one paragraph)."]),
  G('glasswater-falls', 'Glasswater Falls', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -150, -20, 50, { deep: true, fov: 55 }); }, ["Glasswater Falls: white columns of water falling from the ceiling into pools, a lantern pavilion among blue rocks and glowing specks.", "A lens over Glasswater Falls (-150, -20).", "'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts)."]),
  G('shell-dunes', 'The Shell Dunes', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -15, 170, 60, { deep: true, fov: 55 }); }, ["The Shell Dunes: pale dunes, giant shells, a pavilion on a ridge, falls of water at the back.", "A lens over the Shell Dunes (-15, 170).", "Dense and varied, not an empty floor (shellDunes() in src/render/sitesDeep.ts)."]),
  G('bonefields', 'The Bonefields', { q: 'mq11_ember' }, async (M, A) => { await MS.over(M, A, 75, 60, 55, { deep: true, b: 0.6 + (7 * Math.PI) / 12 /* the bearing the clear-pose search found before the near bank was cut (lane K5): the lens stays put */, fov: 55 }); }, ["The Bonefields: a leviathan's ribs and skull on a pale shelf, glowing lamps between the bones, falls at the back.", "A lens over the Bonefields (75, 60).", "A set piece of the Dry Deep (bonefields() in src/render/sitesDeep.ts)."]),
  G('throne-of-tides', 'The Throne of Tides', { q: 'mq13_crown', step: 1 }, async (M, A) => { await MS.over(M, A, 0, 0, 62, { deep: true, fov: 55 }); }, ["The Throne of Tides: the dais and shell seat in the middle of a rune ring, nine pillars with lights, stepped terraces round the arena.", "A lens over the Throne of Tides (0, 0), y -212.", "The final arena (throne() in src/render/sitesDeep.ts)."]),
  // ================================================================ the HUD (portrait, landscape, desktop)
  H('exploring', 'Exploring: the base HUD', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["The base HUD while exploring: level badge, health bar and sand dollars top left, the tracked quest under them, the round minimap with the place name and three menu buttons top right; on the phone layouts, the attack, jump, dodge, skill and quick-slot buttons sit bottom right. On desktop the buttons shrink to a key-hint row under the health bar.", "Castaway Camp (-62, 112); main quest The Dark Lamp.", "Phone first: everything the thumb needs is in the bottom-right arc, everything you read is at the top (docs/DESIGN.md, The player; the layout per device in src/ui/hud.ts)."]),
  H('exploring-the-dry-deep', 'Exploring the Dry Deep', { q: 'mq08_beacons' }, async (M, A) => { await MS.vista(M, A, -76, 108, -80, 92, { from: MS.DEEP, pitch: 0, zoom: 1.2 }); }, ["The same HUD in the Dry Deep: the minimap turns dark for the lower layer, the depth arrow under the marker reads 140 m, and the skill button shows the breaking wave.", "Lanternroot (-76, 108), y -168; main quest Three Lanterns.", "The map and markers follow the layer you are on (the lower-layer minimap in src/ui/hud.ts; layers in src/world/layout.ts)."]),
  H('sailing', 'At the helm of the Sandpiper', { q: 'mq05_lamp' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0 }); }, ["The HUD at the helm: the 'Disembark' prompt, the sail button in place of the attack button, and the lantern and quick slot; the boat's wake and the Crown Stones ahead.", "Open sea near (-40, 30), heading north; main quest Light the Lamp.", "Sailing is its own movement mode with its own buttons (src/game/boat.ts; the sail layout in src/ui/hud.ts)."]),
  H('holding-breath', 'Holding your breath under water', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.lens(M, A, [-40, -2, 75], [-30, -8, 62], { hero: [-30, 62], y: -8, fov: 60 });
    M.camFree(); M.cam({ yaw: MS.ang(-30, 62, -30, 40), pitch: -0.1 });
    A.g.systems.breath = A.g.systems.breathMax * 0.35; await M.secs(1);
  }, ["The breath bar: a pale blue bar under the health bar drains while the hero is under water without the Brass Breather, here at about a third.", "Under water off Driftwood Isle (-30, -8, 62).", "Breath limits early dives until the Brass Breather (docs/DESIGN.md, The player; breath in src/game/systems.ts)."]),
  H('riding-skimmer', 'Riding Skimmer the manta', { q: 'mq07_below' }, async (M, A) => {
    A.clear(); A.place(122, 76, MS.ang(122, 76, 104, 96), -10);
    await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
    M.cam({ yaw: MS.ang(122, 76, 104, 96), pitch: -0.05 }); await M.secs(1);
  }, ["Riding Skimmer the manta through the Coral Gardens: the hero on the ray's back, the HUD's ride buttons (dismount, boost) in place of combat.", "The Coral Gardens (122, -10, 76); main quest The Floor of the Sea.", "Skimmer is the fast way through the water and the ride down to the Dry Deep (callManta in src/game/traversal.ts)."]),
  H('aiming-the-harpoon', 'Aiming the harpoon in first person', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -40, 140, { pitch: 0 }); A.g.actions.setAim(true); await M.secs(0.8);
  }, ["Aiming the Harpoon Gun: the view goes first person, the harpoon in the right hand, a crosshair, and the fire and holster buttons replace the melee set.", "Castaway Camp jetty (-62, 112), looking south-east.", "'Drawing a ranged weapon goes first person' (docs/DESIGN.md, The player; setAim in src/game/actions.ts)."]),
  H('aiming-the-flintlock', 'The flintlock with its two barrels', { q: 'mq10_maelstrom', gear: ['flintlock'] }, async (M, A) => {
    await MS.vista(M, A, 4, -184, 0, -204, { pitch: 0 }); A.g.actions.setAim(true); await M.secs(0.8);
  }, ["The Twin-Barrel Flintlock aimed in first person, the crosshair, the two-pip ammo readout, and the barrel button (a cloud for the air barrel) above the fire button.", "Port Barnacle quay (4, -184); main quest Into the Maelstrom.", "Air barrel is hitscan, water barrel a slow piercing bolt; the barrel swaps by hand or by going under water (docs/DESIGN.md; the barrel in src/game/actions.ts)."]),
  H('target-frame', 'Fighting: the target frame', { q: 'mq03_lighthouse' }, async (M, A) => {
    A.god(true);
    await MS.behind(M, A, -68, -52, -68, -46, { back: 6.5, up: 2.6, side: 1.2, ahead: 6, lookUp: 1.2, secs: 0.3 });
    const e = A.spawn('bilgeDeckhand', -67, -47, { level: 5 }); A.g.actors.focus = e; await M.secs(0.9); A.hideClutter();
  }, ["Fighting a Bilge Deckhand: his health bar and level over his head, the hero wading in from the sandbar.", "Gullwing Shoals (-68, -52), a deckhand spawned in front of the hero.", "The focused enemy gets a health bar of its own (the target frame in src/ui/hud.ts)."]),
  H('elite-target', 'A named elite: Old Pincer', { q: 'mq01_ashore', step: 1, lens: { l: { pitch: -0.4 }, d: { pitch: -0.4 } } }, async (M, A) => {
    A.clear(); A.god(true); A.level(4); A.place(-90, 120, MS.ang(-90, 120, -90, 130));
    A.spawn('oldPincer', -90, 128, {}); await M.frames(20);
    M.cam({ yaw: MS.ang(-90, 120, -90, 130) + 0.35, pitch: -0.12, zoom: 1.2 }); await M.secs(1.5);
  }, ["Old Pincer, a named elite crab, with his name over his health bar, a damage number popping as he hits the hero.", "Driftwood's west beach (-90, 128), his tidepool lair.", "Named elites sit in fixed lairs and drop a first-kill reward (LAIRS in src/sim/combat/spawner.ts; loot in src/sim/progress/loot.ts)."]),
  H('boss-bar', 'A boss fight: the boss bar', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => {
    A.clear(); A.god(true); A.level(6); A.place(-172, 40, 0, null, 2);
    A.spawn('rustjaw', -172, 52, { y: -2.6 }); await M.secs(1.5);
    M.cam({ yaw: 0.25, pitch: -0.1, zoom: 1.3 }); await M.secs(1.5);
  }, ["The boss bar for Bosun Rustjaw ('Level 6 · Boss') across the top of the screen; Rustjaw, a blue-and-orange crab, waits under the Marigold's ribs ahead of the hero.", "The Marigold (-172, 40) at low tide; main quest Low Tide at the Marigold, 'Beat Bosun Rustjaw'.", "A boss takes over the top of the screen and hides the waymarker (the boss bar in src/ui/hud.ts; Rustjaw in src/sim/combat/bosses.ts)."]),
  H('talking', 'Talking to Nana Koa', { q: 'mq01_ashore' }, async (M, A) => {
    await MS.vista(M, A, -70, 103, -71, 101, { pitch: -0.1 });
    A.g.quests.talk('nana'); await M.secs(2.5);
  }, ["Talking to Nana Koa: the camera closes on her, her name and role in a gold tag, her line in a panel at the bottom with a Next button.", "Castaway Camp (-70, 103); main quest Washed Ashore.", "Dialogue is short and funny and takes the lower third so the speaker stays in view (src/sim/quests/content/npcs.ts; the dialog in src/ui/hud.ts)."]),
  H('prompt', 'An interaction prompt', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -66.2, 104.6, -65, 103, { pitch: -0.2 }); await M.secs(0.5); }, ["An interaction prompt: the hero at Castaway Camp's bounty board, the 'Bounties - Bounty Board' button beside him, a quest-giver's marker at the left.", "Castaway Camp bounty board (-67, 104).", "Anything you can use shows one prompt button near the thumb (the prompt in src/ui/hud.ts)."]),
  H('bag', 'The bag', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('bag'); await M.secs(0.6); }, ["The bag: the melee, ranged and two charm slots at the top, everything you carry below, and the selected item's card (Driftwood Sword, form 4) with what it does.", "Opened from the bag button; main quest Into the Maelstrom.", "Two charm slots, one melee, one ranged (docs/DESIGN.md, The player; the bag in src/ui/panels.ts)."]),
  H('journal', 'The quest journal', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('journal'); await M.secs(0.6); }, ["The quest journal: the tracked quest with its level, the finished list ticked off, and the quest's story text with its current step.", "Opened from the journal button; main quest Into the Maelstrom.", "Quests, bounties and finds in one place, with the story kept short (the journal in src/ui/panels.ts)."]),
  H('map-surface', 'The map: the surface', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('map'); await M.secs(0.6); }, ["The map's surface tab: every island in the cube from above, the hero's arrow on Driftwood Isle, the quest marker, 'Day - tide high' at the bottom.", "Opened from the minimap; on the surface.", "The map shows the layer you are on and says the time and the tide, which open paths (the map in src/ui/panels.ts)."]),
  H('map-dry-deep', 'The map: the Dry Deep', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -76, 108, -80, 92, { from: MS.DEEP }); A.openPanel('map'); await M.secs(0.6); }, ["The map's Dry Deep tab: the lower layer's floor in blue relief, the Throne's ring and the Trench, the hero at Lanternroot, 'your quest is above the sea'.", "Opened at Lanternroot (y -168).", "The map opens on the layer you stand on, with the other a tab away (mapLower in src/ui/panels.ts)."]),
  H('settings', 'The menu and settings', { q: 'mq05_lamp' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('menu'); await M.secs(0.6); }, ["The menu: master volume, music, sound effects, look sensitivity and graphics detail as pip bars, Save, Unstick me, New game, and the how-to-play list for this layout (touch or keys).", "Opened from the gear button.", "Small, plain settings; the controls help changes with the device (the menu in src/ui/panels.ts)."]),
  H('shop', 'A shop: the Port Barnacle boatwright', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.vista(M, A, 7, -186, 7, -190); A.g.progress.addDollars(600);
    A.dw.panels.shopId = 'port_boat'; A.openPanel('shop'); await M.secs(0.6);
  }, ["The Port Barnacle boatwright's shop: Broad Sail, Bow Lantern and Diving Bell with their prices, the diving bell greyed until you can afford it.", "Port Barnacle quay, the boat shop; main quest Into the Maelstrom.", "Boat fittings are what you buy with sand dollars (shop 'port_boat' in src/sim/quests/content/npcs.ts)."]),
  H('bounty-board', 'The bounty board', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.vista(M, A, -66, 104, -65, 103);
    for (const id of ['sandCrab', 'puddleJelly', 'biscuitGull', 'oldPincer', 'barnacleBruiser', 'bilgeDeckhand']) A.g.quests.kills.add(id);
    A.g.quests.claimed.add('sandCrab');
    A.openPanel('board'); await M.secs(0.6);
  }, ["The bounty board: one row per creature, a skull and reward to claim for each one beaten, '???' for the ones you have not met, '6 of 39 creatures bested'.", "Castaway Camp's board.", "A collection to chase across the whole roster, with titles to earn (src/sim/quests/content/bounties.ts)."]),
  H('washed-up', 'Washed Up: the death screen', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -70, 101); A.g.player.takeDamage(1e6, 'slash'); await M.secs(2);
  }, ["Washed Up: the death screen over a dimmed view of the hero on the ground, 'The tide carries you back to camp' and a Get back up button.", "Castaway Camp, the hero killed by script.", "'Death: respawn at the last safe place, lose nothing but a little pride' (docs/DESIGN.md, The player; the screen in src/ui/hud.ts)."]),
  H('level-up', 'Level up', { q: 'mq03_lighthouse', keep: true }, async (M, A) => {
    await MS.vista(M, A, -58, 128, -20, 150, { pitch: -0.05 }); const P = A.g.progress; P.addXp(P.sheet.xpNext - P.sheet.xp); await M.secs(1.2);
  }, ["Level up: the 'Level 5' banner with 'Stronger, tougher, saltier', the XP gain popping on the left, and a toast that the sword has grown into the Barnacled Blade.", "The south beach of Driftwood Isle.", "The Driftwood Sword grows at levels 5, 10, 15 and 20 (docs/DESIGN.md, The player; banners in src/ui/hud.ts)."]),
  H('discovered', 'Discovering a place', { q: 'mq07_below', keep: true }, async (M, A) => {
    A.clear(); A.place(-74, 110, MS.ang(-74, 110, -80, 92), null, MS.DEEP); A.g.quests.disc.delete('lanternroot'); A.g.systems.place = null;
    M.cam({ yaw: MS.ang(-74, 110, -80, 92), pitch: 0, zoom: 1.2 }); await M.secs(1.5);
  }, ["Discovering a place: the 'Discovered Lanternroot' banner with its one-line description, the XP for finding it, and a toast that the Driftwood Root Lift stirs.", "Lanternroot (-74, 110), y -168.", "Every named place pays out once and tells you something about itself (PLACES in src/world/layout.ts)."]),
  H('quest-complete', 'A quest complete', { q: 'mq05_lamp', step: 1, keep: true }, async (M, A) => {
    await MS.vista(M, A, -116, -128, -120, -136, { pitch: -0.05 }); A.hideClutter();
    const q = A.g.quests, d = q.defMap.get('mq05_lamp'); q.complete(d); await M.secs(1.2);
  }, ["Quest complete: 'Light the Lamp' banner, the XP and sand dollar rewards, and the toasts telling what changed: the lighthouse beam points at the Crown Stones.", "The top of Lighthouse Rock (-116, -128); main quest Light the Lamp.", "Every main quest ends by changing the world, and the HUD says how (mq05_lamp in src/sim/quests/content/main.ts)."]),
  H('bottle-note', 'A message in a bottle', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.vista(M, A, -218.5, -5.5, -230, 6); A.dw.panels.showNote('A message in a bottle', "If you're reading this under water, you've got a breather.\nOr very good lungs. Either way: hello!"); await M.secs(0.5);
  }, ["A message in a bottle: a parchment note over the dimmed game, 'tap to close'.", "Staged on the Stiltwick landing (-218, -6), near one of the bottle collectibles.", "Bottles are a collectible with a joke or a hint each (src/sim/quests/content/collectibles.ts; showNote in src/ui/panels.ts)."]),
  H('title-card', 'The title card', { q: 'mq01_ashore', titleCard: true, env: true }, async (M, A) => { await M.secs(3); }, ["The title card: 'Driftwood Isle' in big type over the island, 'The sea is held up. Go and see what is under it.', a Wash ashore button and 'Best with sound on'.", "The game's first screen (no ?nt).", "The pitch in one line, then straight into the game (src/ui/title.ts)."]),
  // ================================================================ combat
  // the Stepping Sands at low water: a wide flat arena of dry sand
  C('sword-combo', 'The Driftwood Sword: the three-hit combo', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 3, 0.6], ['sandCrab', 4, -1.5], ['puddleJelly', 5, 1.8]]);
    await A.tap('attack', M); await M.frames(16); await A.tap('attack', M); await M.frames(16); await A.tap('attack', M); await M.frames(10);
  }, ["The third hit of the Driftwood Sword's combo landing on two Sand Scuttlers and a Puddle Jelly: a white slash arc, damage numbers, and the red ring of a crab's attack on the sand.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Three light hits chain if you tap in rhythm; each hit snaps to the nearest foe and lunges to it (COMBO and begin() in src/game/actions.ts)."]),
  C('sword-whirl', 'The whirl: the sword\'s first skill', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 2.5, 1.5], ['sandCrab', 2.5, -1.8], ['biscuitGull', 3, 0, { up: 1.5 }]], { turn: 0.8, zoom: 1.1 });
    await A.tap('skill', M); await M.frames(14);
  }, ["The Whirl, the sword's first skill: the hero spins with a full white ring around him, catching crabs on both sides.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; level 4.", "At low levels the sword's skill is a spin that hits all round (skillId and SKILLS in src/game/actions.ts)."]),
  C('breaking-wave', 'The breaking wave', { q: 'mq06_skimmer' }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 8, 0.5], ['bilgeDeckhand', 10, -1.5], ['lostSailor', 12, 1.5]], { turn: 0.9, zoom: 1.2 });
    await A.tap('skill', M); await M.frames(16);
  }, ["The Breaking Wave: the heavy sweep throws a wave of white water down the line toward a Barnacle Bruiser.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; level 10, sword tier 2.", "'From tier 1 its heavy swing throws a breaking wave down the line' (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts)."]),
  C('anchor-slam', 'Bosun\'s Anchor: the drop', { q: 'mq06_skimmer', gear: ['anchor'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 3.5, 0.8], ['bilgeDeckhand', 4, -1.6], ['lostSailor', 5, 1.6]], { turn: 0.9 });
    await A.tap('skill', M); await M.frames(42);
  }, ["Bosun's Anchor coming down: the Anchor Drop lands in a white shockwave, a 365 critical among the numbers.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; the anchor equipped.", "The anchor is 'slow, slams': its skill is a leap and a ground slam (docs/DESIGN.md; the drop in src/game/actions.ts)."]),
  C('trident-chain', 'Stormglass Trident: chain lightning', { q: 'mq11_ember', gear: ['trident'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['cutthroat', 4, 0], ['powderMonkey', 6, -2.5], ['cutthroat', 7, 2.5], ['bilgeDeckhand', 9, 0]], { turn: 0.7, zoom: 1.2 });
    A.g.actions.charge = 5; await M.frames(6);
    await A.tap('skill', M); await M.frames(26);
  }, ["The Stormglass Trident's Stormcall: lightning arcs from the trident's tip through a line of pirates, 345 on each.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; five charges stored by script.", "Hits build charge; the charged thrust arcs lightning through every foe (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts)."]),
  C('harpoon-shot', 'The Harpoon Gun reels a gull in', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 9, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(6);
  }, ["Aiming the Harpoon Gun at a Barnacle Bruiser: first person, the crosshair on the crab, the harpoon held at the right.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The harpoon reels light foes in and pulls you to heavy ones (docs/DESIGN.md, The player)."]),
  C('flintlock-air', 'The flintlock\'s air barrel', { q: 'mq10_maelstrom', gear: ['flintlock'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['powderMonkey', 10, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(3);
  }, ["The flintlock's air barrel firing: a muzzle flash and a 157 hit on a Powder Monkey across the sand.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The air barrel is hitscan (docs/DESIGN.md, The player; fire() in src/game/actions.ts)."]),
  C('blunderbuss', 'The Barnacle Blunderbuss', { q: 'mq10_maelstrom', gear: ['blunderbuss'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['cutthroat', 6.5, 0.6, { aggro: false }], ['cutthroat', 8, -1.4, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(3);
  }, ["The Barnacle Blunderbuss going off at two Cutthroats: a cone of shells, a white blast, 'Blocked' as one parries.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "A cone at short range, and some foes block (src/data/items.ts; guard in src/sim/combat/defs.ts)."]),
  C('telegraph', 'Reading a telegraph', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['bilgeDeckhand', 3, 0.3]], { turn: 0.5, pitch: -0.3, zoom: 1.1 });
    await M.secs(1.2);
  }, ["A Bilge Deckhand winding up: the red strip on the sand shows where his swing will land, and a -15 shows the last one did.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Every enemy attack is telegraphed on the ground so you can read it and dodge (the telegraphs in src/render/vfx.ts)."]),
  // under water
  C('underwater-trident', 'The trident under water', { q: 'mq11_ember', gear: ['trident', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 3, 0, { y: -10 }], ['tigerfin', 6, 2, { y: -9 }], ['lanternJelly', 5, -2.5, { y: -9 }]], { y: -10, turn: 0.6, pitch: 0, zoom: 1.2 });
    A.g.actions.charge = 5; await M.frames(6); await A.tap('skill', M); await M.frames(24);
  }, ["The trident's Stormcall under water: lightning from the tip, 299 and 311 on a Reef Eel and a Tigerfin, a red strip from an eel's lunge.", "The Coral Gardens (119, -10, 79), the foes spawned by script.", "In water the trident's lightning arcs 'through everything nearby' (docs/DESIGN.md, The player)."]),
  C('underwater-harpoon', 'The harpoon under water', { q: 'mq07_below', gear: ['harpoon', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 134, 92, [['tigerfin', 10, 0, { y: -5.5, aggro: false }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(14);
  }, ["The harpoon aimed under water at a Tigerfin Shark: the shark overhead with its health bar and the red warning of its strike reaching down, the crosshair below it, kelp and a reef wall ahead.", "The Coral Gardens (119, -10, 79).", "The harpoon 'works under water' (docs/DESIGN.md, The player)."]),
  C('flintlock-water', 'The flintlock\'s water barrel', { q: 'mq10_maelstrom', gear: ['flintlock', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 134, 92, [['reefEel', 8, 0, { y: -7.5, aggro: false }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(14);
  }, ["The flintlock under water: the barrel button switched to the water barrel (a waves icon), a Reef Eel above the crosshair with its health bar and the red warning of its strike.", "The Coral Gardens (119, -10, 79).", "Under water the flintlock swaps to its water barrel by itself: a slow spinning bolt that pierces (docs/DESIGN.md; the barrel in src/game/actions.ts)."]),
  // the roster, band by band
  C('beach-band', 'Levels 1-3: the beach', { q: 'mq02_boat' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 4, 1.2, { aggro: false }], ['puddleJelly', 4.5, -1.2, { aggro: false }], ['biscuitGull', 6, 0, { up: 2.4, aggro: false }]], { turn: 0.25, zoom: 1.1 });
  }, ["Levels 1-3: a Sand Scuttler and a Puddle Jelly on the sand, a Biscuit Gull flying in over the wreck.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Each band has its own part of the world; this one lives on Driftwood and the sands (src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies)."]),
  C('wreck-band', 'Levels 4-6: the wreck and the lighthouse', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 5, 2, { aggro: false }], ['bilgeDeckhand', 5, -0.5, { aggro: false }], ['lostSailor', 6.5, -2.6, { aggro: false }]], { turn: 0.25, zoom: 1.15 });
  }, ["Levels 4-6: a Barnacle Bruiser, a Bilge Deckhand and a Lost Sailor's ghost at the right edge.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The wreck and lighthouse band (src/data/roster.ts)."]),
  C('mossback-band', 'Levels 7-9: Mossback and Cutthroat Point', { q: 'mq06_skimmer' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['mossSkink', 4.5, 1.8, { aggro: false }], ['snapvine', 5.5, -1.8, { aggro: false }], ['cutthroat', 6.5, 0.2, { aggro: false }]], { turn: 0.25, zoom: 1.15 });
  }, ["Levels 7-9: a Mossback Skink, a Snapvine and a Cutthroat, the red ring of the skink's leap.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play they live on Mossback and Cutthroat Point.", "The jungle and pirate band (src/data/roster.ts)."]),
  C('reef-band', 'Under water: the reef', { q: 'mq07_below', gear: ['breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['lanternJelly', 5, 1.8, { y: -9, aggro: false }], ['reefEel', 4.5, -1.5, { y: -10, aggro: false }], ['tigerfin', 8, 0, { y: -8.5, aggro: false }]], { y: -10, turn: 0.2, pitch: 0, zoom: 1.15 });
  }, ["Under water: Lantern Jelly, Reef Eel and Tigerfin around the hero in the Coral Gardens, an eel's strike telegraphed in red.", "The Coral Gardens (119, -10, 79).", "The sea has its own bands, 'on land, at sea and under the water' (ZONE-DESCRIPTION.md, Enemies; habitat in src/data/roster.ts)."]),
  C('dry-deep-band', 'Levels 10-12: the Dry Deep', { q: 'mq08_beacons' }, async (M, A) => {
    await MS.fight(M, A, -15, 160, -15, 175, [['glowCrawler', 4.5, 1.6, { aggro: false }], ['coralGolem', 6.5, -1.6, { aggro: false }], ['lanternMoth', 5, 0, { up: 2.5, aggro: false }]], { from: MS.DEEP, turn: 0.25, zoom: 1.15 });
  }, ["Levels 10-12 in the Dry Deep: a Glowback Crawler, a Coral Golem and a Lantern Moth among the Shell Dunes' pillars.", "The Shell Dunes (-15, 160), y -188.", "The world below has its own creatures (habitat 'deep' and 'deepair' in src/data/roster.ts)."]),
  C('ember-band', 'Levels 13-15: Emberpeak', { q: 'mq11_ember' }, async (M, A) => {
    await MS.fight(M, A, 150, 22, 165, 22, [['cinderCrab', 4.5, 1.2, { aggro: false }], ['ashHawk', 5.5, -1.4, { up: 2.5, aggro: false }]], { turn: 0.25, zoom: 1.1 });
  }, ["Levels 13-15 on Emberpeak: a Cinder Crab's fire ring on the ground around the hero, an Ash Hawk overhead.", "Emberpeak landing (150, 22).", "The volcano band (src/data/roster.ts)."]),
  C('keep-band', 'Levels 13-15: the keep and the Bonefields', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.fight(M, A, 75, 50, 75, 65, [['keepMarine', 5, 1.4, { aggro: false }], ['boneHound', 4.5, -1.6, { aggro: false }]], { from: MS.DEEP, turn: -0.35, zoom: 1.4 });
  }, ["Weak: levels 13-15 in the Bonefields under the leviathan's ribs: a Maelstrom Marine beside the hero; the Bone Hound stands behind her, only its bar showing.", "The Bonefields (75, 50), y -214.", "The deep band under the Maelstrom (src/data/roster.ts)."]),
  C('hollow-band', 'Levels 16-18: the deepest places', { q: 'mq12_palace' }, async (M, A) => {
    await MS.fight(M, A, 180, -186, 200, -205, [['hollowStalker', 6, -3, { aggro: false }], ['stormWisp', 4.5, 2, { up: 2.4, aggro: false }]], { from: MS.DEEP, turn: 0.35, zoom: 1.15 });
  }, ["Weak: levels 16-18: a Stormglass Wisp with its health bar over the quarry's glowing crystal terraces, the hero below it; the Hollow Stalker staged beside her does not show in the frame.", "Stormglass Quarry (180, -186), in the Dry Deep.", "The deepest band (src/data/roster.ts)."]),
  C('rare', 'A rare: the Golden Scuttler', { q: 'mq02_boat' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 3.5, 0, { rare: true, aggro: false }]], { turn: 0.3, zoom: 0.9 });
  }, ["A rare: the Golden Scuttler, the beach crab in gold with a gold health bar.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Every enemy type has a rare variant (rareName in src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies)."]),
  C('elite', 'An elite with a crown of spikes', { q: 'mq06_skimmer' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 4, 0, { elite: true, aggro: false }]], { turn: 0.3, zoom: 1 });
  }, ["An elite Barnacle Bruiser: bigger, spiked, with a gold-trimmed bar.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Elites are scattered around (ZONE-DESCRIPTION.md, Enemies; the elite spawn option in src/sim/combat/index.ts)."]),
  // the named elites and bosses
  C('old-pincer', 'Old Pincer, Terror of the Tidepool', { q: 'mq01_ashore', step: 1 }, async (M, A) => {
    A.level(4);
    await MS.fight(M, A, -124, 78, -134, 70, [['oldPincer', 4, 0]], { turn: 0.6, zoom: 1.1 });
    await M.secs(1); await A.tap('attack', M); await M.frames(10);
  }, ["Old Pincer, the red king crab, blocking a sword hit ('Blocked'), his name and level over his bar.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play he holds a tidepool on Driftwood's west beach.", "The first named elite, level 3 (LAIRS in src/sim/combat/spawner.ts)."]),
  C('rustjaw', 'Bosun Rustjaw in the Marigold\'s hold', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => {
    A.level(6);
    await MS.fight(M, A, -172, 43, -172, 52, [['rustjaw', 7, 0, { y: -2.6 }]], { from: 2, turn: 0.3, zoom: 0.85, pitch: -0.18, settle: 2.5 });
  }, ["Weak: Bosun Rustjaw, the boss crab, under the Marigold's ribs with the boss bar across the top; he is small in the frame.", "The Marigold's hold (-172, 43) at low tide; main quest Low Tide at the Marigold.", "He fights only while the hold is dry and hides in his shell when the sea comes back (Rustjaw.gate in src/sim/combat/bosses.ts)."]),
  C('greatmaw', 'Greatmaw in the Mossback ruins', { q: 'mq06_skimmer' }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, 4, 196, 4, 205, [['mossKing', 7, 0]], { from: 40, turn: 0.3, zoom: 1.5, pitch: 0.05, settle: 2 });
  }, ["Weak: Greatmaw at the top of the Mossback ruins' stair, only his health bar showing over the arch.", "Mossback ruins (4, 196).", "The Vine That Walks, a level 9 named elite (src/data/roster.ts)."]),
  C('captain-scuttle', 'Captain Scuttle', { q: 'mq09_gull', step: 1 }, async (M, A) => {
    A.level(12);
    await MS.fight(M, A, 95, -60, 91, -66, [['captainScuttle', 4, 0]], { turn: 0.35, zoom: 1.1, settle: 2 });
  }, ["Captain Scuttle at Skull Cove's camp: the boss bar across the top, the red-capped pirate captain at the hero's shoulder, a -63 on him.", "Skull Cove (95, -60), staged by script; main quest The Grinning Gull.", "The pirate captain is the main quest's mid boss; after it his echo haunts Skull Cove (LAIRS in src/sim/combat/spawner.ts)."]),
  C('cindermaw', 'Cindermaw in the caldera', { q: 'mq11_ember' }, async (M, A) => {
    A.level(15);
    await MS.fight(M, A, 150, 22, 165, 22, [['emberTyrant', 9, 0]], { turn: 0.3, zoom: 1.5, pitch: 0, settle: 1 });
  }, ["Weak: Cindermaw's fire ring around the hero on the Emberpeak landing; the lava crab is small at the right, under his bar.", "Emberpeak landing (150, 22); in play he holds the caldera.", "Tyrant of the Caldera, a level 15 named elite (src/data/roster.ts)."]),
  C('admiral-maw', 'Dread Admiral Maw', { q: 'mq10_maelstrom', step: 1 }, async (M, A) => {
    A.level(15);
    await MS.fight(M, A, 140, -152, 140, -145, [['admiralMaw', 6, 0, { y: -120 }]], { y: -120, turn: 0.5, zoom: 1.3, settle: 2 });
  }, ["Dread Admiral Maw on the keep's mesa: the boss bar, a -88 on the hero, the Admiral at the right with his cutlass, storm water whirling above.", "Maelstrom Keep (140, -152), y -120; main quest Into the Maelstrom.", "The boss at the bottom of the whirlpool (Admiral in src/sim/combat/bosses.ts)."]),
  C('pearl-warden', 'The Pearl Warden', { q: 'mq12_palace', step: 1, gear: ['breather'] }, async (M, A) => {
    A.level(18);
    const fy = A.ground(165, 165, -100) + 6;
    await MS.fight(M, A, 165, 155, 165, 165, [['pearlWarden', 10, 0, { y: fy }]], { y: fy, turn: 0.4, pitch: 0, zoom: 1.4, settle: 2 });
  }, ["The Pearl Warden in the Sunken Palace: the boss bar, glowing pearls orbiting the hero, a -71 hit.", "The Sunken Palace (165, 155), under water; main quest The Drowned Court.", "Fought entirely under water by the glow of the things that live there (Warden in src/sim/combat/bosses.ts)."]),
  C('mother-of-lures', 'The Mother of Lures', { q: 'mq12_palace' }, async (M, A) => {
    A.level(18);
    await MS.fight(M, A, -195, 185, -195, 195, [['hollowMother', 8, 0]], { from: MS.DEEP, turn: 0.3, zoom: 1.6, pitch: 0.1, settle: 2 });
  }, ["Weak: the Mother of Lures among her lure stalks in Anglers' Hollow, only her health bar and a purple glow at the right.", "Anglers' Hollow (-195, 185), y -231.", "Queen of the Hollow, a level 18 named elite (src/data/roster.ts)."]),
  C('gale-rider', 'The Gale-Rider', { q: 'mq13_crown', lens: { l: { pitch: 0.55 }, d: { pitch: 0.55 } } }, async (M, A) => {
    A.level(20);
    await MS.fight(M, A, -124, 78, -134, 70, [['galeRider', 12, 0, { up: 10 }]], { turn: 0.2, pitch: 0.3, zoom: 1.3, settle: 0.7 });
  }, ["The Gale-Rider in the sky, a storm-bird with a long health bar, a -151 on the hero from its dive.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play it hunts the storms around Stormwatch.", "Level 20 endgame: 'the final boss and the Gale-Rider' (docs/DESIGN.md, Enemies)."]),
  C('old-hunger', 'Old Hunger, the Tide-Eater', { q: 'mq13_crown', step: 3, lens: { l: { yaw: Math.PI + 0.25, zoom: 1.2 }, d: { yaw: Math.PI + 0.25, zoom: 1.2 } } }, async (M, A) => {
    A.level(20); A.clear(); A.god(true);
    A.place(0, 30, Math.PI, null, MS.DEEP);
    A.g.combat.startFinale(); await M.secs(4);
    M.cam({ yaw: Math.PI, pitch: 0.15, zoom: 1.6 }); await M.secs(2); A.hideClutter();
  }, ["Old Hunger, the Tide-Eater, rising over the Throne of Tides: the boss bar, the tentacled head lit blue, the sea pouring down around it.", "The Throne of Tides (0, 30), y -212; main quest Crown the Tide, after the shards are set.", "The final boss at the end of the main quest, at level 20 (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts)."]),
  // ================================================================ features
  // the boat
  F('the-sandpiper', 'The Sandpiper under sail', { q: 'mq05_lamp', lens: { l: { turn: 1.5 }, d: { turn: 1.5 } } }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, -40, -40, { pitch: -0.05, turn: 1.1, zoom: 1.2, secs: 2 });
  }, ["The Sandpiper from the side under full sail: the hero at the tiller, the red pennant, the wake curling off the stern, Port Barnacle on the horizon.", "Open sea near (-40, 30), heading north; main quest Light the Lamp. The landscape and desktop takes look from further round to the side, off a Crown Stone that filled the wider frame.", "'Your own small sailboat, sailed anywhere': a real vehicle you steer yourself (ZONE-DESCRIPTION.md, In the zone; src/game/boat.ts)."]),
  F('lantern-at-night', 'The Broad Sail and the Bow Lantern at night', { q: 'mq09_gull', hour: 22.5, gear: ['bigSail', 'boatLantern'] }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, 0, -10, { pitch: -0.05, turn: 0.9, zoom: 1.2, secs: 2 });
  }, ["The Sandpiper at night with the Broad Sail and the Bow Lantern: a pool of warm light on the dark water, the Crown Stones lit blue, stars overhead.", "Open sea near (-40, 30), 22:30; both fittings given by script.", "'Fit it out as you level: a bigger sail, a lantern, a diving bell' (ZONE-DESCRIPTION.md; the fittings in src/data/items.ts)."]),
  F('diving-bell', 'The diving bell going down', { q: 'mq10_maelstrom', gear: ['divingBell'] }, async (M, A) => {
    await MS.sailing(M, A, -30, 40, -30, 0, { secs: 1 });
    A.g.traversal.dive(); await M.secs(4.5);
    M.cam({ yaw: 0.6, pitch: 0.1, zoom: 1.4 }); await M.secs(1); A.hideClutter();
  }, ["The diving bell going down: the Sandpiper sealed in a glass bell sinking through the sea toward the glowing Dry Deep below.", "Open sea near (-30, 40), the bell started by script; main quest Into the Maelstrom.", "The bell takes your own boat straight down to the Dry Deep and back up (dive() in src/game/traversal.ts)."]),
  F('beached', 'Beached on any shore', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.sailing(M, A, -56, 140, -60, 120, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); await M.secs(4); A.stick(null); await M.secs(1);
    M.cam({ yaw: MS.ang(-56, 140, -60, 120) + 1.3, pitch: -0.15, zoom: 1.3 }); await M.secs(1); A.hideClutter();
  }, ["The Sandpiper run up on Driftwood's south beach beside the camp jetty, the hero still at the tiller, the 'Disembark' prompt showing.", "Driftwood Isle's south beach (-58, 128), sailed in by script.", "'Slide into the shallows, beach it on any shore and dive off the bow' (ZONE-DESCRIPTION.md)."]),
  F('aboard-the-gull', 'Aboard the Grinning Gull', { q: 'mq09_gull', step: 1, fastPump: false, lens: { d: { pitch: -0.42, zoom: 1.1 } } }, async (M, A) => {
    A.clear(); A.god(true); A.level(12);
    const G = A.g.setPieces.gull; const h = G.helm;
    A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(2);
    M.cam({ yaw: G.yaw + Math.PI, pitch: -0.2, zoom: 1.3 }); await M.secs(1.5); A.hideClutter();
  }, ["Aboard the Grinning Gull: the hero at the ship's wheel on the quarterdeck, trading blows with Captain Scuttle, his boss bar across the top, the masts and rigging overhead.", "The Grinning Gull's helm, wherever she sails; main quest The Grinning Gull.", "'One pirate ship roams the ocean. Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts)."]),
  // the sea as a show
  F('flying-fish-race', 'The flying-fish race', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, -40, -40, { secs: 0.5 });
    A.g.quests.startHappening('flying_fish_race'); A.stick({ x: 0, y: 1 }); await M.secs(4); A.stick(null);
    M.cam({ yaw: A.g.player.yaw + 0.5, pitch: -0.1, zoom: 1.1 }); await M.secs(0.5); A.hideClutter();
  }, ["Weak: the Flying-Fish Race: the Sandpiper racing past a Crown Stone in a spray of foam; the flying fish themselves do not show in the still.", "Open sea near (-40, 30), the happening started by script.", "'Dolphins and flying fish racing the bow' (ZONE-DESCRIPTION.md; flying_fish_race in src/sim/quests/content/happenings.ts)."]),
  F('storm-front', 'A storm front coming in', { q: 'mq09_gull' }, async (M, A) => {
    await MS.sailing(M, A, -150, -150, -212, -212, { storm: 0.9, stormAt: [-190, -190], pitch: 0.05, secs: 4 });
  }, ["Sailing into a storm front: rain, grey sky, a waterspout of white water ahead and a lightning strike hitting the boat (-68).", "Open sea near Stormwatch (-150, -150), a front staged at (-190, -190).", "'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts)."]),
  F('the-maelstrom-ride', 'Riding the Maelstrom down', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.sailing(M, A, 140 + 38, -145, 140 + 38, -100, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); await M.secs(5); A.stick(null);
    M.cam({ yaw: A.g.player.yaw, pitch: -0.55, zoom: 1.6 }); await M.secs(0.5); A.hideClutter();
  }, ["Riding the Maelstrom down: the Sandpiper on the spinning wall of the whirlpool, white streaks of water all round; the HUD steps back for the ride.", "The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.", "The whirlpool dungeon is one 'you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md; the spiral in src/game/setpieces.ts)."]),
  // under the water
  F('swimming', 'Swimming off the beach', { q: 'mq02_boat' }, async (M, A) => {
    await MS.vista(M, A, -44, 146, -58, 128, { swim: true, turn: 0.6, pitch: -0.05, zoom: 1.1 });
  }, ["Swimming off Driftwood's beach: the hero's head and shoulders above the water, the island and its palms ahead.", "Off Driftwood Isle's south beach (-44, 146).", "Swimming and diving are core: the surface is the way into everything below (ZONE-DESCRIPTION.md, Features; swim in src/game/player.ts)."]),
  F('skimmer-through-the-floor', 'Skimmer dives through the floor of the sea', { q: 'mq07_below' }, async (M, A) => {
    A.clear(); A.place(-30, -40, 0, -70); await M.frames(10); A.g.traversal.callManta(); await M.frames(30);
    M.cam({ yaw: 0, pitch: -0.7, zoom: 1.3 }); A.stick({ x: 0, y: 1 }); await M.secs(1.5); A.stick(null); A.hideClutter();
  }, ["Skimmer diving with the hero on its back, bubbles streaming, the floor of the sea opening below.", "Open water near (-30, -70, -40), above the Dry Deep's ceiling; main quest The Floor of the Sea.", "'Fast under water': the manta is the zone's way to cover the sea floor at speed and to get down into the Dry Deep (ZONE-DESCRIPTION.md; callManta in src/game/traversal.ts)."]),
  F('marigold-flooded', 'The Marigold when the sea pours back in', { q: 'mq04_wreck', step: 1, gear: ['breather'] }, async (M, A) => {
    A.clear(); A.place(-172, 46, 0, -1.5); await M.secs(1.5);
    M.cam({ yaw: 0.4, pitch: -0.1, zoom: 1.2 }); await M.secs(0.5); A.hideClutter();
  }, ["The Marigold's hold with the sea back in: the hero swimming at the surface of the flooded hold, the hull's ribs standing out of the water.", "The Marigold (-172, 46) at high tide; main quest Low Tide at the Marigold.", "The wreck is 'walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md)."]),
  // getting around
  F('zipline', 'The Twin Palms zipline', { q: 'mq03_lighthouse' }, async (M, A) => {
    A.clear(); A.place(-90.6, 79.9, MS.ang(-91, 81.5, -8, 128), null, 30); await M.frames(5);
    A.g.traversal.startZipline('zip_palms'); await M.secs(2.5);
    M.cam({ yaw: MS.ang(-91, 81.5, -8, 128) + 0.9, pitch: -0.1, zoom: 1.2 }); await M.secs(0.4); A.hideClutter();
  }, ["The hero riding the Twin Palms zipline down from the Driftwood lookout, the island's beach below, Emberpeak far off.", "The Twin Palms Zipline, from (-91, 81.5) to (-8, 128).", "'Optional extras: ziplines, rope bridges, cliffs' (ZONE-DESCRIPTION.md; ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  F('riser', 'A riser: a column of sea pouring up', { q: 'mq08_beacons' }, async (M, A) => {
    A.clear(); A.place(-92, 23, 0, null, MS.DEEP); await M.secs(1.2);
    M.cam({ yaw: 0.6, pitch: 0.35, zoom: 1.3 }); await M.secs(0.5); A.hideClutter();
  }, ["A riser in the Dry Deep: the hero lifted up a column of light toward the ceiling of the sea.", "The Lanternroot Riser (-92, 23), y about -150.", "Risers carry you from the Dry Deep floor back up into the sea (RISER_SPOTS in src/sim/quests/content/traversal.ts)."]),
  F('ember-vents', 'The Emberpeak vents', { q: 'mq11_ember' }, async (M, A) => {
    A.clear(); A.place(156.5, 21, MS.ang(156.5, 21, 170, 23), null, 30); await M.secs(1.1);
    M.cam({ yaw: MS.ang(156.5, 21, 170, 23) - 1.2, pitch: 0.15, zoom: 1.3 }); await M.secs(0.3); A.hideClutter();
  }, ["An Emberpeak vent throwing the hero up the mountain in a column of hot air, the lava seam beside him.", "vent_1 on Emberpeak (156.5, 21).", "Five vents chain the climb from the landing to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember)."]),
  F('harpoon-grapple', 'The harpoon pulls you to a heavy foe', { q: 'mq06_skimmer' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['coralGolem', 14, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(20);
  }, ["The harpoon has hit a Coral Golem: too heavy to reel in, so it pulled the hero across the sand to it; a 49 and the golem's bar.", "The Stepping Sands at low water (-124, 78), the golem spawned by script.", "The harpoon 'reels light foes in, pulls you to heavy foes and to cliffs and masts' (docs/DESIGN.md, The player)."]),
  // the world's things to find and do
  F('tide-bell', 'Ringing a tide bell', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.vista(M, A, -124, 79, -126, 81, { turn: 0.7, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('bell_sands'); await M.secs(1.5);
  }, ["Ringing the tide bell on the Stepping Sands: the hero at the bell frame on the bar, the sea drawn back.", "bell_sands (-126, 81); main quest Low Tide at the Marigold.", "Bells call the low tide so you can walk where the sea was (bell_sands in src/sim/quests/content/interactables.ts)."]),
  F('campfire', 'Resting at a campfire', { q: 'mq03_lighthouse', hour: 20 }, async (M, A) => {
    await MS.vista(M, A, -68, 107, -70, 105, { turn: 0.7, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('campfire_camp'); await M.secs(1.5);
  }, ["Resting at Castaway Camp's campfire in the evening: the hero by the fire and kettle, Nana Koa's stall lit behind.", "campfire_camp (-70, 105), 20:00.", "Campfires are the safe places you rest at and come back to (campfire_camp in src/sim/quests/content/interactables.ts)."]),
  F('cache', 'A cache in the Drowned Fleet', { q: 'mq08_beacons' }, async (M, A) => {
    await MS.vista(M, A, 19, -121, 22, -118, { from: MS.DEEP, turn: 0.6, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('cache_fleet'); await M.secs(1.2);
  }, ["A cache opened in the Drowned Fleet: the chest beside the hero, the sand dollars up by 110, the wrecked hulls glowing behind.", "The Drowned Fleet (22, -118), y -202.", "Sixteen caches above and below the sea, and finishing the set pays out (CACHE_AT in src/sim/quests/content/collectibles.ts)."]),
  // the day: one lens, four hours
  F('day-dawn', 'The day: dawn', { q: 'mq03_lighthouse', hour: 6.3 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Dawn: Driftwood Isle in pink light from the sea, the lighthouse on the horizon.", "A lens at (-10, 34, 165), 06:18.", "The day is a 15-minute clock (DAY_LENGTH in src/world/layout.ts); these four frames are one lens at four hours."]),
  F('day-noon', 'The day: noon', { q: 'mq03_lighthouse', hour: 12.5 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Noon: the same lens in hard white light, the shallows bright turquoise.", "As above, 12:30.", "The look is set by the hour (Env.dayPhase in src/world/env.ts; src/render/sky.ts)."]),
  F('day-dusk', 'The day: dusk', { q: 'mq03_lighthouse', hour: 18.7 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Dusk: the same lens in purple and gold, the sea darkening.", "As above, 18:42.", "The golden hour (Env.golden in src/world/env.ts)."]),
  F('day-night', 'The day: night', { q: 'mq03_lighthouse', hour: 23 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Night: the same lens in blue moonlight, stars over the lighthouse, camp lights on the beach.", "As above, 23:00.", "'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look)."]),
];
