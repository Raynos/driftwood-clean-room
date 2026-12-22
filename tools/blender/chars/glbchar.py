"""glbchar.py: skinned bodies and clips to GLB (numpy in, no Blender needed).

A body GLB: the skeleton as nodes, one skin, one mesh per part list entry (body, hull). A clips GLB: the same nodes and
one glTF animation per clip, with its facts (loop, speed, foot contacts, marks) in the animation's `extras`.
"""
import json
import struct

import numpy as np

F, U32, U16, U8 = 5126, 5125, 5123, 5121
TYPES = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}


class Doc:
    def __init__(self):
        self.blob = bytearray(); self.views = []; self.acc = []

    def push(self, arr, comp, target=None, minmax=False, norm=False):
        arr = np.ascontiguousarray(arr)
        while len(self.blob) % 4: self.blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.blob), 'byteLength': int(arr.nbytes)}
        if target: v['target'] = target
        self.blob.extend(arr.tobytes()); self.views.append(v)
        w = 1 if arr.ndim == 1 else arr.shape[1]
        a = {'bufferView': len(self.views) - 1, 'componentType': comp, 'count': int(arr.shape[0]), 'type': TYPES[w]}
        if norm: a['normalized'] = True
        if minmax:
            a['min'] = [float(x) for x in np.atleast_1d(arr.min(axis=0))]; a['max'] = [float(x) for x in np.atleast_1d(arr.max(axis=0))]
        self.acc.append(a)
        return len(self.acc) - 1

    def write(self, path, doc):
        while len(self.blob) % 4: self.blob.append(0)
        doc = {'asset': {'version': '2.0', 'generator': 'driftwood tools/blender/chars'}, **doc, 'accessors': self.acc, 'bufferViews': self.views, 'buffers': [{'byteLength': len(self.blob)}]}
        js = json.dumps(doc, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.blob)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(self.blob), 0x004E4942)); f.write(self.blob)


def nodes_of(sk, count):
    nodes = []
    for i in range(count):
        n = {'name': sk.names[i], 'translation': [round(float(x), 6) for x in sk.local(i)]}
        ch = [j for j in range(count) if sk.parent[j] == i]
        if ch: n['children'] = ch
        nodes.append(n)
    return nodes


def write_body(path, sk, meshes, extras=None):
    """meshes: [(name, dict(POSITION, NORMAL, JOINTS_0, WEIGHTS_0, indices, any other float attribute))]"""
    d = Doc(); n = len(sk.names); nodes = nodes_of(sk, n)
    ibm = np.zeros((n, 16), np.float32)
    for i in range(n):
        m = np.eye(4); m[3, :3] = -sk.rest[i]; ibm[i] = m.reshape(-1)      # column-major
    skin = {'joints': list(range(n)), 'inverseBindMatrices': d.push(ibm, F), 'skeleton': 0}
    out = []
    for name, a in meshes:
        at = {}
        for k, v in a.items():
            if k == 'indices': continue
            if k == 'JOINTS_0': at[k] = d.push(np.asarray(v, np.uint8), U8, 34962)
            elif k == 'WEIGHTS_0':
                w = np.asarray(v, float); w = w / w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1)
                at[k] = d.push(q.astype(np.uint8), U8, 34962, norm=True)
            else: at[k] = d.push(np.asarray(v, np.float32), F, 34962, minmax=k == 'POSITION')
        idx = np.asarray(a['indices']); big = idx.max() > 65534
        ind = d.push(idx.astype(np.uint32 if big else np.uint16), U32 if big else U16, 34963)
        out.append({'name': name, 'primitives': [{'attributes': at, 'indices': ind, 'mode': 4}]})
        nodes.append({'name': 'mesh:' + name, 'mesh': len(out) - 1, 'skin': 0})
    doc = {'scene': 0, 'scenes': [{'nodes': [0] + list(range(n, len(nodes)))}], 'nodes': nodes, 'meshes': out, 'skins': [skin]}
    if extras: doc['extras'] = extras
    d.write(path, doc)


def write_clips(path, sk, clips, eps=1e-4):
    """clips: baked pose.Clip s. Channels that never move are written once."""
    d = Doc(); n = sk.anim_n; nodes = nodes_of(sk, n); anims = []
    from pose import FPS
    times = {}
    for c in clips:
        N = len(c.Q)
        if N not in times: times[N] = d.push((np.arange(N) / FPS).astype(np.float32), F, minmax=True)
        one = times.setdefault('one', d.push(np.zeros(1, np.float32), F, minmax=True)) if 'one' in times else times.setdefault('one', d.push(np.zeros(1, np.float32), F, minmax=True))
        sm, ch = [], []
        for b in range(n):
            q = c.Q[:, b]; still = np.abs(q - q[0]).max() < eps
            if still and abs(abs(q[0, 3]) - 1) < 1e-6: continue
            v = d.push((q[:1] if still else q).astype(np.float32), F)
            sm.append({'input': one if still else times[N], 'output': v, 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'rotation'}})
        v = d.push(c.P.astype(np.float32), F); sm.append({'input': times[N], 'output': v, 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': 0, 'path': 'translation'}})
        anims.append({'name': c.name, 'samplers': sm, 'channels': ch, 'extras': c.meta()})
    d.write(path, {'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'animations': anims})
