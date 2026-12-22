"""hero_build.py: sculpt, bake, paint and write the hero (python3 tools/blender/chars/hero_build.py <outdir> [--flat] [--clips]).

Blender runs once, in the background, for the ambient occlusion bake (hero_ao.py); the bake is kept in <outdir> and redone
when the shape changes. Everything else is numpy. Writes hero.glb, hero.phone.glb, hero.webp, hero.phone.webp, hero.clips.glb.
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glbchar                                             # noqa: E402
from charbuild import ao, atlas, attrs                     # noqa: E402
from hero_sculpt import Hero                               # noqa: E402
from paint import Canvas                                   # noqa: E402

RIGHT = {'armR', 'bandR', 'cuffR', 'legR', 'bootR', 'soleR', 'topR', 'earR', 'palmR', 'thumbR', 'index0R', 'fingers1R', 'fingers2R', 'fingers3R', 'pocketL', 'pocketR', 'rollstrapR', 'strapR', 'strapbuckleR', 'strapbuckleL', 'packbuckle'}


def palette():
    """his colours for code that draws a part of him itself (first-person hands): generated, so the two cannot drift"""
    import hero_paint as H
    c = dict(skin=H.BASE['arm'], skinWarm=0xE88F68, skinLight=0xF7B988, sleeve=H.BASE['sleeve'], sleeveFold=0xC2A078, sleeveLight=0xF8EBCF, thread=H.GOLDEN, gold=H.BASE['gold'], goldGroove=0x8E5714, goldLight=0xFFE595, hair=H.BASE['hair'], scarf=H.BASE['scarf'], shorts=H.BASE['shorts'], leather=H.BASE['boot'], strap=H.BASE['strap'], ink=0x34180F)
    f = os.path.join(HERE, '../../../src/render/chars/palette.ts'); body = ', '.join(f'{k}: 0x{v:06x}' for k, v in c.items())
    open(f, 'w').write(f'// Written by tools/blender/chars/hero_build.py from hero_paint.py: the V3 hero\'s paint, sRGB. Do not edit.\n// A sleeve is `sleeve` with folds of `sleeveFold` and a rolled cuff stitched in `thread`; the wrist band is `gold`, its engraving `goldGroove`.\nexport const HERO_PALETTE = {{ {body} }} as const;\n')


def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); t0 = time.time(); flat = '--flat' in sys.argv; bodies = {}
    for lod, name in (('desktop', 'hero'), ('phone', 'hero.phone')):
        h = Hero(lod); b = bodies[lod] = h.b; glbchar.write_body(f'{out}/{name}.glb', h.sk, [('body', attrs(b))]); print(name, len(b.idx), 'triangles', b.n, 'vertices', os.path.getsize(f'{out}/{name}.glb') // 1024, 'KB')
    import hero_paint
    cv = Canvas(bodies['desktop'], 2048, RIGHT); hero_paint.paint(cv, None if flat else ao(bodies['desktop'], out, RIGHT)); atlas(cv, out, 'hero')
    palette()
    if '--clips' in sys.argv:
        import clips_hero
        from pose import Solver
        from rig import Skeleton
        sk = Skeleton(); sv = Solver(sk); glbchar.write_clips(f'{out}/hero.clips.glb', sk, [c.bake(sv) for c in clips_hero.CLIPS])
    print(f'{time.time() - t0:.0f} s')


main()
