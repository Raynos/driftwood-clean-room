// Camera, fights and fairness, counted while the story bot (tools/bots/story.js: real touch, key and mouse
// events) plays from eight points of the story, in all three layouts. 8 legs of 2 minutes: 16 minutes.
const LEGS = [
  // (a quest, the foe whose step it starts at or null for the quest's first step, the layout)
  ['mq01_ashore', 'sandCrab', 'portrait'], ['mq02_boat', null, 'landscape'], ['mq03_lighthouse', 'bilgeDeckhand', 'desktop'], ['mq04_wreck', 'rustjaw', 'portrait'],
  ['mq06_skimmer', null, 'landscape'], ['mq09_gull', 'captainScuttle', 'portrait'], ['mq10_maelstrom', 'admiralMaw', 'desktop'], ['mq11_ember', 'emberTyrant', 'landscape'],
];
export default {
  id: 'play', title: 'Camera, fights and fairness in 16 minutes of play', areas: ['Camera', 'Fights', 'Fairness'],
  async run(C) {
    const secs = C.quick ? 40 : 120;
    const legs = await C.each(LEGS, async ([q, foe, form]) => {
      const p = await C.page(form);
      try {
        await p.call('story', q, foe ? await p.call('bossStep', q, foe) : 0);
        // the hero stands where the quest says a fallen hero gets up
        await p.eval(`(async()=>{const s=__dw.game.quests.respawnPoint();MEDIA_ADAPTER.place(s.x,s.z,s.yaw,s.y);await PK.run(60);PK.watch();})()`);
        await p.bot({});
        await p.call('secs', secs);
        return { q, form, ...(await p.call('result')), errors: p.errors };
      } finally { await p.close(); }
    }, (l) => `${l[0]} ${l[2]}`);
    const ok = legs.filter(Boolean), sum = (k) => ok.reduce((n, l) => n + l[k], 0), mins = sum('play') / 3600;
    const pct = (a, b) => (b ? (100 * a) / b : null);
    const both = pct(sum('both'), sum('fight'));
    return {
      rows: [
        { area: 'Camera', name: 'frames with the lens inside a solid', value: sum('inside'), target: '0', pass: ok.length === LEGS.length && sum('inside') === 0, note: `${mins.toFixed(1)} min played` },
        { area: 'Camera', name: 'frames with a surface nearer than the near plane (0.3 m)', value: sum('near'), target: '0', pass: sum('near') === 0 },
        { area: 'Fights', name: 'hero and attacker both in sight', value: both, unit: '%', target: '95%', pass: both === null ? null : both >= 95, note: `${(sum('fight') / 20).toFixed(0)} s of attacks` },
        { area: 'Fairness', name: 'time with more attackers than allowed', value: pct(sum('over'), sum('swing')), unit: '%', target: '0%', pass: sum('swing') ? sum('over') === 0 : null, note: `most at once: ${Math.max(...ok.map((l) => l.most))}` },
        { area: 'Fairness', name: 'hits with no warning before them', value: sum('unwarned'), target: '0', pass: sum('hits') ? sum('unwarned') === 0 : null, note: `${sum('hits')} hits taken, ${sum('burns')} of them by fire standing on the ground` },
        { area: 'Fairness', name: 'hits while the camera was in a shot', value: sum('shotHits'), target: '0', pass: sum('hits') ? sum('shotHits') === 0 : null },
        { area: 'Movement', name: 'stops over 0.5 s with the thumb pushing (bot play)', value: sum('stops'), target: '0', pass: sum('stops') === 0, note: `${(sum('walked') / 1000).toFixed(1)} km` },
        { area: 'Stability', name: 'console errors and crashes', value: ok.reduce((n, l) => n + l.errors.length, 0) + (LEGS.length - ok.length), target: '0', pass: ok.length === LEGS.length && ok.every((l) => !l.errors.length) },
      ],
      unmeasured: ['The lens inside a trunk or post under 0.6 m round: the game dissolves those.', 'Camera inside scenery that has no collider (palm leaves, tents, awnings).', 'Fight frames hidden behind such scenery, or behind the HUD.'],
      detail: ok,
    };
  },
};
