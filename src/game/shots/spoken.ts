// The script's words as a scene's subtitles.
import { block, type BlockId, WHO } from '../../story';
import type { SubDef } from './data';

/** A block's lines, each on screen from its time to the next one's (the last to `end`). `from`: its first line, 1 up. */
export function spoken(id: BlockId, at: readonly number[], end: number, from = 1): SubDef[] {
  const all = block(id);
  return at.map((t, i) => {
    const l = all[from - 1 + i];
    return { t, end: at[i + 1] ?? end, text: l.say, who: WHO[l.who]?.name, line: l.id };
  });
}
