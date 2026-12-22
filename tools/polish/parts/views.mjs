// Ten spots a place, four headings each, the same spots every run, drawn and laid out on one sheet a place.
// "Bare" is a taste question, so nothing here passes: the sheets are for eyes, the emptiest frames named first.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

export default {
  id: 'views', title: 'Ten random spots a place, four headings each',
  async run(C) {
    const dir = join(C.out, 'views'); mkdirSync(dir, { recursive: true });
    const [places] = await C.each([0], async () => { const p = await C.page('desktop'); try { return await p.eval("__dw.defs.places.filter((p)=>p.layer!=='sea').map((p)=>p.id)"); } finally { await p.close(); } });
    if (!places) throw new Error('could not read the places');
    const N = C.quick ? 3 : 10, form = { w: 640, h: 400, touch: false, tier: 'desktop', name: 'view' };
    const got = await C.each(places, async (id) => {
      const p = await C.page(form), out = [];
      try {
        await p.call('hud', false);
        const spots = await p.call('spots', id, N);
        for (const [i, s] of spots.entries()) for (let h = 0; h < 4; h++) {
          await p.call('lookFrom', s, (h * Math.PI) / 2, h === 0);
          const f = join(dir, `${id}-${i}-${h}.jpg`); await p.shot(f, 80);
          out.push({ id, spot: i, h, at: s.map(Math.round), f, kb: statSync(f).size / 1024 });
        }
        if (out.length) { execFileSync('magick', ['montage', ...out.map((o) => o.f), '-geometry', '400x250+2+2', '-tile', '4x', join(dir, `sheet-${id}.jpg`)]); for (const o of out) rmSync(o.f); }
        return { id, spots: spots.length, out };
      } finally { await p.close(); }
    });
    const ok = got.filter(Boolean), all = ok.flatMap((g) => g.out).sort((a, b) => a.kb - b.kb), short = ok.filter((g) => g.spots < N);
    return {
      rows: [{ area: 'Every view', name: 'frames kept for eyes', value: all.length, target: 'none bare', pass: null, note: `sheets in views/, ${ok.length} places` }],
      notes: [`emptiest frames by picture detail (a hint): ${all.slice(0, 8).map((o) => `${o.id} at ${o.at.join(',')} facing ${o.h * 90}`).join('; ')}`, ...short.map((g) => `${g.id}: only ${g.spots} spots to stand on`)],
      unmeasured: ['Whether any view is bare: someone must look at the sheets.', 'Hands, faces, weapons and bosses at 1 m (the plan\'s close-ups): no part does this yet.'],
      detail: all.map(({ f, ...o }) => ({ ...o, kb: Math.round(o.kb) })),
    };
  },
};
