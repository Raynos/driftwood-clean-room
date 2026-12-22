"""glbchar.py: skinned bodies and clips to GLB (numpy in, no Blender needed).

A body GLB: the skeleton as nodes, one skin, one mesh per part list entry (body, hull). A clips GLB: the same nodes and
one glTF animation per clip, with its facts (loop, speed, foot contacts, marks) in the animation's `extras`.
"""
import json
import struct

import numpy as np

F, U32, U16, U8, I16 = 5126, 5125, 5123, 5121, 5122
SMALL = {np.uint8: U8, np.int8: 5120, np.uint16: U16, np.int16: I16}
TYPES = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}


class Doc:
    def __init__(self):
        self.blob = bytearray(); self.views = []; self.acc = []

    def push(self, arr, comp, target=None, minmax=False, norm=False):
        arr = np.ascontiguousarray(arr); pad = target == 34962 and arr.ndim == 2 and arr.shape[1] * arr.itemsize % 4
        if pad: return self.padded(arr, comp, target, norm)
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

    def padded(self, arr, comp, target, norm):
        """small whole numbers, each row filled up to four bytes"""
        n, w = arr.shape; wide = -(-w * arr.itemsize // 4) * 4 // arr.itemsize; q = np.zeros((n, wide), arr.dtype); q[:, :w] = arr; i = self.push(q, comp, target, norm=norm)
        self.acc[i]['type'] = TYPES[w]; self.views[self.acc[i]['bufferView']]['byteStride'] = wide * arr.itemsize; return i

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


def write_body(path, sk, meshes, extras=None, far=None):
    """meshes: [(name, dict(POSITION, NORMAL, JOINTS_0, WEIGHTS_0, indices, any other float attribute))]"""
    d = Doc(); n = len(sk.names); nodes = nodes_of(sk, n)
    ibm = np.zeros((n, 16), np.float32)
    for i in range(n):
        m = np.eye(4); m[3, :3] = -sk.rest[i]; ibm[i] = m.reshape(-1)      # column-major
    skin = {'joints': list(range(n)), 'inverseBindMatrices': d.push(ibm, F), 'skeleton': 0}
    out = []; small = False
    for name, a in meshes:
        at = {}
        for k, v in a.items():
            if k == 'indices': continue
            if k == 'JOINTS_0': at[k] = d.push(np.asarray(v, np.uint8), U8, 34962)
            elif k == 'WEIGHTS_0':
                w = np.asarray(v, float); w = w / w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1)
                at[k] = d.push(q.astype(np.uint8), U8, 34962, norm=True)
            elif np.asarray(v).dtype.type in SMALL: v = np.asarray(v); at[k] = d.push(v, SMALL[v.dtype.type], 34962, norm=True); small = True
            else: at[k] = d.push(np.asarray(v, np.float32), F, 34962, minmax=k == 'POSITION')
        idx = np.asarray(a['indices']); big = idx.max() > 65534
        ind = d.push(idx.astype(np.uint32 if big else np.uint16), U32 if big else U16, 34963)
        out.append({'name': name, 'primitives': [{'attributes': at, 'indices': ind, 'mode': 4}]})
        nodes.append({'name': 'mesh:' + name, 'mesh': len(out) - 1, 'skin': 0})
    doc = {'scene': 0, 'scenes': [{'nodes': [0] + list(range(n, len(nodes)))}], 'nodes': nodes, 'meshes': out, 'skins': [skin]}
    if small: doc['extensionsUsed'] = doc['extensionsRequired'] = ['KHR_mesh_quantization']
    if far is not None: idx = np.asarray(far).reshape(-1); big = idx.max() > 65534; extras = dict(extras or {}, far=d.push(idx.astype(np.uint32 if big else np.uint16), U32 if big else U16, 34963))      # the far model (simplify.py)
    if extras: doc['extras'] = extras
    d.write(path, doc)


def thin(v, tol, unit=False):
    """the keys a straight line between neighbours cannot stand in for (indices, first and last always)"""
    keep = [0]; a = 0; n = len(v)
    while a < n - 1:
        b = min(n - 1, a + 2); good = a + 1
        while a + 1 < b < n:
            t = (np.arange(a + 1, b) - a)[:, None] / (b - a); w = v[a] * (1 - t) + v[b] * t
            if unit: w = w / np.linalg.norm(w, axis=1, keepdims=True)
            if np.abs(w - v[a + 1:b]).max() > tol: break
            good = b; b += 1
        keep.append(good); a = good
    return np.array(keep)


def write_clips(path, sk, clips, tol=0.0016):
    """clips: baked pose.Clip s, packed into a GLB that holds the skeleton as its nodes and the keys as two views
    (glTF's own animations cost an accessor a bone a clip: 0.7 MB of JSON for this set). Keys a straight line can stand in
    for are left out (0.18 degrees at most). For each clip, each bone, then the hips' place:
      view 0, u8:  how many keys (0: the bone never turns), then the frame of each key
      view 1, i16: x y z w / 32767 for each key; the hips' place in 1/8192 m
    src/render/chars/clips.ts lays each clip out at 30 frames a second again as it loads."""
    from pose import FPS
    n = sk.anim_n; u8 = bytearray(); i16 = []; out = []
    for c in clips:
        assert len(c.Q) < 256, c.name
        for b in range(n):
            q = c.Q[:, b]
            if np.abs(q - q[0]).max() < tol / 4: k = np.array([], int) if abs(abs(q[0, 3]) - 1) < 1e-6 else np.array([0])
            else: k = thin(q, tol, True)
            u8.append(len(k)); u8.extend(int(x) for x in k); i16.append(np.round(np.clip(q[k], -1, 1) * 32767).astype(np.int16).reshape(-1))
        k = thin(c.P, 0.0006); u8.append(len(k)); u8.extend(int(x) for x in k); i16.append(np.round(c.P[k] * 8192).astype(np.int16).reshape(-1))
        out.append(dict(name=c.name, **c.meta()))
    d = Doc(); d.push(np.frombuffer(bytes(u8), np.uint8), U8); d.push(np.concatenate(i16), I16)
    d.write(path, {'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes_of(sk, n), 'extras': {'fps': FPS, 'clips': out}})
