"""
sculpt.py (lane homes): big soft shapes for the kit (a stone hand, a fig's trunk, a rock arch), written as a signed
distance field in numpy, meshed by OpenVDB (it ships with Blender) and decimated to a triangle budget.

Everything here is in GAME axes (x, y up, z), as the site code writes it, relative to the matrix the piece is placed
with; add() turns it into the kit's Blender axes. A field is an array of distances over a Grid (under 0 inside). Put
P.paint on a piece (see bake.py) to colour it by place: fn(p, n, col, mat) -> col, game axes too.

    F = Grid((-5, -3, -4), (5, 1, 4), 0.1)
    d = smin(F.capsule((0, 0, 0), (0, 3, 0), 1.0, 0.6), F.ball((0, 3, 0), 0.9), 0.3)
    add(P, F, d, tris=4000, mat='stone_hand')
"""
import math

import bmesh
import bpy
import numpy as np

from . import bake


def vec(p):
    return np.array(p, dtype=np.float32)


def smin(a, b, k):
    """a union with a fillet about k wide"""
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


class Noise:
    """smooth value noise on a lattice, about -1..1"""

    def __init__(self, seed, n=32):
        self.n = n
        self.v = np.random.RandomState(seed).uniform(-1, 1, (n, n, n)).astype(np.float32)

    def __call__(self, x, y, z, size):
        x, y, z = np.asarray(x) / size, np.asarray(y) / size, np.asarray(z) / size
        i, j, k = np.floor(x), np.floor(y), np.floor(z)
        fx, fy, fz = [f * f * (3 - 2 * f) for f in (x - i, y - j, z - k)]
        n = self.n
        i, j, k = i.astype(np.int64) % n, j.astype(np.int64) % n, k.astype(np.int64) % n
        i1, j1, k1 = (i + 1) % n, (j + 1) % n, (k + 1) % n
        v = self.v
        a = (v[i, j, k] * (1 - fx) + v[i1, j, k] * fx) * (1 - fy) + (v[i, j1, k] * (1 - fx) + v[i1, j1, k] * fx) * fy
        b = (v[i, j, k1] * (1 - fx) + v[i1, j, k1] * fx) * (1 - fy) + (v[i, j1, k1] * (1 - fx) + v[i1, j1, k1] * fx) * fy
        return a * (1 - fz) + b * fz


class Grid:
    def __init__(self, lo, hi, res):
        self.lo, self.res = vec(lo), res
        n = [int(math.ceil((b - a) / res)) + 1 for a, b in zip(lo, hi)]
        self.n = n
        ax = [np.float32(lo[i]) + np.arange(n[i], dtype=np.float32) * np.float32(res) for i in range(3)]
        self.x = ax[0][:, None, None]
        self.y = ax[1][None, :, None]
        self.z = ax[2][None, None, :]

    @staticmethod
    def at(p):
        """the same fields at loose points (N x 3): what paint uses"""
        g = Grid.__new__(Grid)
        p = np.asarray(p, dtype=np.float32).reshape(-1, 3)
        g.x, g.y, g.z = p[:, 0], p[:, 1], p[:, 2]
        g.lo, g.res, g.n = None, None, None
        return g

    # ---- primitives
    def ball(self, c, r, squash=(1, 1, 1)):
        q = [(a - b) / s for a, b, s in ((self.x, c[0], squash[0]), (self.y, c[1], squash[1]), (self.z, c[2], squash[2]))]
        return (np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) - r) * min(squash)

    def seg(self, a, b):
        """(distance to the segment a-b, how far along it 0..1)"""
        a, b = vec(a), vec(b)
        d = b - a
        L2 = float(d @ d) or 1e-9
        px, py, pz = self.x - a[0], self.y - a[1], self.z - a[2]
        t = np.clip((px * d[0] + py * d[1] + pz * d[2]) / L2, 0.0, 1.0)
        return np.sqrt((px - t * d[0]) ** 2 + (py - t * d[1]) ** 2 + (pz - t * d[2]) ** 2), t

    def capsule(self, a, b, ra, rb=None):
        d, t = self.seg(a, b)
        rb = ra if rb is None else rb
        return d - (ra + (rb - ra) * t)

    def chain(self, pts, radii, k=0.0):
        out = None
        for i in range(len(pts) - 1):
            c = self.capsule(pts[i], pts[i + 1], radii[i], radii[i + 1])
            out = c if out is None else smin(out, c, k)
        return out

    def line(self, pts):
        """distance to a polyline"""
        out = None
        for i in range(len(pts) - 1):
            d, _ = self.seg(pts[i], pts[i + 1])
            out = d if out is None else np.minimum(out, d)
        return out

    def frame(self, c, axes):
        """coordinates in a frame: centre c, unit axes (three vectors)"""
        p = (self.x - c[0], self.y - c[1], self.z - c[2])
        return [p[0] * a[0] + p[1] * a[1] + p[2] * a[2] for a in axes]

    def box(self, c, half, r=0.0, axes=((1, 0, 0), (0, 1, 0), (0, 0, 1))):
        """a box with rounded edges (radius r, inside `half`)"""
        q = self.frame(c, axes)
        e = [np.abs(a) - (h - r) for a, h in zip(q, half)]
        out = np.sqrt(np.maximum(e[0], 0) ** 2 + np.maximum(e[1], 0) ** 2 + np.maximum(e[2], 0) ** 2)
        return out + np.minimum(np.maximum(np.maximum(e[0], e[1]), e[2]), 0) - r


def groove(d, line, width, depth):
    """a round-bottomed cut along a line (its distance field), `width` across and `depth` deep"""
    return d + depth * np.exp(-(line / (width * 0.5)) ** 2)


def mesh(F, d, tris):
    """the field's zero surface as a bmesh in Blender axes, decimated to about `tris`"""
    import openvdb as vdb
    a = np.array(np.clip(np.broadcast_to(d, F.n), -3 * F.res, 3 * F.res), dtype=np.float32)
    for ax in range(3):  # (closed: nothing runs out through the grid's own faces)
        for e in (0, -1):
            ix = [slice(None)] * 3
            ix[ax] = e
            a[tuple(ix)] = np.maximum(a[tuple(ix)], F.res * 0.5)
    g = vdb.FloatGrid(3.0 * F.res)
    g.copyFromArray(a)
    pts, _, quads = g.convertToPolygons(0.0, 0.0)
    P = pts * F.res + F.lo
    B = np.stack([P[:, 0], -P[:, 2], P[:, 1]], axis=1)
    me = bpy.data.meshes.new('sculpt')
    me.from_pydata(B.tolist(), [], quads.tolist())
    o = bpy.data.objects.new('sculpt', me)
    bpy.context.scene.collection.objects.link(o)
    bake.apply_mod(o, 'TRIANGULATE')
    n = len(o.data.polygons)
    if n > tris:
        bake.apply_mod(o, 'DECIMATE', decimate_type='COLLAPSE', ratio=tris / n)
    o.data.validate()  # (collapsing can fold two faces onto one another)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    me = o.data
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    # crumbs the field left floating: anything under a fiftieth of the faces
    left, bits = set(bm.faces), []
    while left:
        stack, bit = [left.pop()], []
        while stack:
            f = stack.pop()
            bit.append(f)
            for e in f.edges:
                for o2 in e.link_faces:
                    if o2 in left:
                        left.discard(o2)
                        stack.append(o2)
        bits.append(bit)
    lim = len(bm.faces) * 0.02
    crumbs = [f for bit in bits if len(bit) < lim for f in bit]
    if crumbs:
        bmesh.ops.delete(bm, geom=crumbs, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _cn(f):
    c, n = f.calc_center_median(), f.normal
    return (c.x, c.z, -c.y), (n.x, n.z, -n.y)


def add(P, F, d, tris, mat, m=None, mat_fn=None, keep=None):
    """mesh the field and add it to the piece; mat_fn(centre, normal) -> an index into `mat` (a list), game axes;
    keep(centre, normal) False drops a face nobody can see (under the sand)"""
    bm = mesh(F, d, tris)
    if keep:
        dead = [f for f in bm.faces if not keep(*_cn(f))]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
    if mat_fn:
        lay = bm.faces.layers.int.new('mat')
        for f in bm.faces:
            f[lay] = mat_fn(*_cn(f))
    return P.add_bm(bm, m, mat)
