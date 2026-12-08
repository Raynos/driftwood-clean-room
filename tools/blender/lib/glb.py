"""glb.py: a minimal glTF 2.0 binary writer (numpy arrays in, one node + mesh per piece, no materials)."""
import json
import struct

import numpy as np

FLOAT, UINT, USHORT = 5126, 5125, 5123
ARRAY, ELEMENT = 34962, 34963
TYPES = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}
ATTRS = ('POSITION', 'NORMAL', 'COLOR_0', '_BAKE', '_ATLAS')


def write_glb(path, pieces, extras=None):
    """pieces: [(name, {'POSITION': (n,3), 'NORMAL', 'COLOR_0', '_BAKE', 'indices': (m,), 'extras': {...}})]"""
    blob = bytearray()
    views, accessors, meshes, nodes = [], [], [], []

    def push(arr, target, comp, minmax=False):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(arr.tobytes())
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': int(arr.nbytes), 'target': target})
        width = 1 if arr.ndim == 1 else arr.shape[1]
        acc = {'bufferView': len(views) - 1, 'componentType': comp, 'count': int(arr.shape[0]), 'type': TYPES[width]}
        if minmax:
            acc['min'] = [float(x) + 0.0 for x in arr.min(axis=0)]
            acc['max'] = [float(x) + 0.0 for x in arr.max(axis=0)]
        accessors.append(acc)
        return len(accessors) - 1

    for name, a in pieces:
        attrs = {k: push(np.ascontiguousarray(a[k], dtype=np.float32), ARRAY, FLOAT, minmax=k == 'POSITION') for k in ATTRS if k in a}
        idx = a['indices']
        ind = push(np.ascontiguousarray(idx, dtype=np.uint16 if int(idx.max()) < 65535 else np.uint32), ELEMENT,
                   USHORT if int(idx.max()) < 65535 else UINT)
        meshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': ind, 'mode': 4}]})
        node = {'name': name, 'mesh': len(meshes) - 1}
        if a.get('extras'):
            node['extras'] = a['extras']
        nodes.append(node)
    while len(blob) % 4:
        blob.append(0)
    doc = {
        'asset': {'version': '2.0', 'generator': 'driftwood tools/blender/lib/glb.py'},
        'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
        'nodes': nodes, 'meshes': meshes, 'accessors': accessors, 'bufferViews': views,
        'buffers': [{'byteLength': len(blob)}],
    }
    if extras:
        doc['extras'] = extras
    js = json.dumps(doc, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A))
        f.write(js)
        f.write(struct.pack('<II', len(blob), 0x004E4942))
        f.write(bytes(blob))
