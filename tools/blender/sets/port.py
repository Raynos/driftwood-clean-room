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
from mathutils import Matrix, Vector  # noqa: E402

from lib import boat  # noqa: E402
from lib.kit import M, V, along, barrel, crate, deck_boards, stone_block  # noqa: E402
from lib.runner import run  # noqa: E402
from sets.camp import awning, camp_dock, lantern  # noqa: E402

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
    'timber': 0.17,      # half-timber width
    'tile': (0.5, 0.56),      # pan tile: column width, exposed course (desktop)
    'tile_lod': (0.95, 0.9),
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


def timber_frame(P, w, h, y, z0, bays, out=-1, braces=False, skip=(), mat='timber', rail=True):
    """half-timbering on a wall plane y (out=-1: the front, facing -Y): sole and head plates, posts at
    the bay lines, a mid rail, and a brace across each bay not in `skip` (a window or a door's bay)"""
    t = HOUSE['timber']
    yy = y + out * 0.02
    P.box(w + 0.04, t, t, at=(0, yy, z0 + t / 2), mat=mat, bevel=0.022)
    P.box(w + 0.04, t, t, at=(0, yy, z0 + h - t / 2), mat=mat, bevel=0.022)
    xs = [-w / 2 + w * i / bays for i in range(bays + 1)]
    for x in xs:
        P.box(t, t, h - 2 * t, at=(min(max(x, -w / 2 + t / 2), w / 2 - t / 2), yy, z0 + h / 2), mat=mat, bevel=0.022, ends='z')
    for i in range(bays):
        if i in skip:
            continue
        a, b = xs[i] + t / 2, xs[i + 1] - t / 2
        if rail:
            P.box(b - a, t * 0.85, t * 0.8, at=((a + b) / 2, yy, z0 + h * 0.5), mat=mat, bevel=0.02)
        if braces:
            s = 1 if i % 2 else -1
            pa = V((a if s > 0 else b), yy, z0 + t)
            pb = V((b if s > 0 else a), yy, z0 + h * 0.5 - t * 0.4)
            P.plank(pa, pb, t * 0.8, t * 0.85, up=(0, out, 0), mat=mat, bevel=0.02)


def window(P, x, y, z, w, h, out=-1, shutters=True, box=False, glass='glass_w', glow=0.6, frame='cream'):
    """a casement with a frame, a cross mullion, a sill, open shutters ('paint', tinted) and a flower box: lit
    from the room behind (`glow`), or a pane of daylight (glass='pane', glow=0)"""
    t = 0.09
    P.box(w, 0.05, h, at=(x, y + out * 0.0, z), mat=glass, bevel=0, glow=glow)
    for s in (1, -1):
        P.box(t, 0.12, h + 2 * t, at=(x + s * (w / 2 + t / 2), y + out * 0.04, z), mat=frame, bevel=0.02, ends='z')
        P.box(w + 2 * t, 0.12, t, at=(x, y + out * 0.04, z + s * (h / 2 + t / 2)), mat=frame, bevel=0.02)
    P.box(0.045, 0.07, h, at=(x, y + out * 0.05, z), mat=frame, bevel=0)
    P.box(w, 0.07, 0.045, at=(x, y + out * 0.05, z + h * 0.08), mat=frame, bevel=0)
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


def door(P, x, y, z0, w=0.95, h=1.8, out=-1, lamp=0):
    """a plank door in a frame under a lintel, a brass ring, a step"""
    n = 4
    for k in range(n):
        pw = w / n
        P.box(pw - 0.015, 0.06, h, at=(x - w / 2 + pw * (k + 0.5), y + out * 0.0, z0 + h / 2), mat='door' if k % 2 else 'door_alt', bevel=0.012, ends='z')
    for zz in (z0 + 0.35, z0 + h - 0.35):
        P.box(w - 0.08, 0.04, 0.1, at=(x, y + out * 0.05, zz), mat='door_dark', bevel=0.01)
    t = 0.13
    for s in (1, -1):
        P.box(t, 0.16, h + t, at=(x + s * (w / 2 + t / 2), y + out * 0.04, z0 + (h + t) / 2), mat='timber_dark', bevel=0.022, ends='z')
    P.box(w + 2 * t + 0.16, 0.2, t + 0.04, at=(x, y + out * 0.06, z0 + h + t / 2), mat='timber_dark', bevel=0.022)
    P.torus(0.06, 0.012, at=(x + w * 0.3, y + out * 0.08, z0 + h * 0.5), rot=(PI / 2, 0, 0), mat='brass', n=10, tube=4)
    P.box(w + 0.4, 0.45, 0.14, at=(x, y + out * 0.3, z0 - 0.07), mat='stone_pale', bevel=0.022)
    if lamp:
        lx = x + lamp * (w / 2 + 0.55)
        P.box(0.07, 0.4, 0.07, at=(lx, y + out * 0.2, z0 + h + 0.42), mat='timber_dark', bevel=0.012, ends='y')
        lantern(P, (lx, y + out * 0.34, z0 + h + 0.04), glow=1.3)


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


def tile_slope(P, x0, x1, top, bottom, mat='rtile'):
    """a roof slope of pan tiles (tinted): courses from the eave up, the tiles in columns that line up from eave
    to ridge, every butt proud of the course below and a rounded roll over each joint between columns, so the
    roof reads as a grid of tiles from across the harbour and not as speckle; `top`/`bottom` as shingle_slope"""
    cw, ch = HOUSE['tile_lod' if P.lod else 'tile']
    ty, tz = top
    by, bz = bottom
    L = math.hypot(ty - by, tz - bz)
    rows = max(3, round(L / ch))
    cols = max(2, round((x1 - x0) / cw))
    w = (x1 - x0) / cols
    u = V(0, (ty - by) / L, (tz - bz) / L)
    nrm = V(0, -u.z, u.y) if by < ty else V(0, u.z, -u.y)
    if nrm.z < 0:
        nrm = -nrm
    B = _basis(V(1, 0, 0), u, nrm)
    # (gap list r3: a tone per column, so the roof reads as runs of tiles from eave to ridge, the target's
    # strips, not a chequer of squares; one tile in twelve breaks its column's tone)
    col_k = [P.rng.random() for _ in range(cols)]
    for r in range(rows):
        s = (r + 0.5) * L / rows
        ln = L / rows * 1.2
        base = V(0, by, bz) + u * s + nrm * 0.05
        for c in range(cols):
            k = col_k[c] if P.rng.random() > 0.083 else P.rng.random()
            m = mat if k > 0.4 else mat + '_alt'
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(w, ln, 0.05), verts=bm.verts)   # (butted: an open joint is a black speck from afar)
            for v in bm.verts:
                if v.co.y < 0:
                    v.co.z += 0.045
            P.add_bm(bm, M(base + V(x0 + w * (c + 0.5), 0, 0)) @ B, m, 0.0, butt_bevel(P, bm))
    mid = V(0, (ty + by) / 2, (tz + bz) / 2) + nrm * 0.115
    for c in range(cols + 1):
        P.box(0.12, L + 0.04, 0.1, m=M(mid + V(x0 + w * c, 0, 0)) @ B, mat=mat + '_dark', bevel=0.032, ends='')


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
    P.box(w, d, H['ground'], at=(0, 0, jz0 + H['ground'] / 2), mat='plaster', bevel=0, grid=0.8)
    dx, wx = -w * 0.2, w * 0.22
    bays = 4 if w < 5.5 else 6
    db = int((dx + w / 2) / (w / bays))
    wb = int((wx + w / 2) / (w / bays))
    for out in (-1, 1):
        P.push(M((0, 0, 0), (0, 0, 0 if out < 0 else PI)))
        timber_frame(P, w, H['ground'], -d / 2, jz0, bays, skip=(db, wb) if out < 0 else (1,), rail=False)
        P.pop()
    for sx in (1, -1):
        P.push(M((0, 0, 0), (0, 0, sx * PI / 2)))
        timber_frame(P, d, H['ground'], -w / 2, jz0, 2 if d < 4.2 else 3, rail=False)
        P.pop()
    door(P, dx, -d / 2 - 0.03, jz0, lamp=-1)
    # a lamp on a bracket at the front corner past the window (gap list r3: the target's walls carry lit lamps)
    lx = w / 2 - 0.2
    P.box(0.07, 0.4, 0.07, at=(lx, -d / 2 - 0.2, jz0 + 2.1), mat='timber_dark', bevel=0.012, ends='y')
    lantern(P, (lx, -d / 2 - 0.34, jz0 + 1.72), glow=1.3)
    # the ground floor's room is lit; upstairs the panes hold the day's sky
    window(P, wx, -d / 2 - 0.03, jz0 + 1.4, 0.95, 0.95, shutters=False, box=True)
    window(P, 0.4, d / 2 + 0.03, jz0 + 1.5, 0.75, 0.75, out=1, shutters=False)
    # the jetty: a floor beam on joist ends that carry the upper storey out
    P.box(w + 0.25, d + 0.25, 0.2, at=(0, 0, gz1 + 0.05), mat='timber', bevel=0.022)
    n = int(w / (0.8 if P.lod else 0.55))
    for i in range(n + 1):
        x = -w / 2 + w * i / n
        for s in (1, -1):
            P.box(0.13, 0.36, 0.17, at=(x, s * (d / 2 + 0.12), gz1 + 0.1), mat='timber_dark', bevel=0.02, ends='y')
    # upper storey
    P.box(W, D, H['upper'], at=(0, 0, uz0 + H['upper'] / 2), mat='cream', bevel=0, grid=0.8)
    ux = W / 2 - 0.9
    ubays = 4 if W < 5.8 else 6
    for out in (-1, 1):
        P.push(M((0, 0, 0), (0, 0, 0 if out < 0 else PI)))
        timber_frame(P, W, H['upper'], -D / 2, uz0, ubays, skip=(0, ubays - 1) if out < 0 else (1, 2), rail=False)
        P.pop()
    for sx in (1, -1):
        P.push(M((0, 0, 0), (0, 0, sx * PI / 2)))
        timber_frame(P, D, H['upper'], -W / 2, uz0, 2, skip=(0,) if sx > 0 else (), rail=False)
        P.pop()
    for s in (1, -1):
        window(P, s * ux, -D / 2 - 0.03, uz0 + H['upper'] * 0.56, 0.8, 0.9, box=not P.lod or s < 0, glass='pane', glow=0.0)
    window(P, 0.0, D / 2 + 0.03, uz0 + H['upper'] * 0.56, 0.8, 0.9, out=1, glass='pane', glow=0.0)
    for sx in (1, -1):
        on = M((0, 0, 0), (0, 0, sx * PI / 2))
        P.push(on)
        window(P, D * 0.25, -W / 2 - 0.03, uz0 + H['upper'] * 0.56, 0.7, 0.85, shutters=False, glass='pane', glow=0.0)
        P.pop()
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
        P.add_bm(bm, None, 'cream')
        gx = sx * (W / 2 + 0.01)
        P.box(0.14, 0.14, rh - 0.1, at=(gx, 0, uz1 + (rh - 0.1) / 2), mat='timber', bevel=0.02, ends='z')
        P.box(0.14, D * 0.5, 0.14, at=(gx, 0, uz1 + rh * 0.5), mat='timber', bevel=0.02)
        for s in (1, -1):
            P.plank(V(gx, s * D * 0.22, uz1 + 0.08), V(gx, s * D * 0.08, uz1 + rh * 0.45), 0.12, 0.12, up=(1, 0, 0), mat='timber', bevel=0.02)
    # roof: an underlay, shingle courses, barge boards, capping tiles along the ridge
    x0, x1 = -W / 2 - ov, W / 2 + ov
    for s in (1, -1):
        top = (0.0, ridge)
        bot = (s * (D / 2 + ov), uz1 - 0.15)
        ang = math.atan2(ridge - (uz1 - 0.15), D / 2 + ov)
        L = math.hypot(D / 2 + ov, ridge - uz1 + 0.15)
        P.box(x1 - x0, L, 0.08, m=M((0, s * (D / 2 + ov) / 2, (ridge + uz1 - 0.15) / 2), (-s * ang, 0, 0)), mat='rtile_dark', bevel=0)
        tile_slope(P, x0 + 0.02, x1 - 0.02, top, bot)
        for sx in (1, -1):
            a = V(sx * (x1 + 0.03), 0, ridge + 0.12)
            b = V(sx * (x1 + 0.03), s * (D / 2 + ov + 0.08), uz1 - 0.2)
            P.plank(a, b, 0.34, 0.08, up=(sx, 0, 0), mat='cream', bevel=0.02)
        # the eave fascia
        P.box(x1 - x0 + 0.1, 0.08, 0.22, m=M((0, s * (D / 2 + ov + 0.04), uz1 - 0.24), (-s * 0.15, 0, 0)), mat='cream', bevel=0.02)
    n = int((x1 - x0) / (0.7 if P.lod else 0.42))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        # (gap list r3: the ridge reads as its own line, a darker roll of capping tiles)
        P.cyl(0.19, 0.21, (x1 - x0) / n + 0.04, 6 if P.lod else 8, at=(x - (x1 - x0) / n / 2 - 0.02, 0, ridge + 0.12), rot=(0, PI / 2, 0), mat='rtile_dark', bevel=0.012, flat=None)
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
    P.ao_dist = 0.5
    P.floor = False

    def rad(z):
        return r * (1.12 + (1.0 - 1.12) * z / (h * 0.12)) if z < h * 0.12 else r * (1.0 + (0.82 - 1.0) * (z - h * 0.12) / (h * 0.88))
    P.lathe([(rad(0) + 0.11, 0), (rad(h * 0.12) + 0.11, h * 0.12), (rad(h) + 0.11, h), (0.01, h)], 16 if P.lod else 28, mat='ashlar_warm')  # the mortar, just behind the faces
    ch = 1.06 if P.lod else 0.85
    rows = int(h / ch)
    ch = h / rows
    for k in range(rows):
        z = k * ch
        R = rad(z + ch / 2)
        n = max(8, int(2 * PI * R / (1.9 if P.lod else 1.5)))
        for i in range(n):
            a = 2 * PI * (i + (0.5 if k % 2 else 0)) / n
            wv = 2 * PI * R / n
            ashlar(P, wv - 0.022, ch - 0.022, 0.3, (math.cos(a) * R, math.sin(a) * R, z + ch / 2), (0, 0, a + PI / 2), mat='ashlar' if (i * 3 + k * 5) % 4 else 'ashlar_warm', chamfer=0.022, jitter=0.012)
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
        P.box(0.24, 0.42, 0.3, at=(math.cos(a) * (Rt + 0.12), math.sin(a) * (Rt + 0.12), h - 0.35), rot=(0, 0, a + PI / 2), mat='ashlar_warm', bevel=0.022)
    P.cyl(Rt + 0.34, Rt + 0.34, 0.24, 12 if P.lod else 20, at=(0, 0, h - 0.2), mat='ashlar_pale', bevel=0.022)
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
    P.ao_dist = 0.5
    P.floor = False
    P.box(w + 0.03, w + 0.03, h, at=(0, 0, h / 2), mat='ashlar_warm', bevel=0)  # the mortar, just behind the faces
    ch = 1.1 if P.lod else 0.92
    rows = int(h / ch)
    ch = h / rows
    for k in range(rows):
        z = k * ch
        for side in range(4):
            P.push(M((0, 0, 0), (0, 0, side * PI / 2)))
            o = 0.3 if (k + side) % 2 else 0.0
            x = -w / 2 + o
            first = True
            while x < w / 2 - 0.05:
                ln = (1.1 + 0.6 * P.rng.random()) if not first else (0.7 + o)
                ln = min(ln, w / 2 - x)
                if w / 2 - x - ln < 0.35:
                    ln = w / 2 - x
                ashlar(P, ln - 0.022, ch - 0.022, 0.26, (x + ln / 2, -w / 2 + 0.08, z + ch / 2), mat='ashlar' if P.rng.random() > 0.3 else 'ashlar_warm', chamfer=0.022, jitter=0.012)
                x += ln
                first = False
            P.pop()
    # cornice and a band at the clock's foot
    P.box(w + 0.4, w + 0.4, 0.3, at=(0, 0, h + 0.1), mat='ashlar_pale', bevel=0.05)
    P.box(w + 0.2, w + 0.2, 0.18, at=(0, 0, h - 0.3), mat='ashlar_warm', bevel=0.022)
    P.box(w + 0.16, w + 0.16, 0.18, at=(0, 0, 6.9), mat='ashlar_pale', bevel=0.022)
    # the clock (its centre at 8.6, on the front face)
    cz, fy = 8.6, -w / 2 - 0.12
    # (the dial is a lathe with a ring inside its rim and a point at its middle, so the corner bake has lit
    # corners to work with: as one disc every corner sat under the brass rim and the whole face baked dark)
    n = 14 if P.lod else 24
    P.lathe([(1.3, 0.0), (1.3, 0.08), (1.16, 0.09), (0.6, 0.09), (0.001, 0.09)], n=n, at=(0, fy, cz), rot=(PI / 2, 0, 0), mat='paper')
    P.torus(1.32, 0.085, at=(0, fy - 0.08, cz), rot=(PI / 2, 0, 0), mat='brass', n=n, tube=4 if P.lod else 6)
    for i in range(12):
        a = 2 * PI * i / 12
        L = 0.26 if i % 3 == 0 else 0.14
        P.box(0.07 if i % 3 else 0.11, 0.03, L, at=(math.sin(a) * 1.0, fy - 0.1, cz + math.cos(a) * 1.0), rot=(0, a, 0), mat='char', bevel=0)
    P.box(0.1, 0.03, 0.86, at=(0.17, fy - 0.13, cz + 0.36), rot=(0, 0.45, 0), mat='char', bevel=0)
    P.box(0.12, 0.03, 0.6, at=(0.28, fy - 0.15, cz - 0.05), rot=(0, -1.75, 0), mat='char', bevel=0)
    P.ico(0.09, at=(0, fy - 0.16, cz), sub=1, mat='brass')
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
    P.ao_dist = 0.5
    P.floor = False
    ch = 0.77 if not P.lod else 0.92
    rows = int(h / ch)
    for sx in (1, -1):
        px = sx * (w / 2 + t / 2)
        for k in range(rows):
            z = k * ch
            if k % 2:
                stone_block(P, t - 0.04, t - 0.04, ch - 0.04, at=(px, 0, z + ch / 2), mat='ashlar', chamfer=0.05, jitter=0.03)
            else:
                for s in (1, -1):
                    stone_block(P, t / 2 - 0.04, t - 0.04, ch - 0.04, at=(px + s * t / 4, 0, z + ch / 2), mat='ashlar_warm' if s > 0 else 'ashlar', chamfer=0.05, jitter=0.03)
        P.box(t + 0.3, t + 0.24, 0.26, at=(px, 0, rows * ch + 0.13), mat='ashlar_pale', bevel=0.05)
    cz = rows * ch + 0.26
    n = 9 if not P.lod else 7
    r0, r1 = w / 2, w / 2 + t
    for i in range(n):
        a0 = PI * i / n + 0.012
        a1 = PI * (i + 1) / n - 0.012
        key = i == n // 2
        voussoir(P, 0, cz, r0 - (0.08 if key else 0), r1 + (0.25 if key else 0), a0, a1, t + (0.16 if key else 0), 'ashlar_pale' if key else ('ashlar' if i % 2 else 'ashlar_warm'))


# ---------------------------------------------------------------- walls

def block_wall(P, L, h, t, mat='ashlar', crenel=False, cap=False, course=0.86, size=(1.2, 1.9)):
    """a wall of big dressed blocks L long (along Y), h high, t thick, its foot at z = 0: staggered courses on
    both faces and both ends, then a string course and merlons with cap stones (`crenel`) or a coping (`cap`)"""
    P.ao_dist = 0.3   # (short: a joint must stay a fine pale line, not a dark slot, from across the bay)
    P.floor = False
    P.grime = None
    alt = mat + '_warm' if mat == 'ashlar' else 'ashlar'
    ch = 1.2 if P.lod else course
    rows = max(2, round(h / ch))
    ch = h / rows
    if P.lod:
        size = (size[0] * 1.5, size[1] * 1.4)
    P.box(t - 0.07, L - 0.07, h, at=(0, 0, h / 2), mat=alt, bevel=0)  # the mortar, just behind the faces

    def run(x0, x1, y, z, lo, hi, lead):
        x = x0
        k = 0
        while x < x1 - 0.05:
            ln = lead if (k == 0 and lead) else lo + (hi - lo) * P.rng.random()
            ln = min(ln, x1 - x)
            if x1 - x - ln < 0.5:
                ln = x1 - x
            ashlar(P, ln - 0.02, ch - 0.02, 0.3, (x + ln / 2, y, z + ch / 2), mat=mat if P.rng.random() > 0.3 else alt, chamfer=0.022, jitter=0.012)
            x += ln
            k += 1
    for r in range(rows):
        z = r * ch
        for sx in (1, -1):
            P.push(M((0, 0, 0), (0, 0, sx * PI / 2)))
            run(-L / 2, L / 2, -(t / 2 - 0.15), z, size[0], size[1], size[0] * 0.55 if r % 2 else 0)
            P.pop()
        for sy in (1, -1):
            P.push(M((0, 0, 0), (0, 0, 0 if sy < 0 else PI)))
            run(-t / 2, t / 2, -(L / 2 - 0.15), z, t, t, 0)
            P.pop()
    if crenel:
        P.box(t + 0.16, L + 0.06, 0.2, at=(0, 0, h - ch), mat='ashlar_pale', bevel=0.04)
        P.box(t + 0.02, L + 0.02, 0.1, at=(0, 0, h + 0.0), mat=alt, bevel=0)
        n = max(2, round(L / 1.9))
        for k in range(n):
            y = -L / 2 + L * (k + 0.5) / n
            stone_block(P, t + 0.1, L / n * 0.56, 0.8, at=(0, y, h + 0.4), mat=mat if k % 3 else alt, chamfer=0.06, jitter=0.02)
            P.box(t + 0.22, L / n * 0.56 + 0.12, 0.12, at=(0, y, h + 0.84), mat='ashlar_pale', bevel=0.03)
    if cap:
        P.box(t + 0.22, L + 0.22, 0.26, at=(0, 0, h + 0.11), mat='ashlar_pale', bevel=0.05)


def town_wall(P):
    """the curtain wall each side of the north gate (wall() in sitesSurface.ts: 9.81 m, 6 high, 1 thick, crenellated)"""
    block_wall(P, 9.81, 6.0, 1.0, crenel=True)


def stair_wall(P):
    """a cheek wall of the grand stair: dressed pale stone under a coping (9.5 m, 7.4 high, 0.7 thick)"""
    block_wall(P, 9.5, 7.4, 0.7, mat='ashlar_pale', cap=True, course=0.92)


# ---------------------------------------------------------------- the boatwright's shed

def plank_house(P, w, d, h, door_w=2.6, door_h=2.3, leaves=2, footing=True, wall='wood_pale', win_x=1.2):
    """a boarded house: upright boards (each its own plank) between corner posts with rails across them, the
    gable ends boarded up to the roof line, a painted plank door of one or two leaves (tinted with the roof)
    under a heavy lintel, a shuttered window in the back wall, a pan-tile roof (tinted) with cream barge
    boards. As hut(w, d, h): floor at 0, the door on the front, the ridge along X."""
    rh = min(w, d) * 0.55
    ov = 0.45
    ridge = h + rh
    if footing:
        if P.lod:
            P.box(w + 0.2, d + 0.2, 0.4, at=(0, 0, 0.1), mat='stone', bevel=0.05)
        else:
            ring_courses(P, 0, 0, w + 0.12, d + 0.12, -0.1, 0.42, 1)
    zf = 0.3 if footing else 0.0
    for sx in (1, -1):
        for sy in (1, -1):
            P.box(0.22, 0.22, h, at=(sx * (w / 2), sy * (d / 2), h / 2), mat='timber_dark', bevel=0.03, ends='z')
    P.box(w - 0.1, d - 0.1, h, at=(0, 0, h / 2), mat='wood_dark', bevel=0)  # the dark behind the boards
    bw = 0.5 if P.lod else 0.3
    for out in (-1, 1):
        n = round(w / bw)
        for i in range(n):
            x = -w / 2 + w * (i + 0.5) / n
            z0, z1 = (door_h + zf + 0.16, h) if (out < 0 and abs(x) < door_w / 2) else (zf, h)
            if out > 0 and abs(x - win_x) < 0.45:
                P.box(w / n, 0.05, 0.9, at=(x, out * (d / 2 + 0.01), zf + 0.45), mat=wall, bevel=0.012, ends='z')
                z0 = 2.1
            if z1 - z0 > 0.05:
                # (boards butted, a V between them: an open joint onto the dark behind is a black speck from afar)
                P.box(w / n, 0.05, z1 - z0, at=(x, out * (d / 2 + 0.01), (z0 + z1) / 2), mat=wall if (i * 7) % 3 else wall + '_alt', bevel=0.012, ends='z')
    for sx in (1, -1):
        n = round(d / bw)
        for i in range(n):
            y = -d / 2 + d * (i + 0.5) / n
            ya, yb = y - d / n / 2, y + d / n / 2
            ta, tb = h + rh * (1 - abs(ya) / (d / 2)) - 0.05, h + rh * (1 - abs(yb) / (d / 2)) - 0.05
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(0.05, d / n, 1.0), verts=bm.verts)
            for v in bm.verts:
                v.co.z = zf if v.co.z < 0 else (ta if v.co.y < 0 else tb)
            P.add_bm(bm, M((sx * (w / 2 + 0.01), y, 0)), wall if (i * 5) % 3 else wall + '_alt')
    # rails across the boards
    for z in (0.95, h - 0.2):
        for out in (-1, 1):
            if z < 2 and out < 0:
                for s in (1, -1):
                    P.box((w - door_w) / 2 - 0.1, 0.06, 0.12, at=(s * (door_w / 2 + (w - door_w) / 4 + 0.03), out * (d / 2 + 0.05), z), mat='timber', bevel=0.02)
            else:
                P.box(w + 0.1, 0.06, 0.12, at=(0, out * (d / 2 + 0.05), z), mat='timber', bevel=0.02)
        for sx in (1, -1):
            P.box(0.06, d + 0.1, 0.12, at=(sx * (w / 2 + 0.05), 0, z), mat='timber', bevel=0.02)
    # the door: painted planks, a Z brace on each leaf, one leaf ajar
    fy = -d / 2 - 0.03
    for s in ((1, -1) if leaves == 2 else (-1,)):
        P.push(M((s * door_w / 2, fy, zf), (0, 0, s * (0.5 if s > 0 else 0.0))))
        n = 3 if P.lod else 4
        lw = door_w / leaves - 0.03
        for k in range(n):
            P.box(lw / n - 0.015, 0.06, door_h, at=(-s * lw * (k + 0.5) / n, -0.03, door_h / 2), mat='paint' if k % 2 else 'paint_alt', bevel=0.012, ends='z')
        for zz in (0.3, door_h - 0.3):
            P.box(lw - 0.06, 0.04, 0.12, at=(-s * lw / 2, -0.08, zz), mat='paint_dark', bevel=0.01)
        P.plank(V(-s * 0.08, -0.08, 0.36), V(-s * (lw - 0.08), -0.08, door_h - 0.36), 0.11, 0.04, up=(0, -1, 0), mat='paint_dark', bevel=0.01)
        P.box(0.26, 0.03, 0.06, at=(-s * 0.14, -0.1, door_h - 0.3), mat='iron', bevel=0)
        P.pop()
    P.box(door_w + 0.5, 0.2, 0.22, at=(0, fy - 0.02, zf + door_h + 0.11), mat='timber_dark', bevel=0.03)
    for s in (1, -1):
        P.box(0.2, 0.18, door_h, at=(s * (door_w / 2 + 0.1), fy - 0.01, zf + door_h / 2), mat='timber_dark', bevel=0.03, ends='z')
    window(P, win_x, d / 2 + 0.04, 1.65, 0.8, 0.8, out=1, shutters=True, glass='pane', glow=0.0, frame='cream')
    # the roof
    x0, x1 = -w / 2 - ov, w / 2 + ov
    for s in (1, -1):
        top = (0.0, ridge)
        bot = (s * (d / 2 + ov), h - 0.15)
        ang = math.atan2(ridge - (h - 0.15), d / 2 + ov)
        L = math.hypot(d / 2 + ov, ridge - h + 0.15)
        P.box(x1 - x0, L, 0.08, m=M((0, s * (d / 2 + ov) / 2, (ridge + h - 0.15) / 2), (-s * ang, 0, 0)), mat='rtile_dark', bevel=0)
        tile_slope(P, x0 + 0.02, x1 - 0.02, top, bot)
        for sx in (1, -1):
            P.plank(V(sx * (x1 + 0.03), 0, ridge + 0.12), V(sx * (x1 + 0.03), s * (d / 2 + ov + 0.08), h - 0.2), 0.34, 0.08, up=(sx, 0, 0), mat='cream', bevel=0.02)
        P.box(x1 - x0 + 0.1, 0.08, 0.22, m=M((0, s * (d / 2 + ov + 0.04), h - 0.24), (-s * 0.15, 0, 0)), mat='cream', bevel=0.02)
    n = int((x1 - x0) / (0.9 if P.lod else 0.5))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        P.cyl(0.16, 0.18, (x1 - x0) / n + 0.04, 6 if P.lod else 8, at=(x - (x1 - x0) / n / 2 - 0.02, 0, ridge + 0.1), rot=(0, PI / 2, 0), mat='rtile' if i % 2 else 'rtile_alt', bevel=0.012)
    return ridge


def boat_shed(P, w=5.2, d=4.2, h=2.8):
    """the boatwright's shed: a boarded house with wide double doors, a hoist beam out of its gable with a block
    and a fall of rope, planks seasoning against the wall, an oar, a coil of rope"""
    P.ao_dist = 1.0
    P.lod_bevel = 0.03
    ridge = plank_house(P, w, d, h)
    P.box(1.9, 0.16, 0.18, at=(w / 2 + 0.6, 0, ridge - 0.55), mat='timber_dark', bevel=0.025, ends='x')
    P.cyl(0.11, 0.11, 0.08, 8, at=(w / 2 + 1.35, -0.04, ridge - 0.78), rot=(PI / 2, 0, 0), mat='iron', bevel=0.01, ends=False)
    P.tube([V(w / 2 + 1.35, 0, ridge - 0.66), V(w / 2 + 1.35, 0, 1.5)], 0.02, mat='rope', n=4)
    P.torus(0.07, 0.016, at=(w / 2 + 1.35, 0, 1.42), rot=(PI / 2, 0, 0), mat='iron', n=8, tube=4)
    for i in range(3 if P.lod else 5):
        P.plank(V(-w / 2 - 0.5 - 0.07 * i, -1.2 + 0.5 * i, 0.02), V(-w / 2 - 0.1 - 0.03 * i, -1.3 + 0.52 * i, 2.5 - 0.15 * i), 0.26, 0.05, up=(-1, 0, 0.2), mat='wood' if i % 2 else 'wood_b', bevel=0.012)
    P.post(V(-w / 2 - 0.3, 1.5, 0.0), V(-w / 2 - 0.08, 1.6, 2.7), 0.03, mat='wood_b', n=5, bevel=0, wobble=0)
    P.box(0.03, 0.16, 0.6, at=(-w / 2 - 0.1, 1.59, 2.9), rot=(0.0, -0.08, 0), mat='wood_b', bevel=0)
    for i in range(3):
        P.torus(0.26 - i * 0.05, 0.03, at=(w / 2 - 0.9, -d / 2 - 0.7, 0.03 + i * 0.05), mat='rope', n=12)


def stilt_hut(P, w=3.6, d=3.2, h=2.3, stilts=13.0):
    """a Stiltwick house (hut(3.6, 3.2, 2.3, stilts) in sitesSurface.ts): a boarded house with a tinted pan-tile
    roof on a plank deck 1.4 m wider than it, on six stilts with cross braces and rope wraps; the stilts run
    13 m down (the code's are as long as the water is deep: the bed hides the rest). Floor at z = 0."""
    P.ao_dist = 0.9
    P.floor = False
    P.grime = None
    P.lod_bevel = 0.03
    plank_house(P, w, d, h, door_w=0.95, door_h=1.8, leaves=1, footing=False, win_x=0.9)
    W, D = w + 1.4, d + 1.4
    deck_boards(P, W, D, 0.0, t=0.08, along_y=False, n=7 if P.lod else None)
    for s in (1, -1):
        P.box(W + 0.1, 0.16, 0.2, at=(0, s * (D / 2 - 0.25), -0.18), mat='timber_dark', bevel=0.025, ends='x')
        P.box(0.16, D - 0.2, 0.18, at=(s * (W / 2 - 0.3), 0, -0.36), mat='timber_dark', bevel=0.025, ends='y')
    n = 6 if P.lod else 9
    for sx in (1, -1):
        for sy in (1, 0, -1):
            x, y = sx * (w / 2 - 0.2 + 0.5), sy * (d / 2 - 0.2 + 0.45)
            P.post(V(x + sx * 0.25, y, -stilts), V(x, y, 0.95 if sy else -0.1), 0.15, mat='wood_b', n=n, taper=0.9, wobble=0.04, endmat='wood_pale')
            if sy:
                P.torus(0.16, 0.026, at=(x, y, 0.5), mat='rope', n=8, tube=4)
    # cross braces under the deck, and a rope rail on the corner posts along the two sides
    for sx in (1, -1):
        x = sx * (w / 2 + 0.3)
        for (ya, yb) in ((-D / 2 + 0.5, 0.0), (0.0, D / 2 - 0.5)):
            P.plank(V(x + sx * 0.03, ya, -0.5), V(x + sx * 0.07, yb, -3.4), 0.14, 0.07, up=(sx, 0, 0), mat='timber', bevel=0.015)
        P.rope(V(x, -(d / 2 + 0.25), 0.88), V(x, d / 2 + 0.25, 0.88), sag=0.18, r=0.022)
    # a net hung to dry on the back posts, a float or two
    for i in range(2 if P.lod else 4):
        P.ico(0.1, at=(-(w / 2 + 0.3) + 0.05, D / 2 - 0.9 - i * 0.32, 0.55 - 0.05 * (i % 2)), sub=1, mat=['red', 'amber', 'teal', 'paper'][i % 4])


# ---------------------------------------------------------------- the harbour crane

def harbour_crane(P):
    """the quay's crane: a king post on a crossed sole with four struts, iron bands, a jib of two timbers with
    a sheave at its head, a stay, a winch drum with a crank, and the fall running over the head down to a hook
    and a rope sling round the crate the code hangs there. As port() lays it: the post 6 m at the origin, the
    jib's head 6 m out (front) at 7.2, the hook over the crate's top at 2.2."""
    P.ao_dist = 0.8
    P.floor = True
    tip = V(0, -6.0, 7.2)
    # sole and struts
    for a in (0, PI / 2):
        P.box(2.6, 0.26, 0.24, at=(0, 0, 0.12), rot=(0, 0, a + PI / 4), mat='timber_dark', bevel=0.03, ends='x')
    for k in range(4):
        a = PI / 4 + k * PI / 2
        P.plank(V(math.cos(a) * 1.15, math.sin(a) * 1.15, 0.24), V(math.cos(a) * 0.14, math.sin(a) * 0.14, 1.9), 0.16, 0.14, up=(-math.sin(a), math.cos(a), 0), mat='timber', bevel=0.02)
    # the king post, banded
    P.box(0.36, 0.36, 6.2, at=(0, 0, 3.1), mat='timber', bevel=0.045, ends='z')
    for z in (0.5, 2.0, 3.6, 5.85):
        P.box(0.4, 0.4, 0.1, at=(0, 0, z), mat='iron', bevel=0.012)
    P.box(0.46, 0.46, 0.12, at=(0, 0, 6.26), mat='timber_dark', bevel=0.03)
    # the jib: two cheeks from behind the post to the head, spacer blocks between
    heel = V(0, 0.45, 5.72)
    for sx in (1, -1):
        P.plank(heel + V(sx * 0.24, 0, 0), tip + V(sx * 0.14, -0.25, 0.05), 0.24, 0.12, up=(sx, 0, 0), mat='timber_dark', bevel=0.02)
    for f in (0.3, 0.62, 0.9):
        c = heel.lerp(tip, f)
        P.box(0.26 + 0.2 * (1 - f), 0.2, 0.2, at=tuple(c), rot=(-0.19, 0, 0), mat='timber', bevel=0.02)
    # the stay under the jib
    P.plank(V(0, -0.16, 3.6), V(0, -3.8, 6.62), 0.2, 0.2, up=(1, 0, 0), mat='timber', bevel=0.025)
    P.box(0.3, 0.3, 0.1, at=(0, -3.8, 6.68), rot=(-0.19, 0, 0), mat='iron', bevel=0.01)
    # sheaves at the head and the heel
    n = 8 if P.lod else 12
    for c in (tip + V(0, 0.2, -0.02), V(0, 0.2, 5.98)):
        P.cyl(0.2, 0.2, 0.09, n, at=(c.x - 0.045, c.y, c.z), rot=(0, PI / 2, 0), mat='iron', bevel=0.012, ends=False)
    # the winch: a drum between two cheeks on the post's front, a crank, rope wound on it
    for sx in (1, -1):
        P.box(0.07, 0.6, 0.7, at=(sx * 0.42, -0.38, 1.25), mat='timber_dark', bevel=0.02)
    P.cyl(0.17, 0.17, 0.78, n, at=(-0.39, -0.5, 1.3), rot=(0, PI / 2, 0), mat='wood_b', bevel=0.012)
    for i in range(3 if P.lod else 6):
        P.torus(0.19, 0.022, at=(-0.2 + i * 0.075, -0.5, 1.3), rot=(0, PI / 2, 0), mat='rope', n=10, tube=4)
    P.box(0.05, 0.05, 0.4, at=(0.5, -0.5, 1.45), rot=(0.5, 0, 0), mat='iron', bevel=0)
    P.box(0.26, 0.05, 0.05, at=(0.62, -0.58, 1.62), mat='iron', bevel=0)
    # the fall: drum, up the post to the heel sheave, along the jib, over the head, down to the hook
    P.tube([V(0.05, -0.5, 1.48), V(0.05, 0.0, 5.9)], 0.022, mat='rope', n=4)
    P.tube([V(0.0, 0.2, 6.18), tip + V(0, 0.2, 0.18)], 0.022, mat='rope', n=4)
    P.tube([tip + V(0, 0.0, 0.0), V(0, -6.0, 3.05)], 0.024, mat='rope', n=4)
    P.box(0.14, 0.1, 0.26, at=(0, -6.0, 2.95), mat='iron', bevel=0.02)
    P.torus(0.08, 0.02, at=(0, -6.0, 2.76), rot=(0, PI / 2, 0), mat='iron', n=8, tube=4)
    # the sling to the crate's corners (the crate: 1.1 m, turned 0.5 rad, its top at 2.2)
    for k in range(4):
        a = PI / 4 + k * PI / 2 + 0.5
        cx, cz = math.sin(a) * 0.72, math.cos(a) * 0.72   # game x, z about the crate's middle
        P.tube([V(0, -6.0, 2.7), V(cx, -6.0 - cz, 2.22)], 0.016, mat='rope', n=4, twist=False)
    # a bollard and a coil at the foot
    P.cyl(0.16, 0.13, 0.5, n, at=(1.3, -1.2, 0.0), mat='iron', bevel=0.02)
    P.cyl(0.2, 0.2, 0.08, n, at=(1.3, -1.2, 0.46), mat='iron', bevel=0.02)
    for i in range(3):
        P.torus(0.3 - i * 0.05, 0.03, at=(-1.2, -1.0, 0.03 + i * 0.05), mat='rope', n=12)


# ---------------------------------------------------------------- docks, the fountain, the hull on the slip

def port_dock(P):
    """a harbour pier (dock(15, 2.6) in sitesSurface.ts): the camp's dock, longer and wider, on taller posts"""
    camp_dock(P, 15.0, 2.6, 6.0)


def fountain(P):
    """the plaza's fountain: a round step of blocks, a basin wall of chamfered stones under a rolled coping, the
    water (it glows a little), a turned pedestal, an upper bowl spilling in six streams, a gilt finial.
    As port() lays it: the step 2.6 to 2.8 m in radius, the basin's lip at 0.8, the bowl at 2.4, the tip at 3.6"""
    P.ao_dist = 1.0
    n = 12 if P.lod else 24
    P.lathe([(2.84, -0.3), (2.84, 0.12), (2.74, 0.2), (0.001, 0.2)], n=n, mat='stone')
    nb = 10 if P.lod else 16
    for i in range(nb):
        a = 2 * PI * i / nb
        ashlar(P, 2 * PI * 2.18 / nb - 0.03, 0.56, 0.36, (math.cos(a) * 2.14, math.sin(a) * 2.14, 0.2 + 0.28), (0, 0, a + PI / 2), mat='stone_pale' if i % 3 else 'stone_pale_alt', chamfer=0.045)
    P.lathe([(2.36, 0.74), (2.4, 0.8), (2.36, 0.88), (2.0, 0.88), (1.94, 0.8), (1.96, 0.5)], n=n, mat='stone_warm')
    P.lathe([(1.97, 0.66), (0.001, 0.66)], n=n, mat='water', glow=0.3)
    # the pedestal and the bowl
    P.lathe([(0.62, 0.2), (0.62, 0.52), (0.5, 0.6), (0.4, 0.8), (0.3, 1.05), (0.26, 1.5), (0.33, 1.86), (0.3, 2.02), (0.46, 2.2)], n=10 if P.lod else 16, mat='stone_pale')
    P.torus(0.34, 0.06, at=(0, 0, 1.9), mat='stone_warm', n=10 if P.lod else 16, tube=4)
    P.lathe([(0.34, 2.14), (0.9, 2.3), (1.1, 2.52), (1.12, 2.6), (1.04, 2.64), (0.98, 2.56), (0.8, 2.44), (0.001, 2.4)], n=n, mat='stone_pale')
    P.lathe([(0.99, 2.56), (0.001, 2.56)], n=n, mat='water', glow=0.3)
    P.lathe([(0.2, 2.4), (0.16, 2.8), (0.24, 2.9), (0.14, 3.02), (0.001, 3.04)], n=8 if P.lod else 12, mat='stone_pale')
    P.ico(0.2, at=(0, 0, 3.24), sub=1, mat='brass', scale=(1, 1, 1.5))
    # water: a plume at the top and six streams falling from the bowl's lip into the basin
    for i in range(6):
        a = 2 * PI * (i + 0.5) / 6
        pts = [V(math.cos(a) * r, math.sin(a) * r, z) for (r, z) in ((1.04, 2.6), (1.24, 2.5), (1.42, 2.0), (1.5, 1.3), (1.53, 0.68))]
        P.tube(pts, 0.035, mat='water', n=4, twist=False, r_end=0.075, glow=0.45)
        P.lathe([(0.2, 0.68), (0.12, 0.7), (0.001, 0.74)], n=6, at=(math.cos(a) * 1.53, math.sin(a) * 1.53, 0), mat='water', glow=0.5)
    # coins of light on the water: a paler ring round the pedestal
    P.lathe([(0.9, 0.665), (0.66, 0.665)], n=n, mat='water', glow=0.55)


def slip_hull(P):
    """the hull on the boatwright's slip: a clinker boat in build, her sheer strake painted red, some strakes
    still off so the ribs show, on two cradles with props to her bilge; her keel 0.2 m over the quay"""
    P.ao_dist = 0.6
    H = boat.Hull(4.4, 1.6, 0.78, transom=0.62, fine=0.5, sheer=0.2, rocker=0.5, tumble=0.72)
    P.push(M((0, 0, 0.26)))
    n = 8 if P.lod else 14
    k = 3 if P.lod else 5
    boat.planking(P, H, strakes=k, n=n, mats=('hullred', 'hullred_alt'), top_mat='cream', holes=[(1, k - 2, 0.3, 0.75), (-1, k - 2, 0.1, 0.42)])
    boat.lining(P, H, n=6 if P.lod else 10, rows=3 if P.lod else 4)
    boat.backbone(P, H, n=n)
    boat.gunwales(P, H, n=n)
    boat.transom(P, H)
    boat.ribs(P, H, [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86] if not P.lod else [0.26, 0.5, 0.74], seg=4 if P.lod else 6)
    boat.thwart(P, H, 0.34)
    P.pop()
    # cradles and props
    for y in (1.15, -1.0):
        P.box(1.5, 0.22, 0.2, at=(0, y, 0.1), mat='timber_dark', bevel=0.03, ends='x')
        for sx in (1, -1):
            P.box(0.26, 0.2, 0.24, at=(sx * 0.3, y, 0.3), rot=(0, sx * 0.5, 0), mat='timber', bevel=0.03)
    for (sx, y) in ((1, 0.2), (-1, 0.4), (1, -1.5), (-1, -1.4)):
        P.post(V(sx * 1.25, y, 0.0), V(sx * 0.66, y, 0.66), 0.045, mat='wood_b', n=5, bevel=0, wobble=0)
    # shavings of work: a mallet's block, spare planks beside her
    for i in range(2):
        P.box(0.22, 2.6 - 0.5 * i, 0.04, at=(-1.15 - 0.03 * i, -0.2 + 0.1 * i, 0.03 + 0.045 * i), rot=(0, 0, 0.06 * (i + 1)), mat='wood_pale' if i else 'wood', bevel=0.01, ends='y')


def handcart(P):
    """a two-wheeled handcart on the quay (gap list r3, the target's red cart by the crane): a plank bed with red
    sideboards on an axle under its middle, two spoked wheels, two shafts out front to the handles resting on
    the flags, a prop leg behind, and its load lashed under a red tarp. Front (the handles) at -Y."""
    P.ao_dist = 0.6
    lod = P.lod
    bz = 0.78           # the bed's floor
    BW, BL = 1.3, 2.4   # the bed
    # the bed: planks lengthwise on two bearers
    nb = 3 if lod else 5
    for i in range(nb):
        x = -BW / 2 + BW * (i + 0.5) / nb
        P.box(BW / nb - 0.015, BL, 0.06, at=(x, 0.1, bz), mat='wood' if i % 2 else 'wood_alt', bevel=0.01, ends='y')
    for y in (-0.7, 0.9):
        P.box(BW + 0.1, 0.12, 0.12, at=(0, y, bz - 0.09), mat='timber_dark', bevel=0.015)
    # red sideboards, a darker capping rail, the corner stakes
    for sx in (1, -1):
        for zz, hh in ((bz + 0.13, 0.17), (bz + 0.32, 0.17)):
            P.box(0.06, BL, hh, at=(sx * (BW / 2 + 0.02), 0.1, zz), mat='cart_red', bevel=0.012, ends='y')
        P.box(0.09, BL + 0.04, 0.05, at=(sx * (BW / 2 + 0.02), 0.1, bz + 0.43), mat='timber_dark', bevel=0.01, ends='y')
        for y in (-1.08, 0.1, 1.28):
            P.box(0.08, 0.08, 0.52, at=(sx * (BW / 2 + 0.06), y, bz + 0.2), mat='timber_dark', bevel=0.012, ends='z')
    for y in (-1.1, 1.3):
        P.box(BW + 0.06, 0.06, 0.34, at=(0, y, bz + 0.2), mat='cart_red', bevel=0.012)
    # the axle and the wheels
    wy, wr = 0.25, 0.6
    P.cyl(0.06, 0.06, BW + 0.5, 6, at=(-(BW + 0.5) / 2, wy, wr), rot=(0, PI / 2, 0), mat='iron', bevel=0)
    ns = 6 if lod else 10
    for sx in (1, -1):
        cx = sx * (BW / 2 + 0.2)
        P.torus(wr - 0.04, 0.055, at=(cx, wy, wr), rot=(0, PI / 2, 0), mat='timber_dark', n=12 if lod else 20, tube=4 if lod else 6)
        P.torus(wr - 0.005, 0.022, at=(cx, wy, wr), rot=(0, PI / 2, 0), mat='iron', n=12 if lod else 20, tube=3)
        P.cyl(0.11, 0.11, 0.2, 8, at=(cx - 0.1, wy, wr), rot=(0, PI / 2, 0), mat='wood_b', bevel=0.01)
        for i in range(ns):
            a = 2 * PI * i / ns
            P.plank(V(cx, wy, wr), V(cx, wy + math.cos(a) * (wr - 0.07), wr + math.sin(a) * (wr - 0.07)), 0.05, 0.04, up=(1, 0, 0), mat='wood_b', bevel=0)
    # the shafts, out front from under the bed to the handles on the flags, a cross bar between them
    for sx in (1, -1):
        P.plank(V(sx * 0.42, 1.1, bz - 0.1), V(sx * 0.36, -2.35, 0.12), 0.09, 0.09, up=(0, 0, 1), mat='timber', bevel=0.015)
    P.box(0.84, 0.07, 0.07, at=(0, -1.9, 0.26), mat='timber_dark', bevel=0.01)
    # a prop leg at the back each side
    for sx in (1, -1):
        P.plank(V(sx * 0.5, 1.15, bz - 0.12), V(sx * 0.52, 1.25, 0.0), 0.08, 0.08, up=(1, 0, 0), mat='timber', bevel=0.01)
    # the load under a red tarp: a rounded heap over the bed, the cloth hanging over the sides, lashed across
    P.box(BW - 0.04, BL - 0.15, 0.62, at=(0, 0.1, bz + 0.5), mat='tarp_red', bevel=0.16, seg=1 if lod else 3)
    for sx in (1, -1):
        P.box(0.03, BL - 0.3, 0.3, at=(sx * (BW / 2 + 0.1), 0.1, bz + 0.3), rot=(0, sx * 0.12, 0), mat='tarp_red', bevel=0)
    for y in ((-0.5, 0.7) if lod else (-0.75, 0.1, 0.95)):
        P.box(BW + 0.26, 0.05, 0.05, at=(0, y, bz + 0.83), mat='rope', bevel=0)
        for sx in (1, -1):
            P.box(0.05, 0.05, 0.6, at=(sx * (BW / 2 + 0.14), y, bz + 0.52), mat='rope', bevel=0)


def rowboat(P):
    """a clinker rowboat, afloat or drawn up: her keel at z = 0"""
    P.ao_dist = 0.5
    P.floor = False
    P.grime = None
    boat.rowboat(P, 3.2, 1.2, 0.5)


# ---------------------------------------------------------------- the Sandpiper (the player's boat)

# her stations as src/render/boatView.ts had them (and src/game/life/fittingsView.ts still lays its bands by):
# game z, half-beam, keel, gunwale. Game (x, y, z) is Blender (x, -z, y): the bow is at -Y.
SP = [(-2.45, 0.7, -0.22, 0.62), (-1.5, 0.98, -0.46, 0.56), (-0.3, 1.06, -0.55, 0.52), (0.9, 0.94, -0.5, 0.54),
      (1.8, 0.58, -0.36, 0.64), (2.4, 0.2, -0.12, 0.8), (2.78, 0.02, 0.34, 0.98)]


def Gm(x, y, z):
    """a game-space point of the boat as a Blender one"""
    return V(x, -z, y)


def sp_at(z):
    """(half-beam, keel, gunwale) at game z: a smooth line through the stations. The half-beam never stands
    more than 12 mm outside the straight line between two stations, so the fittings' bands (laid on those
    straight lines, 20 mm and more off the old hull) still lie outside the planking."""
    z = min(max(z, SP[0][0]), SP[-1][0])
    i = max(k for k in range(len(SP) - 1) if SP[k][0] <= z)
    a, b = SP[i], SP[i + 1]
    dz = b[0] - a[0]
    t = (z - a[0]) / dz
    out = []
    for c in (1, 2, 3):
        sl = (b[c] - a[c]) / dz
        m1 = (sl + (a[c] - SP[i - 1][c]) / (a[0] - SP[i - 1][0])) / 2 if i > 0 else sl
        m2 = (sl + (SP[i + 2][c] - b[c]) / (SP[i + 2][0] - b[0])) / 2 if i + 2 < len(SP) else sl
        v = (2 * t ** 3 - 3 * t ** 2 + 1) * a[c] + (t ** 3 - 2 * t ** 2 + t) * m1 * dz + (-2 * t ** 3 + 3 * t ** 2) * b[c] + (t ** 3 - t ** 2) * m2 * dz
        if c == 1:
            v = max(0.02, min(v, a[c] + (b[c] - a[c]) * t + 0.012))
        out.append(v)
    return out


SP_TOP = 0.36   # the share of a section that is topside (gunwale to the turn of the bilge)


def sp_pt(z, a, side=1, off=0.0):
    """a point of her section at game z: a = 0 at the gunwale, SP_TOP at the turn of the bilge, 1 at the keel"""
    hb, keel, gy = sp_at(z)
    yb = max(0.16, keel + 0.45 * (gy - keel))
    if a <= SP_TOP:
        f = a / SP_TOP
        x, y, nx, ny = hb * (1 - 0.02 * f), gy + (yb - gy) * f, 1.0, 0.0
    else:
        ph = (a - SP_TOP) / (1 - SP_TOP) * PI / 2
        x, y = 0.98 * hb * math.cos(ph) ** 0.65, yb + (keel - yb) * math.sin(ph) ** 0.95
        nx, ny = math.cos(ph), -math.sin(ph)
    return V(side * (x + off * nx), -z, y + off * ny)


def sandpiper_hull(P):
    """the Sandpiper's hull and standing gear, in the boat's own frame (origin at the waterline amidships, bow
    at -Y): lapped strakes, cream above the bilge and red below, on a keel and stem; a capped gunwale over
    ribs, a plank deck, foredeck and thwart; the mast in its step with hoops and a brass cap, shrouds to
    deadeyes, a forestay to the bowsprit, a bobstay, the gull figurehead; the rudder post; crate, barrel, coil
    and oar. The sails, boom, pennant, lantern, rudder and tiller are the game's (they move)."""
    P.ao_dist = 0.5
    P.floor = False
    P.grime = None
    lod = P.lod
    n = 12 if lod else 26
    zs = [SP[0][0] + (SP[-1][0] - SP[0][0]) * i / n for i in range(n + 1)]
    rows = [0.0, 0.18, SP_TOP, 0.58, 0.8, 1.0] if lod else [0.0, 0.12, 0.24, SP_TOP, 0.49, 0.62, 0.75, 0.88, 1.0]
    lap = 0.0 if lod else 0.007
    axis = V(0, 0, 0.38)
    for side in (1, -1):
        for j in range(len(rows) - 1):
            a0, a1 = rows[j], rows[j + 1]
            bm = bmesh.new()
            up = [bm.verts.new(sp_pt(z, a0, side)) for z in zs]
            lo = [bm.verts.new(sp_pt(z, a1, side, lap)) for z in zs]
            lip = [bm.verts.new(sp_pt(z, a1, side)) for z in zs] if lap else None
            for i in range(n):
                quads = [(up[i], up[i + 1], lo[i + 1], lo[i])]
                if lip:
                    quads.append((lo[i], lo[i + 1], lip[i + 1], lip[i]))
                for q in quads:
                    if len({tuple(v.co) for v in q}) < 3:
                        continue
                    f = bm.faces.new(q)
                    f.normal_update()
                    c = f.calc_center_median()
                    if f.normal.dot(V(c.x, 0, c.z) - axis) < 0:
                        f.normal_flip()
            top = a1 <= SP_TOP + 1e-6
            mat = ('cream' if j % 2 == 0 else 'cream_alt') if top else ('hullred' if j % 2 else 'hullred_alt')
            P.add_bm(bm, None, mat)
    # keel and stem, the sternpost
    pts = [Gm(0, sp_at(z)[1] - 0.03, z) for z in zs] + [Gm(0, 0.7, 2.83), Gm(0, 1.04, 2.86)]
    P.timber(pts, 0.08, 0.1, lambda i: V(0, 0, -1) if i <= n else V(0, -1, 0), mat='timber_dark')
    P.box(0.08, 0.07, 0.86, at=Gm(0, 0.2, -2.48), mat='timber_dark', bevel=0.015, ends='z')
    # the transom: boards across, cream over red
    nv = 5 if lod else 8

    def stern(u, v):
        q = sp_pt(SP[0][0], v, 1)
        return (q.x * (2 * u - 1), -SP[0][0] - 0.005, q.z)
    P.sheet(4 if lod else 6, nv, stern, lambda i, j: ('cream' if i % 2 else 'cream_alt') if (j + 0.5) / nv < SP_TOP else ('hullred' if i % 2 else 'hullred_alt'), thick=0.03)
    for y in (0.3, -0.02):
        P.box(0.24, 0.035, 0.05, at=Gm(0, y, -2.5), mat='iron', bevel=0)
    # the gunwale: a cap on each side, a rubbing strake under it, the bulwark's inner face, ribs up it
    zc = [z for z in zs if z <= 2.62]
    for side in (1, -1):
        P.timber([Gm(side * (sp_at(z)[0] - 0.04), sp_at(z)[2] + 0.04, z) for z in zc], 0.2, 0.075, lambda i: V(0, 0, 1), mat='timber')
        P.timber([sp_pt(z, 0.05, side, 0.012) for z in zc], 0.045, 0.03, lambda i, side=side: V(side, 0, 0), mat='timber_dark', chamfer=0.008)

        def inner(u, v, side=side):
            z = SP[0][0] + (2.6 - SP[0][0]) * u
            hb, keel, gy = sp_at(z)
            return (side * max(0.02, hb - 0.1), -z, gy + 0.02 - v * (gy + 0.02 - 0.44))
        P.sheet(len(zc) - 1, 1, inner, lambda i, j: 'wood_b' if i % 2 else 'wood_b_alt', thick=0.015)
        z = -2.0
        while z < 2.05:
            hb, keel, gy = sp_at(z)
            P.box(0.05, 0.06, gy - 0.44, at=Gm(side * (hb - 0.125), (gy + 0.45) / 2, z), mat='timber', bevel=0.012, ends='z')
            z += 1.0 if lod else 0.5
        # a cleat on each quarter
        hb, keel, gy = sp_at(-1.9)
        P.box(0.05, 0.2, 0.04, at=Gm(side * (hb - 0.05), gy + 0.085, -1.9), mat='iron', bevel=0.01)
    # the deck: boards fore and aft, sprung to her plan; the foredeck a step up behind a coaming
    nb = 4 if lod else 8

    def deck(u, v):
        z = -2.42 + (2.35 + 2.42) * v
        return ((2 * u - 1) * max(0.03, sp_at(z)[0] - 0.1), -z, 0.45)
    P.sheet(nb, 6 if lod else 14, deck, lambda i, j: 'wood' if (i * 5 + j // 4) % 3 else 'wood_alt', thick=0.02)

    def fore(u, v):
        z = 1.3 + (2.6 - 1.3) * v
        return ((2 * u - 1) * max(0.02, sp_at(z)[0] - 0.07), -z, 0.61)
    P.sheet(4, 3 if lod else 6, fore, lambda i, j: 'wood_b' if i % 2 else 'wood_b_alt', thick=0.025)
    P.box(2 * (sp_at(1.3)[0] - 0.09), 0.06, 0.2, at=Gm(0, 0.52, 1.29), mat='timber_dark', bevel=0.015)
    # the thwart: two boards on knees (its top where the old bench's was)
    wt = 2 * (sp_at(-1.25)[0] - 0.1)
    for k in (-1, 1):
        P.box(wt, 0.165, 0.06, at=Gm(0, 0.63, -1.25 + k * 0.087), mat='wood_b' if k > 0 else 'wood_b_alt', bevel=0.015, ends='x')
    for side in (1, -1):
        P.box(0.06, 0.3, 0.12, at=Gm(side * (wt / 2 - 0.1), 0.54, -1.25), mat='timber', bevel=0.015)
    # the mast: stepped through a block, hooped at the gooseneck and the hounds, a brass cap
    P.box(0.36, 0.36, 0.2, at=Gm(0, 0.55, 0.55), mat='timber_dark', bevel=0.03)
    P.post(Gm(0, 0.45, 0.55), Gm(0, 5.75, 0.55), 0.095, mat='wood_b', n=6 if lod else 9, taper=0.72, bevel=0, wobble=0.0)
    for y, r in ((0.92, 0.1), (1.2, 0.098), (5.5, 0.078)):
        P.torus(r, 0.02, at=Gm(0, y, 0.55), mat='iron', n=8, tube=4)
    P.cyl(0.05, 0.05, 0.3, 6, at=Gm(0, 5.7, 0.55), mat='brass', bevel=0.01)
    # standing rigging: a shroud each side to a deadeye on the gunwale, the forestay to the sprit, the bobstay
    for side in (1, -1):
        P.tube([Gm(0, 5.5, 0.55), Gm(side * 0.95, 0.66, -0.1)], 0.012, mat='rope', n=4, twist=False)
        P.ico(0.045, at=Gm(side * 0.95, 0.64, -0.1), sub=1, mat='iron')
        P.box(0.03, 0.05, 0.16, at=Gm(side * (sp_at(-0.1)[0] + 0.012), 0.5, -0.1), mat='iron', bevel=0)
    P.tube([Gm(0, 5.5, 0.55), Gm(0, 1.05, 3.1)], 0.012, mat='rope', n=4, twist=False)
    P.post(Gm(0, 0.84, 2.2), Gm(0, 1.33, 3.73), 0.058, mat='timber', n=5 if lod else 7, taper=0.7, bevel=0, wobble=0.0)
    P.box(0.16, 0.05, 0.16, at=Gm(0, 0.99, 2.66), rot=(0.33, 0, 0), mat='iron', bevel=0)
    P.tube([Gm(0, 1.29, 3.62), Gm(0, 0.14, 2.74)], 0.011, mat='rope', n=4, twist=False)
    # the gull at her bow
    P.ico(0.16, at=Gm(0, 1.32, 3.62), sub=1 if lod else 2, mat='paper', scale=(0.8, 1.4, 0.9))
    P.cyl(0.05, 0.004, 0.22, 5, at=Gm(0, 1.34, 3.76), rot=(PI / 2, 0, 0), mat='amber', bevel=0, ends=False)
    for side in (1, -1):
        P.ico(0.1, at=Gm(side * 0.12, 1.36, 3.5), sub=1, mat='paper_b', scale=(0.35, 1.5, 0.7))
    # the rudder post (the blade and the tiller are the game's: they swing)
    P.cyl(0.045, 0.045, 0.3, 6, at=Gm(0, 0.62, -2.62), mat='timber_dark', bevel=0.008)
    # cargo: a crate, a barrel, a coil of rope, an oar along the port side
    P.push(M(Gm(0.42, 0.46, 0.0)))
    crate(P, 0.42, rot=0.3, nails=False)
    P.pop()
    barrel(P, at=Gm(-0.5, 0.46, 0.25), h=0.44, r=0.19, bulge=0.03, staves=7 if lod else 10)
    for i in range(3):
        P.torus(0.2 - i * 0.035, 0.028, at=Gm(0.45, 0.49 + i * 0.045, 1.05), mat='rope', n=8 if lod else 12, tube=4)
    P.post(Gm(-0.8, 0.6, -1.6), Gm(-0.74, 0.62, 0.3), 0.025, mat='wood_pale', n=5, bevel=0, wobble=0.0, taper=1.0)
    P.box(0.15, 0.5, 0.03, at=Gm(-0.73, 0.62, 0.55), mat='wood_pale', bevel=0.008, ends='y')


# ---------------------------------------------------------------- the atoll's bell plinth, the storm tower's collars

def bell_plinth(P):
    """Halo Atoll's bell islet (atoll() in sitesSurface.ts): an eight-sided plinth of pale dressed stone on a
    wider foot, kerb stones round its top, and four capped columns at 3 m (two tall, two short) as the code
    stands them. The plinth's top is at 0.15 (the collider's top); the tide bell itself is the game's prop."""
    P.ao_dist = 0.8
    P.floor = False
    P.grime = None
    P.cyl(4.12, 4.02, 0.6, 8, at=(0, 0, -1.05), mat='ashlar_warm', bevel=0.06)
    P.cyl(3.86, 3.8, 0.62, 8, at=(0, 0, -0.47), mat='ashlar_pale', bevel=0.05)
    side = 2 * 3.8 * math.tan(PI / 8)
    for i in range(8):
        a = 2 * PI * (i + 0.5) / 8
        rho = 3.8 * math.cos(PI / 8) - 0.33
        for k in (-1, 1):
            stone_block(P, side / 2 - 0.2, 0.62, 0.1, at=(math.cos(a) * rho - math.sin(a) * k * side / 4 * 0.86, math.sin(a) * rho + math.cos(a) * k * side / 4 * 0.86, 0.12),
                        rot=(0, 0, a + PI / 2), mat='ashlar' if (i + k) % 3 else 'ashlar_pale', chamfer=0.03, jitter=0.01)
    for i in range(4):
        a = (i / 4) * 2 * PI + 0.78
        h = 3.4 - (i % 2) * 1.2
        P.push(M((math.cos(a) * 3.0, -math.sin(a) * 3.0, 0.15)))
        n = 8 if P.lod else 12
        P.box(0.92, 0.92, 0.26, at=(0, 0, 0.13), mat='ashlar_pale', bevel=0.04)
        P.torus(0.36, 0.07, at=(0, 0, 0.32), mat='ashlar', n=n, tube=4)
        P.lathe([(0.32, 0.36), (0.33, h * 0.35), (0.3, h * 0.7), (0.27, h - 0.42)], n=n, mat='ashlar_pale')
        for z in (h * 0.36, h * 0.68):
            P.torus(0.325 - 0.03 * (z > h * 0.5), 0.022, at=(0, 0, z), mat='ashlar_warm', n=n, tube=3)
        P.lathe([(0.27, h - 0.42), (0.3, h - 0.38), (0.3, h - 0.32), (0.42, h - 0.2)], n=n, mat='ashlar')
        P.box(0.94, 0.94, 0.2, at=(0, 0, h - 0.1), mat='ashlar_pale', bevel=0.04)
        P.cyl(0.5, 0.06, 0.34, 4, at=(0, 0, h), rot=(0, 0, PI / 4), mat='ashlar_warm', bevel=0.02)
        P.pop()


def storm_collar(P):
    """a copper collar where one stage of Stormwatch stands on the next: a flanged band with standing seams
    and brackets under it. Built at radius 1 and 0.5 m high; the game scales x and z to the stage's radius."""
    P.ao_dist = 0.3
    P.floor = False
    P.grime = None
    n = 8 if P.lod else 16
    P.lathe([(0.85, 0.0), (1.1, 0.0), (1.125, 0.07), (1.05, 0.15), (1.05, 0.35), (1.125, 0.43), (1.1, 0.5), (0.85, 0.5)], n=n, mat='copper')
    for i in range(n):
        a = 2 * PI * (i + 0.5) / n
        P.box(0.02, 0.016, 0.2, at=(math.cos(a) * 1.055, math.sin(a) * 1.055, 0.25), rot=(0, 0, a + PI / 2), mat='copper_dark', bevel=0)
    for i in range(8):
        a = 2 * PI * i / 8
        P.box(0.05, 0.1, 0.34, at=(math.cos(a) * 1.0, math.sin(a) * 1.0, -0.16), rot=(0, 0, a + PI / 2), mat='copper_dark', bevel=0)


# ---------------------------------------------------------------- tower masonry, the lighthouse's lantern room

def storm_stage(P):
    """one stage of Stormwatch at radius 1 and height 1 (the game stretches it to each stage's size): courses of
    dressed blocks, butted, each a touch proud or shy of its neighbours, in three tones of the tint the game
    gives it (slate for the foot and the top stage, teal for the middle one). The foot flares as the code
    tower's does: radius 1.12 at the ground, 1 at 0.12, 0.82 at the top."""
    P.ao_dist = 0.05
    P.floor = False
    P.grime = None
    rng = P.rng

    def rad(z):
        return 1.12 - z if z < 0.12 else 1.0 - 0.18 * (z - 0.12) / 0.88
    C, N = (8, 10) if P.lod else (16, 14)
    for c in range(C):
        z0, z1 = c / C, (c + 1) / C
        for i in range(N):
            a0 = 2 * PI * (i + 0.5 * (c % 2)) / N
            a1 = a0 + 2 * PI / N
            d = 0.0 if P.lod else (rng.random() - 0.5) * 0.026
            r0, r1 = rad(z0) + d, rad(z1) + d
            ri = min(r0, r1) - 0.07
            bm = bmesh.new()
            vs = [bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for (a, r, z) in
                  ((a0, r0, z0), (a1, r0, z0), (a1, r1, z1), (a0, r1, z1), (a0, ri, z0), (a1, ri, z0), (a1, ri, z1), (a0, ri, z1))]
            for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
                bm.faces.new([vs[k] for k in q])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            k = rng.random()
            P.add_bm(bm, None, 'rtile' if k > 0.45 else ('rtile_alt' if k > 0.15 else 'rtile_dark'))


def lighthouse_lantern(P):
    """the head of the lighthouse, from the gallery's underside up (origin at the gallery's foot, the shaft's top,
    radius 2.9): a moulded cornice on struts, a boarded gallery with an iron rail on stanchions, the lantern
    room on a low wall: eight panes of lit glass between brass bars and two transoms, a cornice, an
    eight-sided red roof with ribs down its hips, a brass ball and a rod. The lamp's beam is the game's."""
    P.ao_dist = 0.8
    P.floor = False
    P.grime = None
    lod = P.lod
    n = 10 if lod else 20
    P.lathe([(2.92, -1.0), (3.05, -0.92), (3.05, -0.7), (3.3, -0.45), (3.3, -0.3), (3.95, -0.05), (4.1, 0.0)], n=n, mat='cream')
    nb = 8 if lod else 16
    for i in range(nb):
        a = 2 * PI * i / nb
        c, s_ = math.cos(a), math.sin(a)
        P.plank(V(c * 3.0, s_ * 3.0, -1.5), V(c * 3.98, s_ * 3.98, -0.1), 0.13, 0.13, up=(-s_, c, 0), mat='timber_dark', bevel=0)
    # the gallery: a boarded deck, its edge a dark band; the rail
    P.lathe([(4.1, 0.0), (4.2, 0.08), (4.2, 0.42), (4.1, 0.5)], n=n, mat='timber_dark')
    P.lathe([(4.1, 0.5), (3.2, 0.5), (2.3, 0.5)], n=n, mat='wood_b')
    ns = 10 if lod else 20
    for i in range(ns):
        a = 2 * PI * (i + 0.5) / ns
        P.cyl(0.05, 0.045, 1.12, 5, at=(math.cos(a) * 3.9, math.sin(a) * 3.9, 0.5), mat='iron', bevel=0, ends=False)
        if not lod:
            P.ico(0.08, at=(math.cos(a) * 3.9, math.sin(a) * 3.9, 1.68), sub=1, mat='brass')
    P.torus(3.9, 0.06, at=(0, 0, 1.6), mat='iron', n=ns, tube=4)
    P.torus(3.9, 0.035, at=(0, 0, 1.08), mat='iron', n=ns, tube=3)
    # the lantern room: a low wall, panes between the bars, transoms, a cornice
    P.lathe([(2.3, 0.5), (2.3, 1.1), (2.42, 1.14), (2.42, 1.24), (2.25, 1.28)], n=8, mat='cream')
    P.lathe([(2.18, 1.28), (2.18, 3.62)], n=8, mat='pane', glow=0.45)
    apo = 2.2 * math.cos(PI / 8)   # (the middle of a pane, between two bars)
    for i in range(8):
        a = 2 * PI * i / 8
        P.box(0.16, 0.16, 2.36, at=(math.cos(a) * 2.2, math.sin(a) * 2.2, 2.45), rot=(0, 0, a), mat='brass', bevel=0)
        if not lod:   # a glazing bar down the middle of each pane
            b = a + PI / 8
            P.box(0.05, 0.05, 2.34, at=(math.cos(b) * apo, math.sin(b) * apo, 2.45), rot=(0, 0, b), mat='brass', bevel=0)
    for z in (2.02, 2.84):
        P.lathe([(2.2, z), (2.25, z + 0.02), (2.25, z + 0.08), (2.2, z + 0.1)], n=8, mat='brass')
    P.lathe([(2.2, 3.6), (2.5, 3.66), (2.98, 3.72), (2.98, 3.86), (2.6, 3.92)], n=8, mat='cream')
    # the roof, its hips, the ball and rod
    roof = [(2.98, 3.84), (2.55, 4.3), (1.6, 5.3), (0.55, 6.1), (0.16, 6.32)]
    P.lathe(roof, n=8, mat='red')
    for i in range(8):
        a = 2 * PI * i / 8
        P.tube([V(math.cos(a) * r, math.sin(a) * r, z + 0.03) for (r, z) in roof], 0.07, mat='red_dark', n=4, twist=False)
    P.cyl(0.2, 0.14, 0.2, 8, at=(0, 0, 6.3), mat='brass', bevel=0)
    P.ico(0.3, at=(0, 0, 6.72), sub=1 if lod else 2, mat='brass')
    P.cyl(0.03, 0.01, 1.1, 4, at=(0, 0, 6.95), mat='iron', bevel=0, ends=False)


# ---------------------------------------------------------------- the Crown Stones' obelisks

def crown_obelisk(P):
    """a standing stone of the Crown Stones from its shoulder (the origin, where the code's shaft ends) down 32 m
    into the sea, and its point above: four dressed faces tapering upward, the arrises between them bevelled
    pale and chipped, a diamond rune cut into the face toward the ring and the face away from it (a lit
    diamond groove round a stone boss, a lit slot above and below), and moss, a vine and flowers where the
    tide reaches (the stones stand 16 to 21 m out of the water, so the growth runs from 24 m down to 9)."""
    P.ao_dist = 0.5
    P.floor = False
    P.grime = None
    rng = P.rng
    lod = P.lod
    DEPTH = 32.0

    def half(z):   # the half width of a face at z (0 at the shoulder, negative down)
        return 1.28 + 0.9 * (-z / DEPTH)
    CH = 0.2       # the bevel's width at an arris
    dirs = [(Vector((0, -1, 0)), Vector((1, 0, 0))), (Vector((1, 0, 0)), Vector((0, 1, 0))),
            (Vector((0, 1, 0)), Vector((-1, 0, 0))), (Vector((-1, 0, 0)), Vector((0, -1, 0)))]
    up = Vector((0, 0, 1))

    def pt(f, u, z, d=0.0):   # a point on face f: u across it (-1..1 between the bevels), z down the shaft, d into the stone
        n, t = dirs[f]
        w = half(z)
        return n * (w - d) + t * (u * (w - CH)) + up * z

    def quad(bm, vs, f, lay=None, mat=0):
        fc = bm.faces.new(vs)
        fc.normal_update()
        if fc.normal.dot(dirs[f][0]) < 0:
            fc.normal_flip()
        if lay is not None:
            fc[lay] = mat
        return fc
    # where the rune sits: 5 m under the shoulder (the code's rune and its light)
    ZR, A, B = -5.0, 0.52, 0.92     # the diamond's middle, half width (as u), half height
    SL = 0.075                      # a slot's half width (as u)
    bands = [0.0, ZR + B + 1.9, ZR + B + 0.5, ZR + B + 0.22, ZR - B - 0.22, ZR - B - 0.5, ZR - B - 1.9]
    rest = [-10.0, -13.0, -16.5, -20.0, -24.0, -28.0, -DEPTH] if not lod else [-14.0, -22.0, -DEPTH]
    stone = bmesh.new()
    glowm = bmesh.new()
    for f in range(4):
        runed = f in (0, 2)
        zs = (bands if runed else [0.0, -4.0, -8.0]) + rest
        for i, (z0, z1) in enumerate(zip(zs, zs[1:])):
            if runed and i in (1, 5):       # a slot above or below the diamond
                quad(stone, [stone.verts.new(pt(f, u, z)) for (u, z) in ((-1, z0), (-SL, z0), (-SL, z1), (-1, z1))], f)
                quad(stone, [stone.verts.new(pt(f, u, z)) for (u, z) in ((SL, z0), (1, z0), (1, z1), (SL, z1))], f)
                quad(glowm, [glowm.verts.new(pt(f, u, z, 0.09)) for (u, z) in ((-SL, z0), (SL, z0), (SL, z1), (-SL, z1))], f)
                for su in (-1, 1):          # the slot's cheeks
                    fc = stone.faces.new([stone.verts.new(pt(f, su * SL, z, d)) for (z, d) in ((z0, 0), (z1, 0), (z1, 0.09), (z0, 0.09))])
                    fc.normal_update()
                    if fc.normal.dot(dirs[f][1]) * su > 0:
                        fc.normal_flip()
            elif runed and i == 3:          # the diamond: four corners of face round it, its walls, its lit floor, a boss
                top, bot, lft, rgt = (0, ZR + B), (0, ZR - B), (-A, ZR), (A, ZR)
                for poly in ([top, (0, z0), (1, z0), (1, ZR), rgt], [rgt, (1, ZR), (1, z1), (0, z1), bot],
                             [bot, (0, z1), (-1, z1), (-1, ZR), lft], [lft, (-1, ZR), (-1, z0), (0, z0), top]):
                    quad(stone, [stone.verts.new(pt(f, u, z)) for (u, z) in poly], f)
                ring = [top, rgt, bot, lft]
                for a, b in zip(ring, ring[1:] + ring[:1]):
                    fc = stone.faces.new([stone.verts.new(pt(f, u, z, d)) for (u, z, d) in ((a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], 0.12), (a[0], a[1], 0.12))])
                    fc.normal_update()
                    mid = pt(f, 0, ZR, 0.06)
                    if fc.normal.dot(mid - fc.calc_center_median()) < 0:
                        fc.normal_flip()
                quad(glowm, [glowm.verts.new(pt(f, u, z, 0.12)) for (u, z) in ring], f)
                k = 0.52
                boss = [(u * k, ZR + (z - ZR) * k) for (u, z) in ring]
                quad(stone, [stone.verts.new(pt(f, u, z, 0.02)) for (u, z) in boss], f)
                for a, b in zip(boss, boss[1:] + boss[:1]):
                    fc = stone.faces.new([stone.verts.new(pt(f, u, z, d)) for (u, z, d) in ((a[0], a[1], 0.02), (b[0], b[1], 0.02), (b[0], b[1], 0.12), (a[0], a[1], 0.12))])
                    fc.normal_update()
                    mid = pt(f, 0, ZR, 0.06)
                    if fc.normal.dot(fc.calc_center_median() - mid) < 0:
                        fc.normal_flip()
            else:
                quad(stone, [stone.verts.new(pt(f, u, z)) for (u, z) in ((-1, z0), (1, z0), (1, z1), (-1, z1))], f)
    P.add_bm(stone, None, 'stone_crown')
    P.add_bm(glowm, None, 'rune', glow=0.9)
    # the arrises: a pale bevel down each corner, in lengths, here and there chipped wider
    arr = bmesh.new()
    zs = [0.0] + [-(i + 1) * (1.6 if not lod else 5.3) for i in range(int(DEPTH / (1.6 if not lod else 5.3)))]
    zs[-1] = -DEPTH
    for f in range(4):
        g = (f + 1) % 4
        prev = None
        for z in zs:
            chip = 0.0 if lod or rng.random() > 0.3 or z in (0.0, -DEPTH) else rng.uniform(0.05, 0.16)
            a = arr.verts.new(pt(f, 1.0, z) - dirs[f][1] * chip * 0.0 - dirs[f][0] * chip * 0.5 - dirs[f][1] * chip)
            b = arr.verts.new(pt(g, -1.0, z) - dirs[g][0] * chip * 0.5 + dirs[g][1] * chip)
            if prev:
                fc = arr.faces.new((prev[0], prev[1], b, a))
                fc.normal_update()
                if fc.normal.dot(dirs[f][0] + dirs[g][0]) < 0:
                    fc.normal_flip()
            prev = (a, b)
    P.add_bm(arr, None, 'stone_crown_pale')
    # the point: a low shoulder, then four faces and their pale arrises to the tip
    cap = bmesh.new()
    lay = cap.faces.layers.int.new('mat')
    tip = cap.verts.new((0, 0, 3.3))
    w0 = half(0.0)
    for f in range(4):
        g = (f + 1) % 4
        n, t = dirs[f]
        a0, a1 = cap.verts.new(pt(f, -1.0, 0.0)), cap.verts.new(pt(f, 1.0, 0.0))
        s0, s1 = cap.verts.new(n * (w0 + 0.1) + t * -(w0 - CH + 0.1) + up * 0.28), cap.verts.new(n * (w0 + 0.1) + t * (w0 - CH + 0.1) + up * 0.28)
        quad(cap, (a0, a1, s1, s0), f, lay, 1)
        quad(cap, (s0, s1, tip), f, lay, 0)
        b0 = cap.verts.new(pt(g, -1.0, 0.0))
        c0 = cap.verts.new(dirs[g][0] * (w0 + 0.1) + dirs[g][1] * -(w0 - CH + 0.1) + up * 0.28)
        for vs in ((a1, b0, c0, s1), (s1, c0, tip)):
            fc = cap.faces.new(vs)
            fc.normal_update()
            if fc.normal.dot(dirs[f][0] + dirs[g][0]) < 0:
                fc.normal_flip()
            fc[lay] = 1
    P.add_bm(cap, None, ['stone_crown', 'stone_crown_pale'])
    # growth where the tide reaches: moss lying on the faces, thicker low down; a vine up one arris with leaves and flowers
    for part, mat in enumerate(('leaf', 'moss')):
        moss = bmesh.new()
        for i in range((5 if lod else 14) if part == 0 else (4 if lod else 10)):
            f = rng.randrange(4)
            z = -24.0 + 14.0 * rng.random() ** (1.4 if part == 0 else 2.2)
            u = rng.choice((-1, 1)) * rng.uniform(0.45, 0.92)     # (it grows from the arrises in)
            r = rng.uniform(0.3, 0.6) * (1.3 if z < -19 else 1.0)
            n, t = dirs[f]
            c = pt(f, u, z, -0.035)
            ring = []
            k = 5 if lod else 7
            for j in range(k):
                a = 2 * PI * j / k
                rr = r * rng.uniform(0.55, 1.0)
                ring.append(moss.verts.new(c + t * math.cos(a) * rr * 0.6 + up * math.sin(a) * rr * 1.9))
            quad(moss, ring, f)
        P.add_bm(moss, None, mat)
    if not lod:
        f = 0
        pts = [pt(f, 0.95 + 0.25 * math.sin(i * 1.3), -24.0 + i * 1.0, -0.07) + dirs[f][1] * 0.1 for i in range(15)]
        P.tube(pts, 0.05, mat='leaf_dark', n=4, twist=False)
        for i, q in enumerate(pts[2:]):
            P.ico(0.2, at=tuple(q + dirs[f][0] * 0.05 + dirs[f][1] * (0.2 if i % 2 else -0.2)), sub=1, mat='leaf', scale=(1, 0.5, 1.3))
            if i % 4 == 1:
                P.ico(0.11, at=tuple(q + dirs[f][0] * 0.14 + up * 0.25), sub=1, mat='flower_a', glow=0.1)


# ---------------------------------------------------------------- the Grinning Gull's hull

def gull_hull(P):
    """the Grinning Gull's planking over the ship src/render/models/ship.ts builds (which then leaves her skin
    out): lapped strakes from the sheer to the keel on both sides, lofted through the same stations as the
    game's walls; a dark wale and a gold moulding along her topsides, riders up them, gun ports behind the
    game's guns; a boarded transom with three lit windows in gold frames; keel, stem, sternpost and rudder.
    Her decks, guns, masts and colliders stay the game's."""
    _ST.append(GL)
    try:
        _gull_hull(P)
    finally:
        _ST.pop()


def _gull_hull(P):
    P.ao_dist = 1.2
    P.floor = False
    P.grime = None
    lod = P.lod
    z0, z_end = GL[0][0], 12.72
    # (a narrow sheer strake over the gun ports: the strakes between GP0 and GP1 of her girth stop at each port)
    GP0, GP1, GPW = 0.025, 0.14, 0.37
    ports = (-1.8, 1.6, 4.4)   # where ship.ts runs her guns out
    rows = [0.0, GP0, GP1, 0.28, 0.42, 0.6, 0.8, 1.0] if lod else [0.0, GP0, 0.07, GP1, 0.21, 0.28, 0.35, 0.42, 0.51, 0.6, 0.73, 0.86, 1.0]
    n = 10 if lod else 20
    seg = (z_end - z0) / n
    for side in (1, -1):
        for j in range(len(rows) - 1):
            a0, a1 = rows[j], rows[j + 1]
            if j == 0:
                mat = 'hullgull_b'
            elif a1 <= 0.421:
                mat = 'hullgull' if j % 2 else 'hullgull_alt'
            elif a1 <= 0.601:
                mat = 'hullgull_b' if j % 2 else 'hullgull_dark'
            else:
                mat = 'hullgull_dark'
            runs = [(z0, z_end)]
            if a0 >= GP0 - 1e-6 and a1 <= GP1 + 1e-6:
                edges = [z0] + [z + d for z in ports for d in (-GPW, GPW)] + [z_end]
                runs = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]
            for (za, zb) in runs:   # (the strake under a port shows its upper edge: the sill)
                mg_plank(P, za, zb, a0, a1, side, mat, max(1, round((zb - za) / seg)), lap=0.0 if lod else 0.035, top=abs(a0 - GP1) < 1e-6)
        zs = [z0 + (z_end - z0) * i / n for i in range(n + 1)]
        # the wale under her topsides, a gold moulding above it
        P.timber([mg_pt(z, 0.42, side, 0.05) for z in zs], 0.24, 0.1, lambda i, s=side: V(s, 0, 0), mat='timber_dark', chamfer=0 if lod else 0.02)
        P.timber([mg_pt(z, 0.14, side, 0.04) for z in zs], 0.09, 0.06, lambda i, s=side: V(s, 0, 0), mat='amber', chamfer=0)
        if not lod:   # riders up her topsides
            for z in (-10.6, -8.2, -5.6, -3.4, 3.0, 6.2, 8.4, 10.4):
                P.timber([mg_pt(z, a, side, 0.05) for a in (0.0, 0.14, 0.28, 0.42)], 0.16, 0.08, lambda i, s=side: V(s, 0, 0), mat='timber', chamfer=0.02)
        # gun ports: real openings where the game's guns run out, each lined dark inside the bulwark, framed
        # outside, its lid swung up on two iron straps
        for z in ports:
            pt, pb = mg_pt(z, GP0, side), mg_pt(z, GP1, side)
            yt, yb = pt.z, pb.z                     # the opening's head and sill (game y)
            hb = (abs(pt.x) + abs(pb.x)) / 2
            yc, hh = (yt + yb) / 2, yt - yb
            xin = hb - 0.26                         # the lining runs in from the planking toward the gun
            for dy in (-1, 1):
                P.box(0.34, 2 * GPW + 0.12, 0.06, at=Gm(side * xin, yc + dy * (hh / 2 + 0.03), z), mat='iron_dark', bevel=0)
            for dz in (-1, 1):
                P.box(0.34, 0.06, hh + 0.12, at=Gm(side * xin, yc, z + dz * (GPW + 0.03)), mat='iron_dark', bevel=0)
            if not lod:
                for dz in (-1, 1):
                    P.box(0.1, 0.08, hh + 0.2, at=Gm(side * (hb + 0.05), yc, z + dz * (GPW + 0.04)), mat='timber', bevel=0)
                P.box(0.1, 2 * GPW + 0.16, 0.08, at=Gm(side * (abs(pt.x) + 0.05), yt + 0.04, z), mat='timber', bevel=0)
            # the lid: hinged along the head of the port, swung out and up
            hinge = Gm(side * (abs(pt.x) + 0.1), yt + 0.03, z)
            ang = math.radians(80)   # (a little under level: its outer face is up, where the light and the lens find it)
            lm = M(at=tuple(hinge), rot=(0, -side * ang, 0))
            P.box(0.05, 2 * GPW - 0.04, hh - 0.02, m=lm @ Matrix.Translation((0, 0, -hh / 2)), mat='hullgull', bevel=0 if lod else 0.01)
            if not lod:
                tip = hinge + V(side * math.sin(ang), 0, -math.cos(ang)) * (hh - 0.06)
                for dz in (-0.2, 0.2):
                    P.box(0.07, 0.06, hh * 0.8, m=lm @ Matrix.Translation((0, dz, -hh * 0.42)), mat='iron', bevel=0)
                    # its lanyard, up to the rail
                    P.post(tip + V(0, dz, 0.03), Gm(side * (mg_at(z)[0] + 0.02), mg_at(z)[2] + 0.12, z) + V(0, dz * 0.6, 0), 0.018, mat='rope', n=3, taper=1, bevel=0, wobble=0)
    # keel, stem and sternpost; the rudder on its irons
    nk = 10 if lod else 20
    zk = [z0 + (12.9 - z0) * i / nk for i in range(nk + 1)]
    P.timber([Gm(0, mg_at(z)[1] - 0.15, z + 0.12 * max(0.0, (z - 9.4) / 3.5)) for z in zk] + [Gm(0, 2.9, 13.12), Gm(0, 4.3, 13.2), Gm(0, 5.3, 13.24)],
             0.3, 0.36, lambda i: V(0, -1, -1), mat='timber_dark', chamfer=0 if lod else 0.04)
    P.box(0.3, 0.3, 5.6, at=Gm(0, 1.9, z0 - 0.12), mat='timber_dark', bevel=0 if lod else 0.04, ends='z')
    P.box(0.14, 1.2, 3.3, at=Gm(0, 0.5, z0 - 0.85), mat='timber', bevel=0 if lod else 0.03, ends='z')
    for y in (1.6, 0.4):
        P.box(0.2, 0.85, 0.1, at=Gm(0, y, z0 - 0.58), mat='iron', bevel=0)
    # the transom: boards across, cut to her section; three lit windows in gold frames, a gold rail over them
    tr = [0.0, 0.14, 0.28, 0.42, 0.7, 1.0] if lod else [0.0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.55, 0.7, 0.85, 1.0]
    for j in range(len(tr) - 1):
        bm = bmesh.new()
        ring = [mg_pt(z0, a, s) for (a, s) in ((tr[j], -1), (tr[j], 1), (tr[j + 1], 1), (tr[j + 1], -1))]
        vs = [bm.verts.new(V(p.x, p.y + dy, p.z)) for dy in (0.0, -0.1) for p in ring]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in q])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, None, 'hullgull_b' if j == 0 else ('hullgull' if j % 2 else 'hullgull_alt') if tr[j + 1] <= 0.421 else 'hullgull_dark')
    hb0 = GL[0][1]
    for x in (-1.0, 0.0, 1.0):
        xx = x * hb0 / 1.75
        P.box(0.86, 0.07, 0.92, at=Gm(xx, 2.75, z0 - 0.03), mat='amber', bevel=0 if lod else 0.02)
        P.box(0.68, 0.07, 0.74, at=Gm(xx, 2.75, z0 - 0.05), mat='glass_w', bevel=0, glow=0.7)
        if not lod:
            P.box(0.05, 0.08, 0.74, at=Gm(xx, 2.75, z0 - 0.06), mat='amber', bevel=0)
            P.box(0.68, 0.08, 0.05, at=Gm(xx, 2.75, z0 - 0.06), mat='amber', bevel=0)
    P.box(hb0 * 2.02, 0.12, 0.12, at=Gm(0, 3.5, z0 - 0.05), mat='amber', bevel=0)


# ---------------------------------------------------------------- the Grinning Gull's rig

def gull_rig(P):
    """what the Grinning Gull carries over the hull src/render/models/ship.ts builds (len 24, beam 7; the origin
    amidships at the waterline, her bow toward game +Z, which is -Y here): five slate sails in cloths, bellied
    forward under stout yards with their lifts, the mark on her main course, shrouds with ratlines to both
    rails, stays between the masts and down to the bowsprit and the stern, a gold rail along the gunwale so
    the hull's edge is drawn, and a lit lantern at the stern. The game's ship keeps her masts, decks and guns."""
    P.ao_dist = 0.6
    P.floor = False
    P.grime = None
    lod = P.lod
    L, B, DECK, QUARTER, FORE = 24.0, 7.0, 2.1, 3.7, 3.1
    h2, hb = L / 2, B / 2

    def G(x, y, z):   # ship space (the game's) to this piece's
        return V(x, -z, y)
    st = []
    for i in range(11):
        t = i / 10
        wide = math.sin(min(1.0, t * 1.25 + 0.2) * PI / 2) ** 0.8 * (max(0.0, (1 - t) / 0.28) ** 0.62 if t > 0.72 else 1.0)
        gun = QUARTER + 0.9 if t < 0.32 else (FORE + 0.9 + (t - 0.76) * 3.2 if t > 0.76 else DECK + 0.95)
        st.append((-h2 + t * L + (0.9 if i == 10 else 0.0), max(0.05, hb * wide * (0.78 + t * 2.2 if t < 0.1 else 1.0)), gun))

    def rail(z):   # (half beam, gunwale height) at z
        t = min(0.9999, max(0.0, (z + h2) / L)) * 10
        i = int(t)
        f = t - i
        return st[i][1] + (st[i + 1][1] - st[i][1]) * f, st[i][2]
    # the gunwale's rail, a run to each level of the ship (it steps at the quarterdeck and the forecastle)
    for sx in (-1, 1):
        for i0, i1 in ((0, 3), (4, 7), (8, 10)):
            pts = [G(sx * st[i][1] * 1.01, st[i][2] + 0.07, st[i][0]) for i in range(i0, i1 + 1)]
            if i1 < 10:   # (run on to where the next level starts)
                z = st[i1 + 1][0] - 0.05
                pts.append(G(sx * st[i1 + 1][1] * 1.01, st[i1][2] + 0.07, z))
            if len(pts) > 1:
                P.timber(pts, 0.26, 0.14, lambda i: V(0, 0, 1), mat='amber', chamfer=0 if lod else 0.03)
    P.box(st[0][1] * 2.05, 0.26, 0.14, at=tuple(G(0, st[0][2] + 0.07, st[0][0])), mat='amber', bevel=0)
    # masts as the game steps them: (z, height, foot), then her yards as fractions of the height
    masts = ((-0.6, 17.0, DECK, 5.6), (h2 * 0.42, 13.5, DECK, 4.4), (-h2 * 0.62, 10.5, QUARTER, 4.4))
    nx, ny = (4, 2) if lod else (8, 5)
    for k, (z, H, base, hw0) in enumerate(masts):
        for j, f in enumerate((0.7,) if k == 2 else (0.47, 0.72)):
            y = base + H * f
            hw = hw0 * (0.72 if j else 1.0)
            drop = H * (0.24 if j else 0.27)
            # the yard, stouter in the slings, and its lifts
            for sx in (-1, 1):
                P.post(G(0, y, z + 0.02), G(sx * hw * 1.04, y, z + 0.02), 0.17, mat='wood', n=5 if lod else 6, taper=0.6, bevel=0, wobble=0)
                if not lod:
                    P.post(G(0, y + H * 0.13, z), G(sx * hw * 0.98, y + 0.1, z), 0.035, mat='rope', n=3, taper=1, bevel=0, wobble=0)

            def cloth(u, v, y=y, z=z, hw=hw, drop=drop):
                x = (u * 2 - 1) * hw * 0.95
                e = 1 - (x / hw) ** 2
                belly = 1.25 * e ** 0.8 * (math.sin(PI * v ** 0.85) * 0.9 + 0.35 * v)
                roach = 0.14 * drop * e * v       # the foot arches up between the clews
                return G(x, y - 0.14 - (drop - roach) * v, z + 0.16 + belly)
            P.sheet(nx, ny, cloth, lambda i, jj: 'sail_gull' if i % 2 else 'sail_gull_b', thick=0.0)
            if not lod:   # a reef band across the cloths, and the bolt rope along the foot
                for vv, r in ((0.36, 0.035), (1.0, 0.045)):
                    P.tube([cloth(u / 8, vv) + V(0, -0.03, 0) for u in range(9)], r, mat='sail_gull_seam', n=3, twist=False)
            if k == 0 and j == 0:   # her mark on the main course
                c = cloth(0.5, 0.5)
                P.cyl(1.15, 1.15, 0.06, 8 if lod else 12, m=M(at=tuple(c + V(0, -0.1, 0)), rot=(PI / 2, 0, 0)), mat='paper', bevel=0)
        # shrouds to both rails, ratlines between the outer two
        top = G(0, base + H * 0.88, z)
        for sx in (-1, 1):
            feet = []
            for dz in ((-1.7, 0.1) if lod else (-1.7, -0.8, 0.1)):
                bz, gy = rail(z + dz)
                feet.append(G(sx * bz, gy + 0.1, z + dz))
                P.post(feet[-1], top, 0.045, mat='rope', n=3, taper=1, bevel=0, wobble=0)
            if not lod:
                n = int(H * 0.62 / 0.85)
                for i in range(1, n + 1):
                    t = i * 0.85 / (H * 0.88)
                    P.post(feet[0].lerp(top, t), feet[-1].lerp(top, t), 0.028, mat='rope', n=3, taper=1, bevel=0, wobble=0)
    # stays: mast to mast, to the bowsprit, to the stern
    tops = [G(0, base + H, z) for (z, H, base, _) in masts]
    bow = G(0, FORE + 2.5, h2 + 4.2)
    for a, b in ((tops[1], bow), (tops[0], G(0, DECK + 13.5 * 0.5, h2 * 0.42)), (tops[2], G(0, DECK + 17 * 0.45, -0.6)),
                 (tops[2], G(0, QUARTER + 1.0, -h2 + 0.2)), (tops[0], tops[1])):
        P.post(a, b, 0.045, mat='rope', n=3, taper=1, bevel=0, wobble=0)
    # the stern lantern on its iron
    lz = -h2 - 0.25
    P.post(G(0.9, QUARTER + 0.9, lz + 0.3), G(0.9, QUARTER + 2.3, lz), 0.04, mat='iron', n=4, taper=1, bevel=0, wobble=0)
    P.cyl(0.2, 0.24, 0.42, 6, at=tuple(G(0.9, QUARTER + 2.3, lz)), mat='glass_w', glow=1.0, bevel=0)
    P.cyl(0.27, 0.05, 0.2, 6, at=tuple(G(0.9, QUARTER + 2.72, lz)), mat='iron', bevel=0)


# ---------------------------------------------------------------- the Marigold (the wreck on Wrecker's Teeth)

MG_L, MG_B, MG_DECK, MG_QUARTER, MG_FORE = 26.0, 7.6, 2.1, 3.7, 3.1


def mg_stations(L=None, B=None):
    """her stations as src/render/models/ship.ts lays them (game z, half-beam, keel, gunwale). The game's walls,
    decks and stairs stand on these, so the kit hull is lofted through the same ones."""
    L, B = L or MG_L, B or MG_B
    N, hb, h2 = 10, B / 2, L / 2
    st = []
    for i in range(N + 1):
        t = i / N
        wide = math.sin(min(1.0, t * 1.25 + 0.2) * PI / 2) ** 0.8 * (max(0.0, (1 - t) / 0.28) ** 0.62 if t > 0.72 else 1.0)
        gun = MG_QUARTER + 0.9 if t < 0.32 else (MG_FORE + 0.9 + (t - 0.76) * 3.2 if t > 0.76 else MG_DECK + 0.95)
        keel = -2.0 * math.sin(min(1.0, t * 1.6 + 0.25) * PI / 2) * ((1 - t) / 0.2 * 0.7 + 0.3 if t > 0.8 else 1.0) + (1.6 if i == N else 0.0)
        st.append((-h2 + t * L + (0.9 if i == N else 0.0), max(0.05, hb * wide * (0.78 + t * 2.2 if t < 0.1 else 1.0)), keel, gun))
    return st


MG = mg_stations()
GL = mg_stations(24.0, 7.0)   # the Grinning Gull's (GULL_SHIP_OPTS in src/game/setpieces.ts)
_ST = [MG]                    # the stations mg_at() reads: the Marigold's, unless a piece lays its own on top
MG_ZQ, MG_ZF = -MG_L / 2 * 0.36, MG_L / 2 * 0.5   # where the quarterdeck ends and the forecastle starts
MG_B0, MG_B1 = MG[3][0], MG[7][0]                 # her broken back: the hull is open between these
MG_KNOT = (0.0, 0.42, 0.6, 0.86, 1.0)


def _cr(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)


def mg_at(z):
    """(half-beam, keel, gunwale) at game z: a smooth line through the stations that stays by the straight
    one between them (the game's walls are straight from station to station)"""
    S = _ST[-1]
    z = min(max(z, S[0][0]), S[-1][0])
    i = max(k for k in range(len(S) - 1) if S[k][0] <= z)
    a, b = S[i], S[i + 1]
    t = (z - a[0]) / (b[0] - a[0])
    p, q = S[max(i - 1, 0)], S[min(i + 2, len(S) - 1)]
    lin = a[1] + (b[1] - a[1]) * t
    hb = max(0.05, min(max(_cr(p[1], a[1], b[1], q[1], t), lin - 0.02), lin + 0.1))
    keel = min(max(_cr(p[2], a[2], b[2], q[2], t), min(a[2], b[2]) - 0.05), max(a[2], b[2]))
    gy = _cr(p[3], a[3], b[3], q[3], t) if i >= 7 else a[3] + (b[3] - a[3]) * t
    return hb, keel, gy


def mg_pt(z, a, side=1, off=0.0):
    """a point of her section at game z, as a Blender vector: a = 0 at the gunwale, 0.42 at the wale, 0.6 at
    the turn of the bilge, 1 at the keel; `off` metres out from the skin"""
    hb, keel, gy = mg_at(z)
    y1 = max(1.0, keel + 0.6)
    y2 = max(-0.3, keel + 0.4)
    y3 = max(keel, min(keel * 0.85 if keel < 0 else keel, y2 - 0.1))
    C = [V(hb, gy, 0), V(hb * 1.02, y1, 0), V(hb * 0.86, y2, 0), V(hb * 0.4, y3, 0), V(0, keel, 0)]

    def at(a):
        a = min(max(a, 0.0), 1.0)
        k = 3 if a >= 1 else max(j for j in range(4) if MG_KNOT[j] <= a)
        t = (a - MG_KNOT[k]) / (MG_KNOT[k + 1] - MG_KNOT[k])
        return _cr(C[max(k - 1, 0)], C[k], C[k + 1], C[min(k + 2, 4)], t)
    p = at(a)
    if off:
        d = at(a + 0.01) - at(a - 0.01)
        n = V(-d.y, d.x, 0)
        if n.length > 1e-6:
            p = p + n.normalized() * off
    return V(side * max(p.x, 0.0), -z, p.y)


def mg_plank(P, z0, z1, a0, a1, side, mat, n, lap=0.035, thick=0.1, top=False):
    """one strake from z0 to z1: a slab whose lower edge stands proud of the strake below (`top`: its upper
    edge too, where the strake above is stove in and the edge shows)"""
    zs = [z0 + (z1 - z0) * i / n for i in range(n + 1)]
    bm = bmesh.new()
    ou = [bm.verts.new(mg_pt(z, a0, side)) for z in zs]
    ol = [bm.verts.new(mg_pt(z, a1, side, lap)) for z in zs]
    il = [bm.verts.new(mg_pt(z, a1, side, -thick)) for z in zs]
    iu = [bm.verts.new(mg_pt(z, a0, side, -thick)) for z in zs]
    for i in range(n):
        for q in ((ou[i], ou[i + 1], ol[i + 1], ol[i]), (ol[i], ol[i + 1], il[i + 1], il[i]),
                  (il[i], il[i + 1], iu[i + 1], iu[i])) + (((iu[i], iu[i + 1], ou[i + 1], ou[i]),) if top else ()):
            bm.faces.new(q)
    bm.faces.new((ou[0], ol[0], il[0], iu[0]))
    bm.faces.new((ou[n], iu[n], il[n], ol[n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # the first face is an outer one: it looks away from her centreline
    bm.faces.ensure_lookup_table()
    f = bm.faces[0]
    c = f.calc_center_median()
    if f.normal.dot(V(c.x, 0, c.z - 1.0)) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    P.add_bm(bm, None, mat)


def mg_deck(P, z0, z1, y, nb, nv, mats=('wood', 'wood_alt', 'wood_b'), thick=0.22, inset=0.1):
    """a deck from game z0 to z1, its top at y: boards fore and aft, sprung to her plan"""
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    names = list(mats)

    def row(v, dy):
        z = z0 + (z1 - z0) * v
        w = max(0.05, mg_at(z)[0] - inset)
        return [bm.verts.new(V((2 * i / nb - 1) * w, -z, y + dy)) for i in range(nb + 1)]
    top = [row(j / nv, 0.0) for j in range(nv + 1)]
    bot = [row(j / nv, -thick) for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nb):
            f = bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]))
            f[lay] = (i + (j + i * 3) // 4) % len(names)
            f = bm.faces.new((bot[j][i], bot[j + 1][i], bot[j + 1][i + 1], bot[j][i + 1]))
            f[lay] = len(names) - 1
        for i in (0, nb):
            f = bm.faces.new((top[j][i], top[j + 1][i], bot[j + 1][i], bot[j][i]))
            f[lay] = len(names) - 1
    for j in (0, nv):
        for i in range(nb):
            f = bm.faces.new((top[j][i], top[j][i + 1], bot[j][i + 1], bot[j][i]))
            f[lay] = len(names) - 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.add_bm(bm, None, names)


def mg_stairs(P, x, y0, zf, zt, rise, w, steps):
    """a flight from (x, y0, zf) up to zt: two stringers and treads"""
    for sx in (-1, 1):
        P.timber([Gm(x + sx * (w / 2 - 0.04), y0 - 0.06, zf), Gm(x + sx * (w / 2 - 0.04), y0 + rise - 0.06, zt)], 0.07, 0.26, lambda i: V(0, 0, 1), mat='timber_dark')
    for k in range(steps):
        f = (k + 1) / steps
        P.box(w - 0.12, abs(zt - zf) / steps + 0.05, 0.05, at=Gm(x, y0 + rise * f - 0.025, zf + (zt - zf) * (f - 0.5 / steps)), mat='wood_pale' if k % 2 else 'wood', bevel=0)


def marigold_hull(P):
    """the Marigold as she lies on Wrecker's Teeth, in the ship's own frame (origin at the waterline amidships,
    bow at -Y), for wreck() in sitesSurface.ts: the stern and the bow stand, lapped strakes on frames, and her
    back is broken open between them down to the keel planks, the frames standing bare in the gap under one
    deck beam; a red sheer strake and rail, a wale; quarterdeck, forecastle and what is left of the main deck,
    the cabin fronts, four flights of steps, the wheel; a snapped foremast, the mizzen leaning with her yard
    cock-billed, a furled sail and its rags, shrouds and ratlines, a slack stay; the bowsprit and its gold
    figurehead; the rudder. The game's ship() still lays every collider under her."""
    P.ao_dist = 1.2
    P.floor = False
    P.grime = None
    lod = P.lod
    rng = P.rng
    z_end = 13.7
    rows = [0.0, 0.14, 0.28, 0.42, 0.6, 0.8, 1.0] if lod else [0.0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.51, 0.6, 0.73, 0.86, 1.0]
    seg = 2.2 if lod else 1.2
    holes = [] if lod else [(-1, 3, -11.0, -9.4), (1, 5, -9.0, -7.6), (1, 2, 7.2, 8.9), (-1, 4, 9.2, 10.8), (-1, 8, -8.5, -7.0), (1, 9, 8.0, 9.5)]

    def cut(runs, za, zb):
        out = []
        for (a, b) in runs:
            if zb <= a or za >= b:
                out.append((a, b))
                continue
            if za - a > 0.4:
                out.append((a, za))
            if b - zb > 0.4:
                out.append((zb, b))
        return out
    for side in (1, -1):
        for j in range(len(rows) - 1):
            a0, a1 = rows[j], rows[j + 1]
            if a0 >= 0.79:
                runs = [(MG[0][0], z_end)]   # the keel planks run on under the hold
            else:
                runs = [(MG[0][0], MG_B0 + rng.random() * 1.3), (MG_B1 - rng.random() * 1.3, z_end)]
            for (hs, hj, za, zb) in holes:
                if hs == side and hj == j:
                    runs = cut(runs, za, zb)
            if j == 0:
                mat = 'hullmaroon'
            elif a1 <= 0.421:
                mat = 'hullwreck' if j % 2 else 'hullwreck_alt'
            elif a1 <= 0.601:
                mat = 'hullwreck_b' if j % 2 else 'hullwreck_dark'
            else:
                mat = 'hullmaroon_dark'
            for (za, zb) in runs:
                mg_plank(P, za, zb, a0, a1, side, mat, max(2, round((zb - za) / seg)), lap=0.0 if lod else 0.035,
                         top=any(hs == side and hj == j - 1 for (hs, hj, _, _) in holes))
    blocks = ((MG[0][0], MG_B0), (MG_B1, z_end))
    for side in (1, -1):
        for (za, zb) in blocks:
            n = max(3, round((zb - za) / (2.0 if lod else 0.9)))
            zs = [za + (zb - za) * i / n for i in range(n + 1)]
            # the rail on her gunwale, the wale under her topsides
            P.timber([Gm(side * (mg_at(z)[0] - 0.02), mg_at(z)[2] + 0.05, z) for z in zs], 0.3, 0.12, lambda i: V(0, 0, 1), mat='hullmaroon', chamfer=0.03)
            P.timber([mg_pt(z, 0.42, side, 0.05) for z in zs], 0.2, 0.09, lambda i, s=side: V(s, 0, 0), mat='timber_dark', chamfer=0.02)
            if not lod:
                z = za + 0.35
                while z < zb - 0.2:
                    p = mg_pt(z, 0.03, side)
                    P.cyl(0.06, 0.05, 0.03, 6, mat='cream', bevel=0, m=along(p, p + V(side, 0, 0)), ends=False)
                    z += 0.65

    # her frames: inside the planking, their heads standing through the rail; bare in the gap
    def frame(z, side, a_top=0.0, a_bot=1.0, head=0.45, n=6):
        pts = []
        if a_top <= 0:
            pts.append(mg_pt(z, 0.0, side, -0.19) + V(0, 0, head))
        for k in range(n + 1):
            pts.append(mg_pt(z, a_top + (a_bot - a_top) * k / n, side, -0.19))
        P.timber(pts, 0.2, 0.18, lambda i, s=side: V(-s, 0, 0.3), mat='timber', chamfer=0.03)
    inside = [-9.1, -5.35, 5.35, 9.1] if lod else [-12.2, -10.4, -9.1, -7.8, -6.5, -5.35, 5.35, 6.5, 7.8, 9.1, 10.4, 11.8]
    for z in inside:
        for side in (1, -1):
            frame(z, side, n=3 if lod else 4)
    for (z, side, a_top) in ((-2.6, 1, 0.0), (-2.6, -1, 0.0), (0.0, 1, 0.55), (0.0, -1, 0.0), (2.6, 1, 0.0), (2.6, -1, 0.3)):
        frame(z, side, a_top, n=3 if lod else 6)
    # riders up her topsides outside, station by station
    if not lod:
        for z in (-12.2, -10.4, -7.8, -5.7, 5.7, 7.8, 10.4, 12.2):
            for side in (1, -1):
                P.timber([mg_pt(z, a, side, 0.05) for a in (0.0, 0.14, 0.28, 0.42, 0.5)], 0.16, 0.08, lambda i, s=side: V(s, 0, 0), mat='timber', chamfer=0.02)
    # one deck beam left across the gap, on the frames, and the carlins the cabin steps hang from
    hb = mg_at(-2.6)[0]
    P.box(2 * (hb - 0.26), 0.26, 0.24, at=Gm(0, MG_DECK - 0.2, -2.72), mat='timber_dark', bevel=0.03, ends='x')
    for sx in (-1, 1):
        P.box(0.2, MG_ZQ + 2.85 + 0.3, 0.2, at=Gm(sx * 2.245, MG_DECK - 0.2, (MG_ZQ - 0.3 - 2.85) / 2), mat='timber', bevel=0.03, ends='y')
    # keel, stem and sternpost; the keelson along the hold; the rudder
    zk = [MG[0][0] + (13.9 - MG[0][0]) * i / (10 if lod else 22) for i in range((10 if lod else 22) + 1)]
    P.timber([Gm(0, mg_at(z)[1] - 0.15, z + 0.12 * max(0.0, (z - 10.4) / 3.5)) for z in zk] + [Gm(0, 2.9, 14.12), Gm(0, 4.8, 14.2), Gm(0, 5.7, 14.24)],
             0.3, 0.36, lambda i: V(0, -1, -1), mat='timber_dark', chamfer=0.04)
    P.timber([Gm(0, mg_at(z)[1] + 0.3, z) for z in zk if -12.4 < z < 10.5], 0.36, 0.3, lambda i: V(0, 0, 1), mat='timber', chamfer=0.04)
    P.box(0.3, 0.3, 5.7, at=Gm(0, 1.95, -13.12), mat='timber_dark', bevel=0.04, ends='z')
    P.box(0.14, 1.3, 3.4, at=Gm(0, 0.5, -13.9), mat='timber', bevel=0.03, ends='z')
    for y in (1.6, 0.4):
        P.box(0.2, 0.9, 0.1, at=Gm(0, y, -13.6), mat='iron', bevel=0)
    # the transom: boards across, cut to her section, three dead windows
    tr = [0.0, 0.14, 0.28, 0.42, 0.7, 1.0] if lod else [0.0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.55, 0.7, 0.85, 1.0]
    for j in range(len(tr) - 1):
        bm = bmesh.new()
        ring = [mg_pt(MG[0][0], a, s) for (a, s) in ((tr[j], -1), (tr[j], 1), (tr[j + 1], 1), (tr[j + 1], -1))]
        vs = [bm.verts.new(V(p.x, p.y + dy, p.z)) for dy in (0.0, -0.1) for p in ring]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([vs[i] for i in q])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, None, 'hullmaroon' if j == 0 else ('hullwreck' if j % 2 else 'hullwreck_alt') if tr[j + 1] <= 0.421 else 'hullmaroon_dark')
    for x in (-0.62, 0.0, 0.62):
        P.box(0.46, 0.06, 0.62, at=Gm(x, 2.75, -13.03), mat='cream', bevel=0.015)
        P.box(0.32, 0.06, 0.46, at=Gm(x, 2.75, -13.05), mat='pot', bevel=0)

    # ---- decks, cabin fronts, steps
    mg_deck(P, -12.9, MG_ZQ, MG_QUARTER, 6 if lod else 12, 3 if lod else 8)
    mg_deck(P, 4.3, MG_ZF, MG_DECK, 6 if lod else 14, 1 if lod else 2, mats=('wood_b', 'wood_b_alt', 'wood'))
    mg_deck(P, MG_ZF, 11.8, MG_FORE, 5 if lod else 10, 2 if lod else 5)
    for (zc, y0, y1, face) in ((MG_ZQ - 0.15, MG_DECK, MG_QUARTER, 1), (MG_ZF + 0.15, MG_DECK, MG_FORE, -1)):
        w = 2 * (mg_at(zc)[0] - 0.12)
        nb = 6 if lod else 13
        for i in range(nb):
            P.box(w / nb - (0 if lod else 0.02), 0.26, y1 - y0 - 0.22, at=Gm(-w / 2 + w / nb * (i + 0.5), (y0 + y1 - 0.22) / 2, zc),
                  mat='hullwreck_alt' if i % 3 else 'hullwreck', bevel=0)
        # the door (the cabin's) or the dark way in under the forecastle
        if face > 0:
            P.box(1.12, 0.06, 1.4, at=Gm(0, y0 + 0.7, zc + 0.15), mat='timber_dark', bevel=0.02)
            P.box(0.96, 0.06, 1.3, at=Gm(0, y0 + 0.67, zc + 0.17), mat='door', bevel=0.015)
            P.ico(0.05, at=Gm(0.32, y0 + 0.7, zc + 0.21), sub=1, mat='brass')
            for sx in (-1, 1):
                P.box(0.62, 0.06, 0.62, at=Gm(sx * 2.0, y0 + 0.9, zc + 0.15), mat='cream', bevel=0.015)
                P.box(0.46, 0.06, 0.46, at=Gm(sx * 2.0, y0 + 0.9, zc + 0.17), mat='pot', bevel=0)
        else:
            P.box(1.3, 0.06, 0.74, at=Gm(0, y0 + 0.37, zc - 0.15), mat='timber_dark', bevel=0.02)
            P.box(1.1, 0.06, 0.66, at=Gm(0, y0 + 0.33, zc - 0.17), mat='char', bevel=0)
    wq, wf = 2 * mg_at(MG_ZQ)[0] - 0.3, 2 * mg_at(MG_ZF)[0] - 0.3
    for sx in (1, -1):
        mg_stairs(P, sx * (wq / 2 - 0.8), MG_DECK, MG_ZQ + 2.0, MG_ZQ, MG_QUARTER - MG_DECK, 1.2, 4 if lod else 7)
        mg_stairs(P, sx * (wf / 2 - 0.75), MG_DECK, MG_ZF - 1.4, MG_ZF, MG_FORE - MG_DECK, 1.1, 2 if lod else 4)
    # the rail between the cabin steps, the wheel on its post
    xr = wq / 2 - 2.2
    for sx in (-1, 1):
        P.post(Gm(sx * xr, MG_QUARTER, MG_ZQ + 0.1), Gm(sx * xr, MG_QUARTER + 1.05, MG_ZQ + 0.1), 0.07, mat='timber', n=6, bevel=0, wobble=0.0)
    for y in (0.9, 0.45):
        P.box(2 * xr + 0.2, 0.08, 0.07, at=Gm(0, MG_QUARTER + y, MG_ZQ + 0.1), mat='timber', bevel=0.012)
    zh = MG_ZQ - 2.4
    P.box(0.3, 0.3, 0.9, at=Gm(0, MG_QUARTER + 0.45, zh + 0.8), mat='timber_dark', bevel=0.03)
    P.torus(0.52, 0.05, at=Gm(0, MG_QUARTER + 1.05, zh + 0.6), rot=(PI / 2, 0, 0), mat='wood_pale', n=8 if lod else 14, tube=4)
    for i in range(4):
        P.box(0.05, 0.05, 1.38, at=Gm(0, MG_QUARTER + 1.05, zh + 0.6), rot=(0, i * PI / 4, 0), mat='wood_pale', bevel=0)
    P.cyl(0.09, 0.09, 0.22, 6, at=Gm(0, MG_QUARTER + 1.05, zh + 0.74), rot=(PI / 2, 0, 0), mat='timber_dark', bevel=0.01)
    # stern lanterns, long dead
    for sx in (-1, 1):
        x = sx * (MG[0][1] - 0.2)
        P.post(Gm(x, MG_QUARTER + 0.9, -12.7), Gm(x, MG_QUARTER + 2.2, -12.7), 0.04, mat='iron', n=5, bevel=0, wobble=0.0, taper=1.0)
        P.box(0.3, 0.3, 0.4, at=Gm(x, MG_QUARTER + 2.38, -12.7), mat='glass', bevel=0.02, glow=0.1)
        P.cyl(0.24, 0.04, 0.16, 4, at=Gm(x, MG_QUARTER + 2.58, -12.7), rot=(0, 0, PI / 4), mat='iron', bevel=0)
    # what cargo stayed aboard
    P.box(0.7, 0.7, 0.7, at=Gm(-1.6, MG_FORE + 0.35, MG_ZF + 1.6), rot=(0, 0, 0.2), mat='wood', bevel=0.02)
    for y in (0.08, 0.62):
        P.box(0.75, 0.75, 0.1, at=Gm(-1.6, MG_FORE + y, MG_ZF + 1.6), rot=(0, 0, 0.2), mat='wood_dark', bevel=0)
    P.lathe([(0.3, 0.0), (0.37, 0.3), (0.38, 0.45), (0.37, 0.6), (0.3, 0.9), (0.0, 0.9)], n=7 if lod else 10, at=Gm(1.2, MG_QUARTER, -11.4), mat='wood_b')
    for y in (0.2, 0.7):
        P.torus(0.355, 0.022, at=Gm(1.2, MG_QUARTER + y, -11.4), mat='iron', n=7 if lod else 10, tube=3)

    # ---- spars and rigging
    # the foremast, snapped a little above the forecastle's height
    fa, fb = Gm(0, MG_DECK, 5.46), Gm(-0.57, MG_DECK + 5.66, 5.8)
    P.post(fa, fb, 0.3, mat='wood_b', n=6 if lod else 9, taper=0.78, bevel=0, wobble=0.0)
    P.cyl(0.42, 0.38, 0.16, 8, at=Gm(0, MG_DECK, 5.46), mat='timber_dark', bevel=0.02)
    for i in range(2 if lod else 5):
        a = i * 1.26
        o = V(math.cos(a) * 0.13, math.sin(a) * 0.13, 0)
        P.cyl(0.08, 0.008, 0.45 + 0.3 * rng.random(), 4, mat='wood_pale', bevel=0, m=along(fb + o - V(0, 0, 0.05), fb + o * 1.6 + V(0, 0, 1)), ends=False)
    # the mizzen: she leans to port and aft, her yard cock-billed
    d = V(-0.12, 0.05, 0.992).normalized()   # (Blender: game -x, game -z, up)
    ma = Gm(0, MG_QUARTER, -8.06)
    mb = ma + d * 10.5
    P.post(ma, mb, 0.3, mat='wood_b', n=6 if lod else 9, taper=0.62, bevel=0, wobble=0.0)
    P.cyl(0.42, 0.38, 0.16, 8, at=ma, mat='timber_dark', bevel=0.02)
    P.cyl(0.17, 0.05, 0.4, 6, mat='timber_dark', bevel=0, m=along(mb, mb + d))
    yc = ma + d * 6.51 + V(0, -0.24, 0)
    yd = V(math.cos(0.28), -0.1, math.sin(0.28)).normalized()
    hw = 4.4 * (MG_B / 7)
    for s in (-1, 1):
        P.post(yc, yc + yd * (s * hw), 0.12, mat='timber_dark', n=5 if lod else 7, taper=0.6, bevel=0, wobble=0.0)
    P.lash(ma + d * 6.51 + V(0, -0.1, 0), d, 0.3, r=0.03, turns=3)
    # the sail furled along her yard, and the rags of what blew out
    lump = [yc + yd * (hw * f) + V(0, -0.1, -0.2 - 0.05 * math.sin(f * 9)) for f in (-0.9, -0.6, -0.3, 0.0, 0.25, 0.42)]
    P.tube(lump, 0.2, mat='sail_old', n=5 if lod else 7, twist=False, r_end=0.1)
    if not lod:
        for f in (-0.75, -0.45, -0.15, 0.15):
            g = yc + yd * (hw * f) + V(0, -0.05, -0.1)
            P.torus(0.28, 0.022, mat='rope', n=8, tube=3, m=along(g, g + yd))
    for (f0, f1, drop, sd) in ((0.42, 0.9, 3.0, 3), (-0.2, 0.12, 1.7, 8)):
        def rag(u, v, f0=f0, f1=f1, drop=drop, sd=sd):
            top = yc + yd * (hw * (f0 + (f1 - f0) * u)) + V(0, -0.12, -0.12)
            fall = drop * (0.55 + 0.45 * abs(math.sin(u * 7.3 + sd)))
            return top + V(0.1 * math.sin(v * 4 + sd), -0.5 * math.sin(v * PI) * (0.4 + u), -fall * v)
        P.sheet(2 if lod else 5, 2 if lod else 5, rag, lambda i, j: 'sail_old' if i % 2 else 'sail_old_alt', thick=0.03)
    # shrouds to both rails (three to port with ratlines; to starboard one stands and one hangs), a slack stay
    sh = ma + d * 9.45
    feet = [Gm(sx * (mg_at(-9.26)[0] - 0.12), MG_QUARTER + 1.0, -9.26 + k * 0.6) for sx in (1, -1) for k in (-1, 0, 1)]
    for i, ft in enumerate(feet):
        if i in (4, 5):
            continue
        P.tube([sh, ft], 0.024, mat='rope', n=3 if lod else 4, twist=False)
        P.box(0.07, 0.07, 0.3, at=ft - V(0, 0, 0.1), mat='iron', bevel=0)
    if not lod:
        for k in range(6):
            f = 0.3 + k * 0.11
            P.tube([sh.lerp(feet[0], f), sh.lerp(feet[2], f)], 0.013, mat='rope', n=3, twist=False)
    P.tube([sh, sh.lerp(feet[4], 0.35) + V(0.3, 0, -1.2), Gm(-1.4, MG_QUARTER + 0.06, -7.2), Gm(-1.9, MG_QUARTER + 0.05, -6.3)], 0.024, mat='rope', n=3 if lod else 4, twist=False)
    P.rope(sh, fb - V(0, 0, 0.4), sag=1.6, r=0.026)
    # her pennant, limp at the masthead
    P.sheet(3, 1, lambda u, v: mb + V(0.04 * math.sin(u * 5), 1.4 * u, 0.35 - 0.5 * v * (1 - 0.6 * u) - 0.7 * u * u), lambda i, j: 'hullmaroon', thick=0.02)
    # the bowsprit, its bobstay, the gold figurehead under it
    P.post(Gm(0, MG_FORE + 0.6, 11.4), Gm(0, MG_FORE + 2.65, 17.57), 0.17, mat='wood_b', n=6 if lod else 8, taper=0.62, bevel=0, wobble=0.0)
    P.tube([Gm(0, MG_FORE + 2.45, 17.0), Gm(0, 1.7, 14.15)], 0.024, mat='rope', n=3 if lod else 4, twist=False)
    P.ico(0.34, at=Gm(0, MG_FORE + 1.1, 14.5), sub=1 if lod else 2, mat='brass', scale=(0.7, 0.9, 1.5), rot=(-0.4, 0, 0))
    P.cyl(0.02, 0.17, 0.4, 6, at=Gm(0, MG_FORE + 0.3, 14.44), mat='brass_dark', bevel=0)


# ---------------------------------------------------------------- the set

SET = {
    'port-house': town_house,
    'port-tavern': tavern,
    'market-stall': stall,
    'gate-tower': gate_tower,
    'clock-tower': clock_tower,
    'gate-arch': gate_arch,
    'town-wall': town_wall,
    'stair-wall': stair_wall,
    'boat-shed': boat_shed,
    'harbour-crane': harbour_crane,
    'port-dock': port_dock,
    'fountain': fountain,
    'slip-hull': slip_hull,
    'rowboat': rowboat,
    'handcart': handcart,
    'stilt-hut': stilt_hut,
    'sandpiper-hull': sandpiper_hull,
    'bell-plinth': bell_plinth,
    'storm-collar': storm_collar,
    'marigold-hull': marigold_hull,
    'storm-stage': storm_stage,
    'lighthouse-lantern': lighthouse_lantern,
    'crown-obelisk': crown_obelisk,
    'gull-rig': gull_rig,
    'gull-hull': gull_hull,
}

if __name__ == '__main__':
    run('port', SET)
