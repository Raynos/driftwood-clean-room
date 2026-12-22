"""build.py: python3 tools/blender/foes/build.py <creature> [--clips] [--flat]: sculpt, bake, paint and write a creature's files
into public/foes: <name>.glb and .webp, .phone.glb and .phone.webp, and <name>.clips.glb. `--clips` writes only the clips."""
import importlib
import os
import sys
import time

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import kit                                                 # noqa: E402
import glbchar                                             # noqa: E402

a = sys.argv[1:]; t0 = time.time(); m = importlib.import_module(a[0]); out = f'{kit.ROOT}/public/foes'; os.makedirs(out, exist_ok=True); name = a[0]
if '--clips' not in a:
    from PIL import Image
    for lod, px, q in (('desktop', getattr(m, 'ATLAS', 1024), 86), ('phone', getattr(m, 'ATLAS_PHONE', 768), 82)):
        f = m.build(lod); f.name = name; kit.write(f, out); big = 2048; c = m.paint(f, None if '--flat' in a else f.ao(m.REACH), big); p = f"{out}/{name}{'.phone' if lod == 'phone' else ''}.webp"; c.save(p, q, px)
        Image.open(p).save(f'{kit.CACHE}/{name}-{lod}.webp', lossless=True, exact=True); print('  atlas', px, os.path.getsize(p) // 1024, 'KB', f'{time.time() - t0:.0f} s')
cl = importlib.import_module(name + '_clips'); sk = kit.Rig(m.bones()); p = f'{out}/{name}.clips.glb'
glbchar.write_clips(p, sk, [c.bake(sk, cl.rig, cl.SPR) for c in cl.CLIPS], tol=0.0035); print('  clips', len(cl.CLIPS), os.path.getsize(p) // 1024, 'KB', f'{time.time() - t0:.0f} s')
