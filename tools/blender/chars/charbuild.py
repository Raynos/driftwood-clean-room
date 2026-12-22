"""charbuild.py: what every character's build shares: the vertex layout, the Blender bake of what lies in a corner, the atlas files."""
import hashlib
import os
import subprocess

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.environ.get('BLENDER', '/opt/homebrew/bin/blender')


def attrs(b):
    n8 = lambda n: np.clip(np.round(n * 127), -127, 127).astype(np.int8)
    return dict(POSITION=b.pos, NORMAL=n8(b.N), TEXCOORD_0=np.round(np.clip(b.uv, 0, 1) * 65535).astype(np.uint16), JOINTS_0=b.J, WEIGHTS_0=b.wt,
                _MARK=np.round(b.mark * 255).astype(np.uint8), _HULL=np.concatenate([n8(b.H), np.round(np.clip(b.ink, 0, 1) * 127).astype(np.int8)[:, None]], 1), indices=b.idx.reshape(-1))


def ao(b, out, right, apart=()):
    """the bake as a size x size float map, 1 open .. 0 shut; `right`: parts that wear another part's paint;
    `apart`: things that swing clear, baked away from the body so they leave no stain on it"""
    pos = b.pos.copy()
    for p, q in enumerate(b.parts):
        if q[0].startswith(tuple(apart) or ('\0',)): pos[np.unique(b.idx[b.pid == p])] += (1.6, 0.4, 0)
    key = hashlib.sha1(pos.tobytes() + b.idx.tobytes() + b.uv.tobytes() + open(HERE + '/hero_ao.py', 'rb').read()).hexdigest()[:12]; f = f'{out}/ao-{key}.npy'
    if not os.path.exists(f):
        own = np.array([b.parts[p][0] not in right for p in b.pid]); np.savez(f'{out}/ao-in.npz', pos=pos, idx=b.idx, uv=b.uv, own=own, size=b.size)
        r = subprocess.run([BLENDER, '-b', '--factory-startup', '-P', HERE + '/hero_ao.py', '--', f'{out}/ao-in.npz', f], capture_output=True, text=True)
        if not os.path.exists(f): raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
    return np.load(f)


def atlas(cv, out, name):
    from PIL import Image
    cv.bleed(); im = Image.fromarray(cv.half()); im.save(f'{out}/{name}.png'); im.save(f'{out}/{name}.webp', quality=88, method=6); im.resize((768, 768), Image.LANCZOS).save(f'{out}/{name}.phone.webp', quality=84, method=6)
    print('atlas', os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB, phone', os.path.getsize(f'{out}/{name}.phone.webp') // 1024, 'KB')
