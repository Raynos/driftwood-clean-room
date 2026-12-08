"""
The Dry Deep's set pieces, rebuilt as authored stone (lane K2; targets docs/look/targets/throne-of-tides-d.jpg,
glasswater-falls-d.jpg, bonefields-d.jpg). Each piece keeps the place, size and role of the primitive it
replaces in src/render/sitesDeep.ts (the code still lays every collider, light and anchor); its origin is
the matrix the code places it with.

Blender axes: Z up, the piece's front (game +Z) is -Y.

    bash tools/blender/build.sh deep
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from lib.kit import M, V, along  # noqa: E402
from lib.runner import run  # noqa: E402
from lib.stone import (BEV, CHIP, FLAT, add_carved, bedded, block, box_bm, carve, chamfer, chunk, crystal,  # noqa: E402
                       drop_faces, edge_chips, face_cracks, helix_band, hull, rock_hull)

PI = math.pi


# ============================================================================ the Throne: columns
# s.column(hh, 1.5, T(x, gy - 0.3, z, 0, -a, 0)): r 1.5, the shaft from 0.3 up, 17 m whole, 7 or 10 broken.
# The code's own glowing slit on the arena side and the crystal over the top stay code-drawn.
COL_R = 1.5


def lathe_bm(prof, n):
    """a closed surface of revolution from (r, z) pairs (r = 0 closes an end)"""
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r <= 1e-4:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * PI * i / n), r * math.sin(2 * PI * i / n), z)) for i in range(n)])
    for A, B in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(A) == 1:
                bm.faces.new((A[0], B[i], B[j]))
            elif len(B) == 1:
                bm.faces.new((A[i], B[0], A[j]))
            else:
                bm.faces.new((A[i], B[i], B[j], A[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def drum(P, r0, r1, z0, z1, n, flutes=0, chips=0, mat='tstone', top_cut=None):
    """one drum of a shaft from z0 to z1 (radius r0 to r1), its rims chamfered (the joint lines), fluted
    with `flutes` shallow grooves, chipped at the rims; top_cut: a broken top (points above which are cut)"""
    rng = P.rng
    bm = bmesh.new()
    rings = []
    rows = 2
    for k in range(rows):
        z = z0 + (z1 - z0) * k / (rows - 1)
        r = r0 + (r1 - r0) * k / (rows - 1)
        ring = []
        for i in range(n):
            a = 2 * PI * i / n
            rr = r
            if flutes:
                # every other vertex sits in a groove: n = 2 * flutes
                rr = r * (0.955 if i % 2 else 1.0)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((A[i], A[j], B[j], B[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.material_index = FLAT
    rims = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(60)]
    if not P.lod:
        r = bmesh.ops.bevel(bm, geom=rims, offset=0.06, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
        for f in r['faces']:
            f.material_index = BEV
    cuts = []
    for _ in range(chips if not P.lod else chips // 2):
        a = rng.uniform(0, 2 * PI)
        z = z1 if rng.random() < 0.5 else z0
        rr = r1 if z == z1 else r0
        cuts.append((chunk(rng, rng.uniform(0.12, 0.26), (rr * math.cos(a), rr * math.sin(a), z), (1.6, 1.6, 0.9)), CHIP))
    if top_cut:
        cuts += top_cut
    bm = carve(bm, cuts)
    return add_carved(P, bm, mat)


def column_base(P, mat='tstone'):
    """plinth of two chipped blocks, a torus and a cove up to the shaft"""
    r = COL_R
    block(P, r * 2.9, r * 2.9, 0.42, at=(0, 0, -0.1), mat=mat, chamfer_w=0.07, chips=4, chip=0.2, cracks=1, chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
    block(P, r * 2.5, r * 2.5, 0.36, at=(0, 0, 0.29), mat=mat, chamfer_w=0.06, chips=3, chip=0.16, chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
    n = 14 if P.lod else 28
    prof = [(r * 1.12, 0.47), (r * 1.17, 0.55), (r * 1.15, 0.66), (r * 1.06, 0.72), (r * 1.0, 0.8), (r * 0.98, 0.9)]
    bm = lathe_bm([(0, 0.47)] + prof + [(0, 0.9)], n)
    for f in bm.faces:
        f.material_index = FLAT
    add_carved(P, bm, mat)
    # the gold ring under the shaft
    P.torus(r * 1.0, 0.07, at=(0, 0, 0.92), mat='gold', n=n, tube=4 if P.lod else 6)


def column_capital(P, z, mat='tstone'):
    """a gold ring, an echinus flaring out, a chipped abacus, and a cup the crystal sits in"""
    r = COL_R
    n = 14 if P.lod else 28
    P.torus(r * 0.97, 0.08, at=(0, 0, z + 0.05), mat='gold', n=n, tube=4 if P.lod else 6)
    prof = [(0, z + 0.1), (r * 0.96, z + 0.1), (r * 1.0, z + 0.3), (r * 1.12, z + 0.55), (r * 1.3, z + 0.75), (r * 1.36, z + 0.82), (0, z + 0.82)]
    bm = lathe_bm(prof, n)
    for f in bm.faces:
        f.material_index = FLAT
    add_carved(P, bm, mat)
    block(P, r * 2.7, r * 2.7, 0.4, at=(0, 0, z + 1.02), mat=mat, chamfer_w=0.06, chips=4, chip=0.18, cracks=1,
          chip_faces=('front', 'top', 'left', 'right', 'back', 'bottom'), hide=())
    # the cup: a short stem and a dished bowl of gold-rimmed stone
    P.lathe([(0, z + 1.2), (0.45, z + 1.2), (0.32, z + 1.38), (0.36, z + 1.5), (0.7, z + 1.7), (0.74, z + 1.78), (0.6, z + 1.74), (0, z + 1.62)],
            n=10 if P.lod else 16, mat=mat)
    P.torus(0.72, 0.045, at=(0, 0, z + 1.76), mat='gold', n=10 if P.lod else 16, tube=4)


def shaft(P, h_top, broken=False, mat='tstone'):
    """the shaft from 0.92 to h_top in drums about 2.3 m tall, fluted, a gold band wound round it (the
    target's carved spiral) in two strands; a broken shaft's last drum ends in a sheared, splintered top"""
    rng = P.rng
    r = COL_R
    z0 = 0.95
    nd = max(2, round((h_top - z0) / 2.3))
    n = 16 if P.lod else 32
    for i in range(nd):
        a = z0 + (h_top - z0) * i / nd
        b = z0 + (h_top - z0) * (i + 1) / nd
        ent = lambda z: r * (1.0 - 0.07 * ((z - z0) / max(1.0, 17 - z0)))
        top = None
        if broken and i == nd - 1:
            # shear: a big tilted cutter, then a few chunks bitten out of the break
            tilt = Vector((rng.uniform(-0.5, 0.5), rng.uniform(0.3, 0.6), 1)).normalized()
            c = Vector((0, 0, b - 0.5))
            pts = []
            for k in range(10):
                d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
                p = c + d * 6
                if (p - c).dot(tilt) < 0:
                    p = p - tilt * (p - c).dot(tilt)
                pts.append(p)
            top = [(hull(pts + [c + tilt * 6]), CHIP)]
            for k in range(3):
                a2 = rng.uniform(0, 2 * PI)
                top.append((chunk(rng, rng.uniform(0.35, 0.6), (r * math.cos(a2), r * math.sin(a2), b - 0.9 - rng.random() * 0.6), (1.2, 1.2, 1.6)), CHIP))
        drum(P, ent(a), ent(b), a + 0.01, b - 0.01, n, flutes=n // 2, chips=2, mat=mat, top_cut=top)
    if not broken:
        top_z = h_top
    else:
        top_z = h_top - 1.2
    # the carved spiral: a gold ribbon and a thin second strand half a turn behind it
    turns = (top_z - 1.3) / 5.2
    if turns > 0.3:
        helix_band(P, r * 0.985, 1.3, top_z - 0.3, turns, 0.34, 0.09, mat='gold', phase=rng.uniform(0, 2 * PI))
        if not P.lod:
            helix_band(P, r * 0.975, 1.3, top_z - 0.3, turns, 0.1, 0.06, mat='gold_dark', phase=rng.uniform(0, 2 * PI))


def column(P):
    """a whole pillar under a Crown Stone: 17 m from its foot (the game sets it 0.3 m into the floor)"""
    P.ao_dist = 1.2
    column_base(P)
    shaft(P, 15.3)
    column_capital(P, 15.3)


def column_broken(h):
    def build(P):
        P.ao_dist = 1.2
        column_base(P)
        shaft(P, h, broken=True)
        # a drum fallen at its foot, and rubble
        rng = P.rng
        a = rng.uniform(0, 2 * PI)
        d = Vector((math.cos(a), math.sin(a), 0))
        P.push(Matrix.Translation(d * 3.6 + Vector((0, 0, COL_R * 0.9))) @ Matrix.Rotation(a + PI / 2, 4, 'Z') @ Matrix.Rotation(PI / 2 + 0.08, 4, 'Y'))
        drum(P, COL_R * 0.95, COL_R * 0.95, -1.1, 1.1, 16 if P.lod else 32, flutes=8 if P.lod else 16, chips=4)
        P.pop()
        for k in range(5 if not P.lod else 3):
            b = a + rng.uniform(-1.2, 1.2)
            dist = rng.uniform(2.4, 5.0)
            rr = rng.uniform(0.22, 0.5)
            bm = chunk(rng, rr, (math.cos(b) * dist, math.sin(b) * dist, rr * 0.4), (1.3, 1.0, 0.7), n=9)
            for f in bm.faces:
                f.material_index = FLAT
            chamfer(P, bm, 0.03)
            add_carved(P, bm, 'tstone')
    return build


# ============================================================================ the Throne: dais and seat
def sector_bm(r_in, r_out, a0, a1, z0, z1, k=None):
    """an annular sector block from angle a0 to a1 (radians), r_in to r_out, z0 to z1"""
    k = k or max(2, int((a1 - a0) * r_out / 0.6))
    bm = bmesh.new()
    outer, inner = [], []
    for i in range(k + 1):
        a = a0 + (a1 - a0) * i / k
        outer.append((r_out * math.cos(a), r_out * math.sin(a)))
        inner.append((r_in * math.cos(a), r_in * math.sin(a)))
    poly = outer + inner[::-1]
    bot = [bm.verts.new((x, y, z0)) for x, y in poly]
    top = [bm.verts.new((x, y, z1)) for x, y in poly]
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bm.faces.new(top)
    bm.faces.new(bot[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring_step(P, r_in, r_out, z0, z1, n, mat='tstone', chips=2, cracks=True, gap=0.035):
    """a ring of n fitted wedge stones, each chamfered and chipped on its outer top edge"""
    rng = P.rng
    off = rng.uniform(0, 2 * PI)
    for i in range(n):
        g = gap / r_out
        a0 = off + 2 * PI * i / n + g
        a1 = off + 2 * PI * (i + 1) / n - g
        jz = rng.uniform(-0.025, 0.02)
        bm = sector_bm(r_in, r_out + rng.uniform(-0.04, 0.04), a0, a1, z0, z1 + jz)
        for f in bm.faces:
            f.material_index = FLAT
        chamfer(P, bm, 0.045)
        cuts = []
        for _ in range(chips if not P.lod else chips // 2):
            a = rng.uniform(a0, a1)
            cuts.append((chunk(rng, rng.uniform(0.08, 0.2), (r_out * math.cos(a), r_out * math.sin(a), z1), (1.5, 1.5, 0.8)), CHIP))
        if cracks and not P.lod and rng.random() < 0.35:
            a = rng.uniform(a0 + 0.02, a1 - 0.02)
            p0 = Vector((r_out * math.cos(a), r_out * math.sin(a), z1))
            p1 = Vector(((r_out - 0.7) * math.cos(a + 0.03), (r_out - 0.7) * math.sin(a + 0.03), z1))
            from lib.stone import wedge
            cuts.append((wedge(p0, p1, 0.12, 0.04, (0, 0, 1)), 3))
        bm = carve(bm, cuts)
        drop_faces(bm, lambda c, nn: not (nn.z < -0.9))
        add_carved(P, bm, mat if i % 4 else mat + '_alt' if False else mat)


def dais(P):
    """the three round steps of the dais (r 8.5, 6.8, 5.1; 0.32 tall, each 0.3 over the last) laid in wedge
    stones, the top a ring of flags round a round stone with a gold-inlaid ring"""
    P.ao_dist = 0.8
    rs = (8.5, 6.8, 5.1)
    for i, r in enumerate(rs):
        z0 = i * 0.3 - 0.1
        z1 = i * 0.3 + 0.32
        r_in = rs[i + 1] - 0.4 if i < 2 else 2.3
        ring_step(P, r_in, r, z0, z1, max(8, round(2 * PI * r / (2.4 if i < 2 else 1.9))), chips=3)
    # the middle stone and its inlay
    z1 = 2 * 0.3 + 0.32
    bm = sector_bm(0.001, 2.25, 0, 2 * PI * 0.9999, z1 - 0.4, z1 - 0.01, k=24 if not P.lod else 12)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    for f in bm.faces:
        f.material_index = FLAT
    chamfer(P, bm, 0.04)
    drop_faces(bm, lambda c, nn: not (nn.z < -0.9))
    add_carved(P, bm, 'tstone_alt')
    P.torus(1.55, 0.06, at=(0, 0, z1 - 0.015), mat='gold', n=16 if P.lod else 32, tube=4, scale=(1, 1, 0.5))
    P.torus(1.95, 0.04, at=(0, 0, z1 - 0.015), mat='gold', n=16 if P.lod else 32, tube=4, scale=(1, 1, 0.5))


def seat(P):
    """the seat at (0, ty, -3.6): a chipped base and arms, and a fan of nine pale crystals rising behind it
    (where the code had nine slabs), small crystals clustered round their feet"""
    rng = P.rng
    P.ao_dist = 0.8
    allf = ('front', 'top', 'left', 'right', 'back')
    block(P, 3.2, 2.2, 0.9, at=(0, 0, 0.45), mat='tstone', chamfer_w=0.06, chips=4, chip=0.14, cracks=1, chip_faces=allf, hide=('bottom',))
    for sx in (1, -1):
        block(P, 0.6, 2.2, 1.5, at=(sx * 1.6, 0, 1.1), mat='tstone_alt', chamfer_w=0.05, chips=3, chip=0.1, chip_faces=allf, hide=('bottom',))
        # a gold scroll on the arm's front
        P.torus(0.2, 0.05, at=(sx * 1.6, -1.12, 1.55), rot=(PI / 2, 0, 0), mat='gold', n=10 if P.lod else 16, tube=4)
    # a cushion-step of gold-edged stone on the seat
    block(P, 2.5, 1.7, 0.16, at=(0, 0.1, 0.98), mat='tstone_alt', chamfer_w=0.03, chips=0, hide=('bottom',))
    for i in range(-4, 5):
        hh = 7.5 - abs(i) * 0.75
        base = Vector((i * 0.58, 1.0 + abs(i) * 0.06, 0.8))
        d = Vector((math.sin(i * 0.045) * 1.6, 0.06, 1)).normalized()
        crystal(P, base, base + d * hh, 0.36 + 0.02 * (4 - abs(i)), sides=6, mat='crystal', point=0.22 + 0.04 * (abs(i) % 2))
    # little crystals at the feet of the fan
    for k in range(7 if not P.lod else 4):
        x = rng.uniform(-2.6, 2.6)
        base = Vector((x, rng.uniform(0.8, 1.4), 0.6))
        d = Vector((x * 0.25 + rng.uniform(-0.3, 0.3), rng.uniform(-0.4, 0.1), 1)).normalized()
        crystal(P, base, base + d * rng.uniform(0.8, 1.8), rng.uniform(0.12, 0.22), sides=5, mat='crystal_alt', point=0.35)


# ============================================================================ the amphitheatre
# A riser of the Throne's terraces (world/terrain.ts: a 3.5 m step every 6 m out from r 44). A segment is
# 8 m of wall along x, its face at y = 0 looking to -Y (the arena), its foot at z = 0, the tread above at
# z = 3.5; it reaches 3 m back into the hill. The game stretches it to the chord, the rise and the depth.
TIER_L, TIER_H, TIER_D = 8.0, 3.5, 3.0


def tier_wall(seed):
    def build(P):
        rng = P.rng
        for _ in range(seed * 7):
            rng.random()
        P.ao_dist = 0.9
        P.floor = True
        courses = [(0.0, 1.62), (1.62, 3.3)]
        for ci, (z0, z1) in enumerate(courses):
            x = -TIER_L / 2 - rng.uniform(0.2, 1.2) - 0.06
            while x < TIER_L / 2 + 0.05:
                ln = rng.uniform(1.4, 2.7)
                x1 = min(x + ln, TIER_L / 2 + 0.08)
                if x1 - x < 0.5:
                    break
                xa = max(x, -TIER_L / 2 - 0.08)
                w = x1 - xa - 0.05
                h = z1 - z0 - 0.05
                proud = rng.uniform(-0.06, 0.05)
                sunk = rng.random() < 0.1
                block(P, w, 0.9, h, at=((xa + x1) / 2, 0.45 + proud + (0.12 if sunk else 0), (z0 + z1) / 2), mat='tier' if rng.random() < 0.7 else 'tier_alt',
                      chamfer_w=0.06, jitter=0.06, chips=3, chip=0.17, cracks=1 if rng.random() < 0.3 else 0,
                      chip_faces=('front', 'top', 'left', 'right', 'bottom'), hide=('back',))
                x = x1
        # coping: long caps proud of the face, reaching back over the tread's edge
        x = -TIER_L / 2 - rng.uniform(0.0, 0.8)
        while x < TIER_L / 2:
            ln = rng.uniform(1.8, 3.2)
            x1 = min(x + ln, TIER_L / 2 + 0.08)
            xa = max(x, -TIER_L / 2 - 0.08)
            if x1 - xa < 0.4:
                break
            dep = TIER_D + 0.15
            block(P, x1 - xa - 0.04, dep, 0.34, at=((xa + x1) / 2, dep / 2 - 0.15 + rng.uniform(-0.04, 0.04), 3.43 + rng.uniform(-0.03, 0.03)),
                  mat='tstone' if rng.random() < 0.6 else 'tstone_alt', chamfer_w=0.06, jitter=0.05, chips=3, chip=0.16,
                  cracks=1 if rng.random() < 0.4 else 0, chip_faces=('front', 'top', 'left', 'right'), hide=('back', 'bottom'))
            x = x1
        # moss tufts on the coping and fallen fragments at the foot
        for k in range(rng.randint(2, 4)):
            bm = chunk(rng, rng.uniform(0.12, 0.3), (rng.uniform(-3.6, 3.6), rng.uniform(-0.35, -0.9), rng.uniform(0.02, 0.1)), (1.4, 1.1, 0.6), n=8)
            for f in bm.faces:
                f.material_index = FLAT
            chamfer(P, bm, 0.025)
            add_carved(P, bm, 'tier_alt')
    return build


def rubble(seed):
    """a heap of broken blocks and chips, about 3 m across, origin at its foot"""
    def build(P):
        rng = P.rng
        for _ in range(seed * 5):
            rng.random()
        allf = ('front', 'top', 'left', 'right', 'back')
        for k in range(3 if not P.lod else 2):
            w, d, h = rng.uniform(0.7, 1.3), rng.uniform(0.6, 1.0), rng.uniform(0.4, 0.7)
            a = rng.uniform(0, 2 * PI)
            dist = rng.uniform(0, 1.0)
            block(P, w, d, h, at=(math.cos(a) * dist, math.sin(a) * dist, h / 2 - 0.08), rot=(rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), rng.uniform(0, PI)),
                  mat='tstone' if k % 2 else 'tstone_alt', chamfer_w=0.04, chips=4, chip=0.16, cracks=1, chip_faces=allf, hide=('bottom',))
        for k in range(6 if not P.lod else 3):
            a = rng.uniform(0, 2 * PI)
            dist = rng.uniform(0.6, 1.8)
            rr = rng.uniform(0.1, 0.3)
            bm = chunk(rng, rr, (math.cos(a) * dist, math.sin(a) * dist, rr * 0.35), (1.3, 1.1, 0.7), n=8)
            for f in bm.faces:
                f.material_index = FLAT
            chamfer(P, bm, 0.02)
            add_carved(P, bm, 'tstone')
    return build


SET = {
    'throne-column': column,
    'throne-column-broken-a': column_broken(7.0),
    'throne-column-broken-b': column_broken(10.0),
    'throne-dais': dais,
    'throne-seat': seat,
    'tier-wall-a': tier_wall(1),
    'tier-wall-b': tier_wall(2),
    'tier-wall-c': tier_wall(3),
    'tier-wall-d': tier_wall(4),
    'throne-rubble-a': rubble(1),
    'throne-rubble-b': rubble(2),
}

if __name__ == '__main__':
    run('deep', SET)
