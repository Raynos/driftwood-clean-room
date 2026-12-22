"""look.py: python3 tools/blender/foes/look.py <creature> <out.jpg> [--paint] [--lod phone]: a turnaround of the sculpt."""
import importlib
import sys
import time

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import kit, preview                                             # noqa: E402

a = sys.argv[1:]; t0 = time.time(); m = importlib.import_module(a[0]); lod = 'phone' if '--phone' in a else 'desktop'; f = m.build(lod); print(len(f.b.idx), 'triangles', f'{time.time() - t0:.1f} s'); tex = None
if '--paint' in a: tex = m.paint(f, f.ao(0.5) if '--ao' in a else None, 1536 if lod == 'phone' else 2048).save(f'{kit.CACHE}/{a[0]}-{lod}.webp'); print(f'painted {time.time() - t0:.1f} s')
v = getattr(m, 'VIEW', dict(at=(0, -0.3, -0.4), span=5.4)); r = np.random.default_rng(3).random((len(f.b.parts), 3)) * 0.5 + 0.4
kw = dict(W=520, H=520, flat=r, **v); cells = [preview.draw(f.b, f.sk, tex, yaw=y, pitch=p, **kw) for y, p in ((-35, 6), (0, 4), (90, 4), (180, 10), (145, 8))]; cells.append(preview.draw(f.b, f.sk, tex, yaw=-35, pitch=6, black=True, **kw)); preview.sheet(cells, 3, a[1])
