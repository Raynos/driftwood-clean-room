// Every named person, walked up to and talked to by the prompt, in every state the world can put them in.
const STATES = [
  ['a clear morning', {}], ['dusk, lamps being lit', { hour: 18.6, secs: 30 }], ['night', { hour: 23 }],
  ['a storm', { storm: 1 }], ['a storm, with something for you', { storm: 1, waiting: true }],
  ['a fight beside them', { fight: true, secs: 20 }],
  ['a fight in a storm, with something for you', { storm: 1, fight: true, waiting: true, secs: 20 }],
];

export default {
  id: 'people', title: 'Every person talkable, in every weather and state',
  async run(C) {
    const got = await C.each(STATES, async ([name, o]) => {
      const p = await C.page('landscape');
      try {
        const ids = await p.call('folk', o), out = [];
        for (const id of ids) out.push(await p.call('talkTo', id));
        return { name, out };
      } finally { await p.close(); }
    }, (s) => s[0]);
    const ok = got.filter(Boolean), all = ok.flatMap((s) => s.out.map((x) => ({ ...x, state: s.name })));
    const hidden = all.filter((x) => x.hidden), seen = all.filter((x) => !x.hidden), bad = seen.filter((x) => !x.ok);
    const away = [...new Set(hidden.map((x) => x.id))];
    return {
      rows: [{
        area: 'Quests', name: 'people who could not be talked to (person x state)', value: bad.length, target: '0',
        pass: ok.length === STATES.length && seen.length > 0 && !bad.length, note: `${seen.length} tries, ${STATES.length} states`,
      }],
      notes: bad.map((b) => `${b.id} in ${b.state}: stands at ${b.at.join(', ')} (${b.why}), ${b.up} m over the land, ${b.tries} approaches`),
      unmeasured: [
        'Talking to people during a set piece (the flood, the finale).',
        ...(away.length ? [`People not in the world at the start of the story, so never tried: ${away.join(', ')}.`] : []),
      ],
      detail: ok,
    };
  },
};
