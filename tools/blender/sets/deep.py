"""
The Dry Deep's set pieces, rebuilt as authored stone, crystal, timber and bone (lane K2; targets
docs/look/targets/throne-of-tides-d.jpg, glasswater-falls-d.jpg, bonefields-d.jpg). Each piece keeps the
place, size and role of the primitive it replaces in src/render/sitesDeep.ts (the code still lays every
collider, light and anchor); its origin is the matrix the code places it with.

Blender axes: Z up, the piece's front (game +Z) is -Y.

    bash tools/blender/build.sh deep
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from lib.kit import M, PAL, V, along  # noqa: E402
from lib.runner import run  # noqa: E402
from lib import bake  # noqa: E402
from lib.stone import (BEV, CHIP, CRACK, FLAT, add_carved, block, carve, chamfer, chunk, crystal, decimate_bm,  # noqa: E402
                       drop_faces, helix_band, hull, meta_mesh, moss_pad, polar, rubble, sector_block, taper_tube, wedge)

PI = math.pi

PAL.update({
    # tier stone in three near tones, so a wall reads as fitted blocks, not one casting
    'tierb': 0x969ac6, 'tierb_chip': 0xbcc0e0, 'tierb_dark': 0x54587e,
    'tierc': 0xa6aed2, 'tierc_chip': 0xc6cae6, 'tierc_dark': 0x5c608a,
    # carved trim on the pillars and the dais: a warmer, paler stone
    'trim': 0xe4dccc, 'trim_alt': 0xd4ccbc, 'trim_dark': 0x8a8494, 'trim_chip': 0xf2ecde,
    # the seat's crystal: pale lilac faces, a deeper root
    'shard': 0xe6dcff, 'shard_alt': 0xcabef6, 'shard_tip': 0xf8f4ff, 'shard_dark': 0x8f82cc,
    'iron_deep': 0x3a3c5e,
    # (lane KF2, gap list r3) the pillars' own stone, a mid slate blue under the pale carved line, and the
    # seat's violet blades between its pale ones
    'tstonecol': 0x7e86be, 'tstonecol_alt': 0x747cb4, 'tstonecol_chip': 0xa8aed6, 'tstonecol_dark': 0x484e7a,
    'shardv': 0xb4a2ec, 'shardv_alt': 0x9c8ade, 'shardv_tip': 0xe0d6ff, 'shardv_dark': 0x6a5cae,
    'floorstone': 0xd8c8a8, 'floorstone_alt': 0xcab894, 'floorstone_chip': 0xeadcc0, 'floorstone_dark': 0x8a7458,
    'brass': 0xd8a24a, 'brass_dark': 0x9a6c2a,
    'lamp': 0xffc878,
})
for pre, tile in (('floorstone', 'paving'), ('trim', 'rock'), ('shard', None), ('bone', None)):
    if tile and (pre, tile) not in bake.TILE_OF:
        bake.TILE_OF.insert(0, (pre, tile))

TIER_MATS = ('tier', 'tier', 'tierb', 'tierc')


def split(rng, a0, a1, r, wmin, wmax, shift=0.0):
    """joints across an arc a0..a1 at radius r: blocks wmin..wmax wide; `shift` slides the whole course along
    the arc (the same in every variant of a ring, so neighbouring pieces meet and no joint runs up a wall)"""
    arc = (a1 - a0) * r
    n = max(1, round(arc / ((wmin + wmax) / 2)))
    ws = [rng.uniform(wmin, wmax) for _ in range(n)]
    k = arc / sum(ws)
    out = [a0 + shift]
    for w in ws:
        out.append(out[-1] + w * k / r)
    out[-1] = a1 + shift
    return out


# ============================================================================ the Throne: amphitheatre tiers
# The land steps up 3.5 m every 6 m from 50 m out (src/world/terrain.ts lowerRaw). Each piece is 20 degrees of one
# ring: the riser as two courses of fitted blocks under a course of capstones, and the tread behind it paved to
# the next riser. Origin: the arena's centre at the lower tread's height; front = the middle of the arc.
RARENA, STEP, RISE = 44.0, 6.0, 3.5
FACE_IN = 2.15   # the wall's face stands this far inside the land's riser line (the land's own slope ends by then)
LIFT = 0.38      # the paving's top over the land's tread (the land is rough by about that)
SECTOR = math.radians(20)


def tier(k, variant):
    def build(P):
        P.rng = random.Random(7000 + k * 31)           # the course shifts: the same in every variant of a ring
        sh = [P.rng.uniform(-0.035, 0.035) * 50 / (RARENA + STEP * k) for _ in range(6)]
        rng = P.rng = random.Random(7100 + k * 31 + variant * 7)
        P.ao_dist = 1.1
        P.grime = (0.9, 0.22)
        lod = P.lod
        rf = RARENA + STEP * k - FACE_IN
        rn = rf + STEP
        a0, a1 = -SECTOR / 2, SECTOR / 2
        top = RISE + LIFT
        z0 = -0.3
        zc = 2.0
        cap = 0.38
        gap = 0.045
        g = lambda r: gap / r / 2
        far = (not lod) and k >= 3      # the outer rings are seen from 60 m and more: all but their capstones at the phone's detail
        P.lod = 1 if far else lod
        # --- the lower course: big blocks, a batter of a few centimetres, chipped and cracked
        js = split(rng, a0, a1, rf, 3.4 if lod else 2.4, 5.6 if lod else 4.4, sh[0])
        for b0, b1 in zip(js, js[1:]):
            back = rng.random() < 0.14
            sector_block(P, rf + (0.2 if back else 0.0) + rng.uniform(-0.05, 0.12), rf + 1.3, b0 + g(rf), b1 - g(rf), z0, zc - 0.02 - rng.choice((0, 0, 0.05)),
                         mat=rng.choice(TIER_MATS), chamfer_w=0.1, jitter=0.08, chips=rng.choice((1, 2, 3, 3)), chip=0.32,
                         cracks=1 if rng.random() < 0.38 else 0, hide=('back', 'bottom'), inset=0.22, lean=rng.uniform(0.02, 0.09))
        # --- the upper course, set back a hand
        js = split(rng, a0, a1, rf, 3.0 if lod else 1.8, 4.6 if lod else 3.4, sh[1])
        gone = rng.randrange(len(js) - 1) if variant == 1 else -1     # one stone has fallen out of this stretch
        P.lod = 1 if far else lod
        for i, (b0, b1) in enumerate(zip(js, js[1:])):
            if i == gone:
                am = (b0 + b1) / 2
                for _ in range(2 if lod else 4):
                    rubble(P, polar(rf - rng.uniform(0.5, 2.2), am + rng.uniform(-0.03, 0.03), LIFT if k > 1 else 0.0), rng.uniform(0.3, 0.6),
                           mat=rng.choice(TIER_MATS))
                # (the rough core of the wall shows where it stood: a stone set well back, in the wall's own shade)
                sector_block(P, rf + 0.78, rf + 1.3, b0 - g(rf), b1 + g(rf), zc - 0.02, top - cap + 0.02, mat='tier', chamfer_w=0.06, jitter=0.09,
                             chips=0 if lod else 2, chip=0.22, cracks=0, hide=('back', 'bottom', 'top', 'sides'), inset=0.0)
                continue
            sector_block(P, rf + 0.06 + rng.uniform(0, 0.17), rf + 1.2, b0 + g(rf), b1 - g(rf), zc + 0.02, top - cap - 0.02,
                         mat=rng.choice(TIER_MATS), chamfer_w=0.085, jitter=0.07, chips=rng.choice((1, 1, 2, 3)), chip=0.28,
                         cracks=1 if rng.random() < 0.28 else 0, hide=('back', 'bottom', 'top'), inset=0.18, lean=0.03)
        P.lod = lod
        # --- capstones: the tread's first row, proud of the wall, its lip lit and worn
        js = split(rng, a0, a1, rf, 3.6 if lod else 2.2, 5.2 if lod else 3.8, sh[2])
        rc = rf + 2.05
        for b0, b1 in zip(js, js[1:]):
            dz = rng.uniform(-0.05, 0.04)
            sector_block(P, rf - 0.13 + rng.uniform(-0.08, 0.05), rc, b0 + g(rf), b1 - g(rf), top - cap, top + dz,
                         mat=rng.choice(('tierc', 'tierc', 'tier')), chamfer_w=0.13, jitter=0.045, chips=rng.choice((2, 3, 3, 4)), chip=0.3,
                         cracks=1 if rng.random() < 0.2 else 0, hide=('bottom',), inset=0.2)
        # --- the tread behind: two rows of flagstones to the foot of the next riser
        rows = ((rc + gap, rf + 4.15, sh[3]), (rf + 4.15 + gap, rn + 0.4, sh[4]))
        P.lod = 1 if far else lod
        for i_row, (r_in, r_out, s_) in enumerate(rows):
            js = split(rng, a0, a1, r_in, 4.0 if lod else 2.6, 6.0 if lod else 4.4, s_)
            for b0, b1 in zip(js, js[1:]):
                dz = rng.uniform(-0.035, 0.02)
                sector_block(P, r_in, r_out, b0 + g(r_in), b1 - g(r_in), top - 0.26, top + dz,
                             mat=rng.choice(TIER_MATS), chamfer_w=0.07 if i_row == 0 and rng.random() < 0.5 else 0.0, jitter=0.03, chips=1 if rng.random() < 0.3 else 0, chip=0.18,
                             hide=('bottom', 'back'), inset=0.0, lod_keep=False)
        P.lod = lod
        # --- moss in the joints and on the lip, a little rubble at the foot
        for _ in range(4 if lod else 11):
            a = rng.uniform(a0 * 0.92, a1 * 0.92)
            if rng.random() < 0.35:
                moss_pad(P, polar(rng.uniform(rf + 0.2, rn - 0.6), a, top + 0.02), rng.uniform(0.35, 0.9))
            else:
                moss_pad(P, polar(rf + 0.02, a, rng.choice((zc, top - cap, top - cap)) + rng.uniform(-0.1, 0.05)), rng.uniform(0.3, 0.62), normal=-polar(1, a) + Vector((0, 0, 0.5)), thick=0.1)
        if variant != 1:
            for _ in range(1 if lod else 2):
                rubble(P, polar(rf - rng.uniform(0.4, 1.6), rng.uniform(a0 * 0.8, a1 * 0.8), LIFT if k > 1 else 0.0), rng.uniform(0.22, 0.45), mat=rng.choice(TIER_MATS))
    return build


# ============================================================================ the Throne: pillars
# s.column(hh, 1.5, ...) at T(x, gy - 0.3, z): radius 1.5, 17 m whole, 7 or 10 broken. The glowing slit on the
# arena side (the piece's back, +Y here) and the Crown crystal over the top stay code-drawn.
COL_R = 1.42
COL_MAT = 'tstonecol'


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


def turned(P, prof, n, mat='tstone', bands=None):
    """a lathe-turned moulding; bands: {index of profile segment: material} for a trim or gold ring"""
    bm = lathe_bm(prof, n)
    lay = bm.faces.layers.int.new('mat')
    names = [mat]
    for f in bm.faces:
        zc = f.calc_center_median().z
        for i, ((r0, za), (r1, zb)) in enumerate(zip(prof, prof[1:])):
            if bands and i in bands and min(za, zb) - 1e-4 <= zc <= max(za, zb) + 1e-4:
                if bands[i] not in names:
                    names.append(bands[i])
                f[lay] = names.index(bands[i])
    return P.add_bm(bm, None, names)


def drum(P, r0, r1, z0, z1, n, chips=0, mat='tstone', cuts_extra=None, rows=2):
    """one drum of a shaft, its rims chamfered (the joint lines), chipped at the rims"""
    rng = P.rng
    bm = bmesh.new()
    rings = []
    for k in range(rows):
        z = z0 + (z1 - z0) * k / (rows - 1)
        r = r0 + (r1 - r0) * k / (rows - 1)
        rings.append([bm.verts.new((r * math.cos(2 * PI * i / n), r * math.sin(2 * PI * i / n), z)) for i in range(n)])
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
        r = bmesh.ops.bevel(bm, geom=rims, offset=0.05, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
        for f in r['faces']:
            f.material_index = BEV
    cuts = []
    for _ in range(chips if not P.lod else 0):
        a = rng.uniform(0, 2 * PI)
        z = z1 if rng.random() < 0.5 else z0
        rr = r1 if z == z1 else r0
        cuts.append((chunk(rng, rng.uniform(0.14, 0.3), (rr * math.cos(a), rr * math.sin(a), z), (1.6, 1.6, 0.9)), CHIP))
    if cuts_extra:
        cuts += cuts_extra
    bm = carve(bm, cuts)
    return add_carved(P, bm, mat)


def ribbon(P, pts, nrm, w, t, mat='trim', thin=True):
    """a raised carved ribbon through points on a surface (nrm: the surface's normal at each): its face pale
    and lit at the arrises, its two sides dark (an inked undercut); it thins into its ends"""
    c = min(w, t) * 0.3
    sec = [(w / 2 - c, t), (w / 2, t - c), (w / 2, -0.02), (-w / 2, -0.02), (-w / 2, t - c), (-w / 2 + c, t)]
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        tg = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        nn = nrm[i]
        nn = (nn - tg * nn.dot(tg)).normalized()
        bn = tg.cross(nn)
        k = min(1.0, 0.3 + i / 4, 0.3 + (len(pts) - 1 - i) / 4) if thin else 1.0
        rings.append([bm.verts.new(p + bn * x * k + nn * y) for x, y in sec])
    lay = bm.faces.layers.int.new('mat')
    bevs = []
    for A, B in zip(rings, rings[1:]):
        for s in range(6):
            if s == 2:
                continue               # the side against the surface
            l = (s + 1) % 6
            f = bm.faces.new((A[s], A[l], B[l], B[s]))
            f[lay] = 1 if s in (1, 3) else 0
            if s in (0, 4):
                bevs.append(f)
    for ring_, rev in ((rings[0], True), (rings[-1], False)):
        bm.faces.new(list(reversed(ring_)) if rev else ring_)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.add_bm(bm, None, [mat, mat + '_dark'], 0.0, bevs)


def tendril(P, r, a, z, size, hand, w, t, mat='trim', up=1):
    """a curl springing from the spiral at angle a, height z: a ribbon winding in on itself on the shaft's skin"""
    n = 6 if P.lod else 14
    pts, nrm = [], []
    for i in range(n + 1):
        u = i / n
        th = u * 2.1 * PI
        rad = size * (1.0 - 0.78 * u)
        # unrolled: s along the skin, h up it; the curl's centre sits `size` off the start
        s_ = hand * (size - rad * math.cos(th))
        h_ = up * rad * math.sin(th) * 0.9 + up * size * 0.25 * u
        aa = a + s_ / r
        pts.append(Vector((r * math.cos(aa), r * math.sin(aa), z + h_)))
        nrm.append(Vector((math.cos(aa), math.sin(aa), 0)))
    ribbon(P, pts, nrm, w, t, mat)


def spiral(P, r, z0, z1, turns, w, t, phase, mat='trim', curls=True, curl=None):
    """the carved spiral: a raised ribbon wound up the shaft, curls springing from it and rolling up at each end"""
    n = max(6, int((9 if P.lod else 15) * turns))
    pts, nrm = [], []
    for i in range(n + 1):
        u = i / n
        a = phase + 2 * PI * turns * u
        pts.append(Vector((r * math.cos(a), r * math.sin(a), z0 + (z1 - z0) * u)))
        nrm.append(Vector((math.cos(a), math.sin(a), 0)))
    ribbon(P, pts, nrm, w, t, mat)
    if curls:
        k = max(2, round(turns * 2))
        for j in range(k + 1):
            u = j / k
            a = phase + 2 * PI * turns * u
            z = z0 + (z1 - z0) * u
            size = curl if curl else w * (1.5 if j in (0, k) else 1.15)
            tendril(P, r, a, z, size, 1 if j % 2 else -1, w * (0.8 if curl else 0.62), t * 0.85, mat, up=-1 if j == 0 else 1)


def column_base(P, mat='tstone'):
    """a chipped square plinth, a round step, two torus mouldings and a cove up to the shaft"""
    r = COL_R
    n = 14 if P.lod else 28
    block(P, r * 3.0, r * 3.0, 0.5, at=(0, 0, -0.05), mat='tier', chamfer_w=0.08, chips=5, chip=0.22, cracks=1,
          chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
    prof = [(0, 0.2), (r * 1.38, 0.2), (r * 1.38, 0.5), (r * 1.3, 0.56), (r * 1.33, 0.64), (r * 1.36, 0.76), (r * 1.3, 0.88), (r * 1.2, 0.93),
            (r * 1.16, 1.0), (r * 1.2, 1.08), (r * 1.17, 1.2), (r * 1.06, 1.27), (r * 1.02, 1.42), (r * 1.0, 1.5), (0, 1.5)]
    if P.lod:
        prof = [prof[i] for i in (0, 1, 2, 5, 7, 9, 11, 13, 14)]
        turned(P, prof, n, mat, bands={3: 'trim', 5: 'gold'})
    else:
        turned(P, prof, n, mat, bands={4: 'trim', 5: 'trim', 9: 'gold', 10: 'gold'})


def column_capital(P, z, mat='tstone'):
    """a gold necking ring, a bell flaring out under a band of bosses, a round chipped abacus and the cup the
    Crown crystal stands in"""
    r = COL_R
    n = 14 if P.lod else 28
    prof = [(0, z - 0.02), (r * 0.99, z - 0.02), (r * 1.05, z + 0.05), (r * 1.05, z + 0.17), (r * 0.99, z + 0.24), (r * 1.02, z + 0.5),
            (r * 1.14, z + 0.78), (r * 1.3, z + 0.95), (r * 1.34, z + 1.0), (r * 1.34, z + 1.3), (r * 1.28, z + 1.36), (0, z + 1.36)]
    if P.lod:
        prof = [prof[i] for i in (0, 1, 2, 3, 4, 6, 8, 9, 11)]
        turned(P, prof, n, mat, bands={2: 'gold', 6: 'trim'})
    else:
        turned(P, prof, n, mat, bands={2: 'gold', 8: 'trim'})
        # bosses round the band
        for i in range(14):
            a = 2 * PI * (i + 0.5) / 14
            P.ico(0.11, at=(r * 1.35 * math.cos(a), r * 1.35 * math.sin(a), z + 1.15), sub=1, mat='gold', scale=(1, 1, 1.25))
    # the abacus: a thick round slab, chipped
    rng = P.rng
    bm = lathe_bm([(0, z + 1.36), (r * 1.52, z + 1.36), (r * 1.56, z + 1.42), (r * 1.56, z + 1.7), (r * 1.5, z + 1.76), (0, z + 1.76)], n)
    for f in bm.faces:
        f.material_index = FLAT
    cuts = []
    for _ in range(0 if P.lod else 4):
        a = rng.uniform(0, 2 * PI)
        cuts.append((chunk(rng, rng.uniform(0.2, 0.36), (r * 1.56 * math.cos(a), r * 1.56 * math.sin(a), z + (1.76 if rng.random() < 0.6 else 1.4)), (1.5, 1.5, 1.0)), CHIP))
    bm = carve(bm, cuts)
    add_carved(P, bm, 'tier')
    # the cup
    # (gap list r3: the Crown crystal is seated, not floating: the code draws it 3.9 m over the capital's
    # base, its foot at about z + 2.95; the cup stands up to meet it and four claws close round it)
    P.lathe([(0, z + 1.74), (0.55, z + 1.74), (0.4, z + 1.95), (0.36, z + 2.3), (0.46, z + 2.45), (0.8, z + 2.75), (0.84, z + 2.85), (0.66, z + 2.8), (0, z + 2.66)],
            n=10 if P.lod else 16, mat=mat)
    P.torus(0.82, 0.06, at=(0, 0, z + 2.83), mat='gold', n=10 if P.lod else 16, tube=4)
    P.torus(0.42, 0.05, at=(0, 0, z + 2.3), mat='gold', n=8 if P.lod else 12, tube=4)
    for k in range(4):
        a = PI / 2 * k + PI / 4
        P.tube([(math.cos(a) * 0.8, math.sin(a) * 0.8, z + 2.8), (math.cos(a) * 0.74, math.sin(a) * 0.74, z + 3.15), (math.cos(a) * 0.5, math.sin(a) * 0.5, z + 3.5)],
               0.07, mat='gold', twist=False, n=4 if P.lod else 6)


def niche(P, z0=2.3, z1=5.1):
    """the frame round the pillar's glowing slit (code-drawn at 1.5 m on the arena side, here +Y)"""
    w = 0.5
    for sx in (-1, 1):
        P.box(0.12, 0.2, z1 - z0 + 0.3, at=(sx * (w / 2 + 0.1), COL_R + 0.02, (z0 + z1) / 2), mat='trim', bevel=0.03)
    for z in (z0 - 0.12, z1 + 0.12):
        P.box(w + 0.5, 0.24, 0.16, at=(0, COL_R + 0.02, z), mat='gold', bevel=0.03)
    P.box(w + 0.16, 0.12, z1 - z0, at=(0, COL_R - 0.03, (z0 + z1) / 2), mat='tstone_dark', bevel=0)


def shaft(P, h_top, broken=False, mat='tstone'):
    """the shaft from 1.5 to h_top in drums about 2.6 m tall with a faint entasis, the carved spiral wound
    up it; a broken shaft's last drum ends in a sheared, bitten top"""
    rng = P.rng
    r = COL_R
    z0 = 1.5
    nd = max(2, round((h_top - z0) / 2.6))
    n = 14 if P.lod else 28
    ent = lambda z: r * (1.0 - 0.06 * ((z - z0) / 14.0) ** 1.4)
    for i in range(nd):
        a = z0 + (h_top - z0) * i / nd
        b = z0 + (h_top - z0) * (i + 1) / nd
        top = None
        if broken and i == nd - 1:
            tilt = Vector((rng.uniform(-0.5, 0.5), rng.uniform(0.3, 0.6), 1)).normalized()
            c = Vector((0, 0, b - 0.6))
            pts = []
            for k in range(10):
                d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
                p = c + d * 6
                if (p - c).dot(tilt) < 0:
                    p = p - tilt * (p - c).dot(tilt)
                pts.append(p)
            top = [(hull(pts + [c + tilt * 6]), CHIP)]
            for k in range(2 if P.lod else 4):
                a2 = rng.uniform(0, 2 * PI)
                top.append((chunk(rng, rng.uniform(0.4, 0.7), (r * math.cos(a2), r * math.sin(a2), b - 1.0 - rng.random() * 0.7), (1.2, 1.2, 1.6)), CHIP))
        drum(P, ent(a), ent(b), a + 0.012, b - 0.012, n, chips=2, mat=mat if i % 2 == 0 else mat + '_alt', cuts_extra=top)
    top_z = h_top - (1.6 if broken else 0.5)
    # (gap list r3: the painting's carving is one slow turn of a thin pale line with scrolls curling off it,
    # not a band wound round and round like a rope)
    turns = (top_z - 2.2) / 9.5
    if turns > 0.15:
        ph = rng.uniform(0, 2 * PI)
        for k in range(2):   # two strands, a half turn apart
            spiral(P, r * 0.985, 2.6, top_z - 0.5, turns, 0.28, 0.14, ph + k * PI, curl=0.6)
    return nd


def column(P):
    """a whole pillar under a Crown Stone: 17 m from its foot (the game sets it 0.3 m into the floor)"""
    P.ao_dist = 1.2
    P.grime = (1.2, 0.2)
    P.atlas = True
    column_base(P, COL_MAT)
    shaft(P, 15.0, mat=COL_MAT)
    niche(P)
    column_capital(P, 15.0, COL_MAT)
    for _ in range(2 if P.lod else 4):
        a = P.rng.uniform(0, 2 * PI)
        moss_pad(P, (COL_R * 1.7 * math.cos(a), COL_R * 1.7 * math.sin(a), 0.21), P.rng.uniform(0.3, 0.6))


def column_broken(h):
    def build(P):
        P.ao_dist = 1.2
        P.grime = (1.2, 0.2)
        P.atlas = True
        column_base(P, COL_MAT)
        shaft(P, h, broken=True, mat=COL_MAT)
        niche(P)
        rng = P.rng
        # a drum fallen at its foot, half sunk, and rubble thrown the same way
        a = rng.uniform(0.6, 2.4)
        d = Vector((math.cos(a), -abs(math.sin(a)), 0))       # away from the arena side
        P.push(Matrix.Translation(d * 4.2 + Vector((0, 0, COL_R * 0.72))) @ Matrix.Rotation(a + PI / 2, 4, 'Z') @ Matrix.Rotation(PI / 2 + 0.1, 4, 'Y'))
        drum(P, COL_R * 0.96, COL_R * 0.96, -1.2, 1.2, 14 if P.lod else 28, chips=5)
        P.pop()
        for k in range(3 if P.lod else 6):
            b = a + rng.uniform(-1.3, 1.3)
            dist = rng.uniform(2.6, 5.6)
            rubble(P, (math.cos(b) * dist, -abs(math.sin(b)) * dist, 0.3), rng.uniform(0.3, 0.7), mat='tstone')
        moss_pad(P, (d.x * 4.2, d.y * 4.2, COL_R * 0.72 + COL_R * 0.95), 0.7)
    return build


# ============================================================================ the Throne: dais, seat, braziers
def dais(P):
    """three round steps of fitted wedge stones (the code's discs: radii 8.5, 6.8, 5.1, each 0.3 up), the top
    paved in a ring round a medallion, a gold inlay round each tread"""
    rng = P.rng
    P.ao_dist = 0.8
    P.grime = (0.3, 0.2)
    P.atlas = True
    lod = P.lod
    for i in range(3):
        r = 8.5 - i * 1.7
        z1 = 0.3 * (i + 1) - 0.02
        z0 = z1 - 0.34 if i else -0.1
        n = (10 if lod else 20) - i * (2 if lod else 4)
        off = rng.uniform(0, 1)
        for s in range(n):
            a0 = 2 * PI * (s + off) / n
            a1 = 2 * PI * (s + 1 + off) / n
            # (sector_block's face is toward the axis: a step's face looks out, so build it mirrored through r)
            step_stone(P, r - 1.85, r + rng.uniform(-0.03, 0.03), a0 + 0.004, a1 - 0.004, z0, z1 + rng.uniform(-0.012, 0.012),
                       mat=('tierc', 'tier', 'tierb')[(s + i) % 3], chips=0 if lod else rng.choice((0, 1, 1, 2)))
        # the inlay: a thin gold line set in the tread
        ring(P, r - 0.55, 0.09, z1 + 0.012, 'gold', 24 if lod else 56)
    # the top: an inner ring of stones and the medallion
    r = 8.5 - 2 * 1.7 - 1.85
    n = 5 if lod else 9
    for s in range(n):
        step_stone(P, 1.5, r - 0.03, 2 * PI * s / n + 0.006, 2 * PI * (s + 1) / n - 0.006, 0.5, 0.88 + rng.uniform(-0.01, 0.01), mat=('tier', 'tierc')[s % 2], chips=0)
    P.cyl(1.46, 1.46, 0.4, 12 if lod else 24, at=(0, 0, 0.5), mat='trim', bevel=0.04, ends=False)
    ring(P, 1.05, 0.08, 0.905, 'gold', 16 if lod else 32)
    if not lod:
        for s in range(8):
            a = 2 * PI * s / 8
            P.box(0.5, 0.07, 0.03, at=(math.cos(a) * 0.55, math.sin(a) * 0.55, 0.905), rot=(0, 0, a), mat='gold', bevel=0)


def step_stone(P, r0, r1, a0, a1, z0, z1, mat='tier', chips=1):
    """a wedge stone of a round step whose face looks outward: built as a sector block, its outer face kept"""
    rng = P.rng
    j = lambda: (rng.random() - 0.5) * 0.03
    c = []
    for z in (z0, z1):
        for r, a in ((r0, a0), (r0, a1), (r1 + j(), a1), (r1 + j(), a0)):
            c.append(polar(r, a, z))
    from lib.stone import prism_bm
    bm = prism_bm(c)
    for f in bm.faces:
        f.material_index = FLAT
    chamfer(P, bm, 0.045, 1, lod_keep=True)
    cuts = []
    for _ in range(chips):
        a = a0 + (a1 - a0) * rng.random()
        cuts.append((chunk(rng, rng.uniform(0.07, 0.15), polar(r1, a, z1), (1.3, 1.3, 0.9)), CHIP))
    bm = carve(bm, cuts)
    drop_faces(bm, lambda cen, n: not (n.z < -0.6 and cen.z < z0 + 0.1) and not (math.hypot(cen.x, cen.y) < r0 + 0.1 and n.dot(Vector((cen.x, cen.y, 0)).normalized()) < -0.6))
    add_carved(P, bm, mat)


def ring(P, r, w, z, mat, n):
    """a flat inlaid ring, w wide, a hair proud of z"""
    bm = bmesh.new()
    A = [bm.verts.new((math.cos(2 * PI * i / n) * (r - w / 2), math.sin(2 * PI * i / n) * (r - w / 2), z)) for i in range(n)]
    B = [bm.verts.new((math.cos(2 * PI * i / n) * (r + w / 2), math.sin(2 * PI * i / n) * (r + w / 2), z)) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((A[i], B[i], B[j], A[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    P.add_bm(bm, None, mat)


def seat(P):
    """the Throne: a carved stone seat in the lap of a fan of great crystals (the code's nine flutes: the
    tallest 7.5 m in the middle, leaning out to the sides), smaller shards crowding their roots. The three
    shard sockets over the seat stay code-drawn."""
    rng = P.rng
    P.ao_dist = 0.9
    P.grime = (0.8, 0.2)
    P.atlas = True
    lod = P.lod
    # the plinth and seat (code: a 3.2 x 0.9 x 2.2 block, arms 0.6 x 1.5 x 2.2)
    block(P, 3.5, 2.5, 0.5, at=(0, 0, 0.25), mat='tier', chamfer_w=0.06, chips=3, chip=0.14, chip_faces=('front', 'top', 'left', 'right'), hide=('bottom',))
    block(P, 3.0, 2.1, 0.45, at=(0, 0.05, 0.72), mat='trim', chamfer_w=0.06, chips=2, chip=0.1, chip_faces=('front', 'top', 'left', 'right'), hide=('bottom',))
    P.box(3.02, 0.06, 0.1, at=(0, -1.01, 0.8), mat='gold', bevel=0.015)
    for sx in (-1, 1):
        block(P, 0.62, 2.0, 1.0, at=(sx * 1.6, 0.1, 1.42), mat='tstone', chamfer_w=0.07, chips=2, chip=0.12, chip_faces=('front', 'top', 'left', 'right'), hide=('bottom',))
        P.cyl(0.36, 0.36, 0.66, 8 if lod else 14, m=M((sx * 1.6, -0.86, 1.95), (0, PI / 2, 0)) @ M((0, 0, -0.33)), mat='trim', bevel=0.04, ends=False)
        P.ico(0.2, at=(sx * 1.6, -0.86, 1.95), sub=1, mat='gold', scale=(1.75, 1, 1))
    # the back: a low stone back under the crystals
    block(P, 2.7, 0.5, 1.5, at=(0, 0.85, 1.7), mat='trim', chamfer_w=0.06, chips=2, chip=0.1, chip_faces=('front', 'top', 'left', 'right'), hide=('bottom', 'back'))
    # the fan: nine crystals, hexagonal, each leaning out and a little back
    # (gap list r3: the painting's throne is a fan of separate blades, each its own tone, dark between them)
    for i in range(-4, 5):
        hh = 7.5 - abs(i) * 0.75
        x = i * 0.66
        y = 1.05 + abs(i) * 0.07
        lean = i * 0.062
        base = Vector((x, y, 0.5))
        tip = base + Vector((math.sin(lean) * hh, 0.07 * hh, math.cos(lean) * hh))
        tip = tip + Vector((rng.uniform(-0.15, 0.15), 0, rng.uniform(-0.5, 0.35)))
        crystal(P, base + Vector((0, (i % 2) * 0.3, 0)), tip, 0.4 - abs(i) * 0.015 + rng.uniform(-0.04, 0.04), sides=5, mat='shardv' if i % 2 else 'shard',
                point=0.24 + 0.03 * abs(i) + rng.uniform(0, 0.06))
    # a second, lower rank in front and behind, and shards at the roots
    for i in (-3, -2, 2, 3):
        hh = 3.4 - abs(i) * 0.3 + rng.uniform(-0.3, 0.3)
        base = Vector((i * 0.78 + rng.uniform(-0.1, 0.1), 1.5, 0.2))
        lean = i * 0.1
        crystal(P, base, base + Vector((math.sin(lean) * hh, 0.2 * hh, math.cos(lean) * hh)), 0.3, sides=6, mat='shardv', point=0.22)
    for i in range(6 if lod else 12):
        a = rng.uniform(-0.2, PI + 0.2)
        rr = rng.uniform(2.3, 3.0)
        base = Vector((math.cos(a) * rr * 1.05, 0.4 + math.sin(a) * rr * 0.55, 0.0))
        hh = rng.uniform(0.6, 1.5)
        out = Vector((math.cos(a), math.sin(a) * 0.6, 0)) * hh * 0.35
        crystal(P, base, base + out + Vector((0, 0, hh)), rng.uniform(0.12, 0.22), sides=5 if lod else 6, mat='shard', point=0.3)


def brazier(P):
    """a brazier of cold fire (the code's pedestal 1.1 m and bowl; the flame stays code-drawn): a turned stone
    stem on a chipped foot, a wide dish banded in gold, held by three iron claws"""
    P.ao_dist = 0.6
    n = 8 if P.lod else 16
    block(P, 1.25, 1.25, 0.26, at=(0, 0, 0.08), mat='tier', chamfer_w=0.05, chips=3, chip=0.1, chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
    turned(P, [(0, 0.2), (0.5, 0.2), (0.52, 0.3), (0.4, 0.38), (0.3, 0.55), (0.27, 0.8), (0.31, 0.96), (0.4, 1.02), (0.36, 1.1), (0, 1.1)], n, 'tstone', bands={6: 'gold'})
    turned(P, [(0, 1.08), (0.42, 1.08), (0.72, 1.24), (0.9, 1.46), (0.93, 1.52), (0.84, 1.52), (0.66, 1.34), (0, 1.3)], n, 'tierb', bands={3: 'gold', 4: 'gold'})
    if not P.lod:
        for k in range(3):
            a = 2 * PI * k / 3 + 0.4
            P.tube([(math.cos(a) * 0.3, math.sin(a) * 0.3, 0.9), (math.cos(a) * 0.62, math.sin(a) * 0.62, 1.12), (math.cos(a) * 0.9, math.sin(a) * 0.9, 1.42), (math.cos(a) * 0.86, math.sin(a) * 0.86, 1.62)],
                   0.045, mat='iron_deep', twist=False, n=5)


def lamp_post(P):
    """a crystal lamp's post (the code's 1.5 m stone stick; the glowing crystal at 1.85 m stays code-drawn):
    a stepped foot, a faceted stem with a collar, and four iron prongs that cradle the crystal"""
    P.ao_dist = 0.4
    P.grime = (0.25, 0.2)
    n = 6 if P.lod else 8
    block(P, 0.52, 0.52, 0.2, at=(0, 0, 0.08), mat='tierb', chamfer_w=0.035, chips=2, chip=0.06, chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
    turned(P, [(0, 0.16), (0.2, 0.16), (0.21, 0.24), (0.15, 0.32), (0.12, 0.9), (0.16, 1.0), (0.17, 1.08), (0.12, 1.14), (0.11, 1.34), (0.2, 1.46), (0.21, 1.5), (0, 1.5)], n, 'tier', bands={5: 'gold', 9: 'trim'})
    if not P.lod:
        for k in range(4):
            a = PI / 2 * k + PI / 4
            P.tube([(math.cos(a) * 0.15, math.sin(a) * 0.15, 1.46), (math.cos(a) * 0.3, math.sin(a) * 0.3, 1.66), (math.cos(a) * 0.27, math.sin(a) * 0.27, 2.0), (math.cos(a) * 0.12, math.sin(a) * 0.12, 2.2)],
                   0.025, mat='iron_deep', twist=False, n=4)


# ============================================================================ the lantern pavilions
def beam_bm(p0, p1, w, t):
    """a square timber from p0 to p1, w wide and t deep"""
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
    up = side.cross(d)
    bm = hull([p + side * (sx * w / 2) + up * (sz * t / 2) for p in (p0, p1) for sx in (-1, 1) for sz in (-1, 1)])
    for f in bm.faces:
        f.material_index = FLAT
    return bm


def tiled_roof(P, prof, n=8, lod=0, mats=('ptile', 'ptile_alt', 'ptile_dark', 'ptile_ridge')):
    """a many-sided roof of tile courses over an (r, z) profile, eave first: each course's lower edge stands
    proud of the one below it, each tile its own island so the bake tones them apart, a ridge roll down each hip"""
    rng = P.rng
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    pt = lambda r, a, z: Vector((math.cos(a) * r, math.sin(a) * r, z))
    lip = 0.17
    for k in range(n):
        a0, a1 = 2 * PI * k / n, 2 * PI * (k + 1) / n
        for j in range(len(prof) - 1):
            (r0, z0), (r1, z1) = prof[j], prof[j + 1]
            L0, L1 = pt(r0 + 0.05, a0, z0 + lip), pt(r0 + 0.05, a1, z0 + lip)
            U0, U1 = pt(r1, a0, z1), pt(r1, a1, z1)
            B0, B1 = pt(r0, a0, z0), pt(r0, a1, z0)
            m = 1 if lod else max(1, round((L1 - L0).length / 0.62))
            sh = 0.5 if j % 2 else 0.0
            cuts = [0.0] + [min(1.0, max(0.0, (i + sh) / m)) for i in range(1, m + (1 if sh else 0))] + [1.0]
            cuts = sorted(set(cuts))
            for i in range(len(cuts) - 1):
                u0, u1 = cuts[i], cuts[i + 1]
                if u1 - u0 < 0.02:
                    continue
                dz = 0.0 if lod else rng.uniform(-0.012, 0.012)
                q = [L0.lerp(L1, u0), L0.lerp(L1, u1), U0.lerp(U1, u1), U0.lerp(U1, u0)]
                q[0].z += dz
                q[1].z += dz
                f = bm.faces.new([bm.verts.new(v) for v in q])
                r = rng.random()
                f[lay] = 2 if r < 0.12 else (1 if r < 0.5 else 0)
                # the tile's butt: the little face under its lower edge
                f2 = bm.faces.new([bm.verts.new(v) for v in (B0.lerp(B1, u0), B0.lerp(B1, u1), q[1], q[0])])
                f2[lay] = 2
    P.add_bm(bm, None, list(mats[:3]), 0.0, [])
    for k in range(n):
        a = 2 * PI * k / n
        pts = [pt(prof[0][0] + 0.42, a, prof[0][1] + 0.3)] + [pt(r + 0.04, a, z + 0.12) for r, z in prof]
        P.tube(pts, 0.15, mat=mats[3], n=4 if lod else 6, twist=False, r_end=0.1)


def pavilion(P):
    """a lantern pavilion (the code's eight-sided floor 4.2 m across its radius, four posts 3.3 m out and 7 m
    tall, a ring beam and a cone roof 4.9 m wide and 3.4 m tall): a plinth of fitted sandstone with a lower
    step and a brass inlay, squared timber posts on stone feet bound in brass, braced to crossed beams, a
    short rail by each post, and a swept roof of tile courses with a ridge roll down each hip. The hanging
    lantern and the glowing finial stay code-drawn."""
    rng = P.rng
    P.ao_dist = 1.3
    P.grime = (0.0, 0.0)      # (the floor is what the warm lamp shows itself on: kept clean)
    P.atlas = True
    lod = P.lod
    # the plinth: a ring of wedge stones round a paved middle, a lower step of the Deep's own stone
    n = 8 if lod else 12
    for s in range(n):
        a0, a1 = 2 * PI * s / n + 0.005, 2 * PI * (s + 1) / n - 0.005
        step_stone(P, 2.85, 4.25 + rng.uniform(-0.03, 0.03), a0, a1, -0.62, -0.05 + rng.uniform(-0.012, 0.012), mat=('sandstone', 'sandstone_alt')[s % 2], chips=0 if lod else rng.choice((0, 1, 2)))
    n = 8 if lod else 15
    off = rng.random()
    for s in range(n):
        a0, a1 = 2 * PI * (s + off) / n + 0.005, 2 * PI * (s + 1 + off) / n - 0.005
        step_stone(P, 4.1, 4.95 + rng.uniform(-0.05, 0.05), a0, a1, -0.8, -0.36 + rng.uniform(-0.02, 0.02), mat=('tier', 'tierb', 'tierc')[s % 3], chips=0 if lod else rng.choice((0, 1, 1)))
    turned(P, [(0, -0.07), (2.9, -0.07), (2.9, -0.4)], 8 if lod else 16, 'sandstone_alt')
    ring(P, 2.35, 0.1, -0.058, 'brass', 16 if lod else 40)
    ring(P, 1.0, 0.07, -0.058, 'brass', 12 if lod else 24)
    # posts
    post = [Vector((math.cos(PI / 4 + k * PI / 2) * 3.3, math.sin(PI / 4 + k * PI / 2) * 3.3, 0)) for k in range(4)]
    for k in range(4):
        a = PI / 4 + k * PI / 2
        p = post[k]
        block(P, 0.98, 0.98, 0.52, at=(p.x, p.y, 0.2), rot=(0, 0, a), mat='sandstone', chamfer_w=0.05, chips=0 if lod else 2, chip=0.09,
              chip_faces=('front', 'top', 'left', 'right', 'back'), hide=('bottom',))
        P.box(0.5, 0.5, 6.95, at=(p.x, p.y, 0.45), rot=(0, 0, a), mat='timber', bevel=0.05, base=True, ends='')
        P.box(0.84, 0.84, 0.3, at=(p.x, p.y, 7.08), rot=(0, 0, a), mat='timber_alt', bevel=0.04, base=True, ends='')
        P.push(M((p.x, p.y, 0), (0, 0, a + PI / 4)))
        for z in (1.5, 5.8):
            turned(P, [(0.3, z - 0.2), (0.4, z - 0.15), (0.43, z - 0.05), (0.43, z + 0.05), (0.4, z + 0.15), (0.3, z + 0.2)], 4, 'brass', bands={0: 'brass_dark', 4: 'brass_dark'})
        P.pop()
        for q in (post[(k + 1) % 4], post[(k - 1) % 4]):
            d = (q - p).normalized()
            # a brace up to the beam, and a short rail with its baluster
            bm = beam_bm(p + d * 0.2 + Vector((0, 0, 6.05)), p + d * 1.45 + Vector((0, 0, 7.4)), 0.2, 0.24)
            add_carved(P, bm, 'timber_alt')
            if not lod:
                add_carved(P, beam_bm(p + d * 0.2 + Vector((0, 0, 1.02)), p + d * 1.4 + Vector((0, 0, 1.02)), 0.16, 0.14), 'timber')
                add_carved(P, beam_bm(p + d * 0.2 + Vector((0, 0, 0.5)), p + d * 1.3 + Vector((0, 0, 0.5)), 0.1, 0.1), 'timber_alt')
                add_carved(P, beam_bm(p + d * 1.3 + Vector((0, 0, -0.05)), p + d * 1.3 + Vector((0, 0, 1.2)), 0.16, 0.16), 'timber_alt')
    # crossed beams over the posts, and the plate the roof sits on
    for k in range(4):
        p, q = post[k], post[(k + 1) % 4]
        d = (q - p).normalized()
        add_carved(P, beam_bm(p - d * 0.75 + Vector((0, 0, 7.5 + 0.1 * (k % 2))), q + d * 0.75 + Vector((0, 0, 7.5 + 0.1 * (k % 2))), 0.34, 0.36), 'timber')
    turned(P, [(0, 7.74), (4.5, 7.74), (4.72, 7.82), (4.72, 7.96), (0, 7.96)], 8, 'timber_dark')
    # the roof
    prof = [(5.0, 7.86), (4.25, 8.12), (3.5, 8.5), (2.75, 9.02), (2.0, 9.7), (1.25, 10.45), (0.5, 11.15)]
    if lod:
        prof = [prof[i] for i in (0, 2, 4, 6)]
    tiled_roof(P, prof, 8, lod)
    turned(P, [(0, 11.0), (0.62, 11.0), (0.66, 11.12), (0.42, 11.22), (0.3, 11.42), (0.36, 11.52), (0, 11.52)], 8, 'brass', bands={3: 'brass_dark'})



# ============================================================================ the Bonefields: the leviathan
# The skull (code: a 5.2 x 4.2 x 7 m cranium ball at 4.2 m, a snout box reaching 9.7 m forward, a jaw slab, two
# horn cones from the back of the crown, seven teeth a side). Front = the snout (-Y). The glowing eyes stay
# code-drawn at (+-3.5, 4.6 up, 3.5 forward).
def skull(P):
    rng = P.rng = random.Random(4242)
    P.ao_dist = 2.2
    P.grime = (1.6, 0.22)
    P.atlas = True
    lod = P.lod
    # (the target's leviathan is long in the snout and low in the crown: the whole head is drawn out a third)
    P.push(M((0, 0, 0), (0, 0, 0), (0.9, 1.3, 0.92)))
    E = lambda c, r, rot=None: (c, r, rot, 1)
    N = lambda c, r, rot=None: (c, r, rot, -1)
    balls = [
        E((0, 0.6, 4.3), (4.5, 5.4, 3.8)),                                  # the brain case
        E((0, 4.4, 3.5), (3.2, 2.4, 2.7)),                                  # the back of the head
        E((0, -3.2, 5.9), (3.0, 1.6, 1.0)),                                 # the brow, one bar across
        E((0, -5.4, 3.3), (2.9, 3.3, 2.1)),                                 # the root of the snout
        E((0, -8.2, 2.7), (2.2, 2.7, 1.6)),
        E((0, -10.4, 2.3), (1.55, 1.7, 1.15)),                              # the beak of the snout
        E((0, -11.6, 1.7), (0.9, 0.9, 0.9)),                                # its hooked tip
        E((0, 1.0, 7.9), (0.9, 3.4, 0.8)),                                  # a crest along the crown
    ]
    for sx in (-1, 1):
        balls += [
            E((sx * 2.9, -3.6, 5.5), (2.0, 1.7, 1.25), (0, 0, sx * 0.3)),    # the ridge over each eye
            E((sx * 3.9, -3.6, 2.6), (1.5, 2.8, 1.25)),                      # the cheek bone
            E((sx * 4.3, -0.6, 2.5), (1.1, 2.6, 0.9)),                       # the arch behind it
            E((sx * 2.0, -7.4, 1.5), (1.1, 3.9, 0.95)),                      # the tooth-bearing rim of the upper jaw
            E((sx * 3.6, 1.2, 6.0), (1.7, 1.9, 1.6)),                        # the boss the horn stands on
            N((sx * 3.3, -3.6, 4.4), (1.5, 1.9, 1.3), (0, 0, sx * 0.25)),  # the eye socket
            N((sx * 4.9, -0.9, 3.9), (1.1, 2.0, 1.1)),                       # the hollow of the temple
            N((sx * 0.75, -10.6, 3.0), (0.62, 1.2, 0.55), (0.3, 0, sx * 0.2)),   # a nostril, wide: one dark mouth in the snout's face
            N((sx * 1.6, -6.0, 0.2), (1.3, 3.8, 1.3)),                       # the roof of the mouth
        ]
    bm = meta_mesh(balls, res=0.5 if lod else 0.26)
    # stand it on the ground: everything under the floor cut away, the cut left open (nobody sees under it)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0, 0, 0.02), plane_no=(0, 0, 1), clear_outer=False, clear_inner=True)
    # (gap list r3: the painting's skull is cut in broad flat planes, not a smooth cast: collapse hard, then
    # merge the near-flat facets into slabs)
    bm = decimate_bm(bm, ratio=0.06 if lod else 0.09, planar=14)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # the cut's rim: close it so the booleans below have a solid to work on
    es = [e for e in bm.edges if e.is_boundary]
    if es:
        bmesh.ops.holes_fill(bm, edges=es, sides=0)
    for f in bm.faces:
        f.material_index = FLAT
    # cracks: long kinked splits over the crown and down the snout, a bite out of the brow and the cheek
    cuts = []
    if not lod:
        def crack(p, d, steps, depth=0.7, width=0.2):
            p = Vector(p)
            d = Vector(d).normalized()
            for _ in range(steps):
                q = p + d * rng.uniform(1.2, 2.0) + Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.3, 0.3), 0))
                up = Vector((0, 0, 1))
                # the knife comes in along the outward direction from the skull's middle
                n = ((p + q) / 2 - Vector((0, -1.0, 3.4))).normalized()
                cuts.append((wedge(p + n * 0.9, q + n * 0.9, depth + 0.9, width * rng.uniform(0.7, 1.3), n), CRACK))
                p = q
                d = (d + Vector((rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(-0.25, 0.1)))).normalized()
        crack((1.2, -2.6, 6.9), (0.5, 1, 0.1), 4)
        crack((-2.2, 1.0, 7.4), (-0.6, 0.8, -0.3), 3)
        crack((-0.6, -5.6, 5.2), (0.2, -1, -0.25), 3, depth=0.5, width=0.16)
        crack((3.4, 2.6, 6.0), (0.7, 0.5, -0.8), 3, depth=0.5)
        cuts.append((chunk(rng, 1.0, (-4.4, -2.9, 5.6), (1.2, 1.0, 0.9), n=9), CHIP))
        cuts.append((chunk(rng, 0.8, (4.9, -2.2, 2.9), (1.0, 1.4, 0.9), n=9), CHIP))
        cuts.append((chunk(rng, 0.7, (1.7, -11.0, 1.2), (1.0, 1.0, 1.0), n=8), CHIP))
    bm = carve(bm, cuts)
    drop_faces(bm, lambda c, n: not (n.z < -0.7 and c.z < 0.1))
    # the hollows read dark: sockets, nostrils and the temple take the deep tone
    lay = bm.faces.layers.int.new('mat')
    def hollow(c):
        for sx in (-1, 1):
            for cen, rad in (((sx * 3.3, -3.6, 4.4), (1.35, 1.75, 1.15)), ((sx * 0.75, -10.6, 3.0), (0.6, 1.15, 0.55)), ((sx * 1.6, -6.0, 0.2), (1.2, 3.7, 1.2))):
                if sum(((c[i] - cen[i]) / rad[i]) ** 2 for i in range(3)) < 1.0:
                    return True
        return False
    bev = []
    for f in bm.faces:
        k = f.material_index
        c = f.calc_center_median()
        if k == CRACK or hollow(c):
            f[lay] = 2
        elif k == CHIP:
            f[lay] = 3
            bev.append(f)
        else:
            # the crown bleached, the flanks a tone warmer
            f[lay] = 0 if f.normal.z > 0.35 else 1
    from lib.stone import clean
    clean(bm)
    # (a little paint-as-light: the bleached skull reads pale through the falls' haze, as the painting's does)
    P.add_bm(bm, None, ['bone', 'bone_alt', 'bone_dark', 'bone_chip'], 0.32, [f for f in bev if f.is_valid])
    # the sockets' depths, unlit, so the eyes and the nose read as holes under the skull's glow
    for sx in (-1, 1):
        P.ico(1.0, at=(sx * 3.05, -3.2, 4.4), sub=1 if lod else 2, mat='bone_dark', scale=(1.15, 1.4, 1.05), rot=(0, 0, sx * 0.25))
        P.ico(0.5, at=(sx * 0.7, -10.2, 2.95), sub=1, mat='bone_dark', scale=(1.1, 1.6, 0.95))
    # horns: keeled and ringed, both whole, springing out from the bosses and curving up, their tips turning
    # a little in and forward (gap list r3: the painting's pair stand up off the crown like a bull's)
    for sx in (-1, 1):
        pts = [(sx * 3.5, 1.2, 6.4), (sx * 5.4, 1.5, 8.0), (sx * 6.6, 1.3, 10.2), (sx * 6.7, 0.7, 12.4), (sx * 6.0, 0.0, 14.2)]
        rad = [1.3, 1.08, 0.78, 0.42, 0.06]
        taper_tube(P, pts, rad, n=6 if lod else 8, mat='bone', ridge=0.07, flat=0.86,
                   mat_fn=lambda u, k: (1 if int(u * 22) % 3 == 0 else 0))
    # teeth: a row down each side of the upper jaw, the front ones longest, two gaps
    for sx in (-1, 1):
        for i in range(8):
            if (sx, i) in ((1, 3), (-1, 5)):
                continue
            u = i / 7
            x = sx * (2.55 - 1.3 * u ** 1.3)
            y = -4.0 - 6.9 * u
            L = 1.7 + 1.0 * math.sin(u * PI) + (0.7 if i == 6 else 0)
            z = 1.6 - 0.1 * u
            taper_tube(P, [(x, y, z), (x * 1.04, y - 0.12, z - L * 0.55), (x * 1.0, y - 0.3, z - L)], [0.52, 0.36, 0.04], n=5 if lod else 7, mat='bone_chip', flat=0.8)
    # the lower jaw, fallen flat under the snout: two bars meeting at the chin, their hinges up behind the cheeks
    for sx in (-1, 1):
        taper_tube(P, [(sx * 4.4, 0.8, 2.3), (sx * 4.5, -1.2, 0.9), (sx * 3.6, -5.6, 0.42), (sx * 1.9, -10.0, 0.38), (0.0, -12.6, 0.36)], [1.2, 1.15, 0.95, 0.8, 0.7],
                   n=6 if lod else 8, mat='bone_alt', flat=0.7)
        for i in range(5):
            u = (i + 0.5) / 5
            x = sx * (3.3 - 2.6 * u)
            y = -5.8 - 5.8 * u
            taper_tube(P, [(x, y, 0.7), (x, y, 1.9 + 0.3 * (i % 2))], [0.36, 0.04], n=5, mat='bone_chip')
    # moss in the cracks and on the crown, where the falls' spray reaches
    for at, r in (((1.4, -1.6, 7.75), 1.5), ((-2.4, 2.2, 7.3), 1.8), ((0.3, 3.4, 6.7), 1.3), ((-0.4, -6.4, 5.0), 1.1), ((3.9, 3.2, 5.2), 1.2), ((-3.0, -3.0, 6.55), 1.0), ((1.0, -8.6, 4.1), 0.9), ((-4.4, 0.4, 5.0), 1.1)):
        n = (Vector(at) - Vector((0, 0, 3.6))).normalized()
        moss_pad(P, Vector(at) + n * 0.1, r * (0.8 if lod else 1.0), normal=n, thick=0.09)
    P.pop()


def rib(P):
    """one rib (the code's tube from the spine out and down to the ground): from its head at the origin it
    arches 8 m out along +X and comes down 7.9 m to a blunt foot; a flattened blade, keeled on its outer edge,
    knuckled at the head, chipped and cracked. The game scales it to each rib's reach and drop."""
    rng = P.rng
    P.ao_dist = 1.0
    P.grime = (0.9, 0.3)
    P.floor = False
    lod = P.lod
    pts = [(0, 0, 0.0), (1.6, 0, 0.5), (4.2, 0, 0.25), (6.9, 0, -1.3), (8.3, 0, -3.6), (8.45, 0, -6.2), (8.0, 0, -8.5)]
    rad = [0.62, 0.6, 0.56, 0.5, 0.42, 0.33, 0.2]
    taper_tube(P, pts, rad, n=6 if lod else 10, mat='bone', flat=0.62, ridge=0.06, mat_fn=lambda u, k: (1 if k in (4, 5, 6) else 0))
    # the head: a double knuckle where it met the spine
    P.ico(0.74, at=(0.05, 0, 0.05), sub=1 if lod else 2, mat='bone_alt', scale=(1.0, 0.9, 0.9), jitter=0.08)
    P.ico(0.5, at=(0.75, 0.0, 0.62), sub=1, mat='bone', scale=(1.1, 0.8, 0.8), jitter=0.1)


def vertebra(P):
    """one vertebra of the spine (the code's tube, 1 m thick, with a spike every 3 m): a drum-shaped body with a
    hollowed waist, a tall spine blade raked back on top, a wing each side. The spine runs along Y; scaled per bone."""
    rng = P.rng
    P.ao_dist = 0.9
    P.grime = (0.0, 0.0)
    P.floor = False
    lod = P.lod
    n = 8 if lod else 14
    prof = [(0, -0.95), (0.8, -0.95), (0.98, -0.8), (0.9, -0.5), (0.74, 0.0), (0.9, 0.5), (0.98, 0.8), (0.8, 0.95), (0, 0.95)]
    if lod:
        prof = [prof[i] for i in (0, 1, 2, 4, 6, 7, 8)]
    P.lathe(prof, n=n, mat='bone', m=M((0, 0, 0), (PI / 2, 0, 0)))
    # the blade on top, raked toward the tail (+Y), and the wings
    blade = hull([Vector(p) for p in ((-0.2, -0.5, 0.6), (0.2, -0.5, 0.6), (-0.22, 0.6, 0.6), (0.22, 0.6, 0.6), (-0.09, 0.5, 2.3), (0.09, 0.5, 2.3), (-0.06, 1.1, 2.75), (0.06, 1.1, 2.75), (0, 0.0, 1.6))])
    for f in blade.faces:
        f.material_index = FLAT
    chamfer(P, blade, 0.05, 1, lod_keep=False)
    add_carved(P, blade, 'bone_alt')
    for sx in (-1, 1):
        wing = hull([Vector(p) for p in ((sx * 0.6, -0.4, 0.2), (sx * 0.6, 0.45, 0.2), (sx * 0.6, 0.0, -0.25), (sx * 1.9, 0.1, 0.5), (sx * 2.05, 0.5, 0.42), (sx * 1.85, 0.3, 0.2))])
        for f in wing.faces:
            f.material_index = FLAT
        chamfer(P, wing, 0.04, 1, lod_keep=False)
        add_carved(P, wing, 'bone')


def long_bone(P):
    """a limb bone lying on the ground along X, 5 m: a waisted shaft between two knuckled ends, one end split"""
    rng = P.rng
    P.ao_dist = 0.7
    P.grime = (0.3, 0.3)
    lod = P.lod
    taper_tube(P, [(-2.3, 0, 0.5), (-1.2, 0, 0.44), (0, 0.05, 0.4), (1.3, 0, 0.44), (2.3, 0, 0.52)], [0.5, 0.34, 0.28, 0.33, 0.48], n=6 if lod else 9, mat='bone', flat=0.9)
    for x, s in ((-2.45, 1.0), (2.45, 0.9)):
        for dy in (-0.3, 0.3):
            P.ico(0.42 * s, at=(x, dy, 0.5), sub=1, mat='bone_alt', scale=(1.0, 0.9, 0.95), jitter=0.1)
    if not lod:
        moss_pad(P, (0.4, 0.0, 0.69), 0.4, thick=0.06)



SET = {}
for _k in range(1, 5):
    for _v in range(3):
        SET[f'throne-tier-{_k}{"abc"[_v]}'] = tier(_k, _v)
SET.update({
    'throne-column': column,
    'throne-column-broken-a': column_broken(7.0),
    'throne-column-broken-b': column_broken(10.0),
    'throne-dais': dais,
    'throne-seat': seat,
    'deep-brazier': brazier,
    'crystal-lamp': lamp_post,
    'falls-pavilion': pavilion,
    'deep-skull': skull,
    'bone-rib': rib,
    'bone-vertebra': vertebra,
    'bone-long': long_bone,
})

if __name__ == '__main__':
    run('deep', SET)
