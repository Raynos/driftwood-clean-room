"""
boat.py: hulls for the kit (lane KF): a lofted, clinker-planked hull with a keel, stem, transom, gunwales,
ribs and thwarts, from a rowboat to a wreck with her strakes stove in. Used by sets/port.py (the hull on
the boatwright's slip, rowboats) and sets/ships.py.

A hull runs along Y with her bow toward -Y (the piece's front, game +Z), her keel's lowest point at z = 0.
`t` runs 0 at the stern to 1 at the bow; `a` runs 0 at the keel to 1 at the sheer.
"""
import math

import bmesh
from mathutils import Vector

from .kit import M, V


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Hull:
    def __init__(self, L, beam, depth, transom=0.62, fine=0.6, sheer=0.2, rocker=0.5, tumble=0.75):
        """L long, `beam` wide, `depth` from keel to sheer amidships; `transom`: the stern's breadth as a share of
        the beam (0: double-ended); `fine`: where along her length the bow starts to close; `sheer`: how much
        the sheer line rises to bow and stern (share of depth); `rocker`: how far the keel rises at the bow
        (share of depth); `tumble`: the section's roundness (1 a box, 0.5 a V)"""
        self.L, self.beam, self.depth = L, beam, depth
        self.transom, self.fine, self.sheer, self.rocker, self.tumble = transom, fine, sheer, rocker, tumble

    def y(self, t):
        return self.L / 2 - t * self.L

    def half(self, t):
        """half breadth at the sheer"""
        stern = self.transom + (1 - self.transom) * math.sin(min(1.0, t / 0.42) * math.pi / 2)
        bow = 1 - smooth(self.fine, 1.0, t) ** 1.25
        return self.beam / 2 * stern * max(bow, 0.0)

    def keel(self, t):
        up = self.rocker * self.depth * max(0.0, (t - 0.7) / 0.3) ** 2.2
        aft = 0.22 * self.rocker * self.depth * max(0.0, (0.2 - t) / 0.2) ** 2
        return up + aft

    def top(self, t):
        return self.depth * (1 + self.sheer * (2 * t - 1) ** 2 + self.sheer * 0.6 * max(0.0, 2 * t - 1))

    def at(self, t, a, side=1, off=0.0):
        """a point of the skin: side +1 starboard (+X), -1 port; `off` metres out along the section"""
        b, k, s = self.half(t), self.keel(t), self.top(t)
        th = a * math.pi / 2
        p = 1 / max(0.3, self.tumble * 1.5)
        x = b * math.sin(th) ** p
        z = k + (s - k) * (1 - math.cos(th) ** (p * 1.15))
        if off:
            x += off
        return V(side * x, self.y(t), z)

    def stations(self, n):
        return [i / n for i in range(n + 1)]


def planking(P, H, strakes=5, n=14, t0=0.0, t1=1.0, lap=0.022, mats=('hull', 'hull_alt'), top_mat=None, holes=(), sides=(1, -1), a0=0.0):
    """clinker strakes: each a strip from stern to bow whose lower edge stands proud of the strake below (the
    lap), so every plank line throws a shadow; `holes` is a list of (side, strake, ta, tb) left out (a wreck's
    stove planks); `top_mat` paints the sheer strake"""
    ts = [t0 + (t1 - t0) * i / n for i in range(n + 1)]
    for side in sides:
        for j in range(strakes):
            a_lo, a_hi = a0 + (1 - a0) * j / strakes, a0 + (1 - a0) * (j + 1) / strakes
            bm = bmesh.new()
            lo, hi, lip = [], [], []
            keep = []
            for i, t in enumerate(ts):
                gone = any(s == side and k == j and ta <= t <= tb for (s, k, ta, tb) in holes)
                keep.append(not gone)
                lo.append(bm.verts.new(H.at(t, a_lo, side, off=lap)))
                hi.append(bm.verts.new(H.at(t, a_hi, side)))
                lip.append(bm.verts.new(H.at(t, max(a_lo - 0.01, 0.0), side)))
            made = False
            for i in range(n):
                if not (keep[i] and keep[i + 1]):
                    continue
                bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
                bm.faces.new((lip[i], lip[i + 1], lo[i + 1], lo[i]))
                made = True
            if not made:
                bm.free()
                continue
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            # normals out: the strip's first face should look away from the centreline
            bm.faces.ensure_lookup_table()
            f = bm.faces[0]
            if f.normal.x * side < 0 and abs(f.normal.x) > 0.05:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
            m = top_mat if (top_mat and j == strakes - 1) else mats[j % len(mats)]
            P.add_bm(bm, None, m)


def lining(P, H, n=10, t0=0.0, t1=1.0, rows=4, mat='hull_dark', inset=0.035, a0=0.0, sides=(1, -1)):
    """the inside of the planking: one smooth skin a little inside the strakes, so the hull is not paper"""
    ts = [t0 + (t1 - t0) * i / n for i in range(n + 1)]
    for side in sides:
        bm = bmesh.new()
        grid = [[bm.verts.new(H.at(t, a0 + (1 - a0) * j / rows, side, off=-inset if j else 0.0)) for j in range(rows + 1)] for t in ts]
        for i in range(n):
            for j in range(rows):
                bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.faces.ensure_lookup_table()
        if bm.faces[len(bm.faces) // 2].normal.x * side > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        P.add_bm(bm, None, mat)


def backbone(P, H, w=0.09, d=0.14, mat='timber_dark', n=14, stem_up=0.18, t0=0.0, t1=1.0):
    """the keel and the stem: one timber under her from the stern, turning up the bow past the sheer"""
    pts = []
    for i in range(n + 1):
        t = t0 + (t1 - t0) * i / n
        pts.append(H.at(min(t, 0.985), 0.0) - V(0, 0, d * 0.35))
    if t1 >= 1.0:
        tip = H.at(0.985, 1.0)
        pts.append(V(0, tip.y - 0.03, tip.z * 0.6 + pts[-1].z * 0.4))
        pts.append(V(0, tip.y - 0.05, tip.z + stem_up))
    P.timber(pts, w, d, lambda i: (1, 0, 0), mat=mat, chamfer=min(0.02, w * 0.25))


def gunwales(P, H, w=0.07, d=0.06, mat='timber', n=14, t0=0.0, t1=0.985, sides=(1, -1), a=1.0, out=0.02):
    for side in sides:
        pts = [H.at(t0 + (t1 - t0) * i / n, a, side, off=out) + V(0, 0, d * 0.3) for i in range(n + 1)]
        P.timber(pts, w, d, lambda i: (0, 0, 1), mat=mat, chamfer=min(0.015, w * 0.25))


def transom(P, H, t=0.0, mats=('hull_alt', 'hull'), boards=3, thick=0.04):
    """the flat stern: boards across, cut to the section"""
    rows = max(2, boards)
    for j in range(rows):
        a_lo, a_hi = j / rows, (j + 1) / rows
        bm = bmesh.new()
        ring = []
        for (a, s) in ((a_lo, -1), (a_lo, 1), (a_hi, 1), (a_hi, -1)):
            p = H.at(t, max(a, 0.02), s)
            ring.append(p)
        vs = [bm.verts.new(p + V(0, dy, 0)) for dy in (thick / 2, -thick / 2) for p in ring]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in q])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, None, mats[j % len(mats)])


def ribs(P, H, ts, w=0.05, d=0.05, mat='timber', seg=6, a1=1.0, sides=(1, -1), inset=0.045, a0=0.0):
    """bent frames inside the planking at each t in `ts`"""
    for t in ts:
        for side in sides:
            pts = [H.at(t, a0 + (a1 - a0) * j / seg, side, off=-inset if j else -0.0) for j in range(seg + 1)]
            P.timber(pts, w, d, lambda i, s=side: (-s, 0, 0.35), mat=mat, chamfer=0.01)


def thwart(P, H, t, a=0.72, w=0.24, thick=0.045, mat='wood'):
    """a plank seat across her at t, resting at section height a"""
    p = H.at(t, a, 1, off=-0.04)
    P.box(2 * p.x, w, thick, at=(0, p.y, p.z), mat=mat, bevel=0.012, ends='x')
    for s in (1, -1):
        P.box(0.05, w * 0.8, 0.05, at=(s * (p.x - 0.03), p.y, p.z - 0.05), mat='timber_dark', bevel=0)


def rowboat(P, L=3.4, beam=1.3, depth=0.52, paint='hullred', oars=True, seats=(0.3, 0.6), z0=0.0):
    """an open clinker rowboat, keel at z0: painted sheer strake, three thwarts, oars shipped along the seats"""
    H = Hull(L, beam, depth, transom=0.6, fine=0.5, sheer=0.22, rocker=0.55, tumble=0.72)
    P.push(M((0, 0, z0)))
    n = 8 if P.lod else 14
    planking(P, H, strakes=3 if P.lod else 5, n=n, top_mat=paint)
    lining(P, H, n=6 if P.lod else 10, rows=3 if P.lod else 4)
    backbone(P, H, n=n)
    gunwales(P, H, n=n)
    transom(P, H)
    if not P.lod:
        ribs(P, H, [0.2, 0.42, 0.64, 0.82])
    for t in seats:
        thwart(P, H, t)
    if oars:
        for s in (1, -1):
            a = H.at(0.25, 0.72, s, off=-0.22)
            b = H.at(0.88, 0.9, s, off=-0.1)
            P.post(V(a.x, a.y, a.z + 0.07), V(b.x * 0.4, b.y, b.z + 0.05), 0.022, mat='wood_pale', n=5, taper=0.9, bevel=0, wobble=0)
            P.box(0.12, 0.5, 0.02, at=(a.x, a.y + 0.2, a.z + 0.075), mat='wood_pale', bevel=0)
    P.pop()
    return H
