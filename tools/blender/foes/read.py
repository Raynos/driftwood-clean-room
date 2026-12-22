"""read.py: python3 read.py <outdir> <creature ...>: can each wind-up be told by its outline alone? Black shapes from where the
player stands, no floor marks. For each attack: how far its held shape is from the guard's (1 less the overlap of the two),
how far from its nearest neighbour among the other attacks, and for what share of the wind-up the shape is plain (0.30 off guard)."""
import importlib
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import kit, preview                                        # noqa: E402,E401
from anim import puffed                                    # noqa: E402

out, names = sys.argv[1], sys.argv[2:]
def off(a, b): return 1 - (a & b).sum() / max(1, (a | b).sum())


for name in names:
    m = importlib.import_module(name); cl = importlib.import_module(name + '_clips'); f = m.build('phone'); V = dict(getattr(m, 'STRIP', dict(at=(0, -0.4, -0.3), span=7.0))); by = {c.name: c for c in cl.CLIPS}; cells, labels, held = [], [], {}
    def shot(c, t):
        k = min(c.N - 1, round(t * 30)); im = [preview.draw(f.b, f.sk, None, Q=c.Q[k], P=c.P[k], yaw=y, pitch=10, W=200, H=200, black=True, ss=1, **puffed(V, f.sk, c.Q[k])) for y in (-20, 35)]; return im, [i.max(2) < 40 for i in im]
    g = by.get('guard') or by['idle']; g.bake(f.sk, cl.rig, cl.SPR); gi, gm = shot(g, 0)
    for n, c in by.items():
        if not n.startswith('atk_'): continue
        c.bake(f.sk, cl.rig, cl.SPR); w = c.marks[0]; row = []; cells.append(gi[0]); labels.append(name + ' guard')
        for u in np.linspace(0.1, 1, 10): i, k = shot(c, w * u); row.append(max(off(a, b) for a, b in zip(k, gm))); cells += [i[0]] if round(u * 10) in (3, 5, 7, 9, 10) else []; labels += [f'{n[4:]} {u:.0%} {row[-1]:.2f}'] if round(u * 10) in (3, 5, 7, 9, 10) else []
        held[n] = (k, row)
    for n, (k, row) in held.items():
        o = [(max(off(a, b) for a, b in zip(k, q)), z) for z, (q, _) in held.items() if z != n]; near = min(o) if o else (1, '-'); print(f'{name:12} {n[4:]:12} off guard {row[-1]:.2f}  nearest {near[0]:.2f} {near[1][4:]:12} plain for {np.mean(np.array(row) > 0.30):.0%}', '' if row[-1] > 0.35 and near[0] > 0.35 and np.mean(np.array(row) > 0.30) >= 0.6 else '  <-- weak')
    preview.sheet(cells, 6, f'{out}/{name}-read.jpg', labels)
