"""hero_build.py: sculpt, bake, paint and write the hero (python3 tools/blender/chars/hero_build.py <outdir> [--flat] [--clips]).

Blender runs once, in the background, for the ambient occlusion bake (hero_ao.py); the bake is kept in <outdir> and redone
when the shape changes. Everything else is numpy. Writes hero.glb, hero.phone.glb, hero.webp, hero.phone.webp, hero.clips.glb.
"""
import hashlib
import os
import subprocess
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glbchar                                             # noqa: E402
from hero_sculpt import Hero                               # noqa: E402
from paint import Canvas                                   # noqa: E402

BLENDER = os.environ.get('BLENDER', '/opt/homebrew/bin/blender')
RIGHT = {'armR', 'bandR', 'cuffR', 'legR', 'bootR', 'soleR', 'topR', 'earR', 'palmR', 'thumbR', 'index0R', 'fingers1R', 'fingers2R', 'fingers3R', 'pocketL', 'pocketR', 'rollstrapR', 'strapR', 'strapbuckleR', 'strapbuckleL', 'packbuckle'}


def attrs(b):
    n8 = lambda n: np.clip(np.round(n * 127), -127, 127).astype(np.int8)
    return dict(POSITION=b.pos, NORMAL=n8(b.N), TEXCOORD_0=np.round(np.clip(b.uv, 0, 1) * 65535).astype(np.uint16), JOINTS_0=b.J, WEIGHTS_0=b.wt,
                _MARK=np.round(b.mark * 255).astype(np.uint8), _HULL=np.concatenate([n8(b.H), np.round(np.clip(b.ink, 0, 1) * 127).astype(np.int8)[:, None]], 1), indices=b.idx.reshape(-1))


def ao(b, out):
    """the bake as a size x size float map, 1 open .. 0 shut"""
    key = hashlib.sha1(b.pos.tobytes() + b.idx.tobytes() + b.uv.tobytes() + open(HERE + '/hero_ao.py', 'rb').read()).hexdigest()[:12]; f = f'{out}/ao-{key}.npy'
    if not os.path.exists(f):
        own = np.array([b.parts[p][0] not in RIGHT for p in b.pid]); np.savez(f'{out}/ao-in.npz', pos=b.pos, idx=b.idx, uv=b.uv, own=own, size=b.size)
        r = subprocess.run([BLENDER, '-b', '--factory-startup', '-P', HERE + '/hero_ao.py', '--', f'{out}/ao-in.npz', f], capture_output=True, text=True)
        if not os.path.exists(f): raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
    return np.load(f)


def palette():
    """his colours for code that draws a part of him itself (first-person hands): generated, so the two cannot drift"""
    import hero_paint as H
    c = dict(skin=H.BASE['arm'], skinWarm=0xE88F68, skinLight=0xFAC79C, sleeve=H.BASE['sleeve'], sleeveFold=0xC2A078, sleeveLight=0xF8EBCF, thread=H.GOLDEN, gold=H.BASE['gold'], goldGroove=0x8E5714, goldLight=0xFFE595, hair=H.BASE['hair'], scarf=H.BASE['scarf'], shorts=H.BASE['shorts'], leather=H.BASE['boot'], strap=H.BASE['strap'], ink=0x34180F)
    f = os.path.join(HERE, '../../../src/render/chars/palette.ts'); body = ', '.join(f'{k}: 0x{v:06x}' for k, v in c.items())
    open(f, 'w').write(f'// Written by tools/blender/chars/hero_build.py from hero_paint.py: the V3 hero\'s paint, sRGB. Do not edit.\n// A sleeve is `sleeve` with folds of `sleeveFold` and a rolled cuff stitched in `thread`; the wrist band is `gold`, its engraving `goldGroove`.\nexport const HERO_PALETTE = {{ {body} }} as const;\n')


def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); t0 = time.time(); flat = '--flat' in sys.argv; bodies = {}
    for lod, name in (('desktop', 'hero'), ('phone', 'hero.phone')):
        h = Hero(lod); b = bodies[lod] = h.b; glbchar.write_body(f'{out}/{name}.glb', h.sk, [('body', attrs(b))]); print(name, len(b.idx), 'triangles', b.n, 'vertices', os.path.getsize(f'{out}/{name}.glb') // 1024, 'KB')
    from PIL import Image
    import hero_paint
    cv = Canvas(bodies['desktop'], 2048, RIGHT); hero_paint.paint(cv, None if flat else ao(bodies['desktop'], out)); cv.bleed()
    im = Image.fromarray(cv.half()); im.save(f'{out}/hero.png'); im.save(f'{out}/hero.webp', quality=88, method=6); im.resize((768, 768), Image.LANCZOS).save(f'{out}/hero.phone.webp', quality=84, method=6)
    print('atlas', os.path.getsize(f'{out}/hero.webp') // 1024, 'KB, phone', os.path.getsize(f'{out}/hero.phone.webp') // 1024, 'KB')
    palette()
    if '--clips' in sys.argv:
        import clips_hero
        from pose import Solver
        from rig import Skeleton
        sk = Skeleton(); sv = Solver(sk); glbchar.write_clips(f'{out}/hero.clips.glb', sk, [c.bake(sv) for c in clips_hero.CLIPS])
    print(f'{time.time() - t0:.0f} s')


main()
