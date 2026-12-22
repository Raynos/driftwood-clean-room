// Everyone you can talk to. Positions are (x, z) snapped to the ground; yaw faces
// (atan2(dx, dz) toward the point they look at, +z = yaw 0).

import { block, blockIds } from '../../../story';
import { placed } from '../positions';
import type { At, NpcDef } from '../types';

const face = (at: At, tx: number, tz: number) => Math.atan2(tx - at[0], tz - at[1]);
const npc = (d: Omit<NpcDef, 'yaw'> & { faces: [number, number] }): NpcDef => {
  const { faces, ...rest } = d;
  return placed({ ...rest, yaw: face(d.at, faces[0], faces[1]) });
};

/** what they say when there is no quest to talk about: script/folk.txt */
const chatter = (id: string): Pick<NpcDef, 'idle' | 'night' | 'after'> => {
  const mine = blockIds().filter((b) => b.startsWith(`folk.${id}.`)).map((b) => ({ k: b.slice(id.length + 6), lines: block(b) }));
  return {
    idle: mine.filter((b) => /^day\d+$/.test(b.k)).map((b) => b.lines),
    night: mine.filter((b) => /^night\d+$/.test(b.k)).map((b) => b.lines),
    after: mine.filter((b) => b.k.startsWith('mq')).map((b) => ({ quest: b.k, lines: b.lines })),
  };
};

export const NPCS: NpcDef[] = [
  // ---- Castaway Camp (pad -70, 103) ---------------------------------------------
  npc({
    id: 'nana', name: 'Nana Koa', title: 'Camp Keeper', look: 'nana', at: [-71, 101, 'land'], faces: [-70, 110],
    visibleWhen: { notStep: ['mq05_lamp', 1] },
    shop: 'camp', shopLine: "Coconuts, snapper, bubbleweed. Cheapest in the archipelago, because I'm the only one here.",
    ...chatter('nana'),
  }),
  npc({
    id: 'pip', name: 'Pip', title: 'Bounty Clerk (Self-Appointed)', look: 'pip', at: [-66, 99, 'land'], faces: [-72, 104],
    bounties: true,
    ...chatter('pip'),
  }),
  npc({
    id: 'juno', name: 'Juno', title: 'Wandering Painter', look: 'villager_b', at: [-76, 108, 'land'], faces: [-60, 125],
    ...chatter('juno'),
  }),
  // home, once the sea holds by itself: on a log, on purpose
  npc({
    id: 'marin', name: 'Marin', title: 'Late for Supper', look: 'marin', at: [-73, 105.93, 'land'], faces: [-75.26, 102.63],
    visibleWhen: { flag: 'ending_seen' },
    ...chatter('marin'),
  }),

  // ---- Lighthouse Rock (pad -125, -140) ------------------------------------------
  npc({
    id: 'fitch', name: 'Keeper Fitch', title: 'Lighthouse Keeper', look: 'fitch', at: [-120, -136, 'land'], faces: [-125, -120],
    ...chatter('fitch'),
  }),

  // Nana climbs up to the lamp the night it is lit (mq05), and is not at the camp meanwhile
  npc({
    id: 'nana_rock', name: 'Nana Koa', title: 'Camp Keeper', look: 'nana', at: [-123.8, -135, 'land'], faces: [-126.4, -135.8],
    visibleWhen: { step: ['mq05_lamp', 1] },
    ...chatter('nana_rock'),
  }),
  // ... and goes down to the Strand ahead of him, with a kettle
  npc({
    id: 'nana_strand', name: 'Nana Koa', title: 'Camp Keeper', look: 'nana', at: [-149.5, -104.5, 'land'], faces: [-160, -100], wild: true,
    visibleWhen: { step: ['mq05_lamp', 2] },
    ...chatter('nana_rock'),
  }),

  // ---- Port Barnacle quay (pad 0, -196) --------------------------------------------
  npc({
    id: 'odessa', name: 'Harbourmaster Odessa', title: 'Harbourmaster', look: 'odessa', at: [-3, -192, 'land'], faces: [0, -170],
    shop: 'port_general', shopLine: "Supplies, charms, the usual. Prices are fixed. Fixed by me, this morning.",
    ...chatter('odessa'),
  }),
  npc({
    id: 'tully', name: 'Tully', title: 'Boatwright', look: 'tully', at: [7, -190, 'land'], faces: [5, -175],
    shop: 'port_boat', shopLine: "Sails, lanterns, a diving bell if you're brave. Every fitting tested. By someone. Eventually.",
    ...chatter('tully'),
  }),
  npc({
    id: 'marisol', name: 'Marisol', title: 'Fishmonger', look: 'villager_a', at: [-7, -198, 'land'], faces: [0, -186],
    ...chatter('marisol'),
  }),
  npc({
    id: 'rook', name: 'Rook', title: 'Dockhand', look: 'villager_c', at: [6, -200, 'land'], faces: [0, -190],
    ...chatter('rook'),
  }),
  npc({
    id: 'ines', name: 'Captain Ines', title: 'Between Ships', look: 'pirate_c', at: [-9, -190, 'land'], faces: [-5, -175],
    ...chatter('ines'),
  }),

  // ---- Port Barnacle upper town (pad 0, -224) ------------------------------------------
  npc({
    id: 'barnaby', name: 'Barnaby', title: 'Keeper of the Soggy Biscuit', look: 'pirate_a', at: [5, -226, 'land'], faces: [0, -214],
    ...chatter('barnaby'),
  }),
  npc({
    id: 'quill', name: 'Quill', title: 'Cartographer', look: 'villager_d', at: [-6, -221, 'land'], faces: [0, -210],
    ...chatter('quill'),
  }),
  npc({
    id: 'margo', name: 'Old Salt Margo', title: 'Retired Bell-Ringer', look: 'pirate_b', at: [2, -231, 'land'], faces: [0, -215],
    ...chatter('margo'),
  }),

  // ---- Port Barnacle: Tarpot Lane
  npc({
    id: 'dorrit', name: 'Dorrit Pike', title: 'Laundress', look: 'villager_e', at: [-25.0, -219.4, 'land'], faces: [-22.3, -221], wild: true,
    ...chatter('dorrit'),
  }),
  npc({
    id: 'caskie', name: 'Old Caskie', title: 'Tar Boiler', look: 'villager_c', at: [-30.8, -215.6, 'land'], faces: [-31.9, -216.2], wild: true,
    ...chatter('caskie'),
  }),
  npc({
    id: 'clover', name: 'Clover', title: 'Night Baker', look: 'villager_a', at: [-19.4, -221.4, 'land'], faces: [-19.6, -219.4], wild: true,
    ...chatter('clover'),
  }),

  // ---- Port Barnacle: the Careenage
  npc({
    id: 'hob', name: 'Hob Tanner', title: 'Hull Scraper', look: 'pirate_a', at: [-26.6, -194.8, 'land'], faces: [-25.6, -197], wild: true,
    ...chatter('hob'),
  }),
  npc({
    id: 'sela', name: 'Sela', title: 'Pot-Mender of the Keel', look: 'villager_b', at: [-32.2, -194.4, 'land'], faces: [-30.5, -193.6], wild: true,
    ...chatter('sela'),
  }),
  npc({
    id: 'minnow', name: 'Minnow', title: 'Crab Catcher', look: 'villager_f', at: [-28.8, -195.0, 'land'], faces: [-31, -186], wild: true,
    ...chatter('minnow'),
  }),

  // ---- Stiltwick (pad -224, -4) ---------------------------------------------------------
  npc({
    id: 'wren', name: 'Granny Wren', title: 'Elder of Stiltwick', look: 'wren', at: [-222, -2, 'land'], faces: [-210, 5],
    shop: 'stiltwick', shopLine: "Charms and snacks, dear. Mostly snacks. You look peaky. Eat something.",
    ...chatter('wren'),
  }),
  npc({
    id: 'teo', name: 'Teo', title: 'Young Diver', look: 'villager_f', at: [-229, -10, 'land'], faces: [-240, -20],
    ...chatter('teo'),
  }),
  npc({
    id: 'hollis', name: 'Hollis', title: 'Net-Mender', look: 'villager_e', at: [-219, -8, 'land'], faces: [-205, -20],
    ...chatter('hollis'),
  }),

  // ---- Stiltwick's ring, on its decks
  npc({
    id: 'osk', name: 'Osk Brine', title: 'Fishmonger', look: 'pirate_c', at: [-225.8, 25.35, 'tidal'], raised: 6.5, faces: [-225.8, 20], wild: true,
    ...chatter('osk'),
  }),
  npc({
    id: 'tansy', name: 'Tansy', title: 'Bridge Keeper', look: 'villager_d', at: [-237.8, -27.0, 'tidal'], raised: 6.5, faces: [-238.4, -24], wild: true,
    ...chatter('tansy'),
  }),
  npc({
    id: 'pell', name: 'Pell', title: 'Loft Hand', look: 'villager_c', at: [-219.4, -31.4, 'tidal'], raised: 6.5, faces: [-218.4, -33], wild: true,
    ...chatter('pell'),
  }),

  // ---- Hermit's Islet (no pad: Gus lives on his rock) -------------------------------------
  npc({
    id: 'gus', name: 'Gus', title: "Hermit (and Gerald)", look: 'gus', at: [-208, 198, 'land'], faces: [-195, 190], wild: true,
    ...chatter('gus'),
  }),

  // ---- Lanternroot, the Dry Deep (pad -80, 95 at -168) -------------------------------------
  // the Elder follows you to the wall of water round the Throne (mq08)
  npc({
    id: 'lumen_wall', name: 'Elder Lumen', title: 'Elder of the Glimmerfolk', look: 'lumen', at: [24, 20, 'deep'], faces: [0, 0], wild: true,
    visibleWhen: { step: ['mq08_beacons', 1] },
    ...chatter('lumen_wall'),
  }),
  npc({
    id: 'lumen', name: 'Elder Lumen', title: 'Elder of the Glimmerfolk', look: 'lumen', at: [-78, 92, 'deep'], faces: [-80, 105],
    ...chatter('lumen'),
  }),
  npc({
    id: 'mote', name: 'Mote', title: 'Trader', look: 'mote', at: [-86, 99, 'deep'], faces: [-80, 95],
    shop: 'lanternroot', shopLine: "Charms! Snacks! Charmed snacks! No refunds. Light-based currency only. Kidding! Sand dollars are fine.",
    ...chatter('mote'),
  }),
  npc({
    id: 'flicker', name: 'Flicker', title: 'Lamplighter', look: 'glimmer_a', at: [-72, 102, 'deep'], faces: [-80, 95],
    ...chatter('flicker'),
  }),
  npc({
    id: 'wick', name: 'Wick', title: 'Stormglass Collector', look: 'glimmer_b', at: [-90, 88, 'deep'], faces: [-80, 95],
    ...chatter('wick'),
  }),
  npc({
    id: 'dim', name: 'Dim', title: 'Glimmerkid', look: 'glimmer_c', at: [-70, 86, 'deep'], faces: [-78, 92],
    ...chatter('dim'),
  }),

  // ---- Emberroot Forge, the Dry Deep (pad 165, 22 at -204) -----------------------------------
  npc({
    id: 'brakka', name: 'Smith Brakka', title: 'Smith of Emberroot', look: 'brakka', at: [161, 25, 'deep'], faces: [165, 22],
    shop: 'forge', shopLine: "I forge one charm, and I forge it well. Ember coal. Leaves things smouldering. Like my temper.",
    ...chatter('brakka'),
  }),
];
