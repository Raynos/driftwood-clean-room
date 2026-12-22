// Where the sea currents run (src/game/currents.ts). The `land` lane fills this. Points are in order of flow.
// tests/currents.test.ts checks every line here against the real sea and solids at low tide.
import type { CurrentDef } from '../game/currents';

export const CURRENT_LINES: CurrentDef[] = [];
