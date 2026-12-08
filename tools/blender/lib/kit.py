"""
kit.py: the modelling kit for Driftwood's props and buildings (lane K, docs/REMASTER-PLAN.md Phase 4c).

A Piece collects parts built in bmesh: bevelled boards, posts, beams, rope, thatch bundles, shingles,
nails, barrel staves and hoops, sailcloth, chamfered stone. Every face carries a material (a named
base colour), an island id (so each board drifts a little in tone), a bevel flag (the painted edge
highlight), an end-grain flag and a glow. bake.py turns that into vertex colour plus occlusion.

Blender space: Z up, the piece's front (game +Z) is Blender -Y, origin where the game's matrix puts it.
Every random draw comes from the piece's own seeded Random.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

# the shared palette (sRGB hex), close to the game's WOOD / STONE (src/render/models/kit.ts)
PAL = {
    'wood': 0xc9a06a, 'wood_b': 0xa87f52, 'wood_dark': 0x7a5a3c, 'wood_pale': 0xe0cfa8, 'drift': 0xd9c9ae,
    'bark': 0x6e4e36, 'rope': 0xe2d2ac, 'iron': 0x4a4f5c, 'nail': 0x3c3f48, 'brass': 0xd9a03a,
    'thatch': 0xdcb062, 'thatch_alt': 0xe6c47c, 'thatch_dark': 0xb88a44, 'canvas': 0xf3e6c8, 'red': 0xd9483a, 'teal': 0x3f9a9a,
    'navy': 0x34508a, 'amber': 0xe8a84a, 'stone': 0xb8b0a8, 'stone_dark': 0x6a6460, 'ember': 0xff9a3a,
    'char': 0x3a2a22, 'paper': 0xfff4d8, 'paper_b': 0xf0e0c0, 'pot': 0x3a3a48, 'glass': 0xffd88a,
    'stone_pale': 0xe0d6c4, 'stone_warm': 0xd2b894, 'soil': 0x4a3428, 'leaf': 0x4a9a3a, 'leaf_dark': 0x2f6a2a,
    'flower_a': 0xff6a8a, 'flower_b': 0xffd24a, 'flower_c': 0xb07aff,
    'roof': 0xf4f4f4, 'paint': 0xf0f0f0, 'stripe': 0xf6f6f6, 'paving': 0xc8bca8, 'lime': 0xf2e8d2,
    'plaster': 0xe8d8b0, 'door': 0x5a3a28, 'sack': 0xd9c9a0, 'fish_a': 0xff9a7a, 'fish_b': 0xb8c8e0,
    # (lane KF) a mushroom cap and a pan-tile roof (both tinted by the game), gills, mid-brown framing timber,
    # daylight window panes, fountain water, cream trim, sail and hull paint
    'mcap': 0xf4f4f4, 'rtile': 0xf6f6f6, 'gill': 0xffdf9e, 'timber': 0x8f6844, 'pane': 0x7fb6e6, 'water': 0x5fd8e8,
    'mcap_rim': 0xd9d9d9, 'glass_w': 0xffcb76, 'cream': 0xf6e9cc, 'hull': 0x8a5a3c, 'hullred': 0xc2473a, 'sail': 0xf0e6cc, 'moss': 0x6a9a4a,
    # dressed sandstone (no painted tile: a town wall reads as clean pale blocks at a distance), two near tones
    'ashlar': 0xe8d6b4, 'ashlar_warm': 0xdfc9a4, 'ashlar_pale': 0xe9e2d2,
    # (lane KF) the Shell Dunes: a scallop's ridges and grooves, mother of pearl inside, a clam's pink, a pearl
    'shell': 0xfff0d8, 'shell_peach': 0xf8c690, 'shell_in': 0xffd2d6, 'shell_w': 0xf8ecf4, 'shell_rose': 0xf0b2c2, 'pearl': 0xfff6ea,
    # (lane KF) the Crown Stones: the obelisks' stone and their pale arrises, the lit rune
    'stone_crown': 0x989ba6, 'stone_crown_pale': 0xe2e5ee, 'rune': 0x7ffff0,
    # (lane KF) the Grinning Gull's slate sails and their seams
    'sail_gull': 0x5a6280, 'sail_gull_seam': 0x8890b0,
    'hullgull': 0x7c5236, 'iron_dark': 0x23232c,
    # (lane KF, gap list r3) Lanternroot: pale plaster for the cottage walls, lilac in the window boxes
    'daub_pale': 0xf1e4d0, 'flower_lilac': 0xb9a2f2, 'gill_line': 0xc09068,
    # (lane KF2) the handcart on Port Barnacle's quay: its painted boards and the tarp over its load; the camp fire's heart
    'cart_red': 0xc8423a, 'tarp_red': 0xe0483e, 'flame': 0xff7a24,
    # amber daub (a Glimmerfolk wall) and the lamplight that lies on it round a window or a door
    'daub': 0xf3bf74, 'spill': 0xffc070, 'sail_amber': 0xf2b644, 'root': 0x7a4a2c, 'copper': 0xd98a4a,
    # the Marigold: weathered planking, her faded red paint, her old sail
    'hullwreck': 0x74503a, 'hullmaroon': 0xa0483c, 'sail_old': 0xd8ccb0,
}


def V(x, y, z):
    return Vector((x, y, z))


def M(at=(0, 0, 0), rot=(0, 0, 0), scale=None):
    """translation @ rotation (XYZ euler, radians) @ scale"""
    m = Matrix.Translation(Vector(at))
    if any(rot):
        from mathutils import Euler
        m = m @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    if scale is not None:
        s = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
        m = m @ Matrix.Diagonal((s[0], s[1], s[2], 1.0))
    return m


def along(a, b, roll=0.0):
    """matrix at a whose local +Z points to b (length not applied)"""
    a, b = Vector(a), Vector(b)
    d = (b - a)
    q = d.to_track_quat('Z', 'X' if abs(d.normalized().z) > 0.95 else 'Y')
    m = Matrix.Translation(a) @ q.to_matrix().to_4x4()
    if roll:
        m = m @ Matrix.Rotation(roll, 4, 'Z')
    return m


class Piece:
    def __init__(self, name, seed=1, lod=0):
        self.name = name
        self.lod = lod
        self.rng = random.Random(hash_name(name) * 7 + seed)
        self.verts = []
        self.faces = []
        self.fmat = []
        self.fisl = []
        self.fbev = []
        self.fend = []
        self.fglow = []
        self.mats = []
        self.isl = 0
        self.stack = [Matrix.Identity(4)]
        # bake options
        self.floor = True
        self.ao_dist = 0.6
        self.grime = (0.35, 0.18)
        # the phone's level drops bevels narrower than this (a board's edge reads at phone size without one)
        self.lod_bevel = 0.016

    # -------------------------------------------------------------- plumbing
    @property
    def T(self):
        return self.stack[-1]

    def push(self, m):
        self.stack.append(self.T @ m)
        return self

    def pop(self):
        self.stack.pop()
        return self

    def mat(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def add_bm(self, bm, m=None, mat='wood', glow=0.0, bev_faces=(), island=True):
        """append a local bmesh at matrix m (under the push stack); faces in bev_faces get the bevel flag"""
        W = self.T @ (m if m is not None else Matrix.Identity(4))
        flip = W.determinant() < 0
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        base = len(self.verts)
        for v in bm.verts:
            self.verts.append(tuple(W @ v.co))
        endl = bm.faces.layers.int.get('end')
        bevs = set(bev_faces)
        mi = self.mat(mat) if isinstance(mat, str) else None
        if island:
            self.isl += 1
        matl = bm.faces.layers.int.get('mat')
        for f in bm.faces:
            idx = [base + v.index for v in f.verts]
            if flip:
                idx.reverse()
            self.faces.append(idx)
            if mi is None:
                # mat is a list of names indexed by the face's 'mat' layer
                self.fmat.append(self.mat(mat[f[matl]] if matl is not None else mat[0]))
            else:
                self.fmat.append(mi)
            self.fisl.append(self.isl)
            self.fbev.append(1 if f in bevs else 0)
            self.fend.append(f[endl] if endl is not None else 0)
            self.fglow.append(glow)
        bm.free()
        return self

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    # -------------------------------------------------------------- primitives
    def box(self, w, d, h, at=(0, 0, 0), rot=(0, 0, 0), mat='wood', bevel=0.02, seg=None, m=None, glow=0.0, ends='x', base=False, grid=None):
        """bevelled box w (x) by d (y) by h (z), centred at `at` (base=True: at is the bottom centre);
        `ends` names the long axis whose two faces are end grain ('x', 'y', 'z' or ''); `grid` cuts the faces
        into cells about that size, so a broad wall carries its baked occlusion across it, not only at corners"""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        if grid and not self.lod:
            for ax, ln in enumerate((w, d, h)):
                cuts = int(ln / grid)
                if cuts > 0:
                    es = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[ax]) > ln * 0.5]
                    bmesh.ops.subdivide_edges(bm, edges=es, cuts=cuts, use_grid_fill=True)
        if base:
            bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
        if ends:
            lay = bm.faces.layers.int.new('end')
            ax = 'xyz'.index(ends)
            for f in bm.faces:
                if abs(f.normal[ax]) > 0.9:
                    f[lay] = 1
        bev = self._bevel(bm, bevel, min(w, d, h), seg)
        mm = m if m is not None else M(at, rot)
        return self.add_bm(bm, mm, mat, glow, bev)

    def _bevel(self, bm, off, size, seg=None, edges=None):
        off = min(off, size * 0.3)
        if off < 0.003 or (self.lod and off < self.lod_bevel):
            return []
        if seg is None:
            seg = 1 if (self.lod or off < 0.025) else 2
        r = bmesh.ops.bevel(bm, geom=list(edges if edges is not None else bm.edges), offset=off, offset_type='OFFSET',
                            segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        return r['faces']

    def plank(self, a, b, w, t, up=(0, 0, 1), mat='wood', bevel=0.012, warp=0.0):
        """a board from a to b (its length), w wide, t thick, its wide face toward `up`"""
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        x = (b - a).normalized()
        u = Vector(up)
        y = u.cross(x).normalized()
        z = x.cross(y).normalized()
        R = Matrix((x, y, z)).transposed().to_4x4()
        R.translation = (a + b) / 2
        rot = Matrix.Rotation(warp, 4, 'X') if warp else Matrix.Identity(4)
        return self.box(L, w, t, mat=mat, bevel=bevel, m=R @ rot, ends='x')

    def cyl(self, r1, r2, h, n=8, at=(0, 0, 0), rot=(0, 0, 0), mat='wood', bevel=0.015, m=None, glow=0.0, cap=True, wobble=0.0, ends=True, endmat=None, flat=None):
        """cylinder (frustum) base at `at`, up +Z, r1 bottom, r2 top; bevelled rims; end grain on the caps"""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=n, radius1=r1, radius2=r2, depth=h)
        bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
        if wobble:
            for v in bm.verts:
                k = 1 + (self.rng.random() - 0.5) * wobble
                v.co.x *= k
                v.co.y *= k
        if flat is not None:
            # a flattened side (a log seat's top): everything past `flat` along +Y pressed onto it
            for v in bm.verts:
                v.co.y = min(v.co.y, flat)
        if ends and cap:
            lay = bm.faces.layers.int.new('end')
            ml = bm.faces.layers.int.new('mat') if endmat else None
            for f in bm.faces:
                if abs(f.normal.z) > 0.9:
                    f[lay] = 0 if endmat else 1
                    if ml is not None:
                        f[ml] = 1
            if endmat:
                mat = [mat, endmat]
        bev = []
        if cap and bevel:
            rims = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(50)]
            bev = self._bevel(bm, bevel, min(r1, r2, h / 2) if min(r1, r2) > 0 else h / 2, 1, rims)
        return self.add_bm(bm, m if m is not None else M(at, rot), mat, glow, bev)

    def post(self, a, b, r, mat='wood_dark', n=None, taper=0.88, bevel=0.02, wobble=0.06, roll=0.0, endmat=None, flat=None):
        """a round post (pole, log) from a to b, its radius r at a tapering to r*taper"""
        a, b = Vector(a), Vector(b)
        n = n or (6 if self.lod else 8)
        return self.cyl(r, r * taper, (b - a).length, n, mat=mat, bevel=bevel, m=along(a, b, roll), wobble=wobble, endmat=endmat, flat=flat)

    def ico(self, r, at=(0, 0, 0), sub=1, mat='stone', scale=(1, 1, 1), rot=(0, 0, 0), glow=0.0, jitter=0.0):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        if jitter:
            for v in bm.verts:
                v.co *= 1 + (self.rng.random() - 0.5) * jitter
        return self.add_bm(bm, M(at, rot, scale), mat, glow)

    def lathe(self, prof, n=12, at=(0, 0, 0), rot=(0, 0, 0), mat='pot', glow=0.0, scale=None, m=None):
        """surface of revolution about +Z from (r, z) pairs; r = 0 points close the ends"""
        bm = bmesh.new()
        rings = []
        for r, z in prof:
            if r <= 1e-4:
                rings.append([bm.verts.new((0, 0, z))])
            else:
                rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
        for A, B in zip(rings, rings[1:]):
            if len(A) == 1 and len(B) == 1:
                continue
            for i in range(n):
                j = (i + 1) % n
                if len(A) == 1:
                    bm.faces.new((A[0], B[i], B[j]))
                elif len(B) == 1:
                    bm.faces.new((A[i], B[0], A[j]))
                else:
                    bm.faces.new((A[i], B[i], B[j], A[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add_bm(bm, m if m is not None else M(at, rot, scale), mat, glow)

    def torus(self, R, r, at=(0, 0, 0), rot=(0, 0, 0), mat='rope', n=None, tube=None, scale=None, m=None):
        n = n or (10 if self.lod else 14)
        tube = tube or (4 if self.lod else 5)
        bm = bmesh.new()
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            ring.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                         for b in [2 * math.pi * k / tube for k in range(tube)]])
        for i in range(n):
            A, B = ring[i], ring[(i + 1) % n]
            for k in range(tube):
                l = (k + 1) % tube
                bm.faces.new((A[k], B[k], B[l], A[l]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add_bm(bm, m if m is not None else M(at, rot, scale), mat)

    def tube(self, pts, r, mat='rope', n=None, closed=True, twist=True, r_end=None, glow=0.0):
        """rope through points (Catmull-Rom smoothed); a rope is banded light/dark every ring so it reads as twisted strands"""
        n = n or (4 if self.lod else 6)
        P = [Vector(p) for p in pts]
        P = catmull(P, 3 if len(P) > 2 else 1)
        bm = bmesh.new()
        rings = []
        prev = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if prev is None:
                prev = t.orthogonal().normalized()
            nrm = (prev - t * prev.dot(t)).normalized()
            prev = nrm
            bn = t.cross(nrm)
            rr = r if r_end is None else r + (r_end - r) * i / max(1, len(P) - 1)
            ph = (i * 0.9) if twist else 0
            rings.append([bm.verts.new(p + (nrm * math.cos(2 * math.pi * k / n + ph) + bn * math.sin(2 * math.pi * k / n + ph)) * rr) for k in range(n)])
        for A, B in zip(rings, rings[1:]):
            for k in range(n):
                l = (k + 1) % n
                bm.faces.new((A[k], A[l], B[l], B[k]))
        if closed:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.verts.index_update()
        # strands: every other ring band a shade darker (the 'rope_b' material)
        lay = bm.faces.layers.int.new('mat')
        for f in bm.faces:
            zc = sum(v.index for v in f.verts) // len(f.verts) // n
            f[lay] = zc % 2 if twist else 0
        return self.add_bm(bm, None, [mat, mat + '_b'] if twist else [mat], glow)

    def timber(self, pts, w, t, normal, mat='wood_b', chamfer=0.022):
        """a bent timber swept along points: a w x t section with chamfered corners (the chamfers lit as bevels),
        its t side facing `normal(i)` (a vector per point), end grain on both cut ends"""
        P = [Vector(p) for p in pts]
        c = min(chamfer, w * 0.3, t * 0.3)
        sec = [(w / 2 - c, t / 2), (w / 2, t / 2 - c), (w / 2, -t / 2 + c), (w / 2 - c, -t / 2),
               (-w / 2 + c, -t / 2), (-w / 2, -t / 2 + c), (-w / 2, t / 2 - c), (-w / 2 + c, t / 2)]
        bev_seg = {0, 2, 4, 6}  # the section edges 0-1, 2-3, 4-5, 6-7 are the chamfers
        bm = bmesh.new()
        rings = []
        for i, p in enumerate(P):
            tg = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            nrm = Vector(normal(i))
            nrm = (nrm - tg * nrm.dot(tg)).normalized()
            bn = tg.cross(nrm)
            rings.append([bm.verts.new(p + bn * x + nrm * y) for x, y in sec])
        lay = bm.faces.layers.int.new('end')
        bevs = []
        for A, B in zip(rings, rings[1:]):
            for k in range(8):
                l = (k + 1) % 8
                f = bm.faces.new((A[k], A[l], B[l], B[k]))
                if k in bev_seg:
                    bevs.append(f)
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            f = bm.faces.new(list(reversed(ring)) if rev else ring)
            f[lay] = 1
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add_bm(bm, None, mat, 0.0, bevs)

    def rope(self, a, b, sag=0.15, r=0.02, mat='rope'):
        a, b = Vector(a), Vector(b)
        k = 6
        pts = [a.lerp(b, i / k) - V(0, 0, sag * math.sin(math.pi * i / k)) for i in range(k + 1)]
        return self.tube(pts, r, mat)

    def lash(self, at, axis, R, r=0.016, turns=3, gap=None, mat='rope'):
        """rope wraps round a post at `at`, the post running along `axis`"""
        gap = gap or r * 2.1
        m = along(V(*at), V(*at) + Vector(axis))
        for i in range(turns):
            self.torus(R + r * 0.6, r, mat=mat, m=m @ M((0, 0, (i - (turns - 1) / 2) * gap)))
        return self

    def nail(self, at, normal=(0, -1, 0), r=0.012):
        """a nail head proud of a face (dropped on the phone)"""
        if self.lod:
            return self
        a = Vector(at)
        return self.cyl(r, r * 0.8, r * 0.8, 5, mat='nail', bevel=0, m=along(a, a + Vector(normal)), ends=False)

    def sheet(self, nu, nv, fn, mat_fn, thick=0.02, both=True):
        """cloth: a grid of fn(u, v) -> point; mat_fn(i, j) -> material name; given thickness by a solidify"""
        bm = bmesh.new()
        grid = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        lay = bm.faces.layers.int.new('mat')
        names = []
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
                nm = mat_fn(i, j)
                if nm not in names:
                    names.append(nm)
                f[lay] = names.index(nm)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if thick > 0:
            res = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
            del res
        return self.add_bm(bm, None, names)


def hash_name(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xffffffff
    return h


def catmull(P, sub):
    if sub <= 1 or len(P) < 3:
        return P
    out = []
    for i in range(len(P) - 1):
        p0 = P[max(i - 1, 0)]; p1 = P[i]; p2 = P[i + 1]; p3 = P[min(i + 2, len(P) - 1)]
        for k in range(sub):
            t = k / sub
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    out.append(P[-1])
    return out


# ------------------------------------------------------------------ compound pieces

def deck_boards(P, w, d, z, n=None, t=0.07, gap=0.025, mat='wood', along_y=True, nails=True, ragged=0.06):
    """boards across a rectangle w (x) by d (y) at top height z: separate planks with gaps and ragged ends"""
    if along_y:
        n = n or max(2, round(w / 0.24))
        pw = w / n
        for i in range(n):
            x = -w / 2 + pw * (i + 0.5)
            e0 = (P.rng.random() - 0.5) * ragged
            e1 = (P.rng.random() - 0.5) * ragged
            P.plank(V(x, -d / 2 + e0, z - t / 2), V(x, d / 2 + e1, z - t / 2), pw - gap, t, mat=mat if i % 3 else mat + '_alt',
                    warp=(P.rng.random() - 0.5) * 0.05)
    else:
        n = n or max(2, round(d / 0.24))
        pw = d / n
        for i in range(n):
            y = -d / 2 + pw * (i + 0.5)
            e0 = (P.rng.random() - 0.5) * ragged
            e1 = (P.rng.random() - 0.5) * ragged
            P.plank(V(-w / 2 + e0, y, z - t / 2), V(w / 2 + e1, y, z - t / 2), pw - gap, t, mat=mat if i % 3 else mat + '_alt',
                    warp=(P.rng.random() - 0.5) * 0.05)
    return n


# thatch: tuned by Lane A's pass if wanted; every number that shapes a roof is here
THATCH = {
    'strand': 0.075,       # column width across the roof, desktop (m)
    'strand_lod': 0.2,     # the phone's
    'tuft': (0.04, 0.17),  # how far a tuft hangs below the course's hem (m), random in this range
    'overlap': 1.75,       # a course's length up the slope, in course steps (above 1: it lies under the next)
    'eave_k': 1.6,         # the eave course: this much thicker, and it overhangs by `eave_out`
    'eave_out': 0.22,
    'streak': 0.14,        # share of strands drawn a lighter straw
}


def thatch_slope(P, top, bottom, width, rows, thick=0.14, mat='thatch'):
    """a roof slope of thatch from `bottom` (the eave line's centre) up to `top` (the ridge's centre): courses
    laid from the eave up, each one overlapping the next, its hem a ragged fringe of tufts; the eave course
    thicker and overhanging"""
    top, bottom = Vector(top), Vector(bottom)
    up = (top - bottom)
    L = up.length
    upn = up.normalized()
    side = upn.cross(V(0, 0, 1)).normalized()
    out = side.cross(upn).normalized()
    if out.z < 0:
        out = -out
    step = L / rows
    cols = max(8, round(width / (THATCH['strand_lod'] if P.lod else THATCH['strand'])))
    for r in range(rows):
        eave = r == 0
        foot = bottom + upn * (step * r - (THATCH['eave_out'] if eave else 0)) + out * (thick * 0.6 * r / rows)
        ln = min(step * THATCH['overlap'], L - step * r + 0.05) + (THATCH['eave_out'] if eave else 0)
        _course(P, foot, upn, side, out, width + (0.12 if eave else 0), ln, thick * (THATCH['eave_k'] if eave else 1), cols, r, mat)
    return P


def _course(P, foot, upn, side, out, width, ln, th, cols, row, mat):
    """one course of thatch, one piece across `width`: from its hem at `foot` up the slope `ln`. Across, the
    straw runs in strands (alternately proud, a few streaked lighter or darker); along, the profile is the
    underside, the hem's face ending in a tuft of uneven length, then the back thinning up the slope"""
    rnd = P.rng
    names = [mat, mat + '_alt', mat + '_dark']
    # (along the slope, thickness fraction, band): band 0 underside, 1 the hem's face, 2 the back
    prof = [(0.14, 0.0, 0), (None, 0.35, 1), (0.05, 1.0, 2), (0.45, 0.7, 2), (ln, 0.06, 2)]
    if P.lod:
        prof.pop(3)
    bm = bmesh.new()
    ml = bm.faces.layers.int.new('mat')
    grid = []
    streak = []
    for c in range(cols + 1):
        u = -width / 2 + width * c / cols
        lo, hi = THATCH['tuft']
        tuft = lo + (hi - lo) * rnd.random() ** 1.5
        # bundles: the straw swells and dips gently across the course, never in a regular pleat
        proud = 1.0 + 0.14 * math.sin(c * 0.85 + row * 1.9) + 0.1 * (rnd.random() - 0.5)
        col = []
        for (a, k, band) in prof:
            y = -tuft if a is None else a
            col.append(bm.verts.new((u, y, k * th * (proud if k > 0.3 else 1.0))))
        grid.append(col)
        x = rnd.random()
        streak.append(1 if x < THATCH['streak'] else 0)
    for i in range(cols):
        for j in range(len(prof) - 1):
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
            band = prof[j][2]
            f[ml] = 2 if band == 0 else 1 if band == 1 else streak[i]
    for g, rev in ((grid[0], True), (grid[-1], False)):
        f = bm.faces.new(list(reversed(g)) if rev else g)
        f[ml] = 2
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    R = Matrix((side, upn, out)).transposed().to_4x4()
    R.translation = foot
    P.add_bm(bm, R, names)


def barrel(P, at=(0, 0, 0), h=0.9, r=0.3, bulge=0.08, staves=None, mat='wood_b', hoop='iron', rot=0.0):
    """separate staves with gaps following the bulge, two hoops, a lid of boards"""
    staves = staves or (10 if P.lod else 14)
    rings = 4 if P.lod else 6
    at = Vector(at)
    T = M(at, (0, 0, rot))
    for s in range(staves):
        a0 = 2 * math.pi * s / staves + 0.012
        a1 = 2 * math.pi * (s + 1) / staves - 0.012
        bm = bmesh.new()
        outer = []
        inner = []
        for k in range(rings + 1):
            z = h * k / rings
            rr = r + bulge * math.sin(math.pi * k / rings)
            outer.append([bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)) for a in (a0, (a0 + a1) / 2, a1)])
            inner.append([bm.verts.new(((rr - 0.03) * math.cos(a), (rr - 0.03) * math.sin(a), z)) for a in (a0, a1)])
        for k in range(rings):
            A, B = outer[k], outer[k + 1]
            bm.faces.new((A[0], A[1], B[1], B[0]))
            bm.faces.new((A[1], A[2], B[2], B[1]))
            bm.faces.new((A[2], inner[k][1], inner[k + 1][1], B[2]))
            bm.faces.new((inner[k][0], A[0], B[0], inner[k + 1][0]))
        lay = bm.faces.layers.int.new('end')
        f = bm.faces.new((outer[-1][0], outer[-1][1], outer[-1][2], inner[-1][1], inner[-1][0]))
        f[lay] = 1
        f = bm.faces.new((inner[0][0], inner[0][1], outer[0][2], outer[0][1], outer[0][0]))
        f[lay] = 1
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, T, mat if s % 3 else mat + '_alt')
    for hz in (0.18, 0.82) if P.lod else (0.12, 0.3, 0.7, 0.88):
        z = h * hz
        rr = r + bulge * math.sin(math.pi * hz) + 0.012
        P.cyl(rr, rr, 0.045, 18 if not P.lod else 12, mat=hoop, bevel=0.008, m=T @ M((0, 0, z - 0.022)), ends=False)
    # lid
    n = 4
    for i in range(n):
        x = -r * 0.9 + (2 * r * 0.9) * (i + 0.5) / n
        half = math.sqrt(max(0.0, (r * 0.95) ** 2 - x * x))
        P.box(2 * r * 0.9 / n - 0.012, 2 * half, 0.04, at=(0, 0, 0), mat=mat, bevel=0.008, m=T @ M((x, 0, h - 0.04)), ends='y')
    return P


def crate(P, s=1.0, at=(0, 0, 0), mat='wood', frame='wood_dark', rot=0.0, nails=True):
    """slatted crate: frame boards on every edge, slats with gaps between, a diagonal brace on the sides, nails"""
    T = M(at, (0, 0, rot))
    P.push(T)
    fw = 0.09 * s
    ft = 0.05 * s
    h = s
    # slats on four sides and the top
    ns = 4
    for side in range(4):
        R = Matrix.Rotation(side * math.pi / 2, 4, 'Z')
        P.push(R)
        for i in range(ns):
            z = fw + (h - 2 * fw) * (i + 0.5) / ns
            P.box(s - 2 * fw + 0.01, 0.03 * s, (h - 2 * fw) / ns - 0.025 * s, at=(0, -s / 2 + 0.03 * s, z), mat=mat if (i + side) % 3 else mat + '_alt', bevel=0.008)
        # frame: verticals and the top and bottom rails, proud of the slats
        for x in (-1, 1):
            P.box(fw, ft, h, at=(x * (s / 2 - fw / 2), -s / 2 + ft / 2 - 0.01 * s, h / 2), mat=frame, bevel=0.012, ends='z')
        for z in (fw / 2, h - fw / 2):
            P.box(s - 2 * fw, ft, fw, at=(0, -s / 2 + ft / 2 - 0.01 * s, z), mat=frame, bevel=0.012)
        # brace
        dl = math.hypot(s - 2 * fw, h - 2 * fw)
        ang = math.atan2(h - 2 * fw, s - 2 * fw) * (1 if side % 2 else -1)
        P.box(dl - 0.04 * s, ft * 0.9, fw * 0.8, mat=frame, bevel=0.01, m=M((0, -s / 2 + ft / 2 - 0.012 * s, h / 2), (0, ang, 0)))
        if nails:
            for x in (-1, 1):
                for z in (fw / 2, h - fw / 2):
                    P.nail((x * (s / 2 - fw / 2), -s / 2 - 0.012 * s - 0.004, z), r=0.011 * s)
        P.pop()
    # top: boards
    for i in range(ns):
        y = -s / 2 + fw + (s - 2 * fw) * (i + 0.5) / ns
        P.box(s - 0.02, (s - 2 * fw) / ns - 0.02 * s, 0.035 * s, at=(0, y, h - 0.02 * s), mat=mat if i % 2 else mat + '_alt', bevel=0.008)
    P.pop()
    return P


def stone_block(P, w, d, h, at=(0, 0, 0), rot=(0, 0, 0), mat='stone', chamfer=0.05, jitter=0.04):
    """a dressed stone with a chamfer and a slightly uneven body"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    for v in bm.verts:
        v.co += V((P.rng.random() - 0.5) * jitter, (P.rng.random() - 0.5) * jitter, (P.rng.random() - 0.5) * jitter)
    bev = P._bevel(bm, chamfer, min(w, d, h), 1)
    return P.add_bm(bm, M(at, rot), mat, 0.0, bev)


def pebble(P, r, at, mat='stone', flat=0.6, rot=0.0):
    """a rounded beach stone"""
    return P.ico(r, at=at, sub=1 if P.lod else 2, mat=mat, scale=(1.0 + 0.2 * P.rng.random(), 0.9, flat), rot=(0, 0, rot), jitter=0.18)


def build_object(P):
    """the piece as a Blender mesh object with its face attributes"""
    me = bpy.data.meshes.new(P.name)
    me.from_pydata(P.verts, [], P.faces)
    me.validate(clean_customdata=False)
    nf = len(me.polygons)
    if nf != len(P.faces):
        # name the culprits: faces that repeat a vertex, or repeat another face
        seen, bad = {}, []
        for i, f in enumerate(P.faces):
            key = tuple(sorted(f))
            if len(set(f)) < len(f) or key in seen:
                bad.append(f'{P.mats[P.fmat[i]]}#isl{P.fisl[i]}')
            seen[key] = i
        raise RuntimeError(f'{P.name}: {len(P.faces)} faces in, {nf} kept by validate; suspects: {bad[:8]}')
    for name, vals, typ in (('k_mat', P.fmat, 'INT'), ('k_isl', P.fisl, 'INT'), ('k_bev', P.fbev, 'INT'), ('k_end', P.fend, 'INT'), ('k_glow', P.fglow, 'FLOAT')):
        a = me.attributes.new(name, typ, 'FACE')
        a.data.foreach_set('value', vals)
    obj = bpy.data.objects.new(P.name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj
