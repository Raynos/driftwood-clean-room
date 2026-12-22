// The report: one table that fits 80 columns, then what each failing line means in detail, then, in plain
// words, everything the run did not measure.
const num = (r) => (r.value === null || r.value === undefined ? '-' : typeof r.value === 'number' ? `${Number.isInteger(r.value) ? r.value : r.value.toFixed(1)}${r.unit ?? ''}` : String(r.value));
const wrap = (s, n) => { const out = ['']; for (const w of s.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length > n) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); } return out; };

export function markdown(d, base) {
  const L = [`# Polish run: ${d.commit}`, '', `${d.date}, ${d.wall} s${d.quick ? ', QUICK samples: do not gate on these' : ''}. Simulated time, so a busy Mac does`, 'not change the numbers.', ''];
  const rows = d.parts.flatMap((p) => p.rows.map((r) => ({ ...r, part: p.id })));
  const was = new Map((base?.parts ?? []).flatMap((p) => p.rows.map((r) => [p.id + r.name, num(r)])));
  const W = base ? [9, 27, 9, 9, 8] : [9, 36, 10, 8];
  const head = base ? ['Area', 'Check', `V2`, 'Now', 'Target'] : ['Area', 'Check', 'Measured', 'Target'];
  const line = (c, last) => '| ' + c.map((x, i) => String(x).padEnd(W[i])).join(' | ') + ` | ${last.padEnd(4)} |`;
  L.push(line(head, ''), '|' + [...W, 4].map((w) => '-'.repeat(w + 2)).join('|') + '|');
  for (const r of rows) {
    const mark = r.pass === null || r.pass === undefined ? 'n/a' : r.pass ? 'ok' : 'FAIL', name = wrap(r.name, W[1]);
    name.forEach((n, i) => L.push(line(i ? ['', n, ...(base ? ['', '', ''] : ['', ''])] : [r.area, n, ...(base ? [was.get(r.part + r.name) ?? '-', num(r), r.target] : [num(r), r.target])], i ? '' : mark)));
  }
  L.push('', '`n/a`: the run had nothing to count, or the number is only a hint.', '');
  const bullets = (t, xs) => { if (!xs.length) return; L.push(`## ${t}`, ''); for (const x of xs) { const w = wrap(x, 76); w.forEach((s, i) => L.push((i ? '  ' : '- ') + s)); } L.push(''); };
  bullets('Notes', d.parts.flatMap((p) => [...p.rows.filter((r) => r.note).map((r) => `${r.name}: ${r.note}`), ...(p.notes ?? [])]));
  bullets('Jobs that broke (their numbers are missing above)', d.parts.flatMap((p) => p.failed.map((f) => `${p.id}: ${f}`)));
  bullets('NOT measured', [...d.parts.flatMap((p) => p.unmeasured ?? []), ...d.skipped.map((s) => `${s.title}: the "${s.id}" part was not run${s.long ? ' (it needs --long)' : ''}.`), 'Frame rate on an iPhone, sound, and whether any of it is fun: only a person can.']);
  return L.join('\n');
}
