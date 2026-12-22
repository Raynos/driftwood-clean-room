"""strips.py: python3 strips.py <creature> <outdir> [clip ...] [--n 8] [--yaw -35,90] [--hurt 1]: clips as strips, no browser. Needs <outdir>/../look atlas (look.py --paint)."""
import importlib
import sys
import time

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import kit, preview                                        # noqa: E402,E401
from anim import puffed                                    # noqa: E402

a = sys.argv[1:]
def opt(n, d):
    if '--' + n in a: i = a.index('--' + n); v = a[i + 1]; del a[i:i + 2]; return v
    return d
n, yaws, hurt, px = int(opt('n', 8)), [float(y) for y in opt('yaw', '-35').split(',')], float(opt('hurt', 0)), int(opt('px', 230)); lod = opt('lod', 'phone'); name, out = a[:2]; want = a[2:]
from PIL import Image                                      # noqa: E402
m = importlib.import_module(name); cl = importlib.import_module(name + '_clips'); f = m.build(lod); tex = np.asarray(Image.open(f'{kit.CACHE}/{name}-{lod}.webp')); V = dict(getattr(m, 'STRIP', dict(at=(0, -0.4, -0.3), span=7.0))); by = {c.name: c for c in cl.CLIPS}; t0 = time.time(); cells, labels = [], []
g = by.get('guard') or by.get('idle'); gq = g.bake(f.sk, cl.rig, cl.SPR)
for w in want or by:
    c = by[w].bake(f.sk, cl.rig, cl.SPR)
    for y in yaws:
        for i in range(n):
            k = round(i * c.N / n) % c.N if c.loop else round(i * (c.N - 1) / (n - 1)); Q, P = c.Q[k], c.P[k]
            if c.add: Q = np.array([preview.qmul(gq.Q[0, b], Q[b]) for b in range(len(Q))]); P = gq.P[0] + P
            cells.append(preview.draw(f.b, f.sk, tex, Q=Q, P=P, yaw=y, pitch=6, W=px, H=px, hurt=hurt, ss=2, **puffed(V, f.sk, Q))); t = k / 30 if not c.loop else k * c.dur / c.N; mk = '' if not c.marks else ' wind' if t < c.marks[0] - 0.01 else ' HIT' if t <= c.marks[1] + 0.01 else ' rec'; labels.append(f'{w} {t:.2f}{mk}')
preview.sheet(cells, n, f'{out}/{name}-{"-".join(want[:2]) if want else "all"}.jpg', labels); print(f'{time.time() - t0:.1f} s')
