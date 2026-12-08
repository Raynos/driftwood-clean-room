"""
Port Barnacle, rebuilt as authored pieces (docs/REMASTER-PLAN.md Phase 4c; the target is
docs/look/targets/port-barnacle-d.jpg). Each piece keeps the place, size and role of the primitive it
replaces in src/render/sitesSurface.ts port() (the code still lays every collider, light and anchor);
its origin is the matrix the code places it with. Roofs, shutters and flower boxes are baked near white
in 'roof' / 'paint' materials and the game tints them per house (KitPlace.tint), so one house serves
every roof colour.

Blender axes: Z up, the piece's front (game +Z) is -Y.

    bash tools/blender/build.sh port
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
from mathutils import Matrix  # noqa: E402

from lib.kit import M, V, stone_block  # noqa: E402
from lib.runner import run  # noqa: E402
from sets.camp import awning  # noqa: E402

PI = math.pi

# a town house's proportions, as src/render/sitesSurface.ts house() lays them
HOUSE = {
    'plinth': 0.5,       # stone plinth height (its top at 0.3)
    'ground': 2.6,       # ground storey (0.3 .. 2.9)
    'jetty': 0.25,       # how far the upper storey oversails the ground storey on every side
    'upper': 2.3,        # upper storey (3.05 .. 5.35)
    'pitch': 0.55,       # roof rise as a share of the upper storey's smaller side
    'eave': 0.45,        # roof overhang
    'shingle': (0.42, 0.40),  # shingle width, exposed course height (desktop)
    'shingle_lod': (0.7, 0.62),
    'timber': 0.16,      # half-timber width
}


# ---------------------------------------------------------------- pieces of a house

def ashlar(P, w, h, d, at, rot=(0, 0, 0), mat='stone', chamfer=0.04, jitter=0.02):
    """a dressed stone whose outer face (-Y, local) is chamfered (the hidden faces are not)"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    for v in bm.verts:
        v.co += V((P.rng.random() - 0.5) * jitter, (P.rng.random() - 0.5) * jitter * 0.5, (P.rng.random() - 0.5) * jitter)
    bm.edges.ensure_lookup_table()
    edges = [e for e in bm.edges if all(v.co.y < 0 for v in e.verts)]
    bev = P._bevel(bm, chamfer, min(w, d, h), 1, edges=edges)
    return P.add_bm(bm, M(at, rot), mat, 0.0, bev)


def stone_course(P, x0, x1, y, z, h, out=-1, mat='stone', size=(0.6, 1.0), deep=0.3):
    """a course of stones along x from x0 to x1 at depth y, its bottom at z; out=-1 faces -Y"""
    x = x0
    while x < x1 - 0.05:
        ln = min(size[0] + (size[1] - size[0]) * P.rng.random(), x1 - x)
        if x1 - x - ln < 0.3:
            ln = x1 - x
        m = mat if P.rng.random() > 0.3 else mat + '_alt'
        ashlar(P, ln - 0.03, h - 0.03, deep, ((x + x + ln) / 2, y, z + h / 2), (0, 0, 0 if out < 0 else PI), mat=m)
        x += ln


def ring_courses(P, cx, cy, w, d, z0, h, rows, mat='stone'):
    """stone courses round a w x d rectangle, each row offset from the last"""
    for r in range(rows):
        z = z0 + r * h
        stone_course(P, -w / 2 + cx, w / 2 + cx, cy - d / 2, z, h, -1, mat)
        stone_course(P, -w / 2 + cx, w / 2 + cx, cy + d / 2, z, h, 1, mat)
        # the sides: the same, turned
        P.push(M((cx, cy, 0), (0, 0, PI / 2)))
        stone_course(P, -d / 2 + 0.15, d / 2 - 0.15, -w / 2, z, h, 1, mat)
        stone_course(P, -d / 2 + 0.15, d / 2 - 0.15, w / 2, z, h, -1, mat)
        P.pop()


def timber_frame(P, w, h, y, z0, bays, out=-1, braces=True, skip=()):
    """half-timbering on a wall plane y (out=-1: the front, facing -Y): sole and head plates, posts at
    the bay lines, a mid rail, and a brace across each bay not in `skip` (a window or a door's bay)"""
    t = HOUSE['timber']
    yy = y + out * 0.02
    P.box(w + 0.04, t, t, at=(0, yy, z0 + t / 2), mat='wood_dark', bevel=0.022)
    P.box(w + 0.04, t, t, at=(0, yy, z0 + h - t / 2), mat='wood_dark', bevel=0.022)
    xs = [-w / 2 + w * i / bays for i in range(bays + 1)]
    for x in xs:
        P.box(t, t, h - 2 * t, at=(min(max(x, -w / 2 + t / 2), w / 2 - t / 2), yy, z0 + h / 2), mat='wood_dark', bevel=0.022, ends='z')
    for i in range(bays):
        if i in skip:
            continue
        a, b = xs[i] + t / 2, xs[i + 1] - t / 2
        P.box(b - a, t * 0.85, t * 0.8, at=((a + b) / 2, yy, z0 + h * 0.5), mat='wood_dark', bevel=0.02)
        if braces:
            s = 1 if i % 2 else -1
            pa = V((a if s > 0 else b), yy, z0 + t)
            pb = V((b if s > 0 else a), yy, z0 + h * 0.5 - t * 0.4)
            P.plank(pa, pb, t * 0.8, t * 0.85, up=(0, out, 0), mat='wood_dark', bevel=0.02)


def window(P, x, y, z, w, h, out=-1, shutters=True, box=False):
    """a lit casement with a frame, a cross mullion, a sill, open shutters ('paint', tinted) and a flower box"""
    t = 0.09
    P.box(w, 0.05, h, at=(x, y + out * 0.0, z), mat='glass', bevel=0, glow=0.32)
    for s in (1, -1):
        P.box(t, 0.12, h + 2 * t, at=(x + s * (w / 2 + t / 2), y + out * 0.04, z), mat='wood_dark', bevel=0.02, ends='z')
        P.box(w + 2 * t, 0.12, t, at=(x, y + out * 0.04, z + s * (h / 2 + t / 2)), mat='wood_dark', bevel=0.02)
    P.box(0.045, 0.07, h, at=(x, y + out * 0.05, z), mat='wood_dark', bevel=0)
    P.box(w, 0.07, 0.045, at=(x, y + out * 0.05, z + h * 0.08), mat='wood_dark', bevel=0)
    P.box(w + 0.36, 0.2, 0.07, at=(x, y + out * 0.1, z - h / 2 - t - 0.03), mat='stone_pale', bevel=0.02)
    if shutters:
        for s in (1, -1):
            sx = x + s * (w / 2 + t + w * 0.27)
            planks = 1 if P.lod else 2
            for k in range(planks):
                pw = w * 0.5 / planks
                P.box(pw - 0.012, 0.045, h + 0.1, at=(sx - w * 0.25 + pw * (k + 0.5), y + out * 0.07, z), mat='paint' if k % 2 else 'paint_alt', bevel=0.012, ends='z')
            for zz in (z - h * 0.3, z + h * 0.3):
                P.box(w * 0.5, 0.03, 0.06, at=(sx, y + out * 0.1, zz), mat='paint_dark', bevel=0)
    if box:
        bz = z - h / 2 - t - 0.2
        P.box(w + 0.3, 0.3, 0.24, at=(x, y + out * 0.22, bz), mat='paint_dark', bevel=0.02)
        P.box(w + 0.18, 0.2, 0.04, at=(x, y + out * 0.22, bz + 0.12), mat='soil', bevel=0)
        n = 3 if P.lod else 5
        for i in range(n):
            fx = x - (w + 0.1) / 2 + (w + 0.1) * (i + 0.5) / n
            P.ico(0.09 + 0.03 * P.rng.random(), at=(fx, y + out * (0.2 + 0.06 * P.rng.random()), bz + 0.2), sub=0 if P.lod else 1, mat='leaf' if i % 2 else 'leaf_dark', scale=(1.2, 1, 0.8))
            if i % 2 == 0 or not P.lod:
                P.ico(0.06, at=(fx + 0.04, y + out * 0.3, bz + 0.27 + 0.04 * P.rng.random()), sub=0, mat=['flower_a', 'flower_b', 'flower_c'][i % 3])


def door(P, x, y, z0, w=0.95, h=1.8, out=-1):
    """a plank door in a frame under a lintel, a brass ring, a step"""
    n = 4
    for k in range(n):
        pw = w / n
        P.box(pw - 0.015, 0.06, h, at=(x - w / 2 + pw * (k + 0.5), y + out * 0.0, z0 + h / 2), mat='door' if k % 2 else 'door_alt', bevel=0.012, ends='z')
    for zz in (z0 + 0.35, z0 + h - 0.35):
        P.box(w - 0.08, 0.04, 0.1, at=(x, y + out * 0.05, zz), mat='door_dark', bevel=0.01)
    t = 0.13
    for s in (1, -1):
        P.box(t, 0.16, h + t, at=(x + s * (w / 2 + t / 2), y + out * 0.04, z0 + (h + t) / 2), mat='wood_dark', bevel=0.022, ends='z')
    P.box(w + 2 * t + 0.16, 0.2, t + 0.04, at=(x, y + out * 0.06, z0 + h + t / 2), mat='wood_dark', bevel=0.022)
    P.torus(0.06, 0.012, at=(x + w * 0.3, y + out * 0.08, z0 + h * 0.5), rot=(PI / 2, 0, 0), mat='brass', n=10, tube=4)
    P.box(w + 0.4, 0.45, 0.14, at=(x, y + out * 0.3, z0 - 0.07), mat='stone_pale', bevel=0.022)


def shingle_slope(P, x0, x1, top, bottom, mat='roof'):
    """a roof slope of overlapping shingles: courses from the eave up, each shingle its own slab, the courses
    staggered, every butt lifted a little proud; `top`/`bottom` are the ridge and eave points (y, z) at x"""
    sw, sh = HOUSE['shingle_lod' if P.lod else 'shingle']
    ty, tz = top
    by, bz = bottom
    L = math.hypot(ty - by, tz - bz)
    rows = max(3, round(L / sh))
    u = V(0, (ty - by) / L, (tz - bz) / L)   # up the slope
    nrm = V(0, -u.z, u.y) if by < ty else V(0, u.z, -u.y)  # out of the roof
    if nrm.z < 0:
        nrm = -nrm
    for r in range(rows):
        s = (r + 0.5) * L / rows
        ln = L / rows * 1.45
        base = V(0, by, bz) + u * s + nrm * (0.05 + 0.012 * (r % 2))
        off = (sw * 0.5) if r % 2 else 0
        x = x0 - off
        while x < x1:
            xa, xb = max(x, x0), min(x + sw, x1)
            if xb - xa > 0.06:
                lift = 0.06 + 0.04 * P.rng.random()
                k = P.rng.random()
                m = mat if k > 0.45 else (mat + '_alt' if k > 0.12 else mat + '_dark')
                c = base + V((xa + xb) / 2, 0, 0)
                bm = bmesh.new()
                bmesh.ops.create_cube(bm, size=1.0)
                bmesh.ops.scale(bm, vec=(xb - xa - 0.025, ln, 0.05), verts=bm.verts)
                # the butt (the down-slope end) lifts proud of the course below
                for v in bm.verts:
                    if v.co.y < 0:
                        v.co.z += lift
                # local +Y runs up the slope, +Z out of it
                P.add_bm(bm, M(c) @ _basis(V(1, 0, 0), u, nrm), m, 0.0, butt_bevel(P, bm))
            x += sw


def butt_bevel(P, bm):
    """bevel a shingle slab's butt: the edge along its down-slope (-Y), top (+Z) side, the one the light catches"""
    bm.edges.ensure_lookup_table()
    es = [e for e in bm.edges if all(v.co.y < 0 and v.co.z > 0 for v in e.verts)]
    return P._bevel(bm, 0.015, 0.05, 1, edges=es)


def _basis(X, Y, Z):
    """the rotation whose columns are X, Y, Z"""
    return Matrix(((X.x, Y.x, Z.x, 0), (X.y, Y.y, Z.y, 0), (X.z, Y.z, Z.z, 0), (0, 0, 0, 1)))


def chimney(P, x, y, z0, z1, w=0.62):
    """a stone stack in staggered courses, a cap slab and a pot"""
    h = 0.42 if P.lod else 0.28
    z = z0
    r = 0
    while z < z1 - 0.05:
        o = 0.04 if r % 2 else -0.04
        stone_block(P, w + 0.02 * P.rng.random(), w, h - 0.025, at=(x + o, y, z + h / 2), mat='stone' if r % 3 else 'stone_alt', chamfer=0.03, jitter=0.03)
        z += h
        r += 1
    P.box(w + 0.18, w + 0.18, 0.1, at=(x, y, z + 0.05), mat='stone_dark', bevel=0.02)
    P.cyl(0.13, 0.11, 0.3, 8, at=(x, y, z + 0.1), mat='pot', bevel=0.01)


def house(P, w=4.4, d=3.8):
    """a two-storey harbour house: a stone plinth, a half-timbered ground storey with a plank door and a lit
    window over a flower box, an oversailing upper storey on joist ends with shuttered windows, timbered
    gables, a shingled roof (tinted per house) with a ridge of capping tiles and barge boards, a stone
    chimney. Door on the front (game +z), as house() in sitesSurface.ts"""
    P.ao_dist = 1.0
    P.atlas = True  # shaded per pixel from a baked atlas (lib/bake.py), not only per vertex
    P.lod_bevel = 0.03  # the phone's house keeps only its broad bevels (a whole street of them is in view)
    H = HOUSE
    jz0 = 0.3
    gz1 = jz0 + H['ground']            # 2.9
    uz0 = gz1 + 0.15                     # 3.05
    uz1 = uz0 + H['upper']               # 5.35
    W, D = w + 2 * H['jetty'], d + 2 * H['jetty']
    rh = min(W, D) * H['pitch']
    ov = H['eave']
    ridge = uz1 + rh
    # plinth
    if P.lod:
        P.box(w + 0.3, d + 0.3, 0.5, at=(0, 0, 0.05), mat='stone', bevel=0.05)
    else:
        P.box(w + 0.1, d + 0.1, 0.5, at=(0, 0, 0.05), mat='stone_dark', bevel=0)
        ring_courses(P, 0, 0, w + 0.3, d + 0.3, -0.2, 0.25, 2)
    # ground storey: lime plaster between the timbers
    P.box(w, d, H['ground'], at=(0, 0, jz0 + H['ground'] / 2), mat='lime', bevel=0, grid=0.8)
    dx, wx = -w * 0.2, w * 0.22
    bays = 4 if w < 5.5 else 6
    db = int((dx + w / 2) / (w / bays))
    wb = int((wx + w / 2) / (w / bays))
    for out in (-1, 1):
        P.push(M((0, 0, 0), (0, 0, 0 if out < 0 else PI)))
        timber_frame(P, w, H['ground'], -d / 2, jz0, bays, skip=(db, wb) if out < 0 else (1,))
        P.pop()
    for sx in (1, -1):
        P.push(M((0, 0, 0), (0, 0, sx * PI / 2)))
        timber_frame(P, d, H['ground'], -w / 2, jz0, 2 if d < 4.2 else 3)
        P.pop()
    door(P, dx, -d / 2 - 0.03, jz0)
    window(P, wx, -d / 2 - 0.03, jz0 + 1.4, 0.9, 0.9, shutters=False, box=True)
    window(P, 0.4, d / 2 + 0.03, jz0 + 1.5, 0.7, 0.7, out=1, shutters=False)
    # the jetty: a floor beam on joist ends that carry the upper storey out
    P.box(w + 0.25, d + 0.25, 0.2, at=(0, 0, gz1 + 0.05), mat='wood_dark', bevel=0.022)
    n = int(w / (0.8 if P.lod else 0.55))
    for i in range(n + 1):
        x = -w / 2 + w * i / n
        for s in (1, -1):
            P.box(0.13, 0.36, 0.17, at=(x, s * (d / 2 + 0.12), gz1 + 0.1), mat='wood_b', bevel=0.02, ends='y')
    # upper storey
    P.box(W, D, H['upper'], at=(0, 0, uz0 + H['upper'] / 2), mat='lime_alt', bevel=0, grid=0.8)
    ux = W / 2 - 0.9
    ubays = 4 if W < 5.8 else 6
    for out in (-1, 1):
        P.push(M((0, 0, 0), (0, 0, 0 if out < 0 else PI)))
        timber_frame(P, W, H['upper'], -D / 2, uz0, ubays, skip=(0, ubays - 1) if out < 0 else (1, 2))
        P.pop()
    for sx in (1, -1):
        P.push(M((0, 0, 0), (0, 0, sx * PI / 2)))
        timber_frame(P, D, H['upper'], -W / 2, uz0, 2, skip=(0,) if sx > 0 else ())
        P.pop()
    for s in (1, -1):
        window(P, s * ux, -D / 2 - 0.03, uz0 + H['upper'] * 0.58, 0.7, 0.75, box=not P.lod or s < 0)
    window(P, 0.0, D / 2 + 0.03, uz0 + H['upper'] * 0.58, 0.7, 0.75, out=1)
    # gables: plaster triangles with a king post and a collar
    for sx in (1, -1):
        bm = bmesh.new()
        a = bm.verts.new((sx * (W / 2 - 0.02), -D / 2, uz1))
        b = bm.verts.new((sx * (W / 2 - 0.02), D / 2, uz1))
        c = bm.verts.new((sx * (W / 2 - 0.02), 0, ridge))
        a2 = bm.verts.new((sx * (W / 2 - 0.3), -D / 2, uz1))
        b2 = bm.verts.new((sx * (W / 2 - 0.3), D / 2, uz1))
        c2 = bm.verts.new((sx * (W / 2 - 0.3), 0, ridge))
        bm.faces.new((a, b, c) if sx > 0 else (c, b, a))
        bm.faces.new((a, c, c2, a2) if sx > 0 else (a2, c2, c, a))
        bm.faces.new((c, b, b2, c2) if sx > 0 else (c2, b2, b, c))
        P.add_bm(bm, None, 'lime')
        gx = sx * (W / 2 + 0.01)
        P.box(0.14, 0.14, rh - 0.1, at=(gx, 0, uz1 + (rh - 0.1) / 2), mat='wood_dark', bevel=0.02, ends='z')
        P.box(0.14, D * 0.5, 0.14, at=(gx, 0, uz1 + rh * 0.5), mat='wood_dark', bevel=0.02)
        for s in (1, -1):
            P.plank(V(gx, s * D * 0.22, uz1 + 0.08), V(gx, s * D * 0.08, uz1 + rh * 0.45), 0.12, 0.12, up=(1, 0, 0), mat='wood_dark', bevel=0.02)
    # roof: an underlay, shingle courses, barge boards, capping tiles along the ridge
    x0, x1 = -W / 2 - ov, W / 2 + ov
    for s in (1, -1):
        top = (0.0, ridge)
        bot = (s * (D / 2 + ov), uz1 - 0.15)
        ang = math.atan2(ridge - (uz1 - 0.15), D / 2 + ov)
        L = math.hypot(D / 2 + ov, ridge - uz1 + 0.15)
        P.box(x1 - x0, L, 0.08, m=M((0, s * (D / 2 + ov) / 2, (ridge + uz1 - 0.15) / 2), (-s * ang, 0, 0)), mat='wood_dark', bevel=0)
        shingle_slope(P, x0, x1, top, bot)
        for sx in (1, -1):
            a = V(sx * (x1 + 0.03), 0, ridge + 0.12)
            b = V(sx * (x1 + 0.03), s * (D / 2 + ov + 0.08), uz1 - 0.2)
            P.plank(a, b, 0.32, 0.07, up=(sx, 0, 0), mat='paint_dark', bevel=0.02)
        # the eave fascia
        P.box(x1 - x0 + 0.1, 0.07, 0.2, m=M((0, s * (D / 2 + ov + 0.04), uz1 - 0.24), (-s * 0.15, 0, 0)), mat='wood_dark', bevel=0.02)
    n = int((x1 - x0) / (0.7 if P.lod else 0.42))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        P.cyl(0.16, 0.18, (x1 - x0) / n + 0.04, 6 if P.lod else 8, at=(x - (x1 - x0) / n / 2 - 0.02, 0, ridge + 0.1), rot=(0, PI / 2, 0), mat='roof_dark' if i % 2 else 'roof_alt', bevel=0.012, flat=None)
    # chimney through the back slope
    chimney(P, w * 0.28, d * 0.15 + 0.2, uz1 - 0.4, ridge + 0.9)


def town_house(P):
    house(P, 4.4, 3.8)


def tavern(P):
    house(P, 6.4, 4.6)


def stall(P):
    """a market stall: the camp's awning with tinted stripes, a trestle counter under it"""
    awning(P, 3.4, 2.4, 2.4, stripe='stripe')
    P.box(2.8, 0.7, 0.08, at=(0, -0.55, 0.9), mat='wood', bevel=0.02)
    for sx in (1, -1):
        for a in (1, -1):
            P.plank(V(sx * 1.15 + a * 0.18, -0.55, 0.0), V(sx * 1.15 - a * 0.05, -0.55, 0.86), 0.07, 0.05, up=(0, 1, 0), mat='wood_dark', bevel=0.012)
    P.box(2.7, 0.06, 0.6, at=(0, -0.88, 0.58), mat='paint', bevel=0.012)


# ---------------------------------------------------------------- towers and the gate

def round_tower(P, r=2.4, h=8.5, roof_r=2.5, roof_h=2.8):
    """a round stone gate tower, battered at the foot, in staggered courses of chamfered blocks; arrow slits,
    a ring of corbels under a shingled cone (tinted) with a brass finial. Origin at its foot."""
    P.ao_dist = 1.4
    P.floor = False

    def rad(z):
        return r * (1.12 + (1.0 - 1.12) * z / (h * 0.12)) if z < h * 0.12 else r * (1.0 + (0.82 - 1.0) * (z - h * 0.12) / (h * 0.88))
    P.lathe([(rad(0) - 0.08, 0), (rad(h * 0.12) - 0.08, h * 0.12), (rad(h) - 0.08, h), (0.01, h)], 12 if P.lod else 20, mat='stone_dark')
    ch = 0.9 if P.lod else 0.66
    rows = int(h / ch)
    for k in range(rows):
        z = k * ch
        R = rad(z + ch / 2)
        n = max(8, int(2 * PI * R / (1.5 if P.lod else 1.1)))
        for i in range(n):
            a = 2 * PI * (i + (0.5 if k % 2 else 0)) / n
            wv = 2 * PI * R / n
            ashlar(P, wv - 0.04, ch - 0.04, 0.3, (math.cos(a) * R, math.sin(a) * R, z + ch / 2), (0, 0, a + PI / 2), mat='stone_warm' if (i + k) % 3 else 'stone_warm_alt', chamfer=0.035)
    # arrow slits
    for a in (-PI / 2, -PI / 2 + 1.2, -PI / 2 - 1.2):
        for z in (h * 0.45, h * 0.75):
            R = rad(z) + 0.1
            P.box(0.16, 0.12, 0.9, at=(math.cos(a) * R, math.sin(a) * R, z), rot=(0, 0, a + PI / 2), mat='char', bevel=0)
            P.box(0.36, 0.14, 0.1, at=(math.cos(a) * R, math.sin(a) * R, z - 0.5), rot=(0, 0, a + PI / 2), mat='stone_pale', bevel=0.02)
    # corbels and a parapet ring under the roof
    n = 10 if P.lod else 16
    Rt = rad(h)
    for i in range(n):
        a = 2 * PI * i / n
        P.box(0.24, 0.42, 0.3, at=(math.cos(a) * (Rt + 0.12), math.sin(a) * (Rt + 0.12), h - 0.35), rot=(0, 0, a + PI / 2), mat='stone_warm_dark', bevel=0.022)
    P.cyl(Rt + 0.34, Rt + 0.34, 0.24, 12 if P.lod else 20, at=(0, 0, h - 0.2), mat='stone_pale', bevel=0.022)
    cone_roof(P, roof_r, roof_h, h, n=12 if P.lod else 20)


def cone_roof(P, r, h, z0, n=20):
    """a cone of shingle rings (tinted 'roof'), each ring's butts proud, a brass ball and spike on top"""
    P.cyl(r, 0.04, h, n, at=(0, 0, z0), mat='wood_dark', bevel=0, cap=True)
    rows = 5 if P.lod else 8
    for k in range(rows):
        t0 = k / rows
        t1 = (k + 1.45) / rows
        ra, rb = r * (1 - t0) + 0.06, r * (1 - min(t1, 1.0)) + 0.06
        za, zb = z0 + h * t0 - 0.06, z0 + h * min(t1, 1.0)
        m = max(6, int(2 * PI * ra / (0.7 if P.lod else 0.42)))
        for i in range(m):
            a0 = 2 * PI * (i + (0.5 if k % 2 else 0)) / m
            a1 = a0 + 2 * PI / m * 0.94
            bm = bmesh.new()
            vs = []
            for (R, z) in ((ra + 0.06, za - 0.03), (rb, zb)):
                for a in (a0, a1):
                    vs.append(bm.verts.new((math.cos(a) * R, math.sin(a) * R, z)))
            for (R, z) in ((ra, za - 0.07), (rb - 0.05, zb - 0.04)):
                for a in (a0, a1):
                    vs.append(bm.verts.new((math.cos(a) * R, math.sin(a) * R, z)))
            o0, o1, o2, o3, i0, i1, i2, i3 = vs
            for f in ((o0, o1, o3, o2), (i1, i0, i2, i3), (o0, i0, i1, o1), (o1, i1, i3, o3), (o0, o2, i2, i0)):
                bm.faces.new(f)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            k2 = P.rng.random()
            P.add_bm(bm, None, 'roof' if k2 > 0.45 else ('roof_alt' if k2 > 0.12 else 'roof_dark'))
    P.ico(0.16, at=(0, 0, z0 + h + 0.1), sub=1, mat='brass')
    P.cyl(0.04, 0.01, 0.7, 6, at=(0, 0, z0 + h + 0.2), mat='brass', bevel=0)


def gate_tower(P):
    round_tower(P, 2.4, 8.5, 2.5, 2.8)


def clock_tower(P, w=3.2, h=11.0):
    """the clock tower: a square shaft of stone courses with quoins, a cornice, a clock face on the front
    (cream dial, hour marks, a brass rim and hands) and a shingled pyramid roof (tinted). Origin at its foot."""
    P.ao_dist = 1.4
    P.floor = False
    P.box(w - 0.2, w - 0.2, h, at=(0, 0, h / 2), mat='stone_dark', bevel=0)
    ch = 1.0 if P.lod else 0.7
    rows = int(h / ch)
    for k in range(rows):
        z = k * ch
        for side in range(4):
            P.push(M((0, 0, 0), (0, 0, side * PI / 2)))
            o = 0.3 if (k + side) % 2 else 0.0
            x = -w / 2 + o
            first = True
            while x < w / 2 - 0.05:
                ln = (0.9 + 0.6 * P.rng.random()) if not first else (0.55 + o)
                ln = min(ln, w / 2 - x)
                if w / 2 - x - ln < 0.35:
                    ln = w / 2 - x
                ashlar(P, ln - 0.04, ch - 0.04, 0.26, (x + ln / 2, -w / 2 + 0.08, z + ch / 2), mat='stone_warm' if P.rng.random() > 0.3 else 'stone_warm_alt', chamfer=0.035)
                x += ln
                first = False
            P.pop()
    # cornice and a band at the clock's foot
    P.box(w + 0.4, w + 0.4, 0.3, at=(0, 0, h + 0.1), mat='stone_pale', bevel=0.05)
    P.box(w + 0.2, w + 0.2, 0.18, at=(0, 0, h - 0.3), mat='stone_warm_dark', bevel=0.022)
    P.box(w + 0.16, w + 0.16, 0.18, at=(0, 0, 7.2), mat='stone_pale', bevel=0.022)
    # the clock (its centre at 8.6, on the front face)
    cz, fy = 8.6, -w / 2 - 0.12
    P.cyl(1.05, 1.05, 0.08, 24 if not P.lod else 14, at=(0, fy - 0.04, cz), rot=(PI / 2, 0, 0), mat='paper', bevel=0.01)
    P.torus(1.08, 0.07, at=(0, fy - 0.08, cz), rot=(PI / 2, 0, 0), mat='brass', n=24 if not P.lod else 14, tube=6 if not P.lod else 4)
    for i in range(12):
        a = 2 * PI * i / 12
        L = 0.2 if i % 3 == 0 else 0.11
        P.box(0.05 if i % 3 else 0.08, 0.03, L, at=(math.sin(a) * 0.85, fy - 0.1, cz + math.cos(a) * 0.85), rot=(0, a, 0), mat='iron', bevel=0)
    P.box(0.07, 0.03, 0.62, at=(0.12, fy - 0.13, cz + 0.27), rot=(0, 0.45, 0), mat='iron', bevel=0)
    P.box(0.08, 0.03, 0.45, at=(0.21, fy - 0.15, cz - 0.04), rot=(0, -1.75, 0), mat='iron', bevel=0)
    P.ico(0.07, at=(0, fy - 0.16, cz), sub=1, mat='brass')
    # pyramid roof: shingle courses on four faces
    r = 2.9 / math.sqrt(2) * 1.0  # half side of the original 4-sided cone (2.9 to its corners)
    rz = h + 0.25
    rhh = 3.6
    for side in range(4):
        P.push(M((0, 0, 0), (0, 0, side * PI / 2)))
        tri_shingles(P, r, rhh, rz)
        P.pop()
    P.ico(0.18, at=(0, 0, rz + rhh + 0.05), sub=1, mat='brass')
    P.cyl(0.05, 0.01, 0.8, 6, at=(0, 0, rz + rhh + 0.15), mat='brass', bevel=0)


def tri_shingles(P, r, h, z0):
    """one face of a pyramid roof (its eave along x at y=-r, its apex at (0, 0, z0+h)): an underlay and
    staggered shingle courses narrowing to the top, ridge rolls on the hips"""
    bm = bmesh.new()
    a = bm.verts.new((-r - 0.1, -r - 0.1, z0 - 0.05))
    b = bm.verts.new((r + 0.1, -r - 0.1, z0 - 0.05))
    c = bm.verts.new((0, 0, z0 + h))
    bm.faces.new((a, b, c))
    P.add_bm(bm, None, 'wood_dark')
    sw, sh = HOUSE['shingle_lod' if P.lod else 'shingle']
    L = math.hypot(r, h)
    rows = max(3, round(L / sh))
    up = V(0, r, h).normalized()
    nrm = V(0, -h, r).normalized()
    for k in range(rows):
        t = (k + 0.5) / rows
        half = (r + 0.1) * (1 - t)
        y = -(r + 0.1) * (1 - t)
        z = z0 - 0.05 + (h + 0.05) * t
        base = V(0, y, z) + nrm * 0.05
        ln = L / rows * 1.45
        n = max(1, int(2 * half / sw))
        for i in range(n):
            xa = -half + 2 * half * i / n
            xb = -half + 2 * half * (i + 1) / n
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(xb - xa - 0.025, ln, 0.05), verts=bm.verts)
            lift = 0.06 + 0.04 * P.rng.random()
            for v in bm.verts:
                if v.co.y < 0:
                    v.co.z += lift
            bev = butt_bevel(P, bm)
            kk = P.rng.random()
            P.add_bm(bm, M(base + V((xa + xb) / 2, 0, 0)) @ _basis(V(1, 0, 0), up, nrm), 'roof' if kk > 0.45 else ('roof_alt' if kk > 0.12 else 'roof_dark'), 0.0, bev)
    # hip roll down the left corner of this face
    P.tube([V(-r - 0.1, -r - 0.1, z0 - 0.02), V(0, 0, z0 + h + 0.02)], 0.09, mat='roof_dark', twist=False, n=6)


def voussoir(P, cx, cz, r0, r1, a0, a1, depth, mat):
    """one wedge stone of an arch between radii r0..r1 and angles a0..a1 about (cx, cz), depth along y"""
    bm = bmesh.new()
    vs = []
    for y in (-depth / 2, depth / 2):
        for (R, a) in ((r0, a0), (r1, a0), (r1, a1), (r0, a1)):
            vs.append(bm.verts.new((cx + math.cos(a) * R, y, cz + math.sin(a) * R)))
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    for q in f:
        bm.faces.new([vs[i] for i in q])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bev = P._bevel(bm, 0.05, 0.4, 1)
    return P.add_bm(bm, None, mat, 0.0, bev)


def gate_arch(P, w=4.4, h=4.6, t=1.4):
    """the north gate: two piers of big chamfered blocks under impost caps, a round arch of wedge stones with
    a proud keystone, as arch() lays it (piers at x = +-(w/2 + t/2), the arch's centre at height h)"""
    P.ao_dist = 1.2
    P.floor = False
    ch = 0.62 if not P.lod else 0.9
    rows = int(h / ch)
    for sx in (1, -1):
        px = sx * (w / 2 + t / 2)
        for k in range(rows):
            z = k * ch
            if k % 2:
                stone_block(P, t - 0.04, t - 0.04, ch - 0.04, at=(px, 0, z + ch / 2), mat='stone_warm', chamfer=0.05, jitter=0.03)
            else:
                for s in (1, -1):
                    stone_block(P, t / 2 - 0.04, t - 0.04, ch - 0.04, at=(px + s * t / 4, 0, z + ch / 2), mat='stone_warm_alt' if s > 0 else 'stone_warm', chamfer=0.05, jitter=0.03)
        P.box(t + 0.3, t + 0.24, 0.26, at=(px, 0, rows * ch + 0.13), mat='stone_pale', bevel=0.05)
    cz = rows * ch + 0.26
    n = 9 if not P.lod else 7
    r0, r1 = w / 2, w / 2 + t
    for i in range(n):
        a0 = PI * i / n + 0.012
        a1 = PI * (i + 1) / n - 0.012
        key = i == n // 2
        voussoir(P, 0, cz, r0 - (0.08 if key else 0), r1 + (0.25 if key else 0), a0, a1, t + (0.16 if key else 0), 'stone_pale' if key else ('stone_warm' if i % 2 else 'stone_warm_alt'))


# ---------------------------------------------------------------- the set

SET = {
    'port-house': town_house,
    'port-tavern': tavern,
    'market-stall': stall,
    'gate-tower': gate_tower,
    'clock-tower': clock_tower,
    'gate-arch': gate_arch,
}

if __name__ == '__main__':
    run('port', SET)
