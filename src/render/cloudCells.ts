// Written by tools/sky/bake-clouds.ts with public/tex/cumulus.png: each cloud's rectangle in the atlas. Do not edit.

import type { CloudCell } from './cloudField';

export const CLOUD_CELLS: CloudCell[] = [
  { kind: 'heap', u0: 0.01367, v0: 0, u1: 0.48535, v1: 0.27881, aspect: 1.69177 },
  { kind: 'heap', u0: 0.50146, v0: 0, u1: 0.99902, v1: 0.25146, aspect: 1.97864 },
  { kind: 'heap', u0: 0.03613, v0: 0.28125, u1: 0.46338, v1: 0.56006, aspect: 1.5324 },
  { kind: 'heap', u0: 0.50244, v0: 0.28125, u1: 0.99902, v1: 0.53613, aspect: 1.94828 },
  { kind: 'bank', u0: 0.00098, v0: 0.5625, u1: 0.74951, v1: 0.74805, aspect: 4.03421 },
  { kind: 'tower', u0: 0.75244, v0: 0.56445, u1: 0.99902, v1: 0.83691, aspect: 0.90502 },
  { kind: 'bank', u0: 0.04688, v0: 0.75, u1: 0.45264, v1: 0.87402, aspect: 3.27165 },
  { kind: 'puff', u0: 0.09424, v0: 0.875, u1: 0.40527, v1: 0.99902, aspect: 2.50787 },
  { kind: 'puff', u0: 0.51855, v0: 0.84375, u1: 0.73242, v1: 0.99854, aspect: 1.3817 },
  { kind: 'puff', u0: 0.78418, v0: 0.84375, u1: 0.96533, v1: 0.99854, aspect: 1.17035 },
];
