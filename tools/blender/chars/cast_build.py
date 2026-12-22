"""cast_build.py: sculpt, bake, paint and write one of the cast (python3 tools/blender/chars/cast_build.py <name> <outdir> [--flat] [--half] [--clips]).

The same files as Kit's (hero_build.py), by name. --flat leaves the Blender bake out and --half paints a quarter
of the texels, for a quick look.
"""
import copy
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cast_paint                                          # noqa: E402
import glbchar                                             # noqa: E402
from cast import CAST                                      # noqa: E402
import pirates                                             # noqa: E402,F401  (adds the enemies to CAST and PAINT)
import captains                                            # noqa: E402,F401  (and their captains)
import lumen                                               # noqa: E402,F401  (and the folk under the sea)
import villagers                                           # noqa: E402,F401  (the villages)
import deepfolk, fighters, sailors, residents                                            # noqa: E402,F401  (Lanternroot)
from charbuild import ao, atlas, attrs                     # noqa: E402
from simplify import far                                   # noqa: E402
from paint import Canvas                                   # noqa: E402


# triangles past FAR_FROM (src/render/chars/folk.ts)
FAR = dict(desktop=3600, phone=2200)


def canvas(b, size=2048):
    """a brush reads the drawing's space; a right hand wears the left's paint"""
    right = {n for n, _ in b.parts if n.endswith('R') and n[:-1] + 'L' in {p for p, _ in b.parts}}; d = copy.copy(b); d.pos = b.draft; return Canvas(d, size, right), right


def main():
    who, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); t0 = time.time(); bodies = {}
    for lod, name in (('desktop', who), ('phone', who + '.phone')):
        h = CAST[who](lod); b = bodies[lod] = h.b; glbchar.write_body(f'{out}/{name}.glb', h.sk, [('body', attrs(b))], extras=dict(face=h.face()), far=(fr := far(b, FAR[lod]))); print(name, len(b.idx), 'triangles', len(fr), 'far', b.n, 'vertices', os.path.getsize(f'{out}/{name}.glb') // 1024, 'KB')
    cv, right = canvas(bodies['desktop'], 1024 if '--half' in sys.argv else 2048); cast_paint.paint(cv, who, None if '--flat' in sys.argv else ao(bodies['desktop'], out, right, getattr(CAST[who], 'APART', ()))); atlas(cv, out, who)
    if '--clips' in sys.argv:
        import clips_cast
        import clips_captains                                # noqa: F401  (the pirates' and the captains' too)
        import clips_lumen                                   # noqa: F401
        import clips_folk                                    # noqa: F401
        import clips_sailors                                 # noqa: F401
        import clips_fighters                                # noqa: F401
        clips_cast.write(who, f'{out}/{who}.clips.glb')
    print(f'{time.time() - t0:.0f} s')


if __name__ == '__main__': main()
