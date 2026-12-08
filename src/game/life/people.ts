// The other sailors of the archipelago: who they are, what they carry, what they sail.
// Pure data. sailors.ts moves them about; director.ts gives them a voice; sailorView.ts a body.

export type SailorClass = 'Swashbuckler' | 'Harpooner' | 'Tidecaller' | 'Gunner' | 'Brawler' | 'Diver' | 'Corsair' | 'Lamplighter';

export interface SailorDef {
  id: string;
  name: string;
  cls: SailorClass;
  /** level at the start of a fresh game; they level slowly as the hours pass */
  level: number;
  /** weapon model key (render/models/weapons.ts) */
  weapon: 'cutlass' | 'harpoon' | 'trident' | 'pistol' | 'anchor' | 'spear' | 'staff';
  /** their own little boat */
  boat: string;
  /** sail cloth and its stripe */
  sail: number; stripe: number;
  /** body: colours for the humanoid rig (render/models/humanoid.ts HumanLook) */
  look: {
    skin: number; hair: number; shirt: number; pants: number; boots: number; trim: number;
    hairStyle?: 'tousled' | 'bun' | 'bald' | 'long' | 'mohawk' | 'tuft';
    hat?: 'none' | 'bandana' | 'tricorn' | 'straw' | 'hood' | 'captain';
    hatColor?: number; beard?: number; scarf?: number; coat?: number; skirt?: number; pack?: boolean; bulk?: number; eyepatch?: boolean;
  };
  /** scale of the rig (1 = the hero) */
  scale: number;
}

export const SAILORS: readonly SailorDef[] = [
  {
    id: 'marlo', name: 'Marlo Finch', cls: 'Swashbuckler', level: 3, weapon: 'cutlass', boat: 'the Little Dipper', sail: 0x5fd0c8, stripe: 0xfff4d6, scale: 0.98,
    look: { skin: 0xf2c49a, hair: 0xd9783a, shirt: 0xfff0d8, pants: 0x3a6a9a, boots: 0x6a4a34, trim: 0x5fd0c8, hairStyle: 'tousled', scarf: 0x5fd0c8 },
  },
  {
    id: 'kaia', name: 'Kaia Reef', cls: 'Harpooner', level: 5, weapon: 'harpoon', boat: "the Pelican's Promise", sail: 0xffd24a, stripe: 0xe8483a, scale: 0.96,
    look: { skin: 0xa86a44, hair: 0x1a1a22, shirt: 0xffd24a, pants: 0x2f6a6a, boots: 0x3a2a24, trim: 0xe8483a, hairStyle: 'long', hat: 'bandana', hatColor: 0xe8483a },
  },
  {
    id: 'wim', name: 'Wim Halyard', cls: 'Brawler', level: 2, weapon: 'anchor', boat: 'the Not Again', sail: 0xfff4e8, stripe: 0xd9483a, scale: 1.06,
    look: { skin: 0xe8b88a, hair: 0xf0d070, shirt: 0xd9483a, pants: 0x4a4a5a, boots: 0x2a2a2a, trim: 0xfff4e8, hairStyle: 'tuft', bulk: 1.25 },
  },
  {
    id: 'sunny', name: 'Sunny Pell', cls: 'Gunner', level: 8, weapon: 'pistol', boat: 'the Second Chance', sail: 0xff9a4a, stripe: 0xfff4d6, scale: 0.94,
    look: { skin: 0xd9a070, hair: 0xfff0c0, shirt: 0xff9a4a, pants: 0x5a4a3a, boots: 0x3a2a24, trim: 0xfff4d6, hairStyle: 'bun', hat: 'straw', hatColor: 0xe8d088 },
  },
  {
    id: 'nell', name: 'Nell Marrow', cls: 'Diver', level: 10, weapon: 'spear', boat: 'the Deep Breath', sail: 0x4a7ad8, stripe: 0x9fe8ff, scale: 0.97,
    look: { skin: 0xf2c49a, hair: 0x3a2a22, shirt: 0x4a7ad8, pants: 0x24344a, boots: 0x1a2438, trim: 0x9fe8ff, hairStyle: 'bun', pack: true },
  },
  {
    id: 'bram', name: 'Old Bram Tuck', cls: 'Tidecaller', level: 12, weapon: 'trident', boat: 'Barnacle Bess', sail: 0x9a7ac8, stripe: 0xffe07a, scale: 1.02,
    look: { skin: 0xc88a5a, hair: 0xe8e8f0, shirt: 0x6a4a9a, pants: 0x3a3a5a, boots: 0x2a2a34, trim: 0xffe07a, hairStyle: 'bald', beard: 0xe8e8f0, coat: 0x5a3a8a, bulk: 1.1 },
  },
  {
    id: 'pem', name: 'Pem Shoals', cls: 'Lamplighter', level: 4, weapon: 'staff', boat: 'the Kettle Drum', sail: 0x6ab84a, stripe: 0xfff4d6, scale: 0.9,
    look: { skin: 0xe8c0a0, hair: 0x6a3a2a, shirt: 0x6ab84a, pants: 0x6a5a3a, boots: 0x5a3a2a, trim: 0xffd88a, hairStyle: 'tousled', hat: 'hood', hatColor: 0x3a7a4a, skirt: 0x4a8a3a },
  },
  {
    id: 'dax', name: 'Dax Cormorant', cls: 'Corsair', level: 15, weapon: 'cutlass', boat: "the Gull's Regret", sail: 0x2a2a34, stripe: 0xe8483a, scale: 1.04,
    look: { skin: 0x9a6a4a, hair: 0x1a1a22, shirt: 0xf0e8d0, pants: 0x2a2a34, boots: 0x1a1a1a, trim: 0xe8483a, hairStyle: 'mohawk', hat: 'tricorn', hatColor: 0x2a2a34, coat: 0x8a1a2a, eyepatch: true },
  },
];

export const sailorById = (id: string): SailorDef | undefined => SAILORS.find((s) => s.id === id);
