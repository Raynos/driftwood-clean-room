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
