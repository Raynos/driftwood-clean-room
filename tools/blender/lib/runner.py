"""
runner.py: build a set of kit pieces into <out>/<set>.glb (desktop) and <out>/<set>.phone.glb (the phone's
level of detail), with a <set>.json of triangles per piece. A set script is a dict of name -> builder(P).

    blender -b --factory-startup -noaudio --python-exit-code 1 -P tools/blender/sets/<set>.py -- <out> [--only=a,b] [--lod=0|1]
"""
import json

import numpy as np
import os
import sys
import time

from . import bake
from .glb import write_glb
from .kit import Piece


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = argv[0] if argv and not argv[0].startswith('--') else os.path.join(os.getcwd(), 'build')
    opts = {}
    for a in argv:
        if a.startswith('--') and '=' in a:
            k, v = a[2:].split('=', 1)
            opts[k] = v
    return out, opts


def run(set_name, builders):
    out, opts = args()
    os.makedirs(out, exist_ok=True)
    only = set(opts['only'].split(',')) if opts.get('only') else None
    lods = [int(x) for x in opts.get('lod', '0,1').split(',')]
    stats = {}
    for lod in lods:
        bake.reset()
        rows = []
        for name, fn in builders.items():
            if only and name not in only:
                continue
            t0 = time.time()
            P = Piece(name, lod=lod)
            fn(P)
            if opts.get('stats'):
                # --stats=1: where a piece's triangles go, by material
                by = {}
                for f, mi in zip(P.faces, P.fmat):
                    by[P.mats[mi]] = by.get(P.mats[mi], 0) + len(f) - 2
                print(f'[{set_name}] {name} lod{lod} tris by material:', sorted(by.items(), key=lambda kv: -kv[1])[:12], flush=True)
            a = bake.piece_arrays(P)
            a['extras'] = {'tris': a['tris'], 'size': a['size']}
            rows.append((name, a))
            stats.setdefault(name, {})['phone' if lod else 'desktop'] = a['tris']
            stats[name]['size'] = a['size']
            print(f'[{set_name}] {name} lod{lod}: {a["tris"]} tris, {len(a["POSITION"])} verts, size {a["size"]}, {time.time() - t0:.1f}s', flush=True)
        if opts.get('preview') and rows:
            from . import preview
            preview.render(rows, os.path.join(out, f'{set_name}{".phone" if lod else ""}.png'))
            bake.reset()
        # the set's atlas: one square cell per atlas piece, stacked; a corner's _ATLAS.z is its cell + 1, / 16
        cells = []
        for name, a in rows:
            if 'atlas_px' in a:
                cells.append(a.pop('atlas_px'))
                at = a['_ATLAS']
                at[:, 2] = np.where(at[:, 2] > 0.5, len(cells) / 16.0, 0.0)
                a['extras']['atlas'] = len(cells) - 1
        ext = {'set': set_name, 'lod': lod}
        if cells:
            apath = os.path.join(out, f'{set_name}{".phone" if lod else ""}.atlas.webp')
            bake.save_atlas(cells, apath)
            ext['atlas'] = {'cells': len(cells), 'size': int(cells[0].shape[0])}
            print(f'[{set_name}] wrote {apath} ({len(cells)} cells, {os.path.getsize(apath) // 1024} KB)', flush=True)
        path = os.path.join(out, f'{set_name}{".phone" if lod else ""}.glb')
        write_glb(path, rows, extras=ext)
        print(f'[{set_name}] wrote {path} ({os.path.getsize(path) // 1024} KB)', flush=True)
    with open(os.path.join(out, f'{set_name}.json'), 'w') as f:
        json.dump(stats, f, indent=1, sort_keys=True)
