// A blow given and a blow taken, frame by frame: the freeze, the shove, the flinch; and whether feet slide.
// The strips in hits/ are the twelve frames after the blow lands, for eyes.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const FOES = ['sandCrab', 'pirateGrunt', 'coralGolem'];

export default {
  id: 'hits', title: 'Blows frame by frame, and feet on the ground',
  async run(C) {
    const dir = join(C.out, 'hits'); mkdirSync(dir, { recursive: true });
    const kinds = (await C.each([0], async () => { const p = await C.page('desktop'); try { return await p.eval("import('/__polish/roster.js').then((m)=>m.ROSTER.filter((r)=>r.habitat==='land').map((r)=>[r.id,r.archetype]))"); } finally { await p.close(); } }))[0] ?? [];
    // one of each body there is, not three crabs
    const one = [...new Map(kinds.map(([id, a]) => [a, id])).values()].slice(0, 4), foes = one.length ? one : FOES;
    const jobs = foes.flatMap((f) => [[f, 'hero'], [f, 'foe']]);
    const blows = await C.each(jobs, async ([foe, by]) => {
      const p = await C.page('desktop');
      try {
        const s = await p.call('stageBlow', foe, by);
        if (s.error) throw new Error(s.error);
        if (s.t >= 0) {
          const pics = [];
          for (let i = 0; i < 12; i++) { pics.push(await p.shot(join(dir, `${foe}-${by}-${String(i).padStart(2, '0')}.jpg`), 88, 'next')); }
          await p.call('resume'); await p.call('secs', 0.5);
          execFileSync('magick', ['montage', ...pics, '-gravity', 'center', '-crop', '640x480+0+60', '+repage', '-geometry', '480x360+2+2', '-tile', '4x3', join(dir, `strip-${by === 'hero' ? 'given-to' : 'taken-from'}-${foe}.jpg`)]);
          for (const f of pics) execFileSync('rm', [f]);
        }
        return { foe, by, ...(await p.call('blowResult', by)) };
      } finally { await p.close(); }
    }, (j) => j.join(' '));
    const feet = await C.each([0.45, 1], async (k) => { const p = await C.page('desktop'); try { return { k, ...(await p.call('feet', k)) }; } finally { await p.close(); } }, (k) => `feet at ${k}`);
    const B = blows.filter(Boolean), hit = B.filter((b) => b.hit), whole = B.length === jobs.length && hit.length === B.length;
    const given = hit.filter((b) => b.by === 'hero'), taken = hit.filter((b) => b.by === 'foe');
    const low = (xs, k) => (xs.length ? Math.min(...xs.map((x) => x[k])) : null), row = (name, xs, k, min, unit) => ({ area: 'Hits', name, value: low(xs, k), unit, target: `${min}${unit}`, pass: xs.length ? whole && low(xs, k) >= min : null });
    const F = feet.filter((f) => f && f.n), slide = F.length ? Math.max(...F.map((f) => f.mid)) : null;
    return {
      rows: [
        row('frames both bodies hold still on a blow', given, 'freeze', 2, ''), row('shove of the foe', given, 'recoil', 10, ' cm'), row('flinch of the foe', given, 'react', 8, ' cm'),
        row('shove of the hero', taken, 'recoil', 10, ' cm'), row('flinch of the hero', taken, 'react', 8, ' cm'),
        { area: 'Movement', name: 'slide of a planted foot', value: slide, unit: ' cm', target: '5 cm', pass: slide === null ? null : F.length === 2 && slide < 5, note: F.map((f) => `stick at ${f.k * 100}%: middle ${f.mid} cm, worst ${f.worst} cm over ${f.n} steps`).join('; ') },
      ],
      notes: [...hit.map((b) => `${b.by === 'hero' ? `given to ${b.foe}` : `taken from ${b.foe}`}: freeze ${b.freeze} frames, shove ${b.recoil} cm (${b.sim} of it in the fight), flinch ${b.react} cm at frame ${b.reactAt}`), ...B.filter((b) => !b.hit).map((b) => `no blow landed: ${b.foe}, by the ${b.by}`)],
      unmeasured: ['Whether a blow feels heavy: look at the strips in hits/.', 'The freeze, shove and flinch marks are the least that shows on screen, chosen by this tool; the plan names no numbers.'],
      detail: { blows: B, feet },
    };
  },
};
