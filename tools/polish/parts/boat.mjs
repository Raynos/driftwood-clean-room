// The Sandpiper run hard at every coast, eight sides of every island, at the lowest tide, then sailed off again.
export default {
  id: 'boat', title: 'The boat gets free of every coast at low tide',
  async run(C) {
    const [all] = await C.each([0], async () => { const p = await C.page('landscape'); try { return await p.call('coast'); } finally { await p.close(); } }, () => 'the coast');
    if (!all) throw new Error('could not read the coast');
    const list = C.quick ? all.filter((_, i) => i % 5 === 0) : all, sets = [[], [], []];
    list.forEach((c, i) => sets[i % 3].push(c));
    const got = (await C.each(sets, async (set) => {
      const p = await C.page('landscape'), out = [];
      try { for (const c of set) out.push(await p.call('ground', c)); return out; } finally { await p.close(); }
    }, (s) => `${s.length} coasts from ${s[0]?.id}`)).filter(Boolean).flat();
    const tried = got.filter((c) => !c.skip), bad = tried.filter((c) => c.free < 0 || c.free > 2), worst = Math.max(...tried.map((c) => (c.free < 0 ? 12 : c.free)));
    const whole = got.length === list.length && tried.length > 0;
    return {
      rows: [
        { area: 'Boat', name: 'coasts that hold her over 2 s', value: bad.length, target: '0', pass: whole && !bad.length, note: `${tried.length} coasts of ${new Set(tried.map((c) => c.id)).size} islands` },
        { area: 'Boat', name: 'longest time stuck, s', value: tried.length ? (worst >= 12 ? 'over 12' : worst) : null, target: '2', pass: whole && worst <= 2 },
      ],
      notes: bad.map((c) => `held at ${c.at.join(', ')} (${c.id}) ${c.free < 0 ? 'for more than 12 s' : `for ${c.free} s`}`),
      unmeasured: ['Rocks and wrecks out at sea, away from an island\'s shore.', `Coasts with no open water 14 m out: ${got.length - tried.length} left out.`],
      detail: got,
    };
  },
};
