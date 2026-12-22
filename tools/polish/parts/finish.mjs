// The whole story from a fresh save to the ending card by the story bot, on real input, with no forged state.
export default {
  id: 'finish', title: 'A fresh save played to the ending card', long: true,
  async run(C) {
    const got = await C.each(['portrait', 'landscape', 'desktop'], async (form) => {
      const p = await C.page(form);
      try {
        await p.bot({ stuck: 900, skill: 0.6, wantDeath: true });
        let s = {}, mins = 0;
        for (; mins < 300; mins += 2) { await p.call('secs', 120); s = await p.eval('({step:__sr.step,stuck:__sr.stuck,ending:!!__sr.ending,deaths:__sr.deaths,level:__dw.game.progress.sheet.level})'); if (s.ending || s.stuck) break; }
        return { form, mins, ...s, errors: p.errors };
      } finally { await p.close(); }
    });
    const ok = got.filter(Boolean), done = ok.filter((r) => r.ending);
    return {
      rows: [{ area: 'Finish', name: 'fresh saves that reach the ending card', value: `${done.length} of 3`, target: '3 of 3', pass: done.length === 3 }],
      notes: ok.map((r) => `${r.form}: ${r.ending ? `the ending after ${r.mins} min of play` : `stopped after ${r.mins} min at level ${r.level}: ${r.stuck || r.step}`}, ${r.deaths} deaths`),
      unmeasured: ['Leaving and coming back half way through a story.'], detail: ok,
    };
  },
};
