// The clip list for docs/media/clips: same shape as shots.js plus secs, act(M, A) (runs while
// recording, two simulation frames per video frame at 30 fps), each(M, A) (before every frame)
// and poster. shots.js is loaded first in the same scope, so MS and TODO come from there.
//
// Every clip runs on the page's fixed 60 Hz clock: the game's fixed-step sim takes exactly one
// step per frame (the adapter snaps its accumulator), so stepped video is smooth. Nothing here
// uses the play-test bots, which run on wall-clock timers.

/** a clip: `setup` stages, `act` runs on camera; cap [what, where, why] */
const CL = (name, title, secs, o, setup, act, cap) => ({
  id: 'clips/' + name, title, secs, views: o.views ?? ['p'], crf: o.crf ?? 32, poster: o.poster, hour: o.hour, weather: o.weather, tide: o.tide, tideRun: o.tideRun, each: o.each,
  async setup(M, A) {
    A.story(o.q ?? 'mq03_lighthouse', o.step ?? 0);
    if (o.gear) A.give(o.gear);
    await setup(M, A);
  },
  act,
  what: cap[0], where: cap[1], why: cap[2],
});
/** n light hits, `gap` frames apart, with a skill every `skillEvery` hits */
const hits = async (M, A, n, gap = 14, skillEvery = 0) => {
  for (let i = 0; i < n; i++) {
    await A.tap(skillEvery && i % skillEvery === skillEvery - 1 ? 'skill' : 'attack', M);
    await M.frames(gap);
  }
};
const SANDS = [-124, 78, -134, 70];

const MEDIA_CLIPS = [
  // ---------------------------------------------------------------- the sea
  CL('sailing', 'Sailing the Sandpiper', 8, { q: 'mq05_lamp', views: ['p', 'l'] }, async (M, A) => {
    await MS.sailing(M, A, -40, 40, -40, -40, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); M.cam({ yaw: Math.PI, pitch: -0.08, zoom: 1.1 }); await M.secs(1);
  }, async (M, A) => {
    await M.secs(3); A.stick({ x: 0.5, y: 1 }); await M.secs(2); A.stick({ x: 0, y: 1 }); await M.secs(3); A.stick(null);
  }, ["Eight seconds at the helm of the Sandpiper heading north between the Crown Stones: the bow cuts foam, the boat leans into a turn, and the Grinning Gull sails across ahead with Port Barnacle behind.", "Open sea from (-40, 40) north; main quest Light the Lamp.", "The boat is a real vehicle you steer yourself, and the pirate ship roams the same water (ZONE-DESCRIPTION.md; src/game/boat.ts, src/game/setpieces.ts)."]),
  CL('storm-at-sea', 'Into a storm', 8, { q: 'mq09_gull' }, async (M, A) => {
    await MS.sailing(M, A, -150, -150, -212, -212, { storm: 0.9, stormAt: [-185, -185], secs: 3 });
    A.stick({ x: 0, y: 1 });
  }, async (M, A) => { await M.secs(8); A.stick(null); }, ["Sailing into a storm front off Stormwatch: rain sheets, the spire and a waterspout ahead, white water over the bow, until the squall closes in grey and the place banner for Stormwatch comes up.", "Open sea from (-150, -150) toward Stormwatch, a front staged at (-185, -185).", "'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts)."]),
  CL('the-maelstrom', 'Down the Maelstrom', 10, { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.sailing(M, A, 140 + 38, -145, 140 + 38, -100, { secs: 0.3 });
    A.stick({ x: 0, y: 1 }); M.camFree();
  }, async (M, A) => { await M.secs(10); A.stick(null); }, ["Ten seconds down the Maelstrom: the Sandpiper caught on the rim, swung round the spinning wall of water and carried down the funnel.", "The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.", "The second mini dungeon is a whirlpool 'which you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md)."]),
  CL('diving-bell', 'The diving bell to the Dry Deep', 10, { q: 'mq10_maelstrom', gear: ['divingBell'] }, async (M, A) => {
    await MS.sailing(M, A, -30, 40, -30, 0, { secs: 1, turn: 0.6, pitch: 0.1, zoom: 1.4 });
  }, async (M, A) => { await M.secs(0.5); A.g.traversal.dive(); await M.secs(9.5); }, ["The diving bell from the start: the Sandpiper on the open sea, the bell seals over her and sinks through the sea, out through the ceiling into the Dry Deep and down toward the Throne of Tides, the place banner coming up.", "Open sea near (-30, 40) down to the Dry Deep; main quest Into the Maelstrom.", "The bell drops your own boat straight down to the Dry Deep and brings it back up (dive() in src/game/traversal.ts)."]),
  CL('aboard-the-gull', 'A fight on the Grinning Gull', 8, { q: 'mq09_gull', step: 1 }, async (M, A) => {
    A.clear(); A.god(true); A.level(12);
    const G = A.g.setPieces.gull, h = G.helm;
    A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(1.5);
    M.cam({ yaw: G.yaw + Math.PI, pitch: -0.2, zoom: 1.3 });
  }, async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.stick(null); await hits(M, A, 12, 16, 4); await M.secs(1); }, ["Weak: a fight on the Grinning Gull's quarterdeck: the hero at the wheel trades blows with the deck crew under Captain Scuttle's boss bar; in the last second the camera drops into the rail.", "The Gull's helm, wherever she sails; main quest The Grinning Gull.", "'Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts)."]),
  // ---------------------------------------------------------------- the tide and the day
  CL('the-tide-comes-in', 'The sea pours back in', 10, { q: 'mq04_wreck', tide: 0.5, each: (M, A) => { A.tide(Math.max(0.05, A._tide - 0.45 / 600)); } }, async (M, A) => {
    await MS.lens(M, A, [-104, 20, 96], [-158, 0, 58], { hero: [-112, 88], fov: 50 });
  }, async (M) => { await M.secs(10); }, ["The sea pouring back over the Stepping Sands: the bare sandbars by the Marigold go under as the water rises, run by script over ten seconds.", "A lens at (-104, 20, 96); the tide phase run from 0.5 to 0.05 by the shooter; in play the sea pours back in about 15 seconds (docs/DESIGN.md, Space).", "'As it climbs again the sea pours back in, fast' (ZONE-DESCRIPTION.md; tidePhase in src/world/env.ts)."]),
  CL('a-day-passes', 'A day in ten seconds', 10, { q: 'mq03_lighthouse', hour: 6, views: ['l'], each: (M, A) => { A._hour = (A._hour + 1 / 600) % 1; } }, async (M, A) => {
    await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 });
  }, async (M) => { await M.secs(10); }, ["A whole day over Driftwood Isle in ten seconds: morning, noon, golden hour, a blue starry night and the next morning, the camp and lighthouse lights coming on.", "A lens at (-10, 34, 165); the day phase run by the shooter, about 90 times faster than in play.", "A long day and a short moonlit night (DAY_LENGTH in src/world/layout.ts; src/render/sky.ts)."]),
  // ---------------------------------------------------------------- getting around
  CL('zipline', 'Down the Twin Palms zipline', 8, { q: 'mq03_lighthouse' }, async (M, A) => {
    const yaw = MS.ang(-91, 81.5, -8, 128);
    A.clear(); A.place(-90.6, 79.9, yaw, null, 30); await M.frames(5);
    M.cam({ yaw: yaw + 0.7, pitch: -0.1, zoom: 1.2 });
  }, async (M, A) => { A.g.traversal.startZipline('zip_palms'); await M.secs(8); }, ["The ride down the Twin Palms zipline from the Driftwood lookout: over the jungle and the beach, out across the lagoon to Twin Palms, where the place banner comes up.", "From (-91, 81.5) to (-8, 128).", "Ziplines are one of the zone's ways around (ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  CL('ember-vents', 'Up Emberpeak by its vents', 8, { q: 'mq11_ember' }, async (M, A) => {
    const yaw = MS.ang(150, 20, 156.5, 21);
    A.clear(); A.place(150, 20, yaw, null, 30); await M.frames(5);
    M.camFree();
  }, async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(0.7); A.stick(null); await M.secs(7.3); }, ["Up Emberpeak by its vents: the hero walks into the first vent and is thrown up the lava seam from ledge to ledge.", "From the Emberpeak landing (150, 20) up vent_1 and vent_2.", "The vents chain the climb to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts)."]),
  CL('skimmer', 'Skimmer down through the floor of the sea', 8, { q: 'mq07_below' }, async (M, A) => {
    A.clear(); A.place(-30, -40, 0, -60); await M.frames(10); A.g.traversal.callManta(); await M.frames(30);
    M.cam({ yaw: 0, pitch: -0.5, zoom: 1.3 }); A.stick({ x: 0, y: 1 });
  }, async (M, A) => { await M.secs(8); A.stick(null); }, ["Skimmer swims the hero down through the open sea, wings wide and trailing light, then levels out over the sandy floor off Driftwood Isle.", "Open water from (-30, -60, -40); main quest The Floor of the Sea.", "Fast under water: the manta covers the sea floor at speed (ZONE-DESCRIPTION.md; callManta in src/game/traversal.ts)."]),
  CL('lanternroot-walk', 'A walk through Lanternroot', 8, { q: 'mq08_beacons' }, async (M, A) => {
    const yaw = MS.ang(-70, 118, -80, 92);
    A.clear(); A.place(-70, 118, yaw, null, MS.DEEP); await M.frames(5);
    M.cam({ yaw, pitch: -0.05, zoom: 1.1 }); A.stick({ x: 0, y: 1 });
  }, async (M, A) => { await M.secs(8); A.stick(null); }, ["A walk through Lanternroot: the lamp posts, glowing mushrooms and waterfalls from the ceiling of the sea, villagers on the paths.", "Lanternroot (-70, 118) toward the plaza, y -168.", "The Dry Deep is a world of its own with its own places and people (lanternroot() in src/render/sitesDeep.ts)."]),
  // ---------------------------------------------------------------- fights
  CL('sword-fight', 'A beach fight with the sword', 8, { q: 'mq03_lighthouse', tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['sandCrab', 3, 0.6], ['sandCrab', 4, -1.5], ['puddleJelly', 5, 1.8], ['biscuitGull', 5, 0, { up: 2 }]], { turn: 0.6 });
  }, async (M, A) => { await hits(M, A, 14, 16, 5); }, ["A beach fight: light hits and a whirl on crabs, a jelly and a gull, damage numbers, kills, and title banners ('Crab Rangoon'd', 'Puddle Jumper') for the first kill of each kind.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Every swing and kill gives feedback: hit-stop, numbers, a title for each first kill (src/game/actions.ts; bounties in src/sim/quests/content/bounties.ts)."]),
  CL('breaking-wave', 'The breaking wave', 6, { q: 'mq06_skimmer', tide: 0.5 }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, ...SANDS, [['barnacleBruiser', 8, 0.5], ['bilgeDeckhand', 10, -1.5], ['lostSailor', 12, 1.5]], { turn: 0.9, zoom: 1.2 });
  }, async (M, A) => { await M.secs(0.5); await A.tap('skill', M); await M.secs(2.5); await hits(M, A, 4, 16); await M.secs(0.6); }, ["The breaking wave rolls down the sand into a bruiser, a deckhand and a ghost; then the sword finishes them with light hits under a deckhand's red telegraph.", "The Stepping Sands at low water (-124, 78), the foes spawned by script. Level 10.", "The sword's tier-2 skill (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts)."]),
  CL('trident-storm', 'The trident\'s chain lightning', 7, { q: 'mq11_ember', gear: ['trident'], tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['cutthroat', 4, 0], ['powderMonkey', 6, -2.5], ['cutthroat', 7, 2.5], ['bilgeDeckhand', 9, 0]], { turn: 0.7, zoom: 1.2 });
  }, async (M, A) => { await hits(M, A, 6, 16); await A.tap('skill', M); await M.secs(1.2); await hits(M, A, 4, 16); await A.tap('skill', M); await M.secs(1); }, ["The Stormglass Trident: thrusts build charge, then Stormcall arcs lightning through a line of pirates (122, 81) and they fall one by one.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Hits build charge, the charged thrust chains lightning (docs/DESIGN.md)."]),
  CL('anchor-drop', 'Bosun\'s Anchor', 6, { q: 'mq06_skimmer', gear: ['anchor'], tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['barnacleBruiser', 3.5, 0.8], ['bilgeDeckhand', 4, -1.6], ['lostSailor', 5, 1.6]], { turn: 0.9 });
  }, async (M, A) => { await hits(M, A, 4, 22); await A.tap('skill', M); await M.secs(2.5); }, ["Bosun's Anchor: heavy swings and then the Anchor Drop, a leap and a ground slam in a white shockwave.", "The Stepping Sands at low water (-124, 78), the foes spawned by script.", "Slow and heavy, it slams (docs/DESIGN.md)."]),
  CL('flintlock', 'The flintlock, both barrels', 7, { q: 'mq10_maelstrom', gear: ['flintlock', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 9, 0, { y: -9 }], ['tigerfin', 12, 2, { y: -8 }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(0.6);
  }, async (M, A) => { for (let i = 0; i < 8; i++) { await A.tap('fire', M); await M.frames(30); } await M.secs(1); }, ["The flintlock under water in first person: water-barrel bolts spin out at a Reef Eel and a Tigerfin until both are down.", "The Coral Gardens (119, -10, 79).", "Under water the flintlock fires its water barrel: a slow spinning bolt that pierces (docs/DESIGN.md)."]),
  CL('underwater-fight', 'A fight under water', 8, { q: 'mq11_ember', gear: ['trident', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 3, 0, { y: -10 }], ['tigerfin', 6, 2, { y: -9 }], ['lanternJelly', 5, -2.5, { y: -9 }]], { y: -10, turn: 0.6, pitch: 0, zoom: 1.2 });
  }, async (M, A) => { await hits(M, A, 6, 16); await A.tap('skill', M); await M.secs(1); await hits(M, A, 5, 16); await A.tap('skill', M); await M.secs(1); }, ["A fight under water: trident thrusts and two Stormcalls through an eel, a shark and a jelly, red telegraphs on the sand below.", "The Coral Gardens (119, -10, 79).", "Underwater combat is a headline feature (ZONE-DESCRIPTION.md, Features)."]),
  CL('pearl-warden', 'The Pearl Warden', 8, { q: 'mq12_palace', step: 1, gear: ['breather', 'trident'] }, async (M, A) => {
    A.level(18);
    const fy = A.ground(165, 165, -100) + 6;
    await MS.fight(M, A, 165, 155, 165, 165, [['pearlWarden', 10, 0, { y: fy }]], { y: fy, turn: 0.4, pitch: 0, zoom: 1.4, settle: 1 });
  }, async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1); A.stick(null); await hits(M, A, 12, 18, 4); }, ["The Pearl Warden fight in the Sunken Palace: its pearls orbit and strike, the hero cuts back with the trident, the boss bar draining.", "The Sunken Palace (165, 155), under water; main quest The Drowned Court.", "The third mini dungeon's boss (Warden in src/sim/combat/bosses.ts)."]),
  CL('old-hunger', 'Old Hunger rises', 10, { q: 'mq13_crown', step: 3 }, async (M, A) => {
    A.level(20); A.clear(); A.god(true);
    A.place(0, 30, Math.PI, null, MS.DEEP);
    M.cam({ yaw: Math.PI, pitch: 0.15, zoom: 1.6 }); await M.secs(0.3);
  }, async (M, A) => { A.g.combat.startFinale(); await M.secs(10); }, ["Old Hunger rises: the sea pours down around the Throne of Tides, the Tide-Eater lifts out of the water with its eyes lit, and its boss bar comes up.", "The Throne of Tides (0, 30), y -212; main quest Crown the Tide, the finale started by script.", "The final boss at the end of the main quest (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts)."]),
];
