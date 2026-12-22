// Every step of every quest: a player who does exactly what the tracker's arrow says, from where the step
// before ended, must reach the marker. Foes are off and the hero cannot die, so this is about the way only.
export default {
  id: 'routes', title: 'Every quest marker reached by following the tracker',
  async run(C) {
    const [quests] = await C.each([0], async () => {
      const p = await C.page('landscape');
      try { return await p.call('quests'); } finally { await p.close(); }
    }, () => 'the list of quests');
    if (!quests) throw new Error('could not read the list of quests');
    const every = quests.flatMap(([id, n]) => Array.from({ length: n }, (_, i) => [id, i]));
    const list = C.quick ? every.filter((_, i) => i % 9 === 0) : every;
    // chunks keep to story order, since a page's main quest only goes forward
    const per = C.quick ? Math.ceil(list.length / 4) : 7, chunks = [];
    for (let i = 0; i < list.length; i += per) chunks.push(list.slice(i, i + per));
    const got = await C.each(chunks, async (chunk) => {
      const p = await C.page('landscape'), out = [];
      try { for (const [id, i] of chunk) out.push(await p.call('stepRoute', id, i)); return out; } finally { await p.close(); }
    }, (c) => `steps from ${c[0].join(' ')}`);
    const all = got.filter(Boolean).flat(), none = all.filter((r) => r.noMarker), bad = all.filter((r) => !r.reached && !r.noMarker);
    const stops = all.reduce((n, r) => n + r.stops, 0), whole = all.length === list.length;
    const said = (r) => `gave up after ${r.secs} s at ${r.end.join(', ')} (${r.mode}), ${r.left} m off, ${r.dy} m up; last told: ${r.legs.at(-1)}`;
    return {
      rows: [
        { area: 'Quests', name: 'quest steps whose marker was not reached', value: bad.length, target: '0', pass: whole && !bad.length, note: `${all.length} steps of ${quests.length} quests` },
        { area: 'Quests', name: 'quest steps with no marker at all', value: none.length, target: '0', pass: whole && !none.length },
        { area: 'Movement', name: 'stops over 0.5 s on the way there', value: stops, target: '0', pass: whole && stops === 0, note: `${(all.reduce((n, r) => n + r.secs, 0) / 60).toFixed(0)} min of following` },
      ],
      notes: [...bad.map((r) => `${r.id} step ${r.step + 1} "${r.text}": ${said(r)}`), ...none.map((r) => `${r.id} step ${r.step + 1} "${r.text}": no marker`)],
      unmeasured: ['The walk to a marker with foes awake (the play part has foes, on a few legs of the story).', 'Whether a step can be finished once its marker is reached.'],
      detail: all,
    };
  },
};
