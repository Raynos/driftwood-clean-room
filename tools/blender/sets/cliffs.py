"""
The island cliffs (lane K3; bible 5.6 "outcrops: bedded block runs standing out of the wall", 5.7 "big rock from
many weathered blocks", 5.13 "real cliff meshes over 60 degrees"). The painted targets show an island cliff as a
row of big chiselled buttresses: broad flat planes that meet at pale arrises, dark joints between them, a pale
cap, a ledge half way up, turf rolling over the brow, boulders at the foot. These are those pieces, laid by
src/render/cliffRocks.ts over the faces of the land too steep to walk.

  cliff-a..c       a run of four or five buttresses about 8 m wide and 6 m tall, their backs in the hill
  cliff-d..e       a short run, 4.5 m wide
  pillars-a..c     a run of tall narrow columns, 7 m wide (c: 3.6 m) and 10 m tall, for a sheer face (Lighthouse Rock)
  *_far            each of the above as three or four plain hulls, some forty triangles: what the game draws
                   past 80 m (the same seed, so the outline holds when it swaps)
  turf-lip-a..b    a strip of turf that rolls over a brow and hangs in tongues
  shore-boulder-*  the big chiselled boulders at a cliff's foot and in the surf

Everything is baked near white and tinted where it is laid (the island's own stone; the turf's own green).
Blender axes: Z up, the piece's front (game +Z) is -Y; a cliff piece's origin is the middle of its foot.

    bash tools/blender/build.sh cliffs
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from mathutils import Vector  # noqa: E402

from lib.kit import M, PAL  # noqa: E402
from lib.runner import run  # noqa: E402
from lib import bake  # noqa: E402
from lib.stone import CHIP, FLAT, add_carved, chamfer, drop_faces, hull, rock_hull  # noqa: E402

PI = math.pi

PAL.update({
    # cliff stone: the faces a step under the tops and the arrises, the joints deep
    'rockwk': 0xd6d6dc, 'rockwk_alt': 0xc6c6ce, 'rockwk_chip': 0xf8f8fa, 'rockwk_dark': 0x8c8c9a,
    # turf: its top, and the tongues that hang in their own shade
    'turfw': 0xf4f4f4, 'turfw_alt': 0xd4d8cc, 'turfw_dark': 0xa8b09c,
})
if ('rockw', 'rock') not in bake.TILE_OF:
    bake.TILE_OF.insert(0, ('rockw', 'rock'))
for pre in ('rockw', 'turfw'):
    if pre not in bake.TINTED:
        bake.TINTED = tuple(bake.TINTED) + (pre,)


def seeded(P, seed):
    P.rng = random.Random(seed)
    return P.rng


def finish(P, bm, cham, m=None, back=None, pale_top=True, keep_cham=True, foot=0.0):
    """one closed body into the piece: its arrises chamfered (lit), its foot and its back (in the hill) dropped,
    its top the pale stone"""
    for f in bm.faces:
        f.material_index = FLAT
    if cham and not P.lod and keep_cham:
        chamfer(P, bm, cham, 1, min_angle=24, lod_keep=True)
    drop_faces(bm, lambda c, n: not (n.z < -0.8 and c.z < 0.05 - foot) and not (back is not None and n.y > 0.7 and c.y > back))
    if pale_top:
        for f in bm.faces:
            if f.material_index == FLAT and f.normal.z > 0.55:
                f.material_index = CHIP
    return add_carved(P, bm, 'rockwk', m)


def buttress_pts(rng, w, d, h, kink=True, tilt=1.0):
    """a chiselled buttress: a five-sided plan with its nose to the front, battered (the top set back and
    narrower), the top one tilted plane, and maybe a kink part way up one side so a face breaks in two planes"""
    nose = rng.uniform(-0.28, 0.28) * w
    plan = [(-w / 2, d / 2), (w / 2, d / 2),
            (w / 2 * rng.uniform(0.8, 1.0), -d / 2 * rng.uniform(0.0, 0.45)),
            (nose + rng.uniform(0.08, 0.26) * w, -d / 2 * rng.uniform(0.8, 1.0)),
            (nose - rng.uniform(0.08, 0.26) * w, -d / 2 * rng.uniform(0.8, 1.0)),
            (-w / 2 * rng.uniform(0.8, 1.0), -d / 2 * rng.uniform(0.0, 0.45))]
    k = rng.uniform(0.78, 0.93)                      # how far the top closes toward the back
    tx, ty = rng.uniform(-0.22, 0.22) * tilt, rng.uniform(0.05, 0.3) * tilt
    pts = []
    for i, (x, y) in enumerate(plan):
        pts.append(Vector((x, y, -1.4)))
        yt = d / 2 + (y - d / 2) * k
        zt = min(h * 1.08, h * (1 + tx * x / w + ty * (yt / d)))
        pts.append(Vector((x * (0.86 + 0.14 * k), yt, zt)))
        # (the dice are thrown whether or not the kink is kept, so a far piece is the near one's outline)
        on, f, q = rng.random() < 0.55, rng.uniform(0.35, 0.62), rng.uniform(0.2, 0.7)
        if kink and i in (2, 3, 4, 5) and on:
            kk = 1 + (k - 1) * f * q                       # the kink stands out of the straight batter
            pts.append(Vector((x * (0.93 + 0.07 * kk), d / 2 + (y - d / 2) * kk, h * f)))
    return pts


def cliff(seed, run_w=8.0, height=6.0, depth=3.4, columns=False, far=False):
    """a run of buttresses side by side, their widths and heights uneven, some carrying a second block set back
    on top, fallen stones at the foot"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.6
        P.grime = (1.6, 0.22)
        x = -run_w / 2
        first = True
        while x < run_w / 2 - 0.5:
            if columns:
                w = rng.uniform(1.0, 2.0)
            else:
                w = rng.uniform(1.5, 3.3)
            w = min(w, run_w / 2 - x)
            if w < 0.8:
                break
            hh = height * (rng.uniform(0.72, 1.0) if columns else rng.uniform(0.7, 1.0))
            dd = depth * rng.uniform(0.8, 1.1)
            fwd = rng.uniform(0.0, 0.9) if not first else rng.uniform(0.3, 0.9)
            top = (not columns) and rng.random() < 0.4      # a second block, set back: the bed above
            if top:
                hh *= 0.68
            pts = buttress_pts(rng, w * 1.12, dd, hh, kink=not far, tilt=0.5 if columns else 1.0)
            at = (x + w / 2, dd / 2 - 0.9 - fwd, 0.0)
            yaw = rng.uniform(-0.2, 0.2)
            finish(P, hull(pts), 0.0 if far else 0.11 + 0.02 * w, M(at, (0, 0, yaw)), back=dd / 2 - 0.5, foot=1.4)
            if top:
                h2 = height * rng.uniform(0.3, 0.42)
                pts = buttress_pts(rng, w * rng.uniform(0.7, 0.95), dd * 0.7, h2, kink=False)
                finish(P, hull(pts), 0.0 if far else 0.1, M((at[0] + rng.uniform(-0.2, 0.2), at[1] + dd * 0.3, hh * 0.93), (0, 0, rng.uniform(-0.3, 0.3))), back=dd * 0.35 - 0.4, foot=1.4)
            x += w
            first = False
    return build


def turf_lip(seed, length=5.0):
    """turf that rolls over a brow: a row of thin tongues, each lying a metre back on the top (flush with the
    ground there), rounding the edge and hanging to a blunt tip, no two the same length. Front = -Y (out over
    the drop); the origin is on the brow."""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.4
        P.grime = None
        P.floor = False
        x = -length / 2
        while x < length / 2 - 0.2:
            w = rng.uniform(0.6, 1.1) if not P.lod else rng.uniform(1.0, 1.6)
            w = min(w, length / 2 - x)
            hang = rng.uniform(0.3, 0.85)
            out = rng.uniform(0.2, 0.32)
            cx = x + w / 2
            a, b = cx - w * 0.58, cx + w * 0.58
            tip = cx + rng.uniform(-0.2, 0.2) * w
            tw = rng.uniform(0.16, 0.3) * w
            pts = [Vector((a, 1.25, -0.02)), Vector((b, 1.25, -0.02)), Vector((a, 0.05, 0.15)), Vector((b, 0.05, 0.15)),
                   Vector((a + 0.06 * w, -out, 0.03)), Vector((b - 0.06 * w, -out, 0.03)),
                   Vector((tip - tw, -out * 1.05, -hang)), Vector((tip + tw, -out * 1.05, -hang)),
                   Vector((a, 0.12, -0.1)), Vector((b, 0.12, -0.1))]
            bm = hull(pts)
            lay = bm.faces.layers.int.new('mat')
            for f in bm.faces:
                f[lay] = 2 if f.normal.z < -0.25 or f.normal.y > 0.5 else 1 if f.normal.z < 0.5 and f.calc_center_median().z < -hang * 0.45 else 0
            drop_faces(bm, lambda c, n: not (n.z < -0.9 and c.y > 0.3))
            P.add_bm(bm, None, ['turfw', 'turfw_alt', 'turfw_dark'])
            x += w * rng.uniform(0.8, 0.96)
    return build


def shore_boulder(seed, size, lumps=2, cuts=3):
    """a big chiselled boulder: a hull with cleavage planes, its arrises pale, smaller lumps leaning on it"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.0
        P.grime = (0.6, 0.25)
        pts = rock_hull(rng, size, n=14 if not P.lod else 9, cuts=cuts, top_flat=0.05)
        finish(P, hull(pts), 0.05 * max(size[0], size[1]), pale_top=True)
        for i in range(lumps):
            a = rng.uniform(0, 2 * PI)
            k = rng.uniform(0.42, 0.6)
            sz = (size[0] * k, size[1] * k * rng.uniform(0.8, 1.1), size[2] * k * rng.uniform(0.7, 0.95))
            pts = rock_hull(rng, sz, n=9 if not P.lod else 7, cuts=2)
            at = (math.cos(a) * size[0] * 0.42, math.sin(a) * size[1] * 0.42, -0.05)
            finish(P, hull(pts), 0.05 * max(sz[0], sz[1]), M(at, (0, 0, rng.uniform(0, PI))), pale_top=True)
    return build


SET = {}
for nm, seed in (('cliff-a', 101), ('cliff-b', 102), ('cliff-c', 103)):
    SET[nm] = cliff(seed)
    SET[nm + '_far'] = cliff(seed, far=True)
for nm, seed in (('cliff-d', 104), ('cliff-e', 105)):      # short runs, for a short face and the gaps between the long ones
    SET[nm] = cliff(seed, run_w=4.5)
    SET[nm + '_far'] = cliff(seed, run_w=4.5, far=True)
for nm, seed, rw in (('pillars-a', 111, 7.0), ('pillars-b', 112, 7.0), ('pillars-c', 113, 3.6)):
    SET[nm] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True)
    SET[nm + '_far'] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, far=True)
SET['turf-lip-a'] = turf_lip(121, 5.0)
SET['turf-lip-b'] = turf_lip(122, 3.2)
SET['shore-boulder-a'] = shore_boulder(131, (3.8, 3.2, 2.5), lumps=2)
SET['shore-boulder-b'] = shore_boulder(132, (2.6, 2.2, 1.8), lumps=1)
SET['shore-boulder-c'] = shore_boulder(133, (4.4, 3.0, 1.6), lumps=1)

if __name__ == '__main__':
    run('cliffs', SET)
