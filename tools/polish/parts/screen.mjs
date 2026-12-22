// Every screen of the game in four windows: nothing overlaps, nothing is cut off, seven thumb buttons at most,
// nothing in the clear middle, targets big enough for a thumb. A picture of each is kept: look at them.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { FORMS } from '../lib/chrome.mjs';

const WORLD = ['rest', 'walk', 'fight', 'aim', 'sail', 'swim', 'boss', 'chat'];
const PAGES = ['talk:nana', 'talk:odessa', 'talk:lumen', 'panel:bag', 'panel:journal', 'panel:map', 'panel:shop', 'panel:board', 'panel:menu', 'stats', 'large:menu', 'large:bag', 'medium', 'dead', 'ending'];
const HUD = new Set(['medium']); // no screen of its own: only puts something back
const KINDS = [['overlap', 'things that overlap'], ['cut', 'things cut off'], ['covered', 'controls under something else'], ['middle', 'things in the clear middle (30-70% x 22-75%)'], ['small', 'thumb targets under 44 px'], ['tiny', 'words under 9.5 px']];

export default {
  id: 'screen', title: 'Every screen at four window sizes',
  async run(C) {
    const dir = join(C.out, 'screen'); mkdirSync(dir, { recursive: true });
    const got = await C.each(Object.keys(FORMS), async (form) => {
      const p = await C.page(form), out = [];
      try {
        const see = async (state, world) => { out.push({ form, state, ...(await p.call('check', world)) }); await p.shot(join(dir, `${form}-${state.replace(/\W+/g, '-')}.jpg`)); };
        await p.call('stock');
        for (const s of WORLD) { await p.call('stage', s); await see(s, true); }
        for (const s of PAGES) {
          const top = await p.call('stage', s);
          if (HUD.has(s)) continue;
          if (top === 'hud') { out.push({ form, state: s, fails: [], missing: true }); continue; }
          await see(s, false);
          const n = await p.call('tabs');
          for (let i = 1; i < n; i++) { await p.call('tab', i); await see(`${s} tab ${i + 1}`, false); }
        }
        return out;
      } finally { await p.close(); }
    });
    const all = got.filter(Boolean).flat(), whole = got.every(Boolean), missing = all.filter((x) => x.missing);
    const list = (k) => { // one line per thing, with where it shows
      const m = new Map();
      for (const s of all) for (const f of s.fails) if (f.kind === k) { const e = m.get(f.what) ?? m.set(f.what, new Set()).get(f.what); e.add(`${s.form} ${s.state}`); }
      return [...m].map(([what, w]) => `${what}: ${[...w].slice(0, 3).join(', ')}${w.size > 3 ? ` and ${w.size - 3} more` : ''}`);
    };
    const lists = Object.fromEntries(KINDS.map(([k]) => [k, list(k)])), most = Math.max(0, ...all.filter((s) => s.touch).map((s) => s.thumbs));
    return {
      rows: [
        { area: 'Screen', name: 'most thumb buttons at once', value: most, target: '7', pass: whole && most > 0 && most <= 7 },
        ...KINDS.map(([k, name]) => ({ area: 'Screen', name, value: lists[k].length, target: '0', pass: whole && !lists[k].length })),
      ],
      notes: [...missing.map((m) => `${m.form} ${m.state} never opened, so it was not checked`), ...KINDS.flatMap(([k]) => lists[k].slice(0, 14).map((x) => `${k}: ${x}`))],
      unmeasured: ['Marks drawn in the world and damage numbers over the HUD, and whether a screen looks good: the pictures in screen/ are for eyes.', 'iPhone safe areas (the notch): a headless window has none.', 'The title, the sail-in and the ending card.'],
      detail: all,
    };
  },
};
