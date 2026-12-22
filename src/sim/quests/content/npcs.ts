// Everyone you can talk to. Positions are (x, z) snapped to the ground; yaw faces
// (atan2(dx, dz) toward the point they look at, +z = yaw 0).

import { placed } from '../positions';
import type { At, NpcDef } from '../types';

const face = (at: At, tx: number, tz: number) => Math.atan2(tx - at[0], tz - at[1]);
const npc = (d: Omit<NpcDef, 'yaw'> & { faces: [number, number] }): NpcDef => {
  const { faces, ...rest } = d;
  return placed({ ...rest, yaw: face(d.at, faces[0], faces[1]) });
};

export const NPCS: NpcDef[] = [
  // ---- Castaway Camp (pad -70, 103) ---------------------------------------------
  npc({
    id: 'nana', name: 'Nana Koa', title: 'Camp Keeper', look: 'nana', at: [-71, 101, 'land'], faces: [-70, 110],
    visibleWhen: { notStep: ['mq05_lamp', 1] },
    shop: 'camp', shopLine: "Coconuts, snapper, bubbleweed. Cheapest in the archipelago, because I'm the only one here.",
    idle: [
      ["Kettle's on. Kettle's always on. I don't know how to turn it off, honestly."],
      ["The tide goes out when the planet dips. My knees go out when it rains. Both very reliable."],
      ["If Pip tries to sell you a 'genuine pirate map', it's a napkin. I watched him draw it."],
      ["Sit by the fire a while. Nothing heals like a fire and somebody nagging you to eat."],
    ],
    night: [
      ["Lights on the beach at night? Don't follow them. They're not lanterns. Well. They're lanterns. Held by nobody."],
      ["Planet's bright tonight. Makes the sea look like milk. Spooky milk."],
    ],
  }),
  npc({
    id: 'pip', name: 'Pip', title: 'Bounty Clerk (Self-Appointed)', look: 'pip', at: [-66, 99, 'land'], faces: [-72, 104],
    bounties: true,
    idle: [
      ["Every monster you beat for the first time goes on my board. With a title! I make up the titles. I'm very good."],
      ["When I grow up I'm going to be a pirate. A nice one. I'll give back half."],
      ["Nana says I can't fight crabs till I'm ten. I'm nine and three quarters. That's basically ten."],
    ],
    night: [["I'm not scared of the ghosts. I'm just sitting very close to the fire on purpose."]],
  }),
  npc({
    id: 'juno', name: 'Juno', title: 'Wandering Painter', look: 'villager_b', at: [-76, 108, 'land'], faces: [-60, 125],
    idle: [
      ["Do you see that blue? There's no paint for that blue. I've tried mixing it. I got green. Then brown."],
      ["I came here for one painting. That was four years ago. The light keeps changing its mind."],
    ],
    night: [["The planet's rings at night! I'd paint them, but I can't see my brushes. I'll paint them tomorrow, from memory."]],
  }),

  // ---- Lighthouse Rock (pad -125, -140) ------------------------------------------
  npc({
    id: 'fitch', name: 'Keeper Fitch', title: 'Lighthouse Keeper', look: 'fitch', at: [-120, -136, 'land'], faces: [-125, -120],
    idle: [
      ["Hundred and twelve steps up that tower. I counted. Then I counted again. Hundred and thirteen. It's growing."],
      ["The sea likes a lighthouse. Gives it something to look at besides itself."],
    ],
    night: [["Hear that? Lanterns, down on the south beach. Cold ones. Don't go poking at them without a good reason."]],
  }),

  // Nana climbs up to the lamp the night it is lit (mq05), and is not at the camp meanwhile
  npc({
    id: 'nana_rock', name: 'Nana Koa', title: 'Camp Keeper', look: 'nana', at: [-120, -141, 'land'], faces: [-125, -135],
    visibleWhen: { step: ['mq05_lamp', 1] },
    idle: [["That lamp hasn't shone in a year. I'd forgotten how far it goes."]],
  }),

  // ---- Port Barnacle quay (pad 0, -196) --------------------------------------------
  npc({
    id: 'odessa', name: 'Harbourmaster Odessa', title: 'Harbourmaster', look: 'odessa', at: [-3, -192, 'land'], faces: [0, -170],
    shop: 'port_general', shopLine: "Supplies, charms, the usual. Prices are fixed. Fixed by me, this morning.",
    idle: [
      ["Port Barnacle is a free port. Free to enter. Free to leave. Mooring fees, however, are a different word entirely."],
      ["I can tell a ship's captain by the walk. You walk like someone who's been hit by a lot of crabs."],
      ["Pirates are welcome here, as long as they pay. Most don't. That's why they're pirates."],
    ],
  }),
  npc({
    id: 'tully', name: 'Tully', title: 'Boatwright', look: 'tully', at: [7, -190, 'land'], faces: [5, -175],
    shop: 'port_boat', shopLine: "Sails, lanterns, a diving bell if you're brave. Every fitting tested. By someone. Eventually.",
    idle: [
      ["Is that the Sandpiper? Nana built her? Ha! Good bones. Bad paint. I can fix one of those."],
      ["A boat's like a cat. It goes where it wants, and you pretend you're steering."],
    ],
  }),
  npc({
    id: 'marisol', name: 'Marisol', title: 'Fishmonger', look: 'villager_a', at: [-7, -198, 'land'], faces: [0, -186],
    idle: [
      ["Fresh fish! Fresh-ish fish! Fish that were fresh yesterday and are still very optimistic!"],
      ["I can smell a storm coming. I can also smell the fish. Mostly the fish."],
    ],
  }),
  npc({
    id: 'rook', name: 'Rook', title: 'Dockhand', look: 'villager_c', at: [6, -200, 'land'], faces: [0, -190],
    idle: [
      ["Lift the crate, put down the crate. Lift the crate. I dream about crates. They're always heavier in the dream."],
      ["Captain Scuttle's ship comes by sometimes. Doesn't stop. Just grins. The whole ship grins. It's the figurehead."],
    ],
  }),
  npc({
    id: 'ines', name: 'Captain Ines', title: 'Between Ships', look: 'pirate_c', at: [-9, -190, 'land'], faces: [-5, -175],
    idle: [
      ["Thirty years at sea. Retired now. I sit on the quay and judge everybody's knots."],
      ["Never trust calm water. It's only resting. Like me."],
    ],
  }),

  // ---- Port Barnacle upper town (pad 0, -224) ------------------------------------------
  npc({
    id: 'barnaby', name: 'Barnaby', title: 'Keeper of the Soggy Biscuit', look: 'pirate_a', at: [5, -226, 'land'], faces: [0, -214],
    idle: [
      ["Welcome to the Soggy Biscuit! Finest tavern in Port Barnacle. Only tavern in Port Barnacle. Same thing."],
      ["I was a pirate once. Lost a leg. Found it again. Long story. Different leg, actually."],
    ],
    night: [["The night crowd's in! Two fishermen, one gull, and a man who says he's a ghost. He pays, so who's to say."]],
  }),
  npc({
    id: 'quill', name: 'Quill', title: 'Cartographer', look: 'villager_d', at: [-6, -221, 'land'], faces: [0, -210],
    idle: [
      ["Every map I draw is wrong by morning. The sandbars move. The tide moves. I suspect the islands move."],
      ["Here be dragons, I wrote once. There weren't. It was a very big crab. I've kept it in for drama."],
    ],
  }),
  npc({
    id: 'margo', name: 'Old Salt Margo', title: 'Retired Bell-Ringer', look: 'pirate_b', at: [2, -231, 'land'], faces: [0, -215],
    idle: [
      ["I rang the bell at Last Light for forty years. My arms still swing at sunset. Can't stop them."],
      ["The sea's older than the islands. Older than the planet's rings, some say. I say: don't turn your back on it."],
    ],
  }),

  // ---- Stiltwick (pad -224, -4) ---------------------------------------------------------
  npc({
    id: 'wren', name: 'Granny Wren', title: 'Elder of Stiltwick', look: 'wren', at: [-222, -2, 'land'], faces: [-210, 5],
    shop: 'stiltwick', shopLine: "Charms and snacks, dear. Mostly snacks. You look peaky. Eat something.",
    idle: [
      ["We built Stiltwick on stilts because the sea comes up. Then we built more stilts. The sea's very persistent."],
      ["Have you eaten? You haven't. I can tell. Your face is hungry."],
      ["My first husband was a fisherman. My second was a fish, briefly. It was a strange year."],
    ],
  }),
  npc({
    id: 'teo', name: 'Teo', title: 'Young Diver', look: 'villager_f', at: [-229, -10, 'land'], faces: [-240, -20],
    idle: [
      ["I can hold my breath for a whole minute! Watch! ...Okay, you weren't watching. I'll do it again later."],
      ["Granny says the sea has a floor, and under the floor there's sky. I'm going to touch the sky. From underneath."],
    ],
  }),
  npc({
    id: 'hollis', name: 'Hollis', title: 'Net-Mender', look: 'villager_e', at: [-219, -8, 'land'], faces: [-205, -20],
    idle: [
      ["Ghost nets, cut loose, drifting about, catching things for nobody. Makes me sad. And busy."],
      ["A good net is mostly holes. Like a good story. Or my roof."],
    ],
  }),

  // ---- Hermit's Islet (no pad: Gus lives on his rock) -------------------------------------
  npc({
    id: 'gus', name: 'Gus', title: "Hermit (and Gerald)", look: 'gus', at: [-208, 198, 'land'], faces: [-195, 190], wild: true,
    idle: [
      ["Gerald says hello. Gerald is a crab. Gerald says a lot, if you know how to listen."],
      ["I came here for peace and quiet. The peace is good. The quiet keeps talking."],
    ],
    night: [["Gerald doesn't like the night. Too many stars. He thinks they're watching. They are, Gerald."]],
  }),

  // ---- Lanternroot, the Dry Deep (pad -80, 95 at -168) -------------------------------------
  // the Elder follows you to the wall of water round the Throne (mq08)
  npc({
    id: 'lumen_wall', name: 'Elder Lumen', title: 'Elder of the Glimmerfolk', look: 'lumen', at: [24, 20, 'deep'], faces: [0, 0], wild: true,
    visibleWhen: { step: ['mq08_beacons', 1] },
    idle: [["We bring her a bowl every evening. It is something to do."]],
  }),
  npc({
    id: 'lumen', name: 'Elder Lumen', title: 'Elder of the Glimmerfolk', look: 'lumen', at: [-78, 92, 'deep'], faces: [-80, 105],
    idle: [
      ["Look up. That's the sea, held up like a ceiling. We've lived under it so long we call the fish 'birds'."],
      ["A Glimmerfolk's light shows how they feel. Mine's a steady glow. Old. Content. A little sleepy."],
    ],
  }),
  npc({
    id: 'mote', name: 'Mote', title: 'Trader', look: 'mote', at: [-86, 99, 'deep'], faces: [-80, 95],
    shop: 'lanternroot', shopLine: "Charms! Snacks! Charmed snacks! No refunds. Light-based currency only. Kidding! Sand dollars are fine.",
    idle: [
      ["Things fall through the ceiling all the time. Boots. Barrels. You. I sell the boots."],
      ["My light goes pink when I'm haggling. Don't look at it. You'll get a better price if you don't look."],
    ],
  }),
  npc({
    id: 'flicker', name: 'Flicker', title: 'Lamplighter', look: 'glimmer_a', at: [-72, 102, 'deep'], faces: [-80, 95],
    idle: [
      ["Every lantern in Lanternroot, I lit. Every one. Some twice. One of them nine times. It knows what it did."],
      ["When a whale swims over, the whole ceiling goes dark for a moment. We all go quiet and wave."],
    ],
  }),
  npc({
    id: 'wick', name: 'Wick', title: 'Stormglass Collector', look: 'glimmer_b', at: [-90, 88, 'deep'], faces: [-80, 95],
    idle: [
      ["Stormglass is lightning that hit the sand and decided to stay. Very relatable."],
      ["I have four hundred and six pieces of stormglass. Four hundred and seven. One just fell off the shelf."],
    ],
  }),
  npc({
    id: 'dim', name: 'Dim', title: 'Glimmerkid', look: 'glimmer_c', at: [-70, 86, 'deep'], faces: [-78, 92],
    idle: [
      ["I'm going to be a lamplighter when I'm big. Or a whale. Whichever happens first."],
      ["Did you really fall through the sea? Was it wet? Was it cold? Can I try?"],
    ],
  }),

  // ---- Emberroot Forge, the Dry Deep (pad 165, 22 at -204) -----------------------------------
  npc({
    id: 'brakka', name: 'Smith Brakka', title: 'Smith of Emberroot', look: 'brakka', at: [161, 25, 'deep'], faces: [165, 22],
    shop: 'forge', shopLine: "I forge one charm, and I forge it well. Ember coal. Leaves things smouldering. Like my temper.",
    idle: [
      ["The mountain bleeds fire down here. I catch it in a bucket. Then I hit things with it."],
      ["Mind the anvil. It's hot. It's always hot. I've stopped telling it to calm down."],
    ],
  }),
];
