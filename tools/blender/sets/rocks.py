"""
The rock and cliff library (lane K2; bible 5.7 "big rock from many weathered blocks", 5.4 to 5.6 bedding, ledges
and outcrops, 4.3 a lit edge). Faceted bodies with flat cleavage planes, chamfered arrises (painted as a light
edge), dipping beds, joints and cracks. Every rock is baked on a near-white stone and tinted where it is laid.

Two families:

  rock_a..d, crystal_rock_a..b, deep_spire_a..b
      the scatter's instanced rocks (src/render/scatter.ts through kitGeometry): about 1 m, origin at the foot,
      under 120 triangles on a desktop and 60 on a phone, since the Deep carries thousands
  boulder-*, slab-*, shelf-*, fin-*, crag-*, spire-*
      big bedded pieces at their real size, merged into a site's mesh where its code lays them (banks, pool
      rims, cliff feet): a few hundred triangles each

Blender axes: Z up, the piece's front (game +Z) is -Y.

    bash tools/blender/build.sh rocks
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from lib.kit import M, PAL, V  # noqa: E402
from lib.runner import run  # noqa: E402
from lib import bake  # noqa: E402
from lib.stone import (BEV, CHIP, CRACK, FLAT, add_carved, bedded, block, carve, chamfer, chunk, crystal, drop_faces,  # noqa: E402
                       hull, moss_pad, rock_hull, split_bm, wedge)

PI = math.pi

PAL.update({
    # crystal on a tinted rock: brighter than the stone, a cool white the tint turns to the rock's own hue
    'rockx': 0xffffff, 'rockx_alt': 0xe8e8f4, 'rockx_tip': 0xffffff,
    # cliff blocks: the faces a fifth darker than the tops, so a crag in shade still shows its lit top and arrises
    # (the 'rockw' prefix gives it the rock tile and the placement's tint)
    'rockwc': 0xb2b2c6, 'rockwc_alt': 0xa4a4ba, 'rockwc_chip': 0xf8f8fc, 'rockwc_dark': 0x6a6a7e,
})
for pre, tile in (('rockx', None),):
    pass
# rocks take the placement's tint (KitPlace.tint in a site; the instance colour in the scatter)
if 'rockw' not in bake.TINTED:
    bake.TINTED = tuple(bake.TINTED) + ('rockw', 'rockx')


def seeded(P, seed):
    P.rng = random.Random(seed)
    return P.rng


def body(P, bm, mat='rockw', cham=0.05, m=None, cracks=(), lod_keep=False, moss=0.0, min_angle=25):
    """finish one closed rock body: chamfer (lit), carve its cracks, drop its underside"""
    for f in bm.faces:
        f.material_index = FLAT
    if not (P.lod and not lod_keep):
        chamfer(P, bm, cham, 1, min_angle=min_angle, lod_keep=True)
    if cracks and not P.lod:
        bm = carve(bm, list(cracks))
    drop_faces(bm, lambda c, n: not (n.z < -0.85 and c.z < 0.03))
    return add_carved(P, bm, mat, m)


# ============================================================================ the scatter's rocks (about 1 m)
def scatter_rock(seed, size, n=9, cuts=3, split=None, bed=None, cham=0.045, top_flat=0.0, min_angle=25):
    """a faceted boulder: a hull with cleavage planes; `bed` cuts it in two beds along a dipping plane (the
    upper set a little in and off true); `split` opens a joint down it"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.5
        P.grime = (0.22, 0.28)
        pts = rock_hull(rng, size, n=n if not P.lod else max(6, n - 3), cuts=cuts, top_flat=top_flat)
        bm = hull(pts)
        parts = [bm]
        if bed is not None:
            zmax = max(p.z for p in pts)
            parts = split_bm(bm, (0, 0, zmax * bed), Vector((rng.uniform(-0.16, 0.16), rng.uniform(-0.16, 0.16), 1)).normalized(), 0.0)
            if len(parts) == 2:
                # the lower bed stands proud, the upper sits in and turned a hair: the bedding line is a step
                up = parts[1]
                c = sum((v.co for v in up.verts), Vector()) / len(up.verts)
                rot = Matrix.Rotation(rng.uniform(-0.12, 0.12), 3, 'Z')
                for v in up.verts:
                    d = v.co - c
                    d = rot @ Vector((d.x * 0.9, d.y * 0.9, d.z))
                    v.co = c + d + Vector((rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), 0.0))
        if split is not None:
            nxt = []
            for b in parts:
                a = split
                nxt += split_bm(b, (rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), 0), (math.cos(a), math.sin(a), rng.uniform(-0.2, 0.2)), 0.05 * max(size))
            parts = nxt
        for b in parts:
            body(P, b, cham=cham * max(size[0], size[1]), min_angle=min_angle)
    return build


def crystal_rock(seed, n_cr=4):
    """a low rock with a cluster of crystals standing out of it (paler than the stone, so the tint keeps them the brightest)"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.5
        P.grime = (0.2, 0.25)
        pts = rock_hull(rng, (1.1, 0.95, 0.5), n=6, cuts=2)
        body(P, hull(pts), cham=0.045, min_angle=42)
        for i in range(n_cr if not P.lod else max(2, n_cr - 2)):
            a = rng.uniform(0, 2 * PI)
            d = rng.uniform(0.0, 0.3)
            base = Vector((math.cos(a) * d, math.sin(a) * d, 0.2))
            hh = rng.uniform(0.55, 1.25) * (1.25 if i == 0 else 1.0)
            lean = Vector((math.cos(a), math.sin(a), 0)) * hh * rng.uniform(0.15, 0.5)
            crystal(P, base, base + lean + Vector((0, 0, hh)), rng.uniform(0.09, 0.15) * (1.3 if i == 0 else 1), sides=4, mat='rockx', point=0.3)
    return build


def spire_pts(rng, w, d, h, lean=(0.0, 0.0), steps=3):
    """a stepped, leaning spire as stacked hull bodies: each narrower, set off the one below"""
    out = []
    z = 0.0
    cx, cy = 0.0, 0.0
    for s in range(steps):
        k0 = 1.0 - 0.72 * (s / steps) ** 0.9
        k1 = 1.0 - 0.72 * ((s + 1) / steps) ** 0.9
        hh = h * (0.42, 0.33, 0.25, 0.2)[s] if steps <= 4 else h / steps
        if s == steps - 1:
            hh = h - z
        pts = []
        n = 5
        ph = rng.uniform(0, 1)
        for i in range(n):
            a = 2 * PI * (i + ph + rng.uniform(-0.15, 0.15)) / n
            pts.append(Vector((cx + math.cos(a) * w * k0 / 2, cy + math.sin(a) * d * k0 / 2, z - (0.0 if s == 0 else 0.12 * h / steps))))
            if s < steps - 1:
                pts.append(Vector((cx + lean[0] * hh + math.cos(a) * w * k1 * 0.56, cy + lean[1] * hh + math.sin(a) * d * k1 * 0.56, z + hh * rng.uniform(0.86, 1.0))))
        if s == steps - 1:
            pts.append(Vector((cx + lean[0] * hh * 1.3 + rng.uniform(-0.05, 0.05) * w, cy + lean[1] * hh * 1.3, z + hh)))
            pts.append(Vector((cx + lean[0] * hh * 0.6 + 0.1 * w, cy + lean[1] * hh * 0.6 - 0.08 * d, z + hh * 0.7)))
        out.append(pts)
        z += hh * 0.92
        cx += lean[0] * hh + rng.uniform(-0.07, 0.07) * w
        cy += lean[1] * hh + rng.uniform(-0.07, 0.07) * d
    return out


def scatter_spire(seed, lean):
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.7
        P.grime = (0.3, 0.25)
        for pts in spire_pts(rng, 1.0, 0.9, 3.2, lean, steps=3 if not P.lod else 2):
            body(P, hull(pts), cham=0.04, lod_keep=False, min_angle=74)
    return build


# ============================================================================ big bedded pieces (real size)
def boulder(seed, size, beds=(0.45,), joints=1, chips=2, moss=0.0, cuts=3, top_flat=0.0):
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.9
        P.grime = (0.5, 0.25)
        pts = rock_hull(rng, size, n=12 if not P.lod else 8, cuts=cuts, top_flat=top_flat)
        bedded(P, pts, beds=beds if not P.lod else beds[:1], joints=joints, mat='rockw', chamfer_w=0.028, chips=chips, chip=0.07, moss=moss, gap=0.035, drift=0.035)
    return build


def fin_body(rng, w, d, h, lean=0.0, crown=2):
    """points of an upright blade of rock: a long narrow foot, a narrower waist, a ridge of crown points"""
    pts = []
    for i in range(6):
        a = 2 * PI * (i + rng.uniform(-0.2, 0.2)) / 6
        pts.append(Vector((math.cos(a) * w / 2, math.sin(a) * d / 2, 0)))
        pts.append(Vector((math.cos(a) * w * 0.4 + lean * h * 0.45, math.sin(a) * d * 0.36, h * rng.uniform(0.4, 0.55))))
    for i in range(crown):
        u = (i + 0.5) / crown - 0.5
        pts.append(Vector((u * w * 0.55 + lean * h * (0.8 + 0.2 * rng.random()), rng.uniform(-0.1, 0.1) * d, h * (1.0 - 0.3 * abs(u) * 2 * rng.random() - (0.18 if i else 0.0)))))
    return pts


def fin(seed, w, d, h, lean=0.1, splits=2):
    """a split vertical fin: a blade cut by near-upright joints into slabs that stand a little apart, their
    tops broken at different heights"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.2
        P.grime = (0.8, 0.25)
        parts = [hull(fin_body(rng, w, d, h, lean))]
        for s in range(splits if not P.lod else 1):
            nxt = []
            for b in parts:
                b.verts.ensure_lookup_table()
                c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts))
                a = rng.uniform(-0.35, 0.35)
                nxt += split_bm(b, c + Vector((rng.uniform(-0.1, 0.1) * w, 0, 0)), (math.cos(a), math.sin(a) * 0.4, rng.uniform(-0.12, 0.12)), 0.07 * (1 + s))
            parts = nxt
        for i, b in enumerate(parts):
            # each slab's crown knocked down by its own amount
            zt = h * rng.uniform(0.62, 1.0)
            geom = b.verts[:] + b.edges[:] + b.faces[:]
            nrm = Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.3, 0.3), 1)).normalized()
            bmesh.ops.bisect_plane(b, geom=geom, dist=1e-5, plane_co=(0, 0, zt), plane_no=nrm, clear_outer=True, clear_inner=False)
            es = [e for e in b.edges if e.is_boundary]
            if es:
                bmesh.ops.holes_fill(b, edges=es, sides=0)
            bmesh.ops.recalc_face_normals(b, faces=b.faces)
            if len(b.faces) < 4:
                b.free()
                continue
            cuts = []
            if not P.lod:
                for _ in range(2):
                    b.verts.ensure_lookup_table()
                    v = rng.choice(b.verts[:])
                    cuts.append((chunk(rng, 0.08 * h * rng.uniform(0.6, 1.2), v.co, (1, 1, 1.6)), CHIP))
            body(P, b, cham=0.035 * w, cracks=cuts, lod_keep=True)
    return build


def shelf(seed, w, d, h, beds=(0.5,), moss=0.0):
    """a ledge of bedded rock: flat-topped, its upper bed overhanging the lower, broken into blocks"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.0
        P.grime = (0.5, 0.25)
        pts = rock_hull(rng, (w, d, h), n=12 if not P.lod else 8, cuts=2, top_flat=0.22)
        bedded(P, pts, beds=beds, dip=(rng.uniform(-0.09, 0.09), rng.uniform(0.02, 0.09)), joints=2 if not P.lod else 1, mat='rockw', chamfer_w=0.04, chips=1,
               chip=0.1, moss=moss, gap=0.05, drift=0.03)
    return build


def joint_block(P, w, d, h, at, yaw=0.0, cracks=0, chips=2):
    """one block of a jointed wall: an uneven five- or six-sided column, battered, its top a tilted plane with
    a corner knocked off, its arrises chamfered, chipped and cracked. Front = -Y; its back and foot are dropped."""
    rng = P.rng
    n = rng.choice((5, 6, 6))
    ph = rng.uniform(0, 1)
    k = rng.uniform(0.72, 0.9)
    off = Vector((rng.uniform(-0.12, 0.12) * w, rng.uniform(0.0, 0.14) * d, 0))
    tilt = (rng.uniform(-0.18, 0.18), rng.uniform(-0.22, 0.1))
    pts = []
    for i in range(n):
        a = 2 * PI * (i + ph) / n + rng.uniform(-0.25, 0.25)
        # a superellipse: squarer than a circle, never a box
        c, s_ = math.cos(a), math.sin(a)
        q = (abs(c) ** 3.2 + abs(s_) ** 3.2) ** (-1 / 3.2)
        x, y = c * q * w / 2, s_ * q * d / 2
        pts.append(Vector((x, y, 0)))
        zt = h * (1 + tilt[0] * x / w + tilt[1] * y / d) * (rng.uniform(0.62, 0.8) if rng.random() < 0.2 else 1.0)
        pts.append(Vector((x * k, y * k, zt)) + off)
        if rng.random() < 0.5:
            pts.append(Vector((x * (1 + k) / 2 * rng.uniform(0.98, 1.08), y * (1 + k) / 2 * rng.uniform(0.98, 1.08), zt * rng.uniform(0.35, 0.65))) + off * 0.5)
    bm = hull(pts)
    for f in bm.faces:
        f.material_index = FLAT
    chamfer(P, bm, 0.035 * min(w, d) + 0.03, 1, min_angle=22, lod_keep=True)
    cuts = []
    if not P.lod:
        bm.verts.ensure_lookup_table()
        tops = [v.co.copy() for v in bm.verts if v.co.z > h * 0.5 and v.co.y < d * 0.2]
        for _ in range(chips):
            if tops:
                cuts.append((chunk(rng, 0.09 * min(w, h) * rng.uniform(0.7, 1.4), rng.choice(tops), (1, 1, 1.5)), CHIP))
        for _ in range(cracks):
            x0 = rng.uniform(-0.3, 0.3) * w
            p0 = Vector((x0, -d / 2 * 0.95, h * rng.uniform(0.75, 0.95)))
            p1 = Vector((x0 + rng.uniform(-0.2, 0.2) * w, -d / 2, h * rng.uniform(0.35, 0.5)))
            p2 = Vector((p1.x + rng.uniform(-0.15, 0.15) * w, -d / 2, h * rng.uniform(0.02, 0.15)))
            for a_, b_ in ((p0, p1), (p1, p2)):
                cuts.append((wedge(a_, b_, d * 0.22, 0.045 * w, (0, -1, 0)), CRACK))
    bm = carve(bm, cuts)
    drop_faces(bm, lambda c, nn: not (nn.z < -0.8 and c.z < 0.05) and not (nn.y > 0.75 and c.y > d * 0.28))
    for f in bm.faces:
        if f.material_index == FLAT and f.normal.z > 0.5:
            f.material_index = CHIP          # (the top: pale, as light from above would leave it)
    add_carved(P, bm, 'rockwc', M(at, (0, 0, yaw)))


def crag(seed, run, courses=2):
    """a run of jointed blocks standing out of a wall (bible 5.6): blocks 2.8 to 5.4 m wide, 4 to 6.8 tall, a
    second course on some, one in eight missing, fallen stones at the foot. Front = -Y; the back is in the hill."""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.4
        P.grime = (1.0, 0.25)
        x = -run / 2
        while x < run / 2 - 1.0:
            w = min(rng.uniform(2.8, 5.4), run / 2 - x)
            if w < 1.6:
                break
            hh = rng.uniform(4.2, 6.8)
            dd = rng.uniform(3.4, 4.8)
            if rng.random() > 0.12:
                y = dd / 2 - rng.uniform(0.4, 1.5)
                joint_block(P, w * 1.04, dd, hh, (x + w / 2, y, -0.4), yaw=rng.uniform(-0.16, 0.16), cracks=1 if rng.random() < 0.5 else 0, chips=3)
                if courses > 1 and rng.random() < 0.45:
                    w2 = w * rng.uniform(0.55, 0.8)
                    joint_block(P, w2, dd * 0.75, rng.uniform(2.2, 3.6), (x + w / 2 + rng.uniform(-0.3, 0.3), y + 0.5, hh * 0.9 - 0.5), yaw=rng.uniform(-0.3, 0.3), chips=2)
            x += w
        for _ in range(3 if P.lod else 6):
            r = rng.uniform(0.3, 0.8)
            bm = chunk(rng, r, (rng.uniform(-run / 2, run / 2), -rng.uniform(1.2, 3.6), r * 0.45), (1.3, 1.0, 0.75), n=8)
            body(P, bm, cham=0.05)
    return build


def spire(seed, w, h, lean, steps=4):
    """a spire of the Deep: stacked, stepped, leaning bodies, the lowest cracked, a skirt of fallen blocks"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.6
        P.grime = (1.2, 0.25)
        for i, pts in enumerate(spire_pts(rng, w, w * 0.85, h, lean, steps=steps if not P.lod else max(2, steps - 1))):
            cuts = []
            if i < 2 and not P.lod:
                zs = [p.z for p in pts]
                c = sum(pts, Vector()) / len(pts)
                a = rng.uniform(0, 2 * PI)
                d = Vector((math.cos(a), math.sin(a), 0))
                cuts.append((wedge(c + d * w * 0.5 + Vector((0, 0, (max(zs) - min(zs)) * 0.4)), c + d * w * 0.4 - Vector((0, 0, (max(zs) - min(zs)) * 0.3)), w * 0.4, 0.09 * w, d), CRACK))
            body(P, hull(pts), cham=0.045 * w, cracks=cuts, lod_keep=True)
        for _ in range(2 if P.lod else 5):
            a = rng.uniform(0, 2 * PI)
            r = rng.uniform(0.12, 0.26) * w
            bm = chunk(rng, r, (math.cos(a) * w * 0.62, math.sin(a) * w * 0.6, r * 0.4), (1.2, 1.0, 0.8), n=8)
            body(P, bm, cham=0.03 * w)
    return build


def slab(seed, w, d, t, tilt=0.35):
    """a tilted slab leaning on a smaller one: two bedded plates, the upper propped at an angle"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.9
        P.grime = (0.4, 0.25)
        pts = rock_hull(rng, (w * 0.6, d * 0.7, t * 1.2), n=8, cuts=2, top_flat=0.2)
        body(P, hull(pts), cham=0.03 * w, m=M((w * 0.18, 0, 0)))
        pts = rock_hull(rng, (w, d, t), n=10 if not P.lod else 7, cuts=2, top_flat=0.3)
        m = M((-w * 0.1, 0, t * 0.55), (0, tilt, rng.uniform(-0.3, 0.3)))
        P.push(m)
        bedded(P, pts, beds=(0.5,), joints=1, mat='rockw', chamfer_w=0.05, chips=1, chip=0.1, gap=0.04, drift=0.02)
        P.pop()
    return build


SET = {
    # the scatter's: about a metre
    'rock_a': scatter_rock(11, (1.2, 1.0, 0.8), n=8, cuts=3),
    'rock_b': scatter_rock(12, (1.3, 0.95, 0.75), n=5, cuts=2, bed=0.48, min_angle=70),
    'rock_c': scatter_rock(13, (1.15, 1.05, 0.9), n=6, cuts=3, split=0.7, min_angle=54),
    'rock_d': scatter_rock(14, (1.5, 1.1, 0.5), n=8, cuts=2, top_flat=0.25),
    'crystal_rock_a': crystal_rock(21, 4),
    'crystal_rock_b': crystal_rock(23, 4),
    'deep_spire_a': scatter_spire(31, (0.1, 0.04)),
    'deep_spire_b': scatter_spire(32, (-0.06, 0.12)),
    # site pieces at real size
    'boulder-a': boulder(41, (3.2, 2.6, 2.2), beds=(0.42, 0.74), joints=1, moss=0.0),
    'boulder-b': boulder(42, (4.4, 3.2, 2.6), beds=(0.5,), joints=2, moss=0.0),
    'boulder-c': boulder(43, (2.2, 1.9, 1.5), beds=(0.55,), joints=1, moss=0.0),
    'shelf-a': shelf(51, 7.0, 4.2, 2.0, beds=(0.5,)),
    'shelf-b': shelf(52, 9.5, 5.0, 2.8, beds=(0.36, 0.7)),
    'slab-a': slab(53, 5.0, 3.4, 1.0),
    'fin-a': fin(61, 4.2, 1.6, 8.5, lean=0.08, splits=2),
    'fin-b': fin(62, 3.2, 1.3, 6.0, lean=-0.12, splits=2),
    'fin-c': fin(63, 6.0, 2.2, 12.0, lean=0.05, splits=3),
    'crag-a': crag(71, 12.0),
    'crag-b': crag(72, 17.0),
    'spire-a': spire(81, 4.5, 14.0, (0.08, 0.03)),
    'spire-b': spire(82, 3.4, 9.5, (-0.1, 0.06), steps=3),
}

if __name__ == '__main__':
    run('rocks', SET)
