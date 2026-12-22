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
  /** (a clip's `each`) turn the lens after a foe, softly, so it stays in the frame */
  follow(M, A, kind, o = {}) {
    const e = A.g.combat.enemies.find((q) => q.defId === kind && !q.removed), p = A.g.player.pos;
    if (!e) return;
    const want = MS.ang(p.x, p.z, e.pos.x, e.pos.z) + (o.turn ?? 0), had = MS._follow ?? want;
    MS._follow = had + Math.atan2(Math.sin(want - had), Math.cos(want - had)) * 0.06;
    M.cam({ yaw: MS._follow, pitch: o.pitch ?? 0, zoom: o.zoom ?? 1.4 });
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
  /**
   * Old Hunger's last phase: he lies on the arena's floor at (0, -24), and the hero stands `r` metres from him on
   * bearing `b`. (In the first two he is in the falling sea or swimming laps, too high for a held lens.)
   */
  async hunger(M, A, r, b, o = {}) {
    o = M.lens(o);
    const hx = r * Math.sin(b), hz = -24 + r * Math.cos(b), yaw = MS.ang(hx, hz, 0, -24);
    A.level(20); A.clear(); A.god(true); A.place(hx, hz, yaw, null, MS.DEEP);
    A.g.combat.startFinale(); await M.secs(1);
    const boss = A.g.combat.enemies.find((e) => e.defId === 'oldHunger');
    boss.hp = Math.round(boss.maxHp * 0.48); boss.script.enter(boss, 2); await M.secs(4.2);
    A.place(hx, hz, yaw, null, MS.DEEP); M.cam({ yaw: yaw + (o.turn ?? 0.25), pitch: o.pitch ?? 0.05, zoom: o.zoom ?? 1.5 });
    await M.secs(0.8); A.hideClutter();
    return boss;
  },
  /** a storm front sitting over (x, z) at full strength */
  storm(A, x, z, peak = 0.95) { A.stormAt(x, z, peak === true ? 0.95 : peak); },
  /** ground height at (x, z) (surface: never below the sea) */
  gy(A, x, z, deep = false) { const y = A.ground(x, z, deep ? MS.DEEP : 400) ?? 0; return deep ? y : Math.max(y, A.sea(x, z)); },
};

/** a zone still: o.q (main quest to reach) / o.step, o.hour, o.weather, o.lens (per-view camera overrides, see runner.js M.lens); cap [what, where, why] */
const ZS = (sec, name, title, o, setup, cap) => ({
  id: sec + '/' + name, title, hour: o.hour, weather: o.weather, views: o.views, single: o.single, lens: o.lens, detail: o.detail, seed: o.seed, tide: o.tide, tideRun: o.tideRun, hud: o.hud, shake: o.shake, natural: o.natural, keep: o.keep, fastPump: o.fastPump, scenes: o.scenes, cues: o.cues,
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

/**
 * One of the game's own cutscenes, frozen at `from` seconds with its own lens, bars and subtitles (A.scene).
 * `at(M, A)` gives { id, name, from, start }; the story is stepped to o.q first, with no scene of its own starting.
 */
const SCN = (sec, name, title, o, at, cap) => ZS(sec, name, title, o, async (M, A) => { await A.scene(M, await at(M, A)); }, cap);
/** where each scene of the story is set up (src/game/shots/story.ts says what each needs) */
const STAGE = {
  intro: (from) => () => ({ id: 'intro', name: 'sail_in', from }),
  launch: (from) => (M, A) => ({ id: 'mq02.scene', name: 'launch', from, async start() { A.clear(); A.sail(-48.2, 122.3, MS.ang(-49, 121, -46.5, 125)); await M.secs(1); } }),
  tide: (from) => (M, A) => ({ id: 'mq04.scene', name: 'sea_leaves', from, async start() { A.clear(); A.tide(0.5); await M.secs(0.5); const w = A.g.quests.interactables.find((i) => i.id === 'chest_marigold').pos; A.place(w.x + 34, w.z + 6, -1.6); await M.secs(1); } }),
  beam: (from) => (M, A) => ({ id: 'mq05.scene', name: 'the_beam', from, async start() { A.g.quests.setFlag('lighthouse_lit'); A.clear(); A.place(-124, -133, 0, null, 60); await M.secs(1); } }),
  freed: (from) => (M, A) => ({ id: 'mq06.scene', name: 'freed', from, async start() { A.clear(); A.god(true); A.place(68, 48, 0, -8); await M.secs(1); } }),
  sky: (from) => (M, A) => ({ id: 'mq07.scene', name: 'another_sky', from, async start() { A.clear(); A.place(-79, 97, 0.3, null, MS.DEEP); await M.secs(1); } }),
  somebody: (from) => (M, A) => ({ id: 'mq08.scene', name: 'somebody', from, async start() { A.clear(); A.place(2, 15, 3.14, null, MS.DEEP); await M.secs(1); } }),
  gull: (from) => (M, A) => ({ id: 'mq09.scene', name: 'broadside', from, async start() { A.clear(); A.god(true); const G = A.g.setPieces.gull, a = G.yaw + 0.7; A.sail(G.pos.x + Math.sin(a) * 62, G.pos.z + Math.cos(a) * 62, G.yaw + Math.PI); await M.secs(0.5); } }),
  crown: (from) => (M, A) => ({ id: 'mq13.scene', name: 'the_crown', from, async start() { A.g.quests.setFlag('lanterns_lit'); A.clear(); A.place(0.5, 6, 3.14, null, MS.DEEP); await M.secs(1); } }),
  // the ending starts itself, a few seconds after the last blow: the lens climbs out of the Throne, then it is evening at the camp
  supper: (from) => (M, A) => ({ name: 'supper', from, async start() { A.clear(); A.god(true); A.place(-71, 107.6, Math.PI); await M.secs(0.5); A.g.bus.emit('trigger', { id: 'ending' }); } }),
  /** a boss's entrance: the hero walks into its lair */
  boss: (kind, from, x, z, yaw, y, prep) => (M, A) => ({ name: 'boss_' + kind, from, async start() { if (prep) await prep(M, A); A.god(true); A.g.combat.naturalSpawns = true; A.place(x, z, yaw, typeof y === 'function' ? y(A) : y); } }),
};

const MEDIA_SECTIONS = {
  zone: ['The zone, part by part', 'Every part of the map above and below the sea, by day unless the title says otherwise. The top half is the surface: the islands, the sea and the shallows. The bottom half is the Dry Deep, the dry world under a ceiling of held-up water, and the sea between the two. The HUD is on, as a player sees it, with the story stepped to the point where each place matters.'],
  golden: ['Golden frames', 'Fixed lenses, HUD off, in portrait, landscape and desktop: the frames every change to the look is measured against. The lenses are framed for a wide screen, so the portrait takes open each one to 72 degrees.'],
  hud: ['The HUD', 'The HUD in its contexts and every panel, in portrait, landscape and desktop.'],
  combat: ['Combat', 'Weapons, skills, enemies, elites and bosses, and the bosses\' own entrances, staged with the hero kept alive and the camera held.'],
  features: ['Features', 'One showcase per system: the boat, the ways around, the tide, the day, the happenings, the story\'s cutscenes and voices, and the options. Three of the story\'s stills give the ending away; their captions open with "Spoiler".'],
  clips: ['Clips', 'Short videos of play and of the story\'s cutscenes, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.'],
};

const TODO = ['', '', ''];

const MEDIA_SHOTS = [
  // ================================================================ the surface
  Z('castaway-camp', 'Castaway Camp', { q: 'mq01_ashore' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["Castaway Camp from its beach: Kit at the water's edge, the striped awning of Nana Koa's stall with a quest marker over it, the kettle on its frame, tents and lanterns, the jetty on the right, and the root lift's arches; red cliffs and the lookout behind.", "Castaway Camp (-70, 103), the start of the game; main quest Washed Ashore.", "The safe hub where a new game begins: 'A fire, a kettle, a bounty board' (PLACES in src/world/layout.ts; mq01_ashore in src/sim/quests/content/main.ts)."]),
  Z('driftwood-isle-from-the-lookout', 'Driftwood Isle from the lookout', { q: 'mq02_boat' }, async (M, A) => { await MS.lens(M, A, [-96, 26, 76], [-70, 3, 108], { hero: [-93, 80], fov: 72 }); }, ["Kit on the Driftwood lookout above the camp: the jungle and the beach below, the pier and the root lift running out over the water, Twin Palms and Mossback Isle across the sound, and the 'Zip' prompt of the Twin Palms zipline.", "The Driftwood lookout (-93, 80), y 15; main quest A Boat of Your Own.", "A climb with a payoff: the lookout is a vista and the launch point of the Lookout and Twin Palms ziplines (lookout() in src/render/sitesSurface.ts; ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  Z('driftwood-beach', 'The beach where you wash up', { q: 'mq01_ashore' }, async (M, A) => { await MS.vista(M, A, -70, 128, -44, 152, { pitch: -0.08 }); }, ["Kit up to the knees in the shallows of Driftwood's south beach: clear turquoise water, a sailing boat by the channel stakes, and Mossback Isle's green rock towers across the sound.", "South beach of Driftwood Isle (-70, 128); main quest Washed Ashore.", "Turquoise shallows, white foam and warm sand are the zone's first look (ZONE-DESCRIPTION.md, Look; the shallows shading in src/render/water.ts)."]),
  Z('stepping-sands-high', 'The Stepping Sands at high water', { q: 'mq04_wreck', tide: 0.05 }, async (M, A) => { await MS.lens(M, A, [-108, 18, 92], [-140, 0, 66], { hero: [-112, 88], fov: 70 }); }, ["The Stepping Sands at high water: the bars lie under clear turquoise water, only the yellow tide bell and the slate blades of Wrecker's Teeth stand out of it, Stiltwick beyond.", "The Stepping Sands (-131, 74), tide phase 0.05 (high).", "'Sandbars that come and go with the planet': this frame and the next are the same lens, one at each end of the tide (TIDE_HIGH / TIDE_LOW in src/world/layout.ts; Env in src/world/env.ts)."]),
  Z('stepping-sands-low', 'The Stepping Sands at low water', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-108, 18, 92], [-140, 0, 66], { hero: [-112, 88], fov: 70 }); }, ["The same lens at low water: the sea has drained off and a broad road of sand runs from the tide bell out to Wrecker's Teeth, with Stiltwick beyond.", "The Stepping Sands (-131, 74), tide phase 0.5 (fully low).", "'The planet moves the sea': as it swings low the sea drops 4.5 m and bares paths you could never walk (ZONE-DESCRIPTION.md; Env.lowness in src/world/env.ts)."]),
  Z('wreckers-teeth', "Wrecker's Teeth and the Marigold", { q: 'mq04_wreck', tide: 0.05 }, async (M, A) => { await MS.lens(M, A, [-140, 22, 72], [-172, 0, 52], { fov: 66 }); }, ["Wrecker's Teeth at high water: the Marigold lies broken in two between blades of dark slate, waves washing through, and Stiltwick stands behind.", "Wrecker's Teeth (-172, 52), seen from the north-east.", "The first mini dungeon, 'a wreck on the rocks, walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md; wreck() in src/render/sitesSurface.ts)."]),
  Z('marigold-low-tide', 'The Marigold bared at low tide', { q: 'mq04_wreck', step: 2, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-148, 9, 66], [-172, 0, 52], { hero: [-158, 59], face: MS.ang(-158, 59, -172, 52), fov: 66 }); }, ["The Marigold at low tide: the wreck stands on dry sand among the slate teeth, crates spilled beside the hull, Kit small at the bow and the quest marker at the gap in its side.", "The Marigold (-172, 52) at low tide; main quest Low Tide at the Marigold, 'Walk into the wreck'.", "The tide is a key: ring a bell, wait for the ebb, walk in dry (mq04_wreck in src/sim/quests/content/main.ts)."]),
  Z('stiltwick', 'Stiltwick on its sea stacks', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.lens(M, A, [-190, 16, 20], [-224, 4, -4], { fov: 70 }); }, ["Stiltwick from the sea: stilt houses with red, green and blue roofs on a ring of platforms and rope bridges round a green sea stack, a look-out mast with a red pennant in the middle.", "Stiltwick (-222, -4), the west edge island.", "'A village that lives on sea stacks', and one of the four edge islands whose road runs off the cube (ZONE-DESCRIPTION.md, Shape; stiltwick() in src/render/sitesSurface.ts)."]),
  Z('stiltwick-boardwalk', 'On the Stiltwick boardwalks', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -218.5, -5.5, -230, 6, { pitch: -0.1 }); }, ["Kit on Stiltwick's landing green: a house under a yellow striped awning, bunting, the fish market out on its platform, Granny Wren by the door and Hollis the net-mender at the right with a 'Talk' prompt.", "Stiltwick landing (-218, -6).", "A safe village with quests and people to talk to (PLACES 'stiltwick', safe; src/sim/quests/content/npcs.ts)."]),
  Z('lighthouse-rock', 'Lighthouse Rock', { q: 'mq03_lighthouse', step: 1 }, async (M, A) => { await MS.lens(M, A, [-95, 30, -95], [-125, 30, -135], { fov: 66 }); }, ["Lighthouse Rock under the edge of a dark rain cloud: the red and white lighthouse on its chalk cliff, the keeper's cottage beside it, the zipline cable running down and Stormwatch's spire far off.", "Lighthouse Rock (-125, -115) by day; main quest The Dark Lamp.", "Lighthouse Rock is within reach of Stormwatch's standing storm, so it is often grey and wet here (LOCAL_STORMWATCH in src/game/setpieces.ts)."]),
  Z('lighthouse-top', 'The keeper\'s cottage at the top of the rock', { q: 'mq03_lighthouse', step: 2 }, async (M, A) => { await MS.behind(M, A, -120.5, -134, -128, -141, { back: 6, up: 2.8, lookUp: 3.5, fov: 70 }); }, ["Kit at the top of Lighthouse Rock: the foot of the striped tower, washing on a line, the keeper's white cottage, and Keeper Fitch at his door with a 'Talk' prompt.", "The top of Lighthouse Rock (-120, -134), y 32; main quest The Dark Lamp.", "Keeper Fitch's rock is where the main quest first sends the boat (mq03_lighthouse in src/sim/quests/content/main.ts)."]),
  Z('gullwing-shoals', 'Gullwing Shoals', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-40, 20, -25], [-68, 2, -48], { fov: 70 }); }, ["Gullwing Shoals from above: the great stone Hand on its islet, low banks of sand and rock round it in clear water, the edge of the Gull Table close to the lens and Lighthouse Rock behind.", "Gullwing Shoals (-68, -48).", "'Reef teeth and seabird colonies', a level 4-6 stretch between the lighthouse and the Crown Stones (PLACES in src/world/layout.ts)."]),
  Z('port-barnacle', 'Port Barnacle from the harbour', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [10, 22, -160], [0, 6, -214], { fov: 66 }); }, ["Port Barnacle from over the harbour: the paved quay with its stalls and bunting, the grand stair between its white walls, tall timbered houses on the upper terrace and the north gate's towers and arch at the top.", "Port Barnacle (0, -214), the north edge island; main quest The Grinning Gull.", "The zone's free port and the north edge island; its gate is the road to the next zone (port() in src/render/sitesSurface.ts; ZONE-DESCRIPTION.md, Shape)."]),
  Z('port-barnacle-quay', 'The quay and market at Port Barnacle', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, 4, -184, 0, -204, { pitch: -0.1 }); }, ["Kit on Port Barnacle's quay: market stalls and bunting, timbered houses on the terrace above, the white walls of the grand stair and the gate's arch over it.", "Port Barnacle quay (4, -184).", "Where Harbourmaster Odessa gives the pirate-ship quest and the traders stand (src/sim/quests/content/npcs.ts)."]),
  Z('port-upper-town', 'The upper town and the Soggy Biscuit', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, -4, -212, 4, -228, { pitch: 0 }); }, ["Kit in the upper town's plaza: the fountain, timbered houses with red and green roofs, townsfolk about, and the two towers of the north gate behind.", "Port Barnacle upper town (-4, -212), y 9.", "A town to stand in, not a backdrop: the plaza, the Soggy Biscuit tavern and the clock tower (port() in src/render/sitesSurface.ts)."]),
  Z('port-north-gate', 'The north gate: the road off the edge of the world', { q: 'mq09_gull' }, async (M, A) => { await MS.vista(M, A, 0, -236, 0, -270, { pitch: -0.02 }); }, ["Kit before the north gate: two round towers with red roofs and a great stone arch, nothing but sky behind it.", "Port Barnacle north gate (0, -236), y 14.", "Each edge island has 'a road running off the edge to the rest of the world' (ZONE-DESCRIPTION.md, Shape; the north gate in port())."]),
  Z('cutthroat-point', 'Cutthroat Point', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [70, 16, -186], [44, 4, -204], { fov: 66 }); }, ["Cutthroat Point: a bluff of tan sandstone east of the port, turf on its ledges and a strip of beach at its foot, Port Barnacle's roofs and jetties behind it.", "Cutthroat Point (44, -204).", "'Where the port keeps its worst': a level 7-9 pirate band next door to the safe port (PLACES in src/world/layout.ts)."]),
  Z('turtle-rock', 'Turtle Rock', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [48, 12, -112], [32, 3, -128], { fov: 66 }); }, ["Turtle Rock: a humped red-brown islet with long grass on its back, Kit on top, Port Barnacle across the water behind.", "Turtle Rock (32, -128).", "'It has not moved in a thousand years. Probably.' Small islets and reefs fill the sea between the big islands (ZONE-DESCRIPTION.md, Shape)."]),
  Z('crown-stones', 'The Crown Stones', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [0, 42, 82], [0, 0, 0], { fov: 68 }); }, ["The Crown Stones over open sea: tall stones with lit runes in a ring, the Grinning Gull sailing between them, Port Barnacle beyond, the Shoals' Hand at the left and Skull Cove at the right.", "The Crown Stones (0, 0), seen from the south; main quest The Grinning Gull.", "Nine stones in a ring over the Throne of Tides, and the Gull's usual water (the ring in src/render/sitesSurface.ts; the Gull in src/game/setpieces.ts)."]),
  Z('skull-cove', 'Skull Cove', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [70, 15, -38], [96, 7, -70], { fov: 62 }); }, ["Skull Cove: the white skull carved in a grey crag, the corsairs' camp of tents and crates inside its palisade, a jetty, and the Maelstrom's white rings in the sea behind.", "Skull Cove (95, -68), seen from the south-west.", "'The Gull Corsairs bury what they steal': a level 10-12 camp with a lever-and-vault side quest (skullCove() in src/render/sitesSurface.ts; sq_skull)."]),
  Z('the-maelstrom', 'The Maelstrom from its rim', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.lens(M, A, [140 + 70, 30, -145 + 40], [140, -20, -145], { fov: 70 }); }, ["The Maelstrom from its rim: white arms of foam wound round a hole in the sea, water falling into it, in light rain; the skerries of Skull Cove at the left.", "The Maelstrom (140, -145); main quest Into the Maelstrom.", "The second mini dungeon: 'a whirlpool far out at sea, which you sail your own boat into' (MAELSTROM in src/world/layout.ts; the spiral in src/game/setpieces.ts)."]),
  Z('emberpeak', 'Emberpeak from the sea', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [-10, 55, 140], [205, 90, 5], { hero: [150, 22], fov: 55 }); }, ["Emberpeak from the sea: a tower of basalt columns with a seam of lava down its whole height and green jungle round its foot; Skull Cove small at the left, and a lane of light on the sea behind.", "Emberpeak (212, 5), the east edge island, from the west.", "The tallest thing in the zone, a 245 m volcano filling the cube to its top (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts)."]),
  Z('emberpeak-landing', 'The Emberpeak landing and the pilgrim stair', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [122, 10, 44], [162, 18, 18], { hero: [146, 26], fov: 64 }); }, ["The Emberpeak landing: the wooden jetty and its lanterns, red banners, a striped tent on the grass and the foot of the lava seam falling down a wall of basalt.", "Emberpeak landing (150, 22).", "Where the climb to the caldera starts: vents throw you from ledge to ledge (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember)."]),
  Z('halo-atoll', 'Halo Atoll', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [100, 22, 135], [70, 1, 105], { fov: 66 }); }, ["Halo Atoll: a ring of pale sand and palms round a lagoon, the stone bell islet in the middle with its 'Ring' prompt, Driftwood Isle and the Crown Stones beyond.", "Halo Atoll (70, 105); main quest The Ray in the Net.", "'A ring of sand around a bowl of sky', with a tide bell in the middle and the Coral Gardens around it (atoll() in src/render/sitesSurface.ts)."]),
  Z('twin-palms', 'Twin Palms', { q: 'mq02_boat' }, async (M, A) => { await MS.vista(M, A, -14, 120, -8, 130, { pitch: -0.1 }); }, ["Kit wading ashore at Twin Palms: the red striped hammock, the zipline's post, a treasure chest on the sand hill and Mossback's towers behind.", "Twin Palms (-8, 128).", "'Two palms, one hammock': the end of the Twin Palms zipline (ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  Z('mossback-isle', 'Mossback Isle', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [-5, 40, 112], [-5, 14, 205], { hero: [-3, 172], fov: 66 }); }, ["Mossback Isle from the sea: two towers of mossy karst, jungle on every ledge, a rope bridge between the peaks, and the long stair climbing from the landing to the ruins.", "Mossback Isle (-5, 208), the south edge island.", "'Jungle, ruins, and a great many teeth': a level 7-9 island and the south road off the cube (mossback() in src/render/sitesSurface.ts)."]),
  Z('mossback-ruins', 'The ruins on Mossback', { q: 'mq06_skimmer', lens: { l: { pitch: -0.2 }, d: { pitch: -0.2 } } }, async (M, A) => { await MS.behind(M, A, 4, 191, 4, 208, { back: 7, up: 2.6, lookUp: 3.4, fov: 72 }); }, ["The way into the ruins on Mossback: Kit on the timber stair that climbs to a mossy arch between broken columns, the shrine's light glowing through it and the zipline's cable overhead.", "The head of the jungle steps, Mossback Isle (4, 191), y 14.", "A place worth climbing to, with the Mossback zipline at the top (mossback() in src/render/sitesSurface.ts)."]),
  Z('stormwatch', 'Stormwatch, where the storms are born', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-160, 22, -168], [-212, 35, -212], { fov: 66 }); }, ["Stormwatch: a tall lightning spire of slate, teal and copper on its small rock, its own cloud hanging over it and rain falling out of a blue sky.", "Stormwatch (-212, -212), the north-west corner.", "'The storms are born here': the spire always carries a little storm of its own (LOCAL_STORMWATCH in src/game/setpieces.ts)."]),
  Z('krakens-teeth', "Kraken's Teeth", { q: 'mq12_palace' }, async (M, A) => { await MS.lens(M, A, [185, 14, -190], [212, 6, -214], { fov: 66 }); }, ["Kraken's Teeth: a crag of black slate with broken masts leaning out of it, alone in the sea, and the 'Take in the view' prompt.", "Kraken's Teeth (212, -214), the north-east corner.", "'Nobody sails here twice': a level 16-18 corner of the sea (PLACES in src/world/layout.ts)."]),
  Z('last-light', 'Last Light', { q: 'mq12_palace' }, async (M, A) => { await MS.lens(M, A, [200, 14, 200], [224, 8, 224], { fov: 66 }); }, ["Last Light: a small rock with an open bell tower on it, blue roof, carved legs and a fire burning on top.", "Last Light (224, 224).", "'The last bell before the dark water': it stands over the Trench, the way down to the Sunken Palace, and is one of the four tide bells (bell_lastlight in src/sim/quests/content/interactables.ts)."]),
  Z('hermits-islet', "Hermit's Islet", { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -200, 190, -208, 198, { pitch: -0.15 }); }, ["Kit in the shallows of Hermit's Islet: Gus's rowboat upturned on the hill, his shack behind it and a treasure chest on the ledge.", "Hermit's Islet (-208, 198), the south-west corner.", "'Population: one, and a crab named Gerald': a side-quest islet (hermit() in src/render/sitesSurface.ts; sq_gerald)."]),
  Z('open-sea', 'Open sea under the ringed planet', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0.05 }); }, ["Kit sailing the Sandpiper between the Crown Stones: the red pennant, the Grinning Gull crossing ahead, Lighthouse Rock and Port Barnacle on the horizon and the ringed planet overhead.", "Open sea near (-40, 30), heading north.", "'Your own small sailboat, sailed anywhere' (ZONE-DESCRIPTION.md; src/game/boat.ts)."]),
  Z('night-camp', 'Castaway Camp at night', { q: 'mq03_lighthouse', hour: 22 }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["Castaway Camp at night: blue moonlit sand, the fire and the lanterns glowing warm under the awning, stars over the hill.", "Castaway Camp (-70, 103) at 22:00.", "'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look; the night sky in src/render/sky.ts)."]),
  Z('night-port', 'Port Barnacle at night', { q: 'mq09_gull', hour: 22 }, async (M, A) => { await MS.lens(M, A, [10, 22, -160], [0, 6, -214], { fov: 66 }); }, ["Port Barnacle at night: lamps along the quay and warm light on the houses, the bunting and the gate's towers under a starry sky.", "Port Barnacle (0, -214) at 22:00.", "Night changes the mood, not the readability: blue, with warm lights (src/render/sky.ts, src/render/toon.ts)."]),
  Z('night-lighthouse', 'The lighthouse lit at night', { q: 'mq06_skimmer', hour: 23 }, async (M, A) => { await MS.lens(M, A, [-95, 30, -95], [-125, 30, -135], { fov: 66 }); }, ["The lighthouse lit at night: the lamp glows at the top of the striped tower, rain falling beside it, moonlight on the chalk.", "Lighthouse Rock (-125, -135) at 23:00, after Light the Lamp.", "The lit lamp is the reward of main quest 5; its beam points at the Crown Stones (lighthouse_lit flag; setLighthouse in src/render/worldFx.ts)."]),
  Z('dusk-sea', 'Sunset over the sea', { q: 'mq05_lamp', hour: 18.6 }, async (M, A) => { await MS.sailing(M, A, -40, 30, -100, 30, { pitch: 0.05 }); }, ["Sunset at sea: the Sandpiper heads for Nest Head's stone arch under a purple and gold sky, the low sun's light on the water, a Crown Stone close at the right.", "Open sea near (-40, 30), heading west at 18:36.", "The long day ends in a golden hour before the short night (Env.golden in src/world/env.ts)."]),
  Z('storm-at-sea', 'A storm front at sea', { q: 'mq05_lamp' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0.02, storm: true, stormAt: [-40, -10], secs: 3 }); }, ["A storm front at sea: the Sandpiper on white water in driving rain, two waterspouts and the Crown Stones ahead, the Grinning Gull beyond.", "Open sea near (-40, 30), a storm front staged over it.", "'Storms you watch come in from far off': ambient fronts drift across the zone with rain, swell, waterspouts and lightning (stepStorm in src/game/setpieces.ts; staged with startFront)."]),
  Z('storm-stormwatch', 'Stormwatch in a storm', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-160, 22, -168], [-212, 35, -212], { fov: 66, storm: true, secs: 3 }); }, ["Stormwatch in a full storm: two waterspouts standing round the spire, sheets of rain, and foam on a dark sea.", "Stormwatch (-212, -212), a storm front staged over it.", "The spire's own small storm with a full front on top (setpieces.ts storm; the rain in src/render/setpieceFx.ts)."]),
  // ================================================================ the sea
  Z('coral-gardens', 'The Coral Gardens', { q: 'mq06_skimmer', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [130, -7, 68], [104, -11, 92], { hero: [119, 79], y: -10, fov: 70 }); }, ["Kit swimming in the Coral Gardens: sunlight rippling on the sand, red and blue coral fans, round boulders and sponges on a slope that falls away.", "The Coral Gardens around Halo Atoll, (119, -10, 79); main quest The Ray in the Net.", "The sea is a layer of its own: 'Every colour the sea ever thought of' (PLACES 'coral' in src/world/layout.ts; src/render/water.ts and src/render/post.ts)."]),
  Z('kelp-shelf', 'The Kelpwood Shelf', { q: 'mq12_palace', gear: ['breather'] }, async (M, A) => { A.clear(); A.place(112, 136, 0.8, -8.5); M.cam({ yaw: 0.8, pitch: -0.1, zoom: 1.3 }); await M.secs(1.5); A.hideClutter(); }, ["Kit swimming out over the edge of the Coral Gardens toward the Kelpwood Shelf: clear blue-green water with nothing ahead, threads of current, and violet and blue coral at the brink.", "The edge of the shelf (112, -8, 136), looking toward the Trench; main quest The Drowned Court.", "'Shallow and deep': warm shallows give way to deep blue water that drops into the dark (ZONE-DESCRIPTION.md, Shape)."]),
  Z('the-trench', 'Down into the Trench', { q: 'mq12_palace', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [146, -52, 150], [168, -150, 172], { hero: [154, 158], y: -58, fov: 72 }); }, ["Looking down the Trench: a slot of dark blue water between rock walls, a great chain hanging into it, and rings of glowing specks far below.", "The Trench (160, 165), from y -58.", "The one place the water goes all the way down, to y -246, to the Sunken Palace (TRENCH in src/world/layout.ts; docs/DESIGN.md, Space)."]),
  Z('sea-floor-ceiling', 'The floor of the sea, seen from above', { q: 'mq07_below', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [16, -66, -46], [44, -81, -74], { hero: [23, -53], y: -71, fov: 70 }); }, ["Weak: the floor of the sea from just above it: Kit over a dark blue sheet with lines of light moving in it, where the sea lies on the Dry Deep's sky; a column of falling water at the back. Little in the frame says what it is.", "Open water near (23, -71, -53), above the ceiling at y -80; main quest The Floor of the Sea.", "The sea is held up: below y -80 lies a dry world (CEIL in src/world/layout.ts; docs/DESIGN.md)."]),
  // ================================================================ the Dry Deep
  Z('lanternroot', 'Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -80, 95, 34, { deep: true }); }, ["Lanternroot from above: mushroom houses in yellow, violet, pink and red round a paved plaza, a tree of paper lanterns, waterfalls and a rainbow at the back, and the sea for a sky.", "Lanternroot (-80, 95), y -168, under Driftwood Isle; main quest Three Lanterns.", "The hub of the world under the sea, 'its own places, people, quests' (ZONE-DESCRIPTION.md; lanternroot() in src/render/sitesDeep.ts)."]),
  Z('lanternroot-plaza', 'The plaza at Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.behind(M, A, -74, 110, -80, 92, { from: MS.DEEP, back: 7, up: 3 }); }, ["Kit at Lanternroot's plaza: violet grass and red crystal flowers, lanterns on long cords, mushroom houses, the great root and waterfalls pouring from the ceiling of the sea.", "Lanternroot plaza (-74, 110), y -168.", "A dry, glowing world under a ceiling of water (docs/DESIGN.md, the world in one paragraph)."]),
  Z('dry-deep-ceiling', 'The ceiling of the sea from below', { q: 'mq08_beacons' }, async (M, A) => { await MS.lens(M, A, [-50, -160, 50], [-30, -82, 10], { hero: [-46, 46], from: MS.DEEP, fov: 72 }); }, ["Looking straight up in the Dry Deep: the sea as a bright rippling sky, the dark undersides of the islands hanging in it with crystals on them, two paper lanterns and a root.", "Under Driftwood Isle (-46, 46), y about -190, looking up.", "The Dry Deep's sky is the sea itself, with island roots hanging through (docs/DESIGN.md; the ceiling in src/render/water.ts)."]),
  Z('shell-dunes', 'The Shell Dunes', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -15, 170, 60, { deep: true }); }, ["The Shell Dunes: rippled pink sand, shells as big as houses, glowing crystals, a lantern pavilion on the rise and Lanternroot's roofs lit up far behind.", "The Shell Dunes (-15, 170), y -188; main quest Three Lanterns.", "'Pale sand and shells the size of houses', and one of the three great lanterns (shellDunes() in src/render/sitesDeep.ts)."]),
  Z('glasswater-falls', 'Glasswater Falls', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -150, -20, 50, { deep: true }); }, ["Glasswater Falls: three columns of sea pouring from the ceiling behind a full rainbow, a lantern pavilion beside them, crystals scattered over layered blue rock.", "Glasswater Falls (-150, -20), y -211.", "'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts)."]),
  Z('standing-kelp', 'The Standing Kelp', { q: 'mq08_beacons', lens: { l: { up: 7, lookUp: -2, back: 7 }, d: { up: 7, lookUp: -2, back: 7 } } }, async (M, A) => { await MS.behind(M, A, -124, -124, -150, -150, { from: MS.DEEP, back: 7, up: 3, lookUp: 5 }); }, ["Kit in the Standing Kelp: tall green stems and hanging leaves, a natural arch of grey rock, pale crystals and ferns on the forest floor.", "The Standing Kelp (-124, -124), y -205.", "'A kelp forest that forgot the water left': level 10-12, home of a great lantern and the Kelproot Lift (PLACES 'kelpwood')."]),
  Z('drowned-fleet', 'The Drowned Fleet', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.behind(M, A, 8, -88, 30, -110, { from: MS.DEEP, back: 8, up: 4 }); }, ["Kit among the Drowned Fleet: hulls with glowing planks set down on the terraces, a ship's wheel, a standing keel and a riser's column of bubbles at the right.", "The Drowned Fleet (8, -88), y -202.", "'Every ship the Maelstrom ever swallowed', set down gently and left to glow (fleet() in src/render/sitesDeep.ts)."]),
  Z('maelstrom-keep', 'Maelstrom Keep inside its wall of water', { q: 'mq10_maelstrom', step: 1, lens: { l: { at: [152, -116, -134] }, d: { at: [152, -116, -134] } } }, async (M, A) => { await MS.lens(M, A, [131, -115, -154], [152, -111, -134], { hero: [138, -146], from: MS.DEEP, fov: 72 }); }, ["Maelstrom Keep: a round courtyard with the Admiral's skull inlaid in the floor, gull banners and bunting on the walls, a heap of gold, and the whirlpool's water spinning overhead.", "Maelstrom Keep (140, -145), y -120; main quest Into the Maelstrom.", "'A fortress at the bottom, walled in by spinning water' (keep() in src/render/sitesDeep.ts)."]),
  Z('emberroot-forge', 'Emberroot Forge', { q: 'mq11_ember', step: 3, lens: { p: { at: [166.8, -199, 18.1], fov: 84 } } }, async (M, A) => { await MS.lens(M, A, [143, -193, 9], [165, -200, 22], { hero: [157, 17], from: MS.DEEP, fov: 70 }); }, ["Emberroot Forge: a vein of lava falling out of the mountain's root into its pool, the forge's roof and chimney beside it, red rock all round and Kit small on the sand.", "Emberroot Forge (165, 22), y -204, under Emberpeak; main quest The Mountain's Heart.", "Smith Brakka's forge, where the Ember Heart is fed (forge() in src/render/sitesDeep.ts; mq11_ember)."]),
  Z('bonefields', 'The Bonefields', { q: 'mq11_ember' }, async (M, A) => { await MS.over(M, A, 75, 60, 55, { deep: true, b: 0.6 + (7 * Math.PI) / 12 /* the bearing the clear-pose search found before the near bank was cut (lane K5): the lens stays put */ }); }, ["The Bonefields: a leviathan's skeleton laid along the red floor, spines standing out of the sand, small fires and crystals between the bones, and a riser's column through the middle.", "The Bonefields (75, 60), y -214.", "'Something enormous came here to die' (bonefields() in src/render/sitesDeep.ts)."]),
  Z('throne-of-tides', 'The Throne of Tides', { q: 'mq13_crown', step: 1 }, async (M, A) => { await MS.over(M, A, 0, 0, 62, { deep: true }); }, ["The Throne of Tides: a wall of falling water standing round the seat in the middle of a ring of carved pillars, terraces like a drowned theatre, a rainbow and the falls behind.", "The Throne of Tides (0, 0), y -212; main quest The Light Left On, 'Set the crown on the Throne'.", "The final arena, under the Crown Stones (throne() in src/render/sitesDeep.ts; THRONE in src/world/layout.ts)."]),
  Z('anglers-hollow', "Anglers' Hollow", { q: 'mq12_palace' }, async (M, A) => { await MS.over(M, A, -195, 195, 60, { deep: true, b: 2.4, k: 0.7, h: 30 }); }, ["Anglers' Hollow: violet cliffs in the dark, pale lights on stalks among them, a great glowing crystal and a cache's 'Open' prompt.", "Anglers' Hollow (-195, 195), y -231.", "'Follow the pretty lights. Go on.' A level 16-18 trap of a place (hollow() in src/render/sitesDeep.ts)."]),
  Z('stormglass-quarry', 'Stormglass Quarry', { q: 'mq12_palace', lens: { l: { up: 7, lookUp: -4, back: 7 }, d: { up: 7, lookUp: -4, back: 7 } } }, async (M, A) => { await MS.behind(M, A, 180, -186, 200, -205, { from: MS.DEEP, back: 8, up: 3.5, lookUp: 8 }); }, ["Kit in Stormglass Quarry: bolts of lightning frozen white in the air, blue crystals standing on every terrace.", "Stormglass Quarry (180, -186), y -226.", "'Lightning, frozen where it struck' (quarry() in src/render/sitesDeep.ts)."]),
  Z('sunken-palace', 'The Sunken Palace', { q: 'mq12_palace', step: 1, gear: ['breather', 'pressureLamp'], lens: { l: { at: [168, -247, 168] }, d: { at: [168, -247, 168] } } }, async (M, A) => { await MS.lens(M, A, [146, -236, 146], [168, -240, 168], { hero: [152, 152], y: -242, fov: 72 }); }, ["The Sunken Palace in the Trench: the drowned court's round floor, kings on their crystal thrones between white columns, a domed gate, a giant jellyfish overhead and Kit small at the near edge.", "The Sunken Palace (152, -242, 152); main quest The Drowned Court.", "The third mini dungeon, 'swum through entirely under water by the glow of the things that live there' (palace() in src/render/sitesDeep.ts)."]),
  // ---------------------------------------------------------------- new land in V3
  Z('nest-head', 'Nest Head and its arch', { q: 'mq02_boat' }, async (M, A) => { await MS.lens(M, A, [-34, 22, 22], [-68, 9, 34], { hero: [-70, 46], fov: 66 }); }, ["Nest Head from the sea: a red sandstone brow with turf on its ledges and a stone arch out to a stack that carries the gulls' nest and a bare pole; the lookout on the hill behind.", "Nest Head, the north of Driftwood Isle (-72, 48).", "Driftwood's second height, with three ways up: a path, a stair from the lagoon and the lagoon's floor at low tide (nest_stair and head_path in src/world/layout.ts)."]),
  Z('the-lagoon', 'The lagoon and the Great Driftwood', { q: 'mq02_boat', lens: { p: { at: [-37.8, 0, 68.3], fov: 82 } } }, async (M, A) => { await MS.lens(M, A, [-66, 17, 58], [-42, 1, 76], { hero: [-57, 68], fov: 68 }); }, ["The lagoon on Driftwood's east side: the Great Driftwood, a bleached trunk as big as a ship, lying across its mouth, the root lift's green line on its posts, and Twin Palms beyond.", "Driftwood's lagoon (-42, 76).", "The trunk can be walked up, or under (docs/DESIGN.md is the zone's plan; the land is src/world/layout.ts)."]),
  Z('the-strand', 'The Strand and its ribs', { q: 'mq05_lamp', step: 2 }, async (M, A) => { await MS.lens(M, A, [-164, 9, -84], [-148, 3, -106], { hero: [-154, -98], fov: 68 }); }, ["The Strand under Lighthouse Rock: a broad beach open to the west with the ribs of a ship standing in it, the stair up the chalk cliff, and the Kelproot Lift coming ashore on its trestles.", "The Strand, the west side of Lighthouse Rock (-150, -100).", "The ghosts of the main quest and the Ghost Tide walk up this beach (strand_stair in src/world/layout.ts; ghost_tide in src/sim/quests/content/happenings.ts)."]),
  Z('the-old-light', 'The old light on its spit', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-154, 12, -192], [-130, 7, -170], { hero: [-133, -164], fov: 62 }); }, ["The old light: the broken stump of an older lighthouse on its spit, white with a band of red, chalk cliffs behind and Emberpeak far off.", "The old light, north of Lighthouse Rock (-131, -171).", "A ruin with a ramp up inside it, a chest and a jetty (the pads in src/world/layout.ts)."]),
  Z('the-hand', 'The Hand, at low water', { q: 'mq05_lamp', tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-84, 11, -26], [-70, 3, -48], { hero: [-77, -37], fov: 66 }); }, ["The Hand on Gullwing Shoals at low water: a stone hand as big as a house, palm to the sky, a chest in it, its bracelet and forearm running down into the bare sand; the Grinning Gull and Port Barnacle behind.", "Gullwing Shoals (-69, -50), tide phase 0.5 (fully low).", "At low tide the forearm is the way up (the shoals in src/world/layout.ts)."]),
  Z('sunken-glade', 'The sunken glade and the Old Fig', { q: 'mq06_skimmer', lens: { l: { fov: 88 } } }, async (M, A) => { await MS.lens(M, A, [-1, 16, 250], [-1, 13, 229], { hero: [-0.6, 238], fov: 72 }); }, ["The sunken glade on Mossback: the Old Fig between two rock walls, a stair winding round its trunk, and Kit at the end of the jungle road.", "Mossback's sunken glade (-1, 231), y 8.", "A tree to climb, found by the jungle road, a root over the hole or a rope bridge (jungle_road, root_path and peak_path in src/world/layout.ts)."]),
  Z('tarpot-lane', "Tarpot Lane, Port's back street", { q: 'mq09_gull' }, async (M, A) => { await MS.behind(M, A, -30.4, -213, -30.4, -196, { back: 5, up: 2.6, lookUp: 1.2, fov: 72 }); }, ["Kit in Tarpot Lane, Port Barnacle's back street: washing hung between tall timbered houses, lanterns at the doors, pots smoking at the right, and the small harbour at its foot.", "Tarpot Lane, Port Barnacle (-30, -213), y 7.", "A street behind the front, down a stair to the Careenage (tarpot_lane and lane_stair in src/world/layout.ts)."]),
  Z('the-careenage', 'The Careenage, the small harbour', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-58, 16, -176], [-34, 3, -200], { hero: [-31, -193], fov: 66 }); }, ["The Careenage, Port Barnacle's small harbour: the Keel, an upturned hull for a boathouse, two jetties and a mole round the basin, the town stacked on the hill above.", "The Careenage, the west side of Port Barnacle (-34, -200).", "A second way into the town, by boat or by the back street (lane_stair in src/world/layout.ts)."]),
  Z('stiltwick-ring', "Stiltwick's ring walk and net loft", { q: 'mq03_lighthouse' }, async (M, A) => { await MS.lens(M, A, [-206, 24, -48], [-224, 6, -16], { fov: 68 }); }, ["Stiltwick from the air: huts on stilts joined into a ring by boardwalks and rope bridges round the green, the net loft's deck nearest, and Wrecker's Teeth behind.", "Stiltwick (-224, -4) from the north.", "The village can be walked round over the water (stiltwick in src/world/layout.ts)."]),
  Z('emberpeak-caldera', "Emberpeak's caldera", { q: 'mq11_ember', step: 1 }, async (M, A) => { await MS.lens(M, A, [203, 229, 17], [215, 219, 2], { hero: [209, 9], from: 260, fov: 78 }); }, ["Emberpeak's caldera: a floor of black sand inside walls of red basalt, a dark pool in the middle, Kit alone on it, and the sky through a gap in the rim.", "The caldera (213, 5), y 219; main quest The Mountain's Heart, 'Beat Cindermaw'.", "Cindermaw's arena, at the top of the climb (the caldera's pad in src/world/layout.ts)."]),
  // ================================================================ golden frames (HUD off)
  G('the-whole-zone', 'The whole zone from outside the cube', { q: 'mq05_lamp', lens: { p: { at: [38, 22, 22], fov: 80 } } }, async (M, A) => { await MS.lens(M, A, [-270, 190, 320], [10, 22, 0], { hero: [-70, 108], fov: 58 }); }, ["The zone from outside its south-west corner: ten islands in their rings of pale water on a blue sea, Mossback's twin towers in front, Driftwood and the Crown Stones in the middle, the Maelstrom's white coil and Emberpeak behind.", "A lens at (-270, 190, 320), looking at the middle of the cube.", "One zone in a 500 m cube, ocean and islands of every shape and size over the whole footprint (ZONE-DESCRIPTION.md, Shape; ISLES in src/world/layout.ts)."]),
  G('driftwood-isle', 'Driftwood Isle', { q: 'mq02_boat' }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Driftwood Isle from the south: the camp on its beach under red cliffs, the jungle and the lookout, Nest Head's arch at the right, the root lift running out over the lagoon, Lighthouse Rock and Stormwatch behind.", "A lens at (-10, 34, 165) on Driftwood Isle (-80, 95).", "The starting island: everything a new player needs in one view (lookout() in src/render/sitesSurface.ts; the camp pad in src/world/layout.ts)."]),
  G('castaway-camp', 'Castaway Camp', { q: 'mq01_ashore' }, async (M, A) => { await MS.lens(M, A, [-52, 9, 122], [-70, 3, 101], { hero: [-64, 108], fov: 50 }); }, ["Castaway Camp by day: the red and yellow flag, the striped awning, fish drying on a frame, tents and a jetty on the beach, red cliffs behind, the lookout and the lighthouse above.", "A lens at (-52, 9, 122) on Castaway Camp (-70, 103), 10:00.", "The look reference for the surface: toon shading, coloured shadows, warm sand and turquoise shallows (src/render/toon.ts; ZONE-DESCRIPTION.md, Look)."]),
  G('castaway-camp-night', 'Castaway Camp at night', { q: 'mq03_lighthouse', hour: 22 }, async (M, A) => { await MS.lens(M, A, [-52, 9, 122], [-70, 3, 101], { hero: [-64, 108], fov: 50 }); }, ["The same lens at 22:00: fire and lantern light on the sand, the cliffs dark red, the hill blue under a starry sky.", "As above, 22:00.", "A 'short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look; night in src/render/sky.ts)."]),
  G('stepping-sands-low', 'The Stepping Sands at low water', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => { await MS.lens(M, A, [-104, 20, 96], [-158, 0, 58], { hero: [-112, 88], fov: 50 }); }, ["The Stepping Sands drained at low water: a broad road of sand from the tide bell out to the slate blades of Wrecker's Teeth, the Marigold among them, Stiltwick behind.", "A lens at (-104, 20, 96), tide phase 0.5.", "The planet-driven tide (Env in src/world/env.ts; TIDE_LOW in src/world/layout.ts)."]),
  G('lighthouse-rock', 'Lighthouse Rock', { q: 'mq05_lamp' }, async (M, A) => { await MS.lens(M, A, [-75, 40, -75], [-125, 28, -135], { fov: 50 }); }, ["Lighthouse Rock: the striped tower and its cottage on a white chalk cliff, a green slope of flowers down to the Strand, and a dark rain cloud over the lamp.", "A lens at (-75, 40, -75) on Lighthouse Rock (-125, -135).", "A landmark you can see from Driftwood Isle (lighthouse() in src/render/sitesSurface.ts)."]),
  G('port-barnacle', 'Port Barnacle', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [14, 30, -150], [0, 8, -220], { fov: 50 }); }, ["Port Barnacle from the south: the round quay with its stalls, the grand stair, timbered houses with coloured roofs, the north gate, and sandstone terraces running off to the east.", "A lens at (14, 30, -150).", "The free port and the north edge island (port() in src/render/sitesSurface.ts)."]),
  G('crown-stones', 'The Crown Stones and the Grinning Gull', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [0, 42, 82], [0, 0, 0], { fov: 55 }); }, ["The Crown Stones from the south: the ring of tall stones, runes lit, the Grinning Gull sailing between them, Port Barnacle, the Shoals' Hand, Skull Cove and Lighthouse Rock round the horizon.", "A lens at (0, 42, 82) over the Crown Stones (0, 0).", "The middle of the zone, over the Throne of Tides; the pirate ship roams here (src/game/setpieces.ts)."]),
  G('the-maelstrom', 'The Maelstrom', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.lens(M, A, [215, 42, -88], [140, -20, -145], { fov: 55 }); }, ["The Maelstrom from the east: arms of white foam wound round a bright hole in the sea, water pouring over its rim, in light rain.", "A lens at (215, 42, -88) over (140, -145).", "The whirlpool dungeon you sail into (MAELSTROM in src/world/layout.ts)."]),
  G('emberpeak', 'Emberpeak', { q: 'mq11_ember' }, async (M, A) => { await MS.lens(M, A, [-30, 70, 160], [205, 110, 5], { hero: [150, 22], fov: 50 }); }, ["Emberpeak from far out at sea: the whole basalt tower with its seam of lava from top to foot, jungle round the shore, Skull Cove and the Maelstrom at the left.", "A lens at (-30, 70, 160) on Emberpeak (212, 5).", "The highest point of the cube (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts)."]),
  G('halo-atoll', 'Halo Atoll', { q: 'mq06_skimmer' }, async (M, A) => { await MS.lens(M, A, [104, 26, 140], [70, 0, 105], { fov: 50 }); }, ["Halo Atoll: the ring of sand and palms round its lagoon, the bell islet in the middle, the Crown Stones and Driftwood's arch beyond.", "A lens at (104, 26, 140) on Halo Atoll (70, 105).", "One of the four tide bells, in the middle of the Coral Gardens (atoll() in src/render/sitesSurface.ts)."]),
  G('storm-front', 'A storm front over Stormwatch', { q: 'mq09_gull' }, async (M, A) => { await MS.lens(M, A, [-150, 24, -160], [-212, 35, -212], { fov: 55, storm: true, secs: 3 }); }, ["A storm front over Stormwatch: two white waterspouts round the spire, driving rain, foam in rings on a dark blue sea.", "A lens at (-150, 24, -160) on Stormwatch (-212, -212), a storm front staged over it.", "Storms you watch come in from far off, with waterspouts and lightning (stepStorm in src/game/setpieces.ts)."]),
  G('sunset-sea', 'Sunset at sea', { q: 'mq05_lamp', hour: 18.6 }, async (M, A) => { await MS.sailing(M, A, -40, 30, -100, 30, { pitch: 0.05 }); }, ["Sunset at sea: the Sandpiper crosses in front of Nest Head's stone arch, the low sun on the water behind it, a purple and gold sky, a Crown Stone with lit runes at the right.", "Open sea near (-40, 30), 18:36.", "The golden hour between the long day and the short night (Env.golden in src/world/env.ts)."]),
  G('coral-gardens', 'The Coral Gardens under water', { q: 'mq06_skimmer', gear: ['breather'] }, async (M, A) => { await MS.lens(M, A, [130, -7, 68], [104, -11, 92], { hero: [119, 79], y: -10, fov: 55 }); }, ["The Coral Gardens under water: nets of light on pale sand, fans, sponges and round boulders in every colour, Kit swimming small in the middle.", "A lens at (130, -7, 68) in the Coral Gardens.", "The water as a place of its own, with caustics and colour (src/render/water.ts, src/render/post.ts)."]),
  G('lanternroot', 'Lanternroot', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -80, 95, 34, { deep: true, fov: 55 }); }, ["Lanternroot in the Dry Deep: mushroom houses with striped caps round the plaza, a tree hung with paper lanterns, crystal lamps on long cords, waterfalls and a rainbow behind.", "A lens over Lanternroot (-80, 95), y about -150.", "The world under the sea, as big as the one above (lanternroot() in src/render/sitesDeep.ts)."]),
  G('dry-deep-ceiling', 'The ceiling of the sea from below', { q: 'mq08_beacons' }, async (M, A) => { await MS.lens(M, A, [-50, -160, 50], [-30, -82, 10], { hero: [-46, 46], from: MS.DEEP, fov: 60 }); }, ["The ceiling of the sea seen from below: bright rippling water for a sky, the dark roots of the islands hanging through it with crystals on them.", "A lens at (-50, -160, 50) looking up.", "The Dry Deep's sky is the held-up sea (docs/DESIGN.md, the world in one paragraph)."]),
  G('glasswater-falls', 'Glasswater Falls', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -150, -20, 50, { deep: true, fov: 55 }); }, ["Glasswater Falls: white columns of water falling from the ceiling behind a full rainbow, a lantern pavilion, blue rock in layers and glowing crystals.", "A lens over Glasswater Falls (-150, -20).", "'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts)."]),
  G('shell-dunes', 'The Shell Dunes', { q: 'mq08_beacons' }, async (M, A) => { await MS.over(M, A, -15, 170, 60, { deep: true, fov: 55 }); }, ["The Shell Dunes: pink sand in ripples, giant scallop shells, crystals, a pavilion on the ridge and Lanternroot's lit roofs on its hill behind.", "A lens over the Shell Dunes (-15, 170).", "Dense and varied, not an empty floor (shellDunes() in src/render/sitesDeep.ts)."]),
  G('bonefields', 'The Bonefields', { q: 'mq11_ember' }, async (M, A) => { await MS.over(M, A, 75, 60, 55, { deep: true, b: 0.6 + (7 * Math.PI) / 12 /* the bearing the clear-pose search found before the near bank was cut (lane K5): the lens stays put */, fov: 55 }); }, ["The Bonefields: the leviathan's ribs and backbone on a red floor under a hazy, violet sky of sea, spines like towers at the left, a riser's column among the bones.", "A lens over the Bonefields (75, 60).", "A set piece of the Dry Deep (bonefields() in src/render/sitesDeep.ts)."]),
  G('throne-of-tides', 'The Throne of Tides', { q: 'mq13_crown', step: 1 }, async (M, A) => { await MS.over(M, A, 0, 0, 62, { deep: true, fov: 55 }); }, ["The Throne of Tides: a column of falling water round the seat, carved pillars with fires on top, a ring of bowls, drowned terraces and a rainbow behind.", "A lens over the Throne of Tides (0, 0), y -212.", "The final arena (throne() in src/render/sitesDeep.ts)."]),
  // ================================================================ the HUD (portrait, landscape, desktop)
  H('exploring', 'Exploring: the base HUD', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101, { pitch: -0.2 }); }, ["The base HUD while exploring: level, health bar and sand dollars with the next purchase at the top left; the minimap with the tide's clock and the tracked quest with its way there. On the phone layouts the attack, jump, dodge and skill buttons sit under the right thumb and the bag, journal, menu and chat buttons run down the edge; on desktop the abilities are one row of keys at the bottom.", "Castaway Camp (-62, 112); main quest The Dark Lamp.", "Phone first: everything the thumb needs is in the bottom-right arc, everything you read is at the top (docs/DESIGN.md, The player; the layout per device in src/ui/hud.ts)."]),
  H('exploring-the-dry-deep', 'Exploring the Dry Deep', { q: 'mq08_beacons' }, async (M, A) => { await MS.vista(M, A, -76, 108, -80, 92, { from: MS.DEEP, pitch: 0, zoom: 1.2, turn: 0.35 }); }, ["The same HUD in Lanternroot: the minimap turns dark for the lower layer, the quest is Three Lanterns, and the skill button now shows the breaking wave.", "Lanternroot (-76, 108), y -168; main quest Three Lanterns.", "The map and markers follow the layer you are on (src/ui/hud.ts; the layers in src/world/layout.ts)."]),
  H('sailing', 'At the helm of the Sandpiper', { q: 'mq05_lamp' }, async (M, A) => { await MS.sailing(M, A, -40, 30, -40, -40, { pitch: 0 }); }, ["The HUD at the helm: the 'Disembark' prompt, the sail in place of the sword, the harpoon beside it; the Crown Stones, the Grinning Gull and the lighthouse ahead.", "Open sea near (-40, 30), heading north, seen from the other side on a phone held upright; main quest Light the Lamp.", "Sailing is its own movement mode with its own buttons (src/game/boat.ts; the sail layout in src/ui/hud.ts)."]),
  H('holding-breath', 'Holding your breath under water', { q: 'mq03_lighthouse' }, async (M, A) => {
    // (in the Coral Gardens: V3's swimmer floats up in the camp's shallows)
    const yaw = MS.ang(119, 79, 104, 92);
    A.clear(); A.place(119, 79, yaw, -10); M.cam({ yaw: yaw + 0.5, pitch: -0.05, zoom: 1.1 }); await M.secs(0.6);
    A.g.systems.breath = A.g.systems.breathMax * 0.35; await M.secs(1); A.hideClutter();
  }, ["The breath bar: a thin bar under the health bar, about a third left, and an icon beside it, while Kit swims over the Coral Gardens without the Brass Breather.", "The Coral Gardens (119, -10, 79); main quest The Dark Lamp, before the breather.", "Breath limits early dives until the Brass Breather (docs/DESIGN.md, The player; breath in src/game/systems.ts)."]),
  H('riding-skimmer', 'Riding Skimmer the manta', { q: 'mq07_below' }, async (M, A) => {
    A.clear(); A.place(122, 76, MS.ang(122, 76, 104, 96), -10);
    await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
    M.camFree(); await M.secs(0.8);
    const p = A.g.player.pos, yaw = MS.ang(122, 76, 104, 96) + 0.6; // (the follow camera leaves the manta under the frame's edge)
    M.cam({ pos: [p.x - Math.sin(yaw) * 9, p.y + 3.4, p.z - Math.cos(yaw) * 9], at: [p.x, p.y + 0.3, p.z], fov: 62 }); await M.frames(8);
  }, ["Riding Skimmer the manta over the Coral Gardens: Kit on the ray's back, a 'Dismount' prompt, and the ride's own buttons in place of the sword.", "The Coral Gardens (122, -10, 76); main quest The Floor of the Sea.", "Skimmer is the fast way through the water and the ride down to the Dry Deep (callManta in src/game/traversal.ts)."]),
  H('aiming-the-harpoon', 'Aiming the harpoon in first person', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -40, 140, { pitch: 0 }); A.g.actions.setAim(true); await M.secs(0.8);
  }, ["Aiming the Harpoon Gun on the beach: the view goes first person, the gun in both hands, a crosshair, and fire, holster and skill buttons in place of the melee set; the Sandpiper at the jetty and Mossback across the sound.", "Castaway Camp jetty (-62, 112), looking south-east.", "'Drawing a ranged weapon goes first person' (docs/DESIGN.md, The player; setAim in src/game/actions.ts)."]),
  H('aiming-the-flintlock', 'The flintlock with its two barrels', { q: 'mq10_maelstrom', gear: ['flintlock'] }, async (M, A) => {
    await MS.vista(M, A, 1.5, -190, -2, -206, { pitch: 0 }); A.g.actions.setAim(true); await M.secs(0.8);
  }, ["The Twin-Barrel Flintlock aimed in first person at the foot of the grand stair: the crosshair, the two pips of the barrels under it, and the barrel button showing a cloud for the air barrel.", "Port Barnacle quay (2, -190); main quest Into the Maelstrom.", "Air barrel is hitscan, water barrel a slow piercing bolt; the barrel swaps by hand or by going under water (docs/DESIGN.md; the barrel in src/game/actions.ts)."]),
  H('target-frame', 'Fighting: the target frame', { q: 'mq03_lighthouse' }, async (M, A) => {
    A.god(true);
    await MS.behind(M, A, -156, -100, -150, -101, { back: 6.5, up: 2.6, side: 1.2, ahead: 6, lookUp: 1.2, secs: 0.3 });
    const e = A.spawn('bilgeDeckhand', -151.6, -102, { level: 5 }); A.g.actors.focus = e; await M.secs(0.9); A.hideClutter();
  }, ["Meeting a Bilge Deckhand among the ship's ribs on the Strand: his bar over his head and his marks on the HUD, before the first blow.", "The Strand (-156, -100), a deckhand spawned in front of Kit.", "The focused enemy gets a health bar of its own (the target frame in src/ui/hud.ts)."]),
  H('elite-target', 'A named elite: Old Pincer', { q: 'mq01_ashore', step: 1, lens: { l: { pitch: -0.4 }, d: { pitch: -0.4 } } }, async (M, A) => {
    A.clear(); A.god(true); A.level(4); A.place(-90, 120, MS.ang(-90, 120, -90, 130));
    A.spawn('oldPincer', -90, 128, {}); await M.frames(20);
    M.cam({ yaw: MS.ang(-90, 120, -90, 130) + 0.35, pitch: -0.12, zoom: 1.2 }); await M.secs(1.5);
  }, ["Old Pincer, a named elite: his name, level and 'Elite' tag in the target frame at the top, a gold bar over the crowned crab, Kit between his claws.", "Driftwood's west beach (-90, 128), his tidepool lair.", "Named elites sit in fixed lairs and drop a first-kill reward (LAIRS in src/sim/combat/spawner.ts; loot in src/sim/progress/loot.ts)."]),
  H('boss-bar', 'A boss fight: the boss bar', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => {
    A.clear(); A.god(true); A.level(6); A.place(-172, 40, 0, null, 2);
    A.spawn('rustjaw', -172, 52, { y: -2.6 }); await M.secs(1.5);
    M.cam({ yaw: 0.25, pitch: -0.1, zoom: 1.3 }); await M.secs(1.5);
  }, ["The boss bar for Bosun Rustjaw across the top of the screen; Rustjaw, in his striped bandanna, one blue claw raised, comes out from under the Marigold's ribs, and the orange lane on the sand shows where he will charge.", "The Marigold (-172, 40) at low tide; main quest Low Tide at the Marigold.", "A boss takes over the top of the screen and hides the waymarker (the boss bar in src/ui/hud.ts; Rustjaw in src/sim/combat/bosses.ts)."]),
  H('talking', 'Talking to Nana Koa', { q: 'mq01_ashore' }, async (M, A) => {
    await MS.vista(M, A, -70, 103, -71, 101, { pitch: -0.1 });
    A.g.quests.talk('nana'); await M.secs(2.5);
  }, ["Talking to Nana Koa: the camera closes on Nana, the name and 'Camp Keeper' in a gold tag, 'Oh good, you're alive! I was about to name you.' in the panel, and a Next button. The line is spoken too.", "Castaway Camp (-70, 103); main quest Washed Ashore.", "Dialogue is short and funny, voiced, and takes the lower part of the screen so the speaker stays in view (src/story/script/main.txt is its script; the dialog in src/ui/hud.ts)."]),
  H('prompt', 'An interaction prompt', { q: 'mq03_lighthouse' }, async (M, A) => { await MS.vista(M, A, -66.2, 104.6, -65, 103, { pitch: -0.2 }); await M.secs(0.5); }, ["An interaction prompt: Kit at Castaway Camp's bounty board with the 'Bounties' button beside him, Pip with a quest marker behind the crates, an anchor and the jetty.", "Castaway Camp bounty board (-67, 104).", "Anything you can use shows one prompt button near the thumb (the prompt in src/ui/hud.ts)."]),
  H('bag', 'The bag', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('bag'); await M.secs(0.6); }, ["The bag: Kit himself with the melee, ranged and two charm slots round him, everything he carries in a grid, and the card of the item picked (Driftwood Sword, form 4: Breaking Wave).", "Opened from the bag button; main quest Into the Maelstrom.", "Two charm slots, one melee, one ranged (docs/DESIGN.md, The player; the bag in src/ui/panels.ts)."]),
  H('journal', 'The quest journal', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('journal'); await M.secs(0.6); }, ["The quest journal: Into the Maelstrom on top with its level, the nine finished quests ticked off under it, and the picked quest's story, step and way there.", "Opened from the journal button; main quest Into the Maelstrom.", "Quests, bounties and finds in one place, with the story kept short (the journal in src/ui/panels.ts)."]),
  H('map-surface', 'The map: the surface', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.charted('surface', [[-70, 103], [-131, 74], [-172, 52], [-222, -4], [-125, -135], [-68, -48], [0, 0], [70, 105], [-5, 208], [-70, 103], [0, 0], [0, -214], [95, -68]], ['driftwood', 'camp', 'sands', 'wreck', 'stiltwick', 'lighthouse', 'shoals', 'crown', 'atoll', 'mossback', 'port', 'skull', 'twinpalms', 'turtle']); A.openPanel('map'); await M.secs(0.6); }, ["The map's surface tab: the islands Kit has been to drawn in on blue sea, the rest still blank parchment with their names as rumours, his boat, tide bells, ziplines, and a dashed line to the tracked quest; the legend with '46% of the isles explored'.", "Opened at Castaway Camp; the places a player would have visited by this quest were marked by script.", "The map is drawn as you explore it, and shows the layer you are on (src/ui/mapLogic.ts and src/ui/panels.ts)."]),
  H('map-dry-deep', 'The map: the Dry Deep', { q: 'mq10_maelstrom' }, async (M, A) => { await MS.vista(M, A, -76, 108, -80, 92, { from: MS.DEEP }); A.charted('deep', [[-80, 95], [-150, -20], [-150, -150], [-150, -20], [-80, 95], [-15, 170], [0, 60], [30, -110]], ['lanternroot', 'falls', 'kelpwood', 'dunes', 'throne', 'fleet']); A.openPanel('map'); await M.secs(0.6); }, ["The map's Dry Deep tab: the lower layer in violet, drawn where Kit has walked, Lanternroot as a safe haven with its people and houses, the places not yet seen as rumours.", "Opened at Lanternroot (y -168); the way there marked by script.", "The map opens on the layer you stand on, with the others a tab away (src/ui/panels.ts)."]),
  H('settings', 'The menu and settings', { q: 'mq05_lamp' }, async (M, A) => { await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('menu'); await M.secs(0.6); }, ["The menu: how hard the fights are, the volumes for music, effects and voices, look speed, camera shake and the aim's feel, with Save now, Unstuck and Save and quit on top.", "Opened from the gear button.", "Every setting in one list that fits a thumb (src/ui/settings.ts)."]),
  H('shop', 'A shop: the Port Barnacle boatwright', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.vista(M, A, 7, -186, 7, -190); A.g.progress.addDollars(600);
    A.dw.panels.shopId = 'port_boat'; A.openPanel('shop'); await M.secs(0.6);
  }, ["The boatwright's shop at Port Barnacle: nine fittings from a Trimmed Sail to a Broad Sail with their prices, what each needs first, and the picked one beside what is fitted now (top speed 13.0 to 14.9 m/s).", "Port Barnacle quay, the boat shop; main quest Into the Maelstrom.", "Boat fittings are what you buy with sand dollars ('port_boat' in src/sim/quests/content/npcs.ts)."]),
  H('bounty-board', 'The bounty board', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.vista(M, A, -66, 104, -65, 103);
    for (const id of ['sandCrab', 'puddleJelly', 'biscuitGull', 'oldPincer', 'barnacleBruiser', 'bilgeDeckhand']) A.g.quests.kills.add(id);
    A.g.quests.claimed.add('sandCrab');
    A.openPanel('board'); await M.secs(0.6);
  }, ["The bounty board: a joke of a title and a reward to claim for each creature beaten, '???' for the ones still ahead, '6 of 39 creatures bested'.", "Castaway Camp's board.", "A collection to chase across the whole roster, with titles to earn (src/sim/quests/content/bounties.ts)."]),
  H('washed-up', 'Washed Up: the death screen', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -70, 101); A.g.player.takeDamage(1e6, 'slash'); await M.secs(2);
  }, ["Washed Up: the screen dims over Kit lying on the camp's beach; 'The tide carries you back to camp' and a Get back up button.", "Castaway Camp, the hero killed by script.", "'Death: respawn at the last safe place, lose nothing but a little pride' (docs/DESIGN.md, The player; the screen in src/ui/hud.ts)."]),
  H('level-up', 'Level up', { q: 'mq03_lighthouse', keep: true }, async (M, A) => {
    await MS.vista(M, A, -70, 128, -44, 152, { pitch: -0.05 }); const P = A.g.progress; P.addXp(P.sheet.xpNext - P.sheet.xp); await M.secs(1.2);
  }, ["Level up: 'Level 5, stronger, tougher, saltier' over the sound, the XP popping at the left, Kit in the shallows and Mossback Isle ahead.", "The south beach of Driftwood Isle (-70, 128).", "The Driftwood Sword grows as you level (docs/DESIGN.md, The player; src/ui/hud.ts)."]),
  H('discovered', 'Discovering a place', { q: 'mq07_below', keep: true }, async (M, A) => {
    A.clear(); A.place(-74, 110, MS.ang(-74, 110, -80, 92), null, MS.DEEP); A.g.quests.disc.delete('lanternroot'); A.g.systems.place = null;
    M.cam({ yaw: MS.ang(-74, 110, -80, 92), pitch: 0, zoom: 1.2 }); await M.until(() => A.g.ui.textContent.includes('Discovered'), 900); await M.secs(0.7);
  }, ["Finding a place: Kit walks into Lanternroot for the first time, XP at the left, the banner with its name, and the news that the Driftwood Root Lift stirs and can carry him up to camp.", "Lanternroot (-74, 110), y -168.", "Every named place pays out once and tells you something about itself (PLACES in src/world/layout.ts)."]),
  H('quest-complete', 'A quest complete', { q: 'mq05_lamp', step: 1, keep: true }, async (M, A) => {
    await MS.vista(M, A, -119, -134, -127, -141, { pitch: 0.05, zoom: 1.3 }); A.hideClutter();
    const q = A.g.quests, d = q.defMap.get('mq05_lamp'); q.complete(d); await M.secs(1.2);
  }, ["Quest complete: the 'Light the Lamp' banner over the lighthouse's foot, the XP and sand dollars it paid at the left, and Keeper Fitch with the next quest's marker.", "The top of Lighthouse Rock (-119, -134); main quest Light the Lamp.", "Every main quest ends by changing the world, and the HUD says how (mq05_lamp in src/sim/quests/content/main.ts)."]),
  H('bottle-note', 'A message in a bottle', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.vista(M, A, -218.5, -5.5, -230, 6); A.dw.panels.showNote('A letter in a bottle', "I like lighthouses. \"Careful.\" That's all they say. All night long. To strangers."); await M.secs(0.5);
  }, ["A letter in a bottle, on parchment over the dimmed game, one of Marin's: 'I like lighthouses. \"Careful.\" That's all they say. All night long. To strangers.'", "Staged on the Stiltwick landing (-218, -6).", "Kit's sister left twenty-four letters in bottles across the zone, and each is read aloud in the game (src/story/script/letters.txt; showNote in src/ui/panels.ts)."]),
  H('title-card', 'The title card', { q: 'mq01_ashore', titleCard: true, env: true }, async (M) => { await M.until(() => { const b = document.querySelector('.play'); return b && +getComputedStyle(b).opacity > 0.98 && b.getBoundingClientRect().bottom < innerHeight; }, 600); await M.secs(3); }, ["The title card: 'Driftwood Isle' over the camp and its island, 'The sea is held up. Go and see what is under it.', a Wash ashore button ('Three days out from anywhere') and 'Best with sound on'.", "The game's first screen (no ?nt).", "The pitch in one line, then straight into the game (src/ui/title.ts)."]),
  // ================================================================ combat
  // the Stepping Sands at low water: a wide flat arena of dry sand
  C('sword-combo', 'The Driftwood Sword: the three-hit combo', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 3, 0.6], ['sandCrab', 4, -1.5], ['puddleJelly', 5, 1.8]]);
    await A.tap('attack', M); await M.frames(16); await A.tap('attack', M); await M.frames(16); await A.tap('attack', M); await M.frames(10);
  }, ["The third hit of the Driftwood Sword's combo on a Sand Scuttler: Kit in the swing, numbers over two crabs, the target frame on top and the red ring of a crab's own attack on the sand.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Three light hits chain if you tap in rhythm; each hit snaps to the nearest foe and lunges to it (COMBO and begin() in src/game/actions.ts)."]),
  C('sword-whirl', 'The whirl: the sword\'s first skill', { q: 'mq03_lighthouse' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 2.5, 1.5], ['sandCrab', 2.5, -1.8], ['biscuitGull', 3, 0, { up: 1.5 }]], { turn: 0.8, zoom: 1.1 });
    await A.tap('skill', M); await M.frames(14);
  }, ["The Whirl, the sword's first skill: Kit spins and throws two crabs and a gull back at once, a number over each, the red lane of a crab's charge under him.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; level 4.", "At low levels the sword's skill is a spin that hits all round (skillId and SKILLS in src/game/actions.ts)."]),
  C('breaking-wave', 'The breaking wave', { q: 'mq06_skimmer' }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 8, 0.5], ['bilgeDeckhand', 10, -1.5], ['lostSailor', 12, 1.5]], { turn: 0.9, zoom: 1.2 });
    await A.tap('skill', M); await M.frames(16);
  }, ["The Breaking Wave: a row of white water crests runs out from Kit's sword over the sand toward a Barnacle Bruiser and his mates.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; level 10, sword tier 2.", "From tier 1 the sword's heavy swing 'throws a breaking wave down the line' (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts)."]),
  C('anchor-slam', 'Bosun\'s Anchor: the drop', { q: 'mq06_skimmer', gear: ['anchor'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 3.5, 0.8], ['bilgeDeckhand', 4, -1.6], ['lostSailor', 5, 1.6]], { turn: 0.9 });
    await A.tap('skill', M); await M.frames(42);
  }, ["Bosun's Anchor coming down: a white burst and big numbers over the Barnacle Bruiser and the deckhand, their own red strike zones crossing on the sand.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; the anchor equipped.", "The anchor is 'slow, slams': its skill is a leap and a ground slam (docs/DESIGN.md; the drop in src/game/actions.ts)."]),
  C('trident-chain', 'Stormglass Trident: chain lightning', { q: 'mq11_ember', gear: ['trident'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['cutthroat', 4, 0], ['powderMonkey', 6, -2.5], ['cutthroat', 7, 2.5], ['bilgeDeckhand', 9, 0]], { turn: 0.7, zoom: 1.2 });
    A.g.actions.charge = 5; await M.frames(6);
    await A.tap('skill', M); await M.frames(26);
  }, ["The Stormglass Trident's Stormcall: Kit with the trident up, lightning jumping down a line of pirates, a crit of 553 among the numbers.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; five charges stored by script.", "Hits build charge; the charged thrust 'arcs lightning through every foe' (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts)."]),
  C('harpoon-shot', 'The Harpoon Gun: hauled in to a heavy foe', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 9, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(6);
  }, ["Hauled in by the Harpoon Gun: too heavy to reel, the Barnacle Bruiser has pulled Kit right up to its blue shell, the gun in his hands and Wrecker's Teeth behind.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The harpoon reels light foes in and pulls you to heavy ones (docs/DESIGN.md, The player)."]),
  C('flintlock-air', 'The flintlock\'s air barrel', { q: 'mq10_maelstrom', gear: ['flintlock'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['powderMonkey', 10, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(3);
  }, ["The flintlock's air barrel firing: smoke at the muzzle, 157 on a Powder Monkey across the sand, whose red line of fire runs back at the lens.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The air barrel is hitscan (docs/DESIGN.md, The player; fire() in src/game/actions.ts)."]),
  C('blunderbuss', 'The Barnacle Blunderbuss', { q: 'mq10_maelstrom', gear: ['blunderbuss'] }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['cutthroat', 6.5, 0.6, { aggro: false }], ['cutthroat', 8, -1.4, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1);
    await A.tap('fire', M); await M.frames(3);
  }, ["The Barnacle Blunderbuss going off at two Cutthroats: a brass bell of a muzzle, a puff of white and numbers all over them.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "A cone at short range, and some foes block (src/data/items.ts; guard in src/sim/combat/defs.ts)."]),
  C('telegraph', 'Reading a telegraph', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['bilgeDeckhand', 3.2, 0]], { turn: 1.1, pitch: -0.3, zoom: 1.1 });
    await M.secs(1.2);
  }, ["Reading a telegraph: a Bilge Deckhand steps into his swing and the red patch on the sand shows where it will land.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Every enemy attack is telegraphed on the ground so you can read it and dodge (the telegraphs in src/render/vfx.ts)."]),
  // under water
  C('underwater-trident', 'The trident under water', { q: 'mq11_ember', gear: ['trident', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 3, 0, { y: -10 }], ['tigerfin', 6, 2, { y: -9 }], ['lanternJelly', 5, -2.5, { y: -9 }]], { y: -10, turn: 0.6, pitch: 0, zoom: 1.2 });
    A.g.actions.charge = 5; await M.frames(6); await A.tap('skill', M); await M.frames(24);
  }, ["The trident's Stormcall under water: one bolt through a Reef Eel, a jelly and the Tigerfin Shark, a number on each, the red lane of an eel's lunge on the sand.", "The Coral Gardens (119, -10, 79), the foes spawned by script.", "In water the trident's lightning arcs through everything nearby (docs/DESIGN.md, The player)."]),
  C('underwater-harpoon', 'The harpoon under water', { q: 'mq07_below', gear: ['harpoon', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 134, 92, [['tigerfin', 9, 0.6, { y: -9, aggro: false }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(14);
  }, ["The harpoon under water: just hit, a Tigerfin Shark fills the view nose first, the rope running from the gun to it.", "The Coral Gardens (119, -10, 79).", "The harpoon 'works under water' (docs/DESIGN.md, The player)."]),
  C('flintlock-water', 'The flintlock\'s water barrel', { q: 'mq10_maelstrom', gear: ['flintlock', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 134, 92, [['reefEel', 8, 0, { y: -7.5, aggro: false }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(14);
  }, ["The flintlock under water: the water barrel's slow bolt on its way to a Reef Eel coiled above, the red marks of the eel's strike beside it, the barrel button showing waves.", "The Coral Gardens (119, -10, 79).", "Under water the flintlock swaps to its water barrel by itself: a slow spinning bolt that pierces (docs/DESIGN.md; the barrel in src/game/actions.ts)."]),
  // the roster, band by band
  C('beach-band', 'Levels 1-3: the beach', { q: 'mq02_boat' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 4, 2.8, { aggro: false }], ['puddleJelly', 4.5, -1.2, { aggro: false }], ['biscuitGull', 6, 0, { up: 2.4, aggro: false }]], { turn: 0.25, zoom: 1.1 });
  }, ["Levels 1-3: a Sand Scuttler, a Puddle Jelly with a cross face, and a Biscuit Gull coming in over the wreck, all facing Kit.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Each band has its own part of the world; this one lives on Driftwood and the sands (src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies)."]),
  C('wreck-band', 'Levels 4-6: the wreck and the lighthouse', { q: 'mq04_wreck' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 5.5, 3.4, { aggro: false }], ['bilgeDeckhand', 5, -0.5, { aggro: false }], ['lostSailor', 6.5, -2.6, { aggro: false }]], { turn: 0.25, zoom: 1.15 });
  }, ["Levels 4-6: a Barnacle Bruiser, a Bilge Deckhand and the green ghost of a Lost Sailor.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "The wreck and lighthouse band (src/data/roster.ts)."]),
  C('mossback-band', 'Levels 7-9: Mossback and Cutthroat Point', { q: 'mq06_skimmer' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['mossSkink', 4.5, 3, { aggro: false }], ['snapvine', 5.5, -1.8, { aggro: false }], ['cutthroat', 6.5, 0.2, { aggro: false }]], { turn: 0.25, zoom: 1.15 });
  }, ["Levels 7-9: a Mossback Skink low on the sand, a Cutthroat with his blade out and a potted-looking Snapvine.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play they live on Mossback and Cutthroat Point.", "The jungle and pirate band (src/data/roster.ts)."]),
  C('reef-band', 'Under water: the reef', { q: 'mq07_below', gear: ['breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['lanternJelly', 5, 3, { y: -8.5, aggro: false }], ['reefEel', 4.5, -2.4, { y: -9, aggro: false }], ['tigerfin', 8, 0, { y: -8.5, aggro: false }]], { y: -10, turn: 0.2, pitch: 0, zoom: 1.15 });
  }, ["Under water: a Lantern Jelly, a Tigerfin Shark nose on and a Reef Eel among the coral, in front of Kit.", "The Coral Gardens (119, -10, 79).", "The sea has its own bands, 'on land, at sea and under the water' (ZONE-DESCRIPTION.md, Enemies; habitat in src/data/roster.ts)."]),
  C('dry-deep-band', 'Levels 10-12: the Dry Deep', { q: 'mq08_beacons' }, async (M, A) => {
    await MS.fight(M, A, -15, 160, -15, 175, [['glowCrawler', 4.5, 1.6, { aggro: false }], ['coralGolem', 6.5, -1.6, { aggro: false }], ['lanternMoth', 5, 0, { up: 2.5, aggro: false }]], { from: MS.DEEP, turn: 0.25, zoom: 1.15 });
  }, ["Levels 10-12 in the Dry Deep: a Glowback Crawler, a Lantern Moth and a red Coral Golem under the pavilion of the Shell Dunes.", "The Shell Dunes (-15, 160), y -188.", "The world below has its own creatures (habitat 'deep' and 'deepair' in src/data/roster.ts)."]),
  C('ember-band', 'Levels 13-15: Emberpeak', { q: 'mq11_ember' }, async (M, A) => {
    await MS.fight(M, A, 150, 22, 165, 22, [['cinderCrab', 4.5, 2.8, { aggro: false }], ['ashHawk', 5.5, -1.4, { up: 2.5, aggro: false }]], { turn: 0.25, zoom: 1.1 });
  }, ["Levels 13-15 on Emberpeak: a Cinder Crab, black and cracked with fire, and an Ash Hawk over the camp, in front of the foot of the lava seam.", "Emberpeak landing (150, 22).", "The volcano band (src/data/roster.ts)."]),
  C('keep-band', 'Levels 13-15: the keep and the Bonefields', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.fight(M, A, 75, 50, 75, 65, [['keepMarine', 5, 1.4, { aggro: false }], ['boneHound', 4.5, -3, { aggro: false }]], { from: MS.DEEP, turn: -0.35, zoom: 1.4 });
  }, ["Levels 13-15 in the Bonefields: a Maelstrom Marine with his spear and a Bone Hound under the leviathan's ribs.", "The Bonefields (75, 50), y -214.", "The deep band under the Maelstrom (src/data/roster.ts)."]),
  C('hollow-band', 'Levels 16-18: the deepest places', { q: 'mq12_palace' }, async (M, A) => {
    await MS.fight(M, A, 180, -186, 200, -205, [['hollowStalker', 4, -2.4, { aggro: true }], ['stormWisp', 4.5, 2, { up: 2.4, aggro: false }]], { from: MS.DEEP, turn: 0.35, zoom: 1.15 });
  }, ["Weak: levels 16-18 in Stormglass Quarry: a Stormglass Wisp, small on the terrace ahead of Kit; the Hollow Stalker beside him cannot be made out.", "Stormglass Quarry (180, -186), in the Dry Deep.", "The deepest band (src/data/roster.ts)."]),
  C('rare', 'A rare: the Golden Scuttler', { q: 'mq02_boat' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['sandCrab', 3.5, 0, { rare: true, aggro: false }]], { turn: 0.3, zoom: 0.9 });
  }, ["A rare: the Golden Scuttler, a beach crab in gold, scuttling round Kit.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Every enemy type has a rare variant (rareName in src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies)."]),
  C('elite', 'An elite Barnacle Bruiser', { q: 'mq06_skimmer' }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 4, 0, { elite: true, aggro: false }]], { turn: 0.3, zoom: 1 });
  }, ["An elite Barnacle Bruiser: bigger than Kit, one claw up, a gold bar, and in the target frame the tag of what makes it an elite ('Armoured', 'Molten'), drawn by lot in each take.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Elites are scattered around (ZONE-DESCRIPTION.md, Enemies; the elite spawn option in src/sim/combat/index.ts)."]),
  // the named elites and bosses
  C('old-pincer', 'Old Pincer, Terror of the Tidepool', { q: 'mq01_ashore', step: 1 }, async (M, A) => {
    A.level(4);
    await MS.fight(M, A, -124, 78, -134, 70, [['oldPincer', 4, 0]], { turn: 0.6, zoom: 1.1 });
    await M.secs(1); await A.tap('attack', M); await M.frames(10);
  }, ["Old Pincer, the crowned red king crab, taking a sword hit on his great claw ('Blocked'), and hitting back.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play he holds a tidepool on Driftwood's west beach.", "The first named elite, level 3 (LAIRS in src/sim/combat/spawner.ts)."]),
  C('rustjaw', 'Bosun Rustjaw in the Marigold\'s hold', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => {
    A.level(6);
    await MS.fight(M, A, -172, 43, -172, 52, [['rustjaw', 7, 0, { y: -2.6 }]], { from: 2, turn: 0.3, zoom: 0.85, pitch: -0.18, settle: 2.5 });
  }, ["Bosun Rustjaw under the Marigold: a red crab in a striped bandanna and a jaw of iron, one huge blue claw up, the boss bar across the top, a ring on the sand under him.", "The Marigold's hold (-172, 43) at low tide; main quest Low Tide at the Marigold.", "He fights only while the hold is dry and hides in his shell when the sea comes back (Rustjaw.gate in src/sim/combat/bosses.ts)."]),
  C('greatmaw', 'Greatmaw in the Mossback ruins', { q: 'mq06_skimmer' }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, -4, 199.5, 8, 197.5, [['mossKing', 7.5, 0]], { from: 40, turn: 0.35, zoom: 1.25, pitch: -0.05, settle: 2 });
  }, ["Greatmaw in the Mossback ruins: a snapping flower as tall as the columns, mouth open, glowing buds over it, red rings on the grass round Kit's feet, Emberpeak across the water.", "Mossback ruins (-4, 199), y 16, the foe spawned by script beside its own stair.", "The Vine That Walks, a level 9 named elite (src/data/roster.ts)."]),
  C('captain-scuttle', 'Captain Scuttle', { q: 'mq09_gull', step: 1 }, async (M, A) => {
    A.level(12);
    await MS.fight(M, A, 95, -60, 91, -66, [['captainScuttle', 4, 0]], { turn: 0.35, zoom: 1.1, settle: 2 });
  }, ["Captain Scuttle in the corsairs' camp at Skull Cove: the pirate captain, a red lobster of a man in hat and coat, facing Kit between the tents, the boss bar on top.", "Skull Cove (95, -60), staged by script; main quest The Grinning Gull.", "The pirate captain is the main quest's mid boss; after it his echo haunts Skull Cove (LAIRS in src/sim/combat/spawner.ts)."]),
  C('cindermaw', 'Cindermaw in the caldera', { q: 'mq11_ember', lens: { l: { pitch: 0.12, turn: 0.55 } } }, async (M, A) => {
    A.level(15);
    await MS.fight(M, A, 207, 11, 216, 2, [['emberTyrant', 8, 0]], { from: 260, turn: 0.35, zoom: 1.4, pitch: -0.08, settle: 1.5 });
  }, ["Cindermaw in the caldera: a black crab with fire in its cracks, both burning claws up and a wide grin, Kit on the dark sand before it and red basalt walls round them.", "Emberpeak's caldera (207, 11), y 219; main quest The Mountain's Heart.", "Tyrant of the Caldera, now a boss with a fight of its own (src/data/roster.ts; LAIRS in src/sim/combat/spawner.ts)."]),
  C('admiral-maw', 'Dread Admiral Maw', { q: 'mq10_maelstrom', step: 1 }, async (M, A) => {
    A.level(15);
    await MS.fight(M, A, 140, -152, 140, -145, [['admiralMaw', 6, 0, { y: -120 }]], { y: -120, turn: 0.5, zoom: 1.3, settle: 2 });
  }, ["Dread Admiral Maw in the keep's courtyard: the ghost admiral across the inlaid skull from Kit, gull banners, bunting, the spinning sea overhead.", "Maelstrom Keep (140, -152), y -120; main quest Into the Maelstrom.", "The boss at the bottom of the whirlpool (Admiral in src/sim/combat/bosses.ts)."]),
  C('pearl-warden', 'The Pearl Warden', { q: 'mq12_palace', step: 1, gear: ['breather'] }, async (M, A) => {
    A.level(18);
    const fy = A.ground(165, 165, -100) + 6;
    await MS.fight(M, A, 165, 155, 165, 165, [['pearlWarden', 10, 0, { y: fy }]], { y: fy, turn: 0.4, pitch: 0, zoom: 1.4, settle: 2 });
  }, ["The Pearl Warden in the drowned court: an armoured eel with a violet crest and a gold crown, pearls circling, drowned kings on their thrones either side.", "The Sunken Palace (165, 155), under water; main quest The Drowned Court.", "Fought entirely under water by the glow of the things that live there (Warden in src/sim/combat/bosses.ts)."]),
  C('mother-of-lures', 'The Mother of Lures', { q: 'mq12_palace' }, async (M, A) => {
    A.level(18);
    await MS.fight(M, A, -195, 185, -195, 195, [['hollowMother', 6, 0]], { from: MS.DEEP, turn: 0.5, zoom: 1.2, pitch: -0.05, settle: 1.6 });
  }, ["The Mother of Lures in Anglers' Hollow: a violet crab as big as a boat with a row of glowing lures for a crown, looking over the rocks at Kit.", "Anglers' Hollow (-195, 185), y -231.", "Queen of the Hollow, a level 18 named elite (src/data/roster.ts)."]),
  C('gale-rider', 'The Gale-Rider', { q: 'mq13_crown', lens: { l: { pitch: 0.55 }, d: { pitch: 0.55 } } }, async (M, A) => {
    A.level(20);
    await MS.fight(M, A, -124, 78, -134, 70, [['galeRider', 12, 0, { up: 6.5 }]], { turn: 0.2, pitch: 0.3, zoom: 1.3, settle: 0.7 });
  }, ["The Gale-Rider: a storm bird with blue-white wings, lightning along them, red rings on the sand where its bolts will fall.", "The Stepping Sands at low water (-124, 78), the foes spawned by script; in play it hunts the storms around Stormwatch.", "Level 20 endgame: 'the final boss and the Gale-Rider' (docs/DESIGN.md, Enemies)."]),
  C('old-hunger', 'Old Hunger, the Tide-Eater', { q: 'mq13_crown', step: 3 }, async (M, A) => {
    A.level(20); A.clear(); A.god(true);
    A.place(0, 30, Math.PI, null, MS.DEEP);
    A.g.combat.startFinale(); await M.secs(4);
    // he hangs in the falling sea, far over the follow camera: a lens low behind the hero, turned up to him
    const e = A.g.combat.enemies.find((q) => q.defId === 'oldHunger'), p = A.g.player.pos;
    await M.secs(1.8);
    const yaw = MS.ang(p.x, p.z, e.pos.x, e.pos.z);
    M.cam({ pos: [p.x - Math.sin(yaw) * 5 + Math.cos(yaw) * 1.6, p.y + 1.1, p.z - Math.cos(yaw) * 5 - Math.sin(yaw) * 1.6], at: [p.x + Math.sin(yaw - 0.55) * 30, p.y + 17, p.z + Math.cos(yaw - 0.55) * 30], fov: 78 }); await M.secs(0.3); A.hideClutter();
  }, ["Old Hunger comes to the Throne: a blue angler of a whale with a mouthful of tusks and a lantern on its brow, swimming in the falling sea behind the pillars, Kit small in front.", "The Throne of Tides (0, 30), y -212; main quest The Light Left On.", "The final boss at the end of the main quest, at level 20 (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts)."]),
  // ---- how the bosses make their entrance (src/game/shots/story.ts, scenes.ts)
  SCN('combat', 'entrance-rustjaw', 'Bosun Rustjaw wakes', { q: 'mq04_wreck', step: 2, tide: 0.5 }, STAGE.boss('rustjaw', 2.2, -172, 59, 3.14, -2), ["Bosun Rustjaw's entrance, eye to eye: two sad eyes under a green bandanna, a jaw of iron spikes, 'Nobody... goes in... the lady's cabin.'", "The Marigold's hold (-172, 52) at low tide: the boss's own entrance, as it plays when Kit walks in.", "Each boss is met in a short scene, and Rustjaw is guarding someone's cabin, not a treasure (src/game/shots/story.ts)."]),
  SCN('combat', 'entrance-admiral', 'Dread Admiral Maw is waiting', { q: 'mq10_maelstrom', step: 1 }, STAGE.boss('admiralMaw', 9.4, 140, -135.5, 3.14, -119.8), ["Dread Admiral Maw's entrance: a drowned admiral, white-bearded, a pistol and a glowing blade in hand, 'One tired girl, between me and a kingdom. She can't have long.'", "Maelstrom Keep (140, -145), y -120: the boss's own entrance.", "The villain says what is at stake before he draws (src/game/shots/story.ts)."]),
  SCN('combat', 'entrance-cindermaw', 'Cindermaw rises', { q: 'mq11_ember', step: 1 }, STAGE.boss('emberTyrant', 0.9, 205, 5, 1.57, 219.2), ["Cindermaw's entrance: burning claws raised either side of a grin full of fire, the name and 'Tyrant of the Caldera' under it.", "Emberpeak's caldera (213, 5), y 219: the boss's own entrance.", "A first meeting gets the lens and the name card (bossEntrance in src/game/shots/scenes.ts)."]),
  SCN('combat', 'entrance-drowned-court', 'The drowned court', { q: 'mq12_palace', step: 1, gear: ['breather', 'pressureLamp'] }, STAGE.boss('pearlWarden', 1.6, 157, 153, 3.14, (A) => A.g.world.terrain.lowerAt(165, 165) + 3), ["The drowned court as Kit first sees it: a crowned stone king asleep on a throne of coral, pale columns, 'They're all sitting down.'", "The Sunken Palace (165, 165), under water: the first moments of the Pearl Warden's entrance.", "The room tells its story before its guard moves (src/game/shots/story.ts)."]),
  SCN('combat', 'entrance-pearl-warden', 'The Pearl Warden turns round', { q: 'mq12_palace', step: 1, gear: ['breather', 'pressureLamp'] }, STAGE.boss('pearlWarden', 8.4, 157, 153, 3.14, (A) => A.g.world.terrain.lowerAt(165, 165) + 3), ["The Pearl Warden turns round: gold crown, violet crest, silver plate, 'SHE. WILL. NOT. SIT. ALONE.'", "The Sunken Palace (165, 165), under water: the boss's own entrance.", "The third shard's guard is protecting Marin, in its way (src/game/shots/story.ts)."]),
  C('old-hunger-beached', 'Old Hunger beached at the Throne', { q: 'mq13_crown', step: 3, tide: 0.05 }, async (M, A) => { await MS.hunger(M, A, 21, 0.5); }, ["Old Hunger's last phase: the sea has gone from under him and he lies on the arena's floor, a wreck still stuck on his back, jaws open over Kit, half his bar left.", "The Throne of Tides (10, -6), y -212, the last phase started by script; main quest The Light Left On.", "The fight ends on the ground, face to face (Old Hunger in src/sim/combat/bosses.ts)."]),
  // ================================================================ features
  // the boat
  F('the-sandpiper', 'The Sandpiper under sail', { q: 'mq05_lamp', lens: { p: { turn: -1.1, zoom: 1.3 }, l: { turn: 1.5 }, d: { turn: 1.5 } } }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, -40, -40, { pitch: -0.05, turn: 1.1, zoom: 1.2, secs: 2 });
  }, ["The Sandpiper from the side under full sail: Kit at the tiller, the red pennant, white water round the hull, islands and a Crown Stone behind.", "Open sea near (-40, 30), heading north, seen from the other side on a phone held upright; main quest Light the Lamp.", "'Your own small sailboat, sailed anywhere': a real vehicle you steer yourself (ZONE-DESCRIPTION.md, In the zone; src/game/boat.ts)."]),
  F('lantern-at-night', 'The Broad Sail and the Bow Lantern at night', { q: 'mq09_gull', hour: 22.5, gear: ['bigSail', 'boatLantern'] }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, 0, -10, { pitch: -0.05, turn: 0.9, zoom: 1.2, secs: 2 });
  }, ["The Sandpiper at night with the Broad Sail and the Bow Lantern: lamplight on the sail, foam on dark blue water, the lighthouse and the Crown Stones' runes lit, the ringed planet above.", "Open sea near (-40, 30), 22:30; both fittings given by script.", "'Fit it out as you level: a bigger sail, a lantern, a diving bell' (ZONE-DESCRIPTION.md; the fittings in src/data/items.ts)."]),
  F('diving-bell', 'The diving bell going down', { q: 'mq10_maelstrom', gear: ['divingBell'] }, async (M, A) => {
    await MS.sailing(M, A, 5, 45, 5, 5, { secs: 1 });
    A.g.traversal.dive(); await M.secs(4.5);
    M.cam({ yaw: 0.6, pitch: 0.1, zoom: 1.4 }); await M.secs(1); A.hideClutter();
  }, ["The diving bell in the Dry Deep: the Sandpiper sealed under a glass dome, just out of the ceiling of the sea, the islands' roots hung with crystals all round and the Throne's falls ahead.", "Under the Crown Stones (5, 45), the bell started by script; main quest Into the Maelstrom.", "The bell takes your own boat straight down to the Dry Deep and back up (dive() in src/game/traversal.ts)."]),
  F('beached', 'Beached on any shore', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.sailing(M, A, -56, 140, -60, 120, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); await M.secs(4); A.stick(null); await M.secs(1);
    M.cam({ yaw: MS.ang(-56, 140, -60, 120) + 1.3, pitch: -0.15, zoom: 1.3 }); await M.secs(1); A.hideClutter();
  }, ["The Sandpiper run up in the shallows of Driftwood's south beach: palms, the camp's awning and the lookout ahead, the 'Disembark' prompt showing.", "Driftwood Isle's south beach (-58, 128), sailed in by script.", "'Slide into the shallows, beach it on any shore and dive off the bow' (ZONE-DESCRIPTION.md)."]),
  F('aboard-the-gull', 'Aboard the Grinning Gull', { q: 'mq09_gull', step: 1, fastPump: false, lens: { d: { pitch: -0.42, zoom: 1.1 } } }, async (M, A) => {
    A.clear(); A.god(true); A.level(12);
    const G = A.g.setPieces.gull; const h = G.helm;
    A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(2);
    M.cam({ yaw: G.yaw + Math.PI, pitch: -0.2, zoom: 1.3 }); await M.secs(1.5); A.hideClutter();
  }, ["Aboard the Grinning Gull: the long deck with its orange rails, Captain Scuttle at the bow under his boss bar, a deckhand on Kit's shoulder, and the red wedge of a blow on the planks.", "The Grinning Gull's helm, wherever she sails; main quest The Grinning Gull.", "'One pirate ship roams the ocean. Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts)."]),
  // the sea as a show
  F('flying-fish-race', 'The flying-fish race', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, -40, -40, { secs: 0.5 });
    A.g.quests.startHappening('flying_fish_race'); A.stick({ x: 0, y: 1 }); await M.secs(4); A.stick(null);
    M.cam({ yaw: A.g.player.yaw + 0.5, pitch: -0.1, zoom: 1.1 }); await M.secs(0.5); A.hideClutter();
  }, ["Weak: the Flying-Fish Race: the race's counter and clock at the top and the Sandpiper heading for Lighthouse Rock past a Crown Stone; the fish do not show in the still.", "Open sea near (-40, 30), the happening started by script.", "'Dolphins and flying fish racing the bow' (ZONE-DESCRIPTION.md; flying_fish_race in src/sim/quests/content/happenings.ts)."]),
  F('storm-front', 'A storm front coming in', { q: 'mq09_gull' }, async (M, A) => {
    await MS.sailing(M, A, -150, -150, -212, -212, { storm: 0.9, stormAt: [-190, -190], pitch: 0.05, secs: 4 });
  }, ["Sailing into a storm front: rain, two waterspouts standing round Stormwatch dead ahead, and the ringed planet through the cloud.", "Open sea near Stormwatch (-150, -150), a front staged at (-190, -190).", "'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts)."]),
  F('the-maelstrom-ride', 'Riding the Maelstrom down', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.sailing(M, A, 140 + 38, -145, 140 + 38, -100, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); await M.secs(5); A.stick(null);
    M.cam({ yaw: A.g.player.yaw, pitch: -0.55, zoom: 1.6 }); await M.secs(0.5); A.hideClutter();
  }, ["Riding the Maelstrom down: the Sandpiper heeled over on a wall of spinning water, white streaks all round; the HUD steps back for the ride.", "The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.", "The whirlpool dungeon is one 'you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md; the spiral in src/game/setpieces.ts)."]),
  // under the water
  F('swimming', 'Swimming off the beach', { q: 'mq02_boat' }, async (M, A) => {
    await MS.vista(M, A, -44, 146, -58, 128, { swim: true, turn: 0.6, pitch: -0.05, zoom: 1.1 });
  }, ["Swimming off Driftwood's beach: Kit's head and shoulders above the swell, the island's palms, camp and lookout ahead.", "Off Driftwood Isle's south beach (-44, 146).", "Swimming and diving are core: the surface is the way into everything below (ZONE-DESCRIPTION.md, Features; swim in src/game/player.ts)."]),
  F('skimmer-through-the-floor', 'Skimmer, down to the floor of the sea', { q: 'mq07_below' }, async (M, A) => {
    A.clear(); A.place(-30, -40, 0, -66); await M.frames(10); A.g.traversal.callManta(); await M.frames(30);
    M.cam({ yaw: 0, pitch: -0.7, zoom: 1.3 }); A.stick({ x: 0, y: 1 }); await M.secs(0.8); A.stick(null);
    const p = A.g.player.pos;
    M.cam({ pos: [p.x - 5, p.y + 6, p.z - 8], at: [p.x, p.y - 1, p.z + 1], fov: 64 }); await M.frames(6); A.hideClutter();
  }, ["Skimmer deep in the open sea: Kit on the manta's back beside a pale slope under Gullwing Shoals, bubbles streaming, the 'Dismount' prompt, and the quest's hint to dive right through the floor.", "Open water near (-30, -66, -40), above the Dry Deep's ceiling; main quest The Floor of the Sea.", "'Fast under water': the manta is the zone's way to cover the sea floor at speed and to get down into the Dry Deep (ZONE-DESCRIPTION.md; callManta in src/game/traversal.ts)."]),
  F('marigold-flooded', 'The Marigold when the sea pours back in', { q: 'mq04_wreck', step: 1, gear: ['breather'] }, async (M, A) => {
    A.clear(); A.place(-172, 46, 0, -1.5); await M.secs(1.5);
    M.cam({ yaw: 0.4, pitch: -0.1, zoom: 1.2 }); await M.secs(0.5); A.hideClutter();
  }, ["The Marigold when the sea is in: Kit swimming between the two halves of the wreck, the hull's planks standing out of turquoise water.", "The Marigold (-172, 46) at high tide; main quest Low Tide at the Marigold.", "The wreck is 'walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md)."]),
  // getting around
  F('zipline', 'The Twin Palms zipline', { q: 'mq03_lighthouse' }, async (M, A) => {
    A.clear(); A.place(-90.6, 79.9, MS.ang(-91, 81.5, -8, 128), null, 30); await M.frames(5);
    A.g.traversal.startZipline('zip_palms'); await M.secs(2.5);
    M.cam({ yaw: MS.ang(-91, 81.5, -8, 128) + 0.9, pitch: -0.1, zoom: 1.2 }); await M.secs(0.4); A.hideClutter();
  }, ["Kit riding the Twin Palms zipline down from the Driftwood lookout: the Crown Stones, the Great Driftwood below, Twin Palms' sand and Emberpeak ahead.", "The Twin Palms Zipline, from (-91, 81.5) to (-8, 128).", "'Optional extras: ziplines, rope bridges, cliffs' (ZONE-DESCRIPTION.md; ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  F('riser', 'A riser: a column of sea pouring up', { q: 'mq08_beacons' }, async (M, A) => {
    A.clear(); A.place(-92, 23, 0, null, MS.DEEP); await M.secs(1.2);
    M.cam({ yaw: 0.6, pitch: 0.35, zoom: 1.3 }); await M.secs(0.5); A.hideClutter();
  }, ["A riser in the Dry Deep: Kit rising in a column of bubbles toward the island roots that hang from the ceiling of the sea.", "The Lanternroot Riser (-92, 23), y about -150.", "Risers carry you from the Dry Deep floor back up into the sea (RISER_SPOTS in src/sim/quests/content/traversal.ts)."]),
  F('ember-vents', 'The Emberpeak vents', { q: 'mq11_ember' }, async (M, A) => {
    A.clear(); A.place(156.5, 21, MS.ang(156.5, 21, 170, 23), null, 30); await M.secs(1.1);
    M.cam({ yaw: MS.ang(156.5, 21, 170, 23) - 1.2, pitch: 0.15, zoom: 1.3 }); await M.secs(0.3); A.hideClutter();
  }, ["An Emberpeak vent: Kit thrown up the mountain in a shaft of violet light and hot air, the lava seam beside him.", "vent_1 on Emberpeak (156.5, 21).", "Five vents chain the climb from the landing to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember)."]),
  F('harpoon-grapple', 'The harpoon pulls you to a heavy foe', { q: 'mq06_skimmer', tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['coralGolem', 14, 0, { aggro: false }]], { turn: 0 });
    A.g.actions.setAim(true); await M.secs(1); await A.tap('fire', M); await M.frames(20);
  }, ["The harpoon has hit a Coral Golem: too heavy to reel in, so it pulled Kit across the sand to its feet, the rope still taut.", "The Stepping Sands at low water (-124, 78), the golem spawned by script.", "The harpoon 'reels light foes in, pulls you to heavy foes and to cliffs/masts' (docs/DESIGN.md, The player)."]),
  // the world's things to find and do
  F('tide-bell', 'Ringing a tide bell', { q: 'mq04_wreck', tide: 0.42 }, async (M, A) => {
    await MS.vista(M, A, -124, 79, -126, 81, { turn: 0.7, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('bell_sands'); await M.secs(1.5);
  }, ["Ringing the tide bell on the Stepping Sands: Kit before the yellow bell on its frame, bare sand under it, the Shoals and Lighthouse Rock across the water.", "bell_sands (-126, 81); main quest Low Tide at the Marigold.", "Bells call the low tide so you can walk where the sea was (bell_sands in src/sim/quests/content/interactables.ts)."]),
  F('campfire', 'Resting at a campfire', { q: 'mq03_lighthouse', hour: 20 }, async (M, A) => {
    await MS.vista(M, A, -68, 107, -70, 105, { turn: 0.7, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('campfire_camp'); await M.secs(1.5);
  }, ["Resting at Castaway Camp's fire in the evening: Kit by the kettle with a castaway on the log beside him, the lit awning, tents and palms behind.", "campfire_camp (-70, 105), 20:00.", "Campfires are the safe places you rest at and come back to (campfire_camp in src/sim/quests/content/interactables.ts)."]),
  F('cache', 'A cache in the Drowned Fleet', { q: 'mq08_beacons' }, async (M, A) => {
    await MS.vista(M, A, 19, -121, 22, -118, { from: MS.DEEP, turn: 0.6, zoom: 1.2, secs: 0.6 });
    A.g.quests.use('cache_fleet'); await M.secs(1.2);
  }, ["A cache opened in the Drowned Fleet: the open box in the grass beside Kit, sand dollars up to 345, hulls with glowing planks behind.", "The Drowned Fleet (22, -118), y -202.", "Sixteen caches above and below the sea, and finishing the set pays out (CACHE_AT in src/sim/quests/content/collectibles.ts)."]),
  // the day: one lens, four hours
  F('day-dawn', 'The day: dawn', { q: 'mq03_lighthouse', hour: 6.3 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Dawn: Driftwood Isle in rose light from the sea, pink cloud over the lighthouse.", "A lens at (-10, 34, 165), 06:18.", "The day is a 15-minute clock (DAY_LENGTH in src/world/layout.ts); these four frames are one lens at four hours."]),
  F('day-noon', 'The day: noon', { q: 'mq03_lighthouse', hour: 12.5 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Noon: the same lens in clear white light, the shallows bright turquoise.", "As above, 12:30.", "The look is set by the hour (Env.dayPhase in src/world/env.ts; src/render/sky.ts)."]),
  F('day-dusk', 'The day: dusk', { q: 'mq03_lighthouse', hour: 18.7 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Dusk: the same lens in violet, the cliffs glowing red, the sea darkening.", "As above, 18:42.", "The golden hour (Env.golden in src/world/env.ts)."]),
  F('day-night', 'The day: night', { q: 'mq03_lighthouse', hour: 23 }, async (M, A) => { await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 }); }, ["Night: the same lens in blue moonlight, lamps on the root lift and the camp, stars over the lighthouse.", "As above, 23:00.", "'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look)."]),
  // ---------------------------------------------------------------- the story: the game's own cutscenes
  SCN('features', 'story-the-storm', 'The opening: a very small boat and a very big storm', { q: 'mq01_ashore' }, STAGE.intro(1.4), ["The opening: a boy in a very small boat, one hand on the mast, laughing at a storm in the middle of the night: 'Is that all you've got?'", "One of the game's own cutscenes, with its own lens and subtitles; the first seconds of a new game, at night in the storm off Driftwood Isle.", "The story starts in the middle of it, before a word of explanation (sailIn in src/game/shots/story.ts)."]),
  SCN('features', 'story-the-storm-answers', 'The opening: the storm answers', { q: 'mq01_ashore' }, STAGE.intro(4.2), ["The storm answers: a waterspout walks in behind the Sandpiper, waves higher than the boat, '...Please let that be all you've got.'", "One of the game's own cutscenes, with its own lens and subtitles; four seconds into a new game.", "The joke and the danger in the same shot (src/story/script/main.txt)."]),
  SCN('features', 'story-the-launch', 'The launch of the Sandpiper', { q: 'mq03_lighthouse' }, STAGE.launch(3), ["The launch of the Sandpiper: out of the camp's bay in the sun past the channel stakes, Kit waving, Nana Koa calling after him: 'Mind the tide! Mind the rocks! Mind your manners!'", "One of the game's own cutscenes, with its own lens and subtitles; the end of A Boat of Your Own.", "The boat built from three planks and a sail is the way to everywhere else (mq02.scene in src/story/script/main.txt)."]),
  SCN('features', 'story-the-sea-leaves', 'The sea walks away', { q: 'mq04_wreck', step: 1, tide: 0.5 }, STAGE.tide(2.6), ["The sea walks away: the Marigold standing high and dry on bare sand, crates round it, starfish and weed on the hull, 'The whole sea just... left.'", "One of the game's own cutscenes, with its own lens and subtitles; Low Tide at the Marigold, when the tide bell is answered.", "The tide opens the first dungeon, and the wreck is the ship Kit's sister sailed on (mq04.scene in src/story/script/main.txt)."]),
  SCN('features', 'story-the-lamp', 'The lamp is lit', { q: 'mq05_lamp' }, STAGE.beam(3.4), ["The lamp is lit: Kit on the lighthouse's gallery at dusk, the great lamp blazing behind its panes, 'There. Come on. Come on, light.'", "One of the game's own cutscenes, with its own lens and subtitles; Light the Lamp, at the top of the tower on Lighthouse Rock.", "The reward of the fifth quest is seen from where it was earned (THE_BEAM in src/game/shots/story.ts)."]),
  SCN('features', 'story-the-beam', 'The beam points down', { q: 'mq05_lamp' }, STAGE.beam(11.6), ["The beam does not go round: it runs from the lighthouse straight down into the sea by the Crown Stones, past the Shoals' Hand and Nest Head: 'It's pointing... down.'", "One of the game's own cutscenes, with its own lens and subtitles; the end of Light the Lamp.", "The light shows where the rest of the story is: under the water (THE_BEAM in src/game/shots/story.ts)."]),
  SCN('features', 'story-skimmer-freed', 'Skimmer freed', { q: 'mq06_skimmer', step: 1 }, STAGE.freed(4.3), ["Skimmer freed: the great manta bursts out of the sea with Kit holding on, Crown Stones and the Grinning Gull behind: 'WOOOAAAH!'", "One of the game's own cutscenes, with its own lens and subtitles; The Ray in the Net.", "The mount arrives as a moment, not as an item (FREED in src/game/shots/story.ts)."]),
  SCN('features', 'story-another-sky', 'Another sky', { q: 'mq07_below' }, STAGE.sky(8.5), ["Another sky: Kit's first look up in the Dry Deep, waterfalls, hanging lanterns, mushroom houses, and the sea where the sky should be: 'There's a sky down here, and it's the sea.'", "One of the game's own cutscenes, with its own lens and subtitles; The Floor of the Sea, arriving in Lanternroot.", "Half the zone is under the water, and this is where the player finds out (src/game/shots/story.ts)."]),
  SCN('features', 'story-somebody', 'Somebody is on the Throne', { q: 'mq08_beacons' }, STAGE.somebody(9.8), ["Spoiler. Somebody is on the Throne: the wall of water lights from inside, and a girl is sitting there, holding a crown up with both hands: 'There's somebody in there.'", "One of the game's own cutscenes, with its own lens and subtitles; the end of Three Lanterns.", "The place the whole zone points at is somebody Kit knows (src/game/shots/story.ts)."]),
  SCN('features', 'story-the-broadside', 'The Grinning Gull bears down', { q: 'mq09_gull' }, STAGE.gull(4), ["The Grinning Gull bears down under black sails, Emberpeak behind it: 'A bathtub! They've sent a boy in a BATHTUB! Fire!'", "One of the game's own cutscenes, with its own lens and subtitles; The Grinning Gull, when the ship first sees the Sandpiper.", "The pirate ship is met before it is fought (src/game/shots/story.ts)."]),
  SCN('features', 'story-the-crown', 'The crown', { q: 'mq13_crown', step: 2 }, STAGE.crown(7.5), ["Spoiler. Kit climbs to the Throne and his sister Marin sees him, both hands still on the crown: 'You can't be here. Kit, if I let go...'", "One of the game's own cutscenes, with its own lens and subtitles; The Light Left On, before Old Hunger.", "The last fight is about a person, not a treasure (THE_CROWN in src/game/shots/story.ts)."]),
  SCN('features', 'story-the-supper', 'The supper', { q: 'mq13_crown', step: 3 }, STAGE.supper(8), ["Spoiler. The supper: Kit and Marin side by side on a log by the camp's fire at night, the bowl at their feet and the castaways behind: 'I'm going to sit down now. On purpose. What is it?'", "One of the game's own cutscenes, with its own lens and subtitles; the ending.", "The sister who was a year late for supper is home (src/game/shots/story.ts)."]),
  F('story-the-end-card', 'The end card', { q: 'mq13_crown', step: 3 }, async (M, A) => {
    await A.scene(M, STAGE.supper(22.8)(M, A)); await M.until(() => !A.g.director.scene, 900); await M.secs(3);
  }, ["The end card over the isle by day: 'The sea holds by itself, and the isles are yours. Out there, the echoes of old enemies are waiting for a rematch.', Keep exploring and Start a new game.", "After the ending.", "The game goes on after its story (src/ui/ending.ts)."]),
  F('voiced-talk', 'Voiced talk: Keeper Fitch at his door', { q: 'mq03_lighthouse', step: 3 }, async (M, A) => {
    await MS.vista(M, A, -121.4, -133.6, -120, -136, { from: 60, pitch: -0.1 }); A.g.quests.talk('fitch'); await M.secs(2.5);
  }, ["Voiced talk: Keeper Fitch, white beard and long blue coat, at his door under the tower: 'Are they gone?' in the panel while he says it.", "The top of Lighthouse Rock (-121, -134); main quest The Dark Lamp.", "Every line of the story and of the townsfolk is spoken, with the words on screen (src/story/speaker.ts; src/story/script)."]),
  F('voiced-in-play', 'A line said in the middle of play', { q: 'mq03_lighthouse', step: 1 }, async (M, A) => {
    await MS.sailing(M, A, -40, 30, -110, -90, { pitch: 0, turn: 0.35 });
    A._cues = true; await M.until(() => A.dw.story.speaker.now, 900); await M.secs(0.8);
  }, ["A line said in the middle of play: Kit at the tiller under Nest Head's arch, the subtitle 'Right then, Sandpiper. You watch the rocks, I'll watch everything else.' over the HUD.", "Open sea near (-40, 30); main quest The Dark Lamp.", "The story talks while you play and never stops the boat (src/story/cues.ts)."]),
  // ---------------------------------------------------------------- the player's choices
  F('difficulty', 'Three difficulties, changed at any moment', { q: 'mq05_lamp' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -70, 101); A.dw.panels.difficulty.set('hard'); A.openPanel('menu'); await M.secs(0.6); A.scrollTo('Fights'); await M.secs(0.2);
  }, ["How hard the fights are: Calm seas, Fair wind or Rough water at the top of the menu, Rough water picked: 'Foes hit harder and faster. Heals give less and take longer.'", "The menu, opened at Castaway Camp.", "It can be changed at any moment (difficultyPort in src/ui/ports.ts; src/ui/settings.ts)."]),
  F('aim-feel', 'Three first-person feels', { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.vista(M, A, -62, 112, -70, 101); A.openPanel('menu'); await M.secs(0.6); A.scrollTo('Aim feel'); await M.secs(0.2);
  }, ["The first-person options: three feels for the aim, Steady, Quick and Heavy, with speed, help and field of view under them, then text size, subtitles and which side the buttons sit on.", "The menu, opened at Castaway Camp.", "A gun in first person has to suit a thumb and a mouse (FEELS in src/game/aimFeel.ts)."]),
  // ---------------------------------------------------------------- tried again in V3
  C('dodge-roll', 'The dodge roll', { q: 'mq03_lighthouse', tide: 0.5, fastPump: false }, async (M, A) => {
    await MS.fight(M, A, -124, 78, -134, 70, [['bilgeDeckhand', 3.4, 0]], { turn: 1.2, zoom: 1 });
    A.stick({ x: 1, y: 0 }); await M.frames(4); await A.tap('dodge', M, 2); await M.frames(9); A.stick(null);
  }, ["The dodge roll: Kit head over heels on the sand, a Bilge Deckhand's cutlass passing over him, dust where he left the ground.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "A roll cannot be hit for its first 0.3 seconds (dodgeIframes in src/game/player.ts)."]),
  F('ghost-tide', 'A happening: the Ghost Tide', { q: 'mq05_lamp', hour: 22 }, async (M, A) => {
    A.level(6); await MS.vista(M, A, -146, -103, -158, -96, { pitch: -0.12, zoom: 1.3, secs: 0.5 }); A.god(true);
    A.g.quests.startHappening('ghost_tide', 'lighthouse_south'); await M.secs(5); A.hideClutter();
  }, ["The Ghost Tide: green ghosts with lanterns come up the Strand's stair out of the surf at night, a pillar of light over the place, 'Ghost Tide, 0 of 8 beaten' and the clock on top.", "The Strand, Lighthouse Rock (-146, -103), 22:00, the happening started by script.", "Every few minutes something happens near you, and other sailors come to help (ghost_tide in src/sim/quests/content/happenings.ts)."]),
  F('pirate-raid', 'A happening: a raid on Port Barnacle', { q: 'mq09_gull' }, async (M, A) => {
    await MS.vista(M, A, 0, -192, 0, -204, { pitch: -0.12, zoom: 1.3, secs: 0.5 }); A.god(true);
    A.g.quests.startHappening('pirate_raid', 'port'); await M.secs(5); A.hideClutter();
  }, ["A raid on Port Barnacle: Kit and a Cutthroat blade to blade on the quay among the market stalls, more pirates behind, 'Raid! 0 of 8 beaten' and the clock on top.", "Port Barnacle quay (0, -192), the happening started by script.", "A safe town that sometimes is not (pirate_raid in src/sim/quests/content/happenings.ts)."]),
  F('low-tide-treasure', 'A happening: Low-Tide Treasure', { q: 'mq04_wreck', step: 1, tide: 0.5 }, async (M, A) => {
    A.clear(); A.place(-126, 71.5, MS.ang(-126, 71.5, -129, 75), null, 30); await M.secs(0.5);
    A.g.quests.startHappening('low_tide_dig', 'sands'); await M.secs(1);
    M.cam({ yaw: MS.ang(-126, 71.5, -129, 75), pitch: -0.25, zoom: 0.9 }); await M.secs(1); A.hideClutter();
  }, ["Low-Tide Treasure: a chest standing in the bare sand in front of Kit, a shaft of light on the next spot, the tide bell behind, '0 of 4 dug' and three minutes on the clock.", "The Stepping Sands at low water (-126, 72), the happening started by script.", "Four spots to dig before the sea comes back (low_tide_dig in src/sim/quests/content/happenings.ts)."]),
  F('root-lift', 'The Driftwood Root Lift', { q: 'mq08_beacons' }, async (M, A) => {
    A.clear(); A.place(-62, 95, 0, null, MS.DEEP); await M.secs(0.5); A.g.traversal.startLift('driftwood', 1);
    await M.until(() => A.g.traversal.lift.s > 0.3, 1200); const p = A.g.player.pos;
    M.cam({ pos: [p.x - 8, p.y + 2.5, p.z + 7], at: [p.x + 2, p.y + 1.5, p.z - 1], fov: 66 }); await M.frames(3); A.hideClutter();
  }, ["The Driftwood Root Lift: Kit carried up the green root out of the Dry Deep, waterfalls and hanging rock round him and the forest floor far below.", "Between Lanternroot and Castaway Camp (-34, -128, 82).", "The two worlds are joined by living roots (LIFTS in src/game/traversal.ts)."]),
  F('lighthouse-beam', 'The lighthouse beam, from the sea', { q: 'mq06_skimmer', hour: 22 }, async (M, A) => {
    await MS.sailing(M, A, -78, -70, -125, -140, { pitch: 0.12, zoom: 1.2, secs: 3 });
  }, ["The lighthouse from the Sandpiper at night: the lamp's beam cutting across the ringed planet, the chalk cliff in moonlight.", "Off Lighthouse Rock (-78, -70), 22:00, after Light the Lamp.", "The lamp Kit lit stays lit, and shows from everywhere (src/render/worldFx.ts)."]),
];
