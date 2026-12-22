// Every story boss, fought by a fair player: the story bot, on real input, at the level and with the gear the story
// gives by then. It reads warnings and dodges six times in ten. Won within three tries, in two to four minutes?
const MAIN = [['mq04_wreck', 'rustjaw'], ['mq09_gull', 'captainScuttle'], ['mq10_maelstrom', 'admiralMaw'], ['mq11_ember', 'emberTyrant'], ['mq12_palace', 'pearlWarden'], ['mq13_crown', 'oldHunger']];
const FAR = new Set(['emberTyrant', 'pearlWarden']);

export default {
  id: 'bosses', title: 'Story bosses against a fair player', long: true,
  async run(C) {
    const got = await C.each(MAIN, async ([q, id]) => {
      const p = await C.page('desktop');
      try {
        const at = await p.call('bossStep', q, id);
        await p.call('story', q, id === 'captainScuttle' ? Math.max(0, at - 1) : at); // (she must be boarded first)
        if (id === 'rustjaw') await p.eval('MEDIA_ADAPTER.tide(0.5);1');
        // the fight is what is measured, not the trip there (the routes part follows markers): where a trip has
        // stopped the bot before, it starts at the lair's edge
        await p.eval(FAR.has(id) ? 'PK.atLair()' : "(async()=>{const s=__dw.game.quests.respawnPoint();MEDIA_ADAPTER.place(s.x,s.z,s.yaw,s.y);await PK.run(60);})()");
        await p.call('watchFoe', id);
        await p.bot({ skill: 0.6 });
        const runs = () => p.eval(`__sr.bossRuns.filter((r)=>r.id===${JSON.stringify(id)}).map(({id,secs,won,tele,dodges,hpLeft})=>({id,secs,won,tele,dodges,hpLeft})).concat(__sr.bossRuns.some((r)=>r.id===${JSON.stringify(id)})?[]:PK.foeRuns)`);
        let r = [], t = 0;
        for (; t < (C.quick ? 300 : 900); t += 20) { await p.call('secs', 20); r = await runs(); if (r.some((x) => x.won) || r.filter((x) => x.won === false).length >= 3) break; }
        return { id, runs: r, secs: t, level: await p.eval('__dw.game.progress.sheet.level'), log: await p.eval('__sr.log.filter((l)=>/boss|DIED|QUEST|ERR/.test(l)).slice(-14)') };
      } finally { await p.close(); }
    }, (b) => b[1]);
    const B = got.filter(Boolean), met = B.filter((b) => b.runs.length), won = met.filter((b) => b.runs.some((r) => r.won)), wins = won.map((b) => ({ id: b.id, ...b.runs.find((r) => r.won) })), odd = wins.filter((w) => w.secs < 120 || w.secs > 240);
    return {
      rows: [
        { area: 'Bosses', name: 'story bosses won within 3 tries', value: `${won.length} of ${met.length}`, target: 'all', pass: B.length === MAIN.length && met.length === MAIN.length ? won.length === met.length : won.length < met.length ? false : null },
        { area: 'Bosses', name: 'wins outside 2 to 4 minutes', value: wins.length ? odd.length : null, target: '0', pass: wins.length ? !odd.length : null },
      ],
      notes: B.map((b) => `${b.id} at level ${b.level}: ${b.runs.length ? b.runs.map((r) => (r.won === undefined ? 'unfinished' : `${r.won ? 'won' : 'lost'} in ${r.secs} s`)).join(', ') : `never met in ${b.secs} s; last: ${b.log.at(-1)}`}`),
      unmeasured: [...B.filter((b) => !b.runs.length).map((b) => `${b.id}: the bot never got the fight started.`), 'Side bosses (Old Pincer, Greatmaw, Mother of Lures, Gale-Rider).', 'A bot is one kind of player: three tries is a small sample, so a fail means "look", not "proved unfair".'],
      detail: B,
    };
  },
};
