"""plain.py: the plain figure and the clips to GLB, without Blender (python3 tools/blender/chars/plain.py <outdir>)."""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clips_hero, glbchar, mannequin                      # noqa: E402
from pose import Solver                                    # noqa: E402
from rig import Skeleton                                   # noqa: E402

out = sys.argv[1]; os.makedirs(out, exist_ok=True); t0 = time.time()
sk = Skeleton(); sv = Solver(sk)
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
done = [c.bake(sv) for c in clips_hero.CLIPS if not only or c.name in only]
glbchar.write_clips(out + '/hero.clips.glb', sk, done)
glbchar.write_body(out + '/plain.glb', sk, [('body', mannequin.build(sk))])
print(f'{len(done)} clips, {sum(len(c.Q) for c in done)} frames, {time.time() - t0:.1f} s', os.path.getsize(out + '/hero.clips.glb') // 1024, 'KB')

# what the eye would call sliding: how far a planted ball of the foot strays from the ground that should carry it
import numpy as np                                         # noqa: E402
for c in done:
    if not c.speed: continue
    n = len(c.Q); worst = {}
    for j in range(2):
        s = [bool(x) for x in c.contact[:, j]]
        st = next((i for i in range(n) if s[i] and not s[i - 1]), 0); z0 = None; e = 0; k = 0
        while s[(st + k) % n] and k < n:
            i = (st + k) % n; z = c.toes[i, j, 2] + c.speed * k * c.dur / n
            if z0 is None and k >= 1: z0 = z
            if z0 is not None: e = max(e, abs(z - z0))
            k += 1
        worst['LR'[j]] = (round(e * 100, 1), k)
    print(f'  {c.name}: stray cm, frames down {worst}; lowest {c.low.min() * 100:.1f} cm')
for c in done:
    if c.low.min() < -0.03 and not c.tags.get('water') and not c.tags.get('climb') and c.name not in ('dead', 'roll', 'sit', 'sail', 'ride'): print(f'  under the floor: {c.name} {c.low.min() * 100:.1f} cm')
