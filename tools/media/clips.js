// The clip list for docs/media/clips: same shape as shots.js plus secs, act(M, A) (runs while
// recording, two simulation frames per video frame at 30 fps), each(M, A) (before every frame)
// and poster. shots.js is loaded first in the same scope, so MS and TODO come from there.
//
// Every clip runs on the page's fixed 60 Hz clock: the game's fixed-step sim takes exactly one
// step per frame (the adapter snaps its accumulator), so stepped video is smooth. Nothing here
// uses the play-test bots, which run on wall-clock timers.

/** a clip: `setup` stages, `act` runs on camera; cap [what, where, why] */
const CL = (name, title, secs, o, setup, act, cap) => ({
  id: 'clips/' + name, title, secs, views: o.views ?? ['p'], crf: o.crf ?? 38, poster: o.poster, hour: o.hour, weather: o.weather, tide: o.tide, tideRun: o.tideRun, each: o.each, scenes: o.scenes, cues: o.cues, keep: o.keep,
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
/** a cutscene, recorded from `from` seconds in with its own lens (STAGE in shots.js) */
const SCL = (name, title, secs, o, at, cap) => CL(name, title, secs, { views: ['d'], ...o }, async (M, A) => { await A.scene(M, await at(M, A)); }, async (M) => { await M.secs(secs); }, cap);

const MEDIA_CLIPS = [
  // ---------------------------------------------------------------- the sea
  CL('sailing', 'Sailing the Sandpiper', 8, { q: 'mq05_lamp', views: ['p', 'l'] }, async (M, A) => {
    await MS.sailing(M, A, -40, 40, -40, -40, { secs: 0.5 });
    A.stick({ x: 0, y: 1 }); M.cam({ yaw: Math.PI, pitch: -0.08, zoom: 1.1 }); await M.secs(1);
  }, async (M, A) => {
    await M.secs(3); A.stick({ x: 0.5, y: 1 }); await M.secs(2); A.stick({ x: 0, y: 1 }); await M.secs(3); A.stick(null);
  }, ["Eight seconds at the helm of the Sandpiper between the Crown Stones: a wide white wake, a turn to the left and back, and the Grinning Gull crossing right ahead with Port Barnacle behind.", "Open sea from (-40, 40) north; main quest Light the Lamp.", "The boat is a real vehicle you steer yourself, and the pirate ship roams the same water (ZONE-DESCRIPTION.md; src/game/boat.ts, src/game/setpieces.ts)."]),
  CL('storm-at-sea', 'Into a storm', 8, { q: 'mq09_gull' }, async (M, A) => {
    await MS.sailing(M, A, -150, -150, -212, -212, { storm: 0.9, stormAt: [-185, -185], secs: 3 });
    A.stick({ x: 0, y: 1 });
  }, async (M, A) => { await M.secs(8); A.stick(null); }, ["Sailing at Stormwatch in a storm: two waterspouts stand in front of the spire, one of them throws the Sandpiper into the air in a burst of white water ('The waterspout throws the Sandpiper!'), and it lands beyond them, close under the rock, with the banner for finding Stormwatch.", "Open sea from (-150, -150) toward Stormwatch, a front staged at (-185, -185).", "'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts)."]),
  CL('the-maelstrom', 'Down the Maelstrom', 10, { q: 'mq10_maelstrom' }, async (M, A) => {
    await MS.sailing(M, A, 140 + 38, -145, 140 + 38, -100, { secs: 0.3 });
    A.stick({ x: 0, y: 1 }); M.camFree();
  }, async (M, A) => { await M.secs(10); A.stick(null); }, ["Ten seconds down the Maelstrom: the Sandpiper goes over the rim in the rain, heels on the spinning wall of water and is carried round and down until the keep's roofs show below.", "The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.", "The second mini dungeon is a whirlpool 'which you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md)."]),
  CL('diving-bell', 'The diving bell to the Dry Deep', 10, { q: 'mq10_maelstrom', gear: ['divingBell'] }, async (M, A) => {
    await MS.sailing(M, A, 5, 45, 5, 5, { secs: 1, turn: 0.6, pitch: 0.1, zoom: 1.4 });
  }, async (M, A) => { await M.secs(0.5); A.g.traversal.dive(); await M.secs(9.5); }, ["The diving bell from the start: 'The bell seals shut. Down we go.' The Sandpiper, glass dome over it, sinks past a Crown Stone through turquoise and dark blue water, out of the ceiling into the Dry Deep between hanging lanterns, and down to the Throne of Tides.", "Open sea by the Crown Stones (5, 45), down to the Throne; main quest Into the Maelstrom.", "The bell drops your own boat straight down to the Dry Deep and brings it back up (dive() in src/game/traversal.ts)."]),
  CL('aboard-the-gull', 'A fight on the Grinning Gull', 7, { q: 'mq09_gull', step: 1 }, async (M, A) => {
    A.clear(); A.god(true); A.level(12);
    const G = A.g.setPieces.gull, h = G.helm;
    A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(1.5);
    M.cam({ yaw: G.yaw + Math.PI, pitch: -0.2, zoom: 1.3 });
  }, async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1.2); A.stick(null); await hits(M, A, 12, 16, 4); await M.secs(1); }, ["Weak: a fight on the Grinning Gull's quarterdeck under way: the deck crew, big red telegraphs, and Captain Scuttle's boss bar, but the Captain's own back fills the lens in most of the second half.", "The Gull's helm, wherever she sails; main quest The Grinning Gull.", "'Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts)."]),
  // ---------------------------------------------------------------- the tide and the day
  CL('the-tide-comes-in', 'The sea pours back in', 8, { q: 'mq04_wreck', tide: 0.468, each: (M, A) => { A.tide(Math.max(0.36, A._tide - 0.11 / 440)); } }, async (M, A) => {
    await MS.lens(M, A, [-104, 20, 96], [-158, 0, 58], { hero: [-112, 88], fov: 50 });
  }, async (M) => { await M.secs(8); }, ["The sea pours back over the Stepping Sands: bare sand round the Marigold's hull, then foam running in from both sides, and in a few seconds three small sandbars are all that is left of the way across. Stiltwick stands dry on its stilts behind.", "A lens over the Stepping Sands, looking out past the Marigold; the tide's own phase, run faster by the shooter.", "'As it climbs again the sea pours back in, fast' (ZONE-DESCRIPTION.md; tidePhase in src/world/env.ts)."]),
  CL('a-day-passes', 'A day in ten seconds', 10, { q: 'mq03_lighthouse', hour: 6, views: ['l'], each: (M, A) => { A._hour = (A._hour + 1 / 600) % 1; } }, async (M, A) => {
    await MS.lens(M, A, [-10, 34, 165], [-80, 6, 95], { hero: [-70, 108], fov: 50 });
  }, async (M) => { await M.secs(10); }, ["A whole day over Driftwood Isle in ten seconds: morning, noon, golden hour, a blue starry night and the next morning, the camp's and lighthouse's lights coming on.", "A lens at (-10, 34, 165); the day phase run by the shooter, about 90 times faster than in play.", "A long day and a short moonlit night (DAY_LENGTH in src/world/layout.ts; src/render/sky.ts)."]),
  // ---------------------------------------------------------------- getting around
  CL('zipline', 'Down the Twin Palms zipline', 8, { q: 'mq03_lighthouse' }, async (M, A) => {
    const yaw = MS.ang(-91, 81.5, -8, 128);
    A.clear(); A.place(-90.6, 79.9, yaw, null, 30); await M.frames(5);
    M.cam({ yaw: yaw + 0.7, pitch: -0.1, zoom: 1.2 });
  }, async (M, A) => { A.g.traversal.startZipline('zip_palms'); await M.secs(8); }, ["The ride down the Twin Palms zipline: Kit hangs from the cable by both hands over the Great Driftwood, the root lift and the lagoon, Emberpeak ahead all the way.", "From (-91, 81.5) to (-8, 128).", "Ziplines are one of the zone's ways around (ZIP_SPOTS in src/sim/quests/content/traversal.ts)."]),
  CL('ember-vents', 'Up Emberpeak by its vents', 8, { q: 'mq11_ember' }, async (M, A) => {
    const yaw = MS.ang(156.5, 21, 170.4, 23.4);
    A.clear(); A.place(152, 20.2, yaw, null, 30); await M.frames(5);
    M.cam({ yaw, pitch: 0.05, zoom: 1.5 });
  }, async (M, A) => {
    // into the first vent, up it, and over the ledge into the second one
    A.stick({ x: 0, y: 1 }); await M.until(() => A.g.player.pos.y > 14, 240); A.stick(null);
    await M.until(() => A.g.player.pos.y > 44, 400); A.stick({ x: 0, y: 1 }); await M.secs(6); A.stick(null);
  }, ["Up Emberpeak by its vents: Kit runs into the first vent by the red banner, is thrown up beside the lava seam to a ledge, crosses, and the second vent takes him higher.", "From the Emberpeak landing (150, 20) up vent_1 and vent_2; main quest The Mountain's Heart.", "The vents chain the climb to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts)."]),
  CL('skimmer', 'Skimmer down through the floor of the sea', 8, { q: 'mq07_below' }, async (M, A) => {
    // the floor of the open sea is 80 m down: start deep, at the nearest water where the ray may pass
    const W = A.g.world, deep = (x, z) => W.sea.floorAt(x, z) === -80 && W.terrain.lowerAt(x, z) < -100;
    const open = (x, z) => { for (let b = 0; b < 6.28; b += 0.5) if (!deep(x + Math.sin(b) * 16, z + Math.cos(b) * 16)) return false; return deep(x, z); };
    let p = [-30, -40]; for (let r = 4; r < 160 && !open(...p); r += 4) for (let b = 0; b < 6.28 && !open(...p); b += 0.4) p = [-30 + Math.sin(b) * r, -40 + Math.cos(b) * r];
    A.clear(); A.place(p[0], p[1], 0, -66); A.g.traversal.callManta(); await M.frames(20);
    M.cam({ yaw: Math.PI, pitch: -0.3, zoom: 1.4 });
  }, async (M, A) => { await M.secs(0.5); A.hold('down', true); await M.until(() => !A.g.traversal.manta.active, 300); A.hold('down', false); A.stick({ x: 0, y: 0.6 }); await M.secs(5); A.hold('down', false); A.stick(null); }, ["Skimmer dives at the floor of the open sea, spiralling down, and the floor lets Kit through: a flash of pale water, 'Discovered: The Throne of Tides', and he glides on under a ceiling of sea with the Dry Deep's lights far below.", "Open water in the middle of the sea, started 14 m above the floor; main quest The Floor of the Sea.", "The crossing between the two worlds, with no loading screen (through in src/game/traversal.ts)."]),
  CL('lanternroot-walk', 'A walk through Lanternroot', 8, { q: 'mq08_beacons' }, async (M, A) => {
    const yaw = MS.ang(-70, 118, -80, 92);
    A.clear(); A.place(-70, 118, yaw, null, MS.DEEP); await M.frames(5);
    M.cam({ yaw, pitch: -0.05, zoom: 1.1 }); A.stick({ x: 0, y: 1 });
  }, async (M, A) => { await M.secs(8); A.stick(null); }, ["A run through Lanternroot: the 'Discovered' banner, lanterns on long cords, mushroom houses, Elder Lumen by the great root, waterfalls from the ceiling of the sea and a rainbow over the terraces beyond.", "Lanternroot (-70, 118) toward the plaza, y -168.", "The Dry Deep is a world of its own with its own places and people (lanternroot() in src/render/sitesDeep.ts)."]),
  // ---------------------------------------------------------------- fights
  CL('sword-fight', 'A beach fight with the sword', 8, { q: 'mq03_lighthouse', tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['sandCrab', 3, 0.6, { level: 6 }], ['sandCrab', 4, -1.5, { level: 6 }], ['puddleJelly', 5, 1.8, { level: 6 }], ['biscuitGull', 5, 0, { up: 2 }]], { turn: 0.6 });
  }, async (M, A) => { await hits(M, A, 14, 16, 5); }, ["A beach fight: light hits and a whirl on crabs, a jelly and a gull in sunglasses, red shapes on the sand before each blow, damage numbers, and the title 'Crab Rangoon'd' for the first crab.", "The Stepping Sands at low water (-124, 78), the foes spawned by script at level 6. Level 4.", "Every swing and kill gives feedback: hit-stop, numbers, a title for a first kill (src/game/actions.ts; the titles in src/sim/quests/content/bounties.ts)."]),
  CL('breaking-wave', 'The breaking wave', 6, { q: 'mq06_skimmer', tide: 0.5 }, async (M, A) => {
    A.level(10);
    await MS.fight(M, A, ...SANDS, [['barnacleBruiser', 8, 0.5], ['bilgeDeckhand', 10, -1.5], ['lostSailor', 12, 1.5]], { turn: 0.9, zoom: 1.2 });
  }, async (M, A) => { await M.secs(0.7); await A.tap('skill', M); await M.secs(1.6); await hits(M, A, 6, 16); await M.secs(0.6); }, ["The Breaking Wave: a wall of white water leaves the sword and rolls down the sand, then light hits finish a deckhand and a Barnacle Bruiser, and the title 'Swabbed the Deck' comes up.", "The Stepping Sands at low water (-124, 78), the foes spawned by script. Level 10.", "The sword's second skill (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts)."]),
  CL('trident-storm', 'The trident\'s chain lightning', 7, { q: 'mq11_ember', gear: ['trident'], tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['cutthroat', 4, 0, { level: 20 }], ['powderMonkey', 6, -2.5, { level: 20 }], ['cutthroat', 7, 2.5, { level: 20 }], ['bilgeDeckhand', 9, 0, { level: 20 }]], { turn: 0.7, zoom: 1.2 });
  }, async (M, A) => { await hits(M, A, 6, 16); await A.tap('skill', M); await M.secs(1.2); await hits(M, A, 4, 16); await A.tap('skill', M); await M.secs(1); }, ["The Stormglass Trident against a pirate crew: thrusts that build charge, then Kit lifts it overhead and Stormcall hits, a powder monkey goes up in black smoke, and the fight goes on inside three red telegraphs.", "The Stepping Sands at low water (-124, 78), the foes spawned by script at level 20. Level 15.", "Hits build charge, the charged thrust chains lightning (docs/DESIGN.md; skillStrike in src/game/combat/fighter.ts)."]),
  CL('anchor-drop', 'Bosun\'s Anchor', 6, { q: 'mq06_skimmer', gear: ['anchor'], tide: 0.5 }, async (M, A) => {
    await MS.fight(M, A, ...SANDS, [['barnacleBruiser', 3.5, 0.8, { level: 13 }], ['bilgeDeckhand', 4, -1.6, { level: 13 }], ['lostSailor', 5, 1.6, { level: 13 }]], { turn: 0.9 });
  }, async (M, A) => { await hits(M, A, 4, 22); await A.tap('skill', M); await M.secs(1.2); await hits(M, A, 3, 22); }, ["Bosun's Anchor: heavy swings that knock a Barnacle Bruiser flat, then the Anchor Drop, a leap and a ground slam, and a last blow that breaks the crab open, under the title 'Swabbed the Deck'.", "The Stepping Sands at low water (-124, 78), the foes spawned by script at level 13. Level 8.", "Slow and heavy, it slams (docs/DESIGN.md; skillStrike in src/game/combat/fighter.ts)."]),
  CL('flintlock', 'The flintlock, both barrels', 5, { q: 'mq10_maelstrom', gear: ['flintlock', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 9, 0, { y: -9 }], ['tigerfin', 12, 2, { y: -8 }]], { y: -10, turn: 0 });
    A.g.actions.setAim(true); await M.secs(0.6);
  }, async (M, A) => { for (let i = 0; i < 8; i++) { await A.tap('fire', M); await M.frames(30); } }, ["The flintlock under water in first person: a shark swims right across the lens, takes two bolts, a Reef Eel comes in jaws first and is shot too, and the title 'Jawbreaker' comes up.", "The Coral Gardens (119, -10, 79); main quest Into the Maelstrom.", "Aiming drops into first person, and under water the flintlock fires its water barrel (docs/DESIGN.md; src/game/aim.ts)."]),
  CL('underwater-fight', 'A fight under water', 8, { q: 'mq11_ember', gear: ['trident', 'breather'] }, async (M, A) => {
    await MS.fight(M, A, 119, 79, 104, 92, [['reefEel', 3, 0, { y: -10, level: 18 }], ['tigerfin', 6, 2, { y: -9, level: 18 }], ['lanternJelly', 5, -2.5, { y: -9, level: 18 }]], { y: -10, turn: 0.6, pitch: 0, zoom: 1.2 });
  }, async (M, A) => { await hits(M, A, 6, 16); await A.tap('skill', M); await M.secs(1); await hits(M, A, 5, 16); await A.tap('skill', M); await M.secs(1); }, ["A fight under water with the trident: thrusts through an eel and a Lantern Jelly, a Stormcall, red telegraphs lying on the sand below, then a Tigerfin Shark lining up its charge.", "The Coral Gardens (119, -10, 79), the foes spawned by script at level 18. Level 15.", "Underwater combat is a headline feature (ZONE-DESCRIPTION.md, Features)."]),
  CL('pearl-warden', 'The Pearl Warden', 8, { q: 'mq12_palace', step: 1, gear: ['breather', 'trident'], each: (M, A) => MS.follow(M, A, 'pearlWarden', { pitch: 0, zoom: 1.5, turn: 0.25 }) }, async (M, A) => {
    A.level(18);
    const fy = A.ground(165, 165, -100) + 6;
    await MS.fight(M, A, 165, 155, 165, 165, [['pearlWarden', 10, 0, { y: fy }]], { y: fy, turn: 0.4, pitch: 0, zoom: 1.4, settle: 1 });
  }, async (M, A) => { A.stick({ x: 0, y: 1 }); await M.secs(1); A.stick(null); await hits(M, A, 12, 18, 4); }, ["The Pearl Warden in the Sunken Palace: Kit swims up to it, trident hits land and a Stormcall breaks over it, then it swims up on to the colonnade and winds up its next blow from there.", "The Sunken Palace (165, 155), under water; main quest The Drowned Court.", "The third mini dungeon's boss (Warden in src/sim/combat/bosses.ts)."]),
  CL('old-hunger', 'Old Hunger rises', 8, { q: 'mq13_crown', step: 3 }, async (M, A) => {
    A.level(20); A.clear(); A.god(true);
    A.place(0, 30, Math.PI, null, MS.DEEP);
    A.g.combat.startFinale(); await M.secs(3.2);
    // a lens low behind the hero that turns with him as he swims: his head, in the middle
    const p = A.g.player.pos, w3 = () => A.g.bossFx.wall; // where his body is drawn: his own place is behind the throne
    let yaw = MS.ang(p.x, p.z, w3().x, w3().z);
    const turn = () => { const w = MS.ang(p.x, p.z, w3().x, w3().z); yaw += Math.atan2(Math.sin(w - yaw), Math.cos(w - yaw)) * 0.05; return yaw; };
    M.cam({ pos: () => { turn(); return [p.x - Math.sin(yaw) * 5 - Math.cos(yaw) * 1.5, p.y + 1.1, p.z - Math.cos(yaw) * 5 + Math.sin(yaw) * 1.5]; }, at: () => [p.x + Math.sin(yaw) * 30, p.y + 13, p.z + Math.cos(yaw) * 30], fov: 78 });
  }, async (M) => { await M.secs(8); }, ["Old Hunger in the wall of water: jaws wide open, eyes lit and the lantern swinging on its stalk, he drifts behind the pillars and shuts his mouth, two of his arms standing at the arena's rim, Kit small in front.", "The Throne of Tides (0, 30), y -212; main quest The Light Left On, the finale started by script.", "The final boss at the end of the main quest (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts)."]),
  // ---------------------------------------------------------------- the story: the game's own cutscenes, with their subtitles (desktop)
  SCL('story-the-storm', 'The opening storm', 7, { q: 'mq01_ashore' }, STAGE.intro(0.4), ["The opening, seven seconds of it: a boy in a very small boat at night, 'Is that all you've got?', and the storm answers with a waterspout, '...Please let that be all you've got.', and a white flash.", "One of the game's own cutscenes, with its own lens and subtitles; the start of a new game.", "The story starts in the middle of it, before a word of explanation (sailIn in src/game/shots/story.ts)."]),
  SCL('story-the-sea-leaves', 'The sea has walked away', 7, { q: 'mq04_wreck', step: 1, tide: 0.5 }, STAGE.tide(0.6), ["The sea has walked away: Kit on wet sand where the water was, 'The whole sea just... left.', then the Marigold standing high and dry, 'Hello, Marigold.'", "One of the game's own cutscenes, with its own lens and subtitles; Low Tide at the Marigold, when the tide bell is answered.", "The tide opens the first dungeon, and the wreck is the ship Kit's sister sailed on (mq04.scene in src/story/script/main.txt)."]),
  SCL('story-the-broadside', 'The Grinning Gull opens fire', 8, { q: 'mq09_gull' }, STAGE.gull(0.6), ["The Grinning Gull bears down under black sails between the Crown Stones, Captain Scuttle shouting: 'A bathtub! They've sent a boy in a BATHTUB! Fire!', and the first gun goes off.", "One of the game's own cutscenes, with its own lens and subtitles; The Grinning Gull, when the ship first sees the Sandpiper.", "The pirate ship is met before it is fought (src/game/shots/story.ts)."]),
  SCL('story-somebody', 'Somebody is on the Throne', 9, { q: 'mq08_beacons' }, STAGE.somebody(4.6), ["Spoiler. The wall of water round the Throne lights up from inside, 'There's somebody in there.', and the lens goes through it to a girl on the seat, holding a crown up with both hands.", "One of the game's own cutscenes, with its own lens and subtitles; the end of Three Lanterns.", "The place the whole zone points at is somebody Kit knows (src/game/shots/story.ts)."]),
  CL('riser', 'Up a riser, back into the sea', 8, { q: 'mq08_beacons' }, async (M, A) => {
    A.clear(); A.place(-92, 23, 0, null, MS.DEEP); await M.frames(8);
    M.cam({ yaw: 0.6, pitch: 0.1, zoom: 1.4 });
  }, async (M) => { await M.secs(8); }, ["Up a riser: a column of bubbles lifts Kit off the terraces of the Dry Deep, past a root lift's line and the hanging undersides of the islands, up to the bright ceiling of the sea.", "The Glasswater side of Lanternroot (-92, 23), y -200 and up; main quest Three Lanterns.", "Risers are how a player gets back up into the sea without a boat (src/game/traversal.ts)."]),
];
