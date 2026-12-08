// Written by tools/sky/bake-clouds.ts with public/tex/cumulus.png: each cloud's rectangle in the atlas. Do not edit.

import type { CloudCell } from './cloudField';

export const CLOUD_CELLS: CloudCell[] = [
  { kind: 'heap', u0: 0.01074, v0: 0, u1: 0.48975, v1: 0.27881, aspect: 1.71804 },
  { kind: 'heap', u0: 0.50146, v0: 0, u1: 0.99902, v1: 0.24512, aspect: 2.02988 },
  { kind: 'heap', u0: 0.04541, v0: 0.28125, u1: 0.45361, v1: 0.56006, aspect: 1.4641 },
  { kind: 'heap', u0: 0.50146, v0: 0.28125, u1: 0.99902, v1: 0.50879, aspect: 2.1867 },
  { kind: 'bank', u0: 0.00098, v0: 0.5625, u1: 0.74951, v1: 0.74658, aspect: 4.06631 },
  { kind: 'tower', u0: 0.75146, v0: 0.5625, u1: 0.99902, v1: 0.83691, aspect: 0.90214 },
  { kind: 'bank', u0: 0.04248, v0: 0.75, u1: 0.45801, v1: 0.87402, aspect: 3.35039 },
  { kind: 'puff', u0: 0.10547, v0: 0.875, u1: 0.39502, v1: 0.99902, aspect: 2.33465 },
  { kind: 'puff', u0: 0.52344, v0: 0.84375, u1: 0.72656, v1: 0.99854, aspect: 1.3123 },
  { kind: 'puff', u0: 0.78516, v0: 0.84375, u1: 0.96436, v1: 0.99854, aspect: 1.15773 },
];
