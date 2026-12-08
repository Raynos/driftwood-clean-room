"""
The island cliffs (lane K3; bible 5.6 "outcrops: bedded block runs standing out of the wall", 5.7 "big rock from
many weathered blocks", 5.13 "real cliff meshes over 60 degrees"). The painted targets show an island cliff as a
few big chiselled buttresses: broad flat planes that meet at pale arrises with a hard split of light and shade
between them, a pale cap, a ledge along the bedding half way up, boulders at the foot (the turf that rolls over
the brow is drawn by the game, a rim that follows the land). These are those pieces, laid by
src/render/cliffRocks.ts over the faces of the land too steep to walk.

  cliff-a..c       a run of two big buttresses about 8 m wide and 8 m tall, in two beds, their backs in the hill
  cliff-d..e       a short run, 4.5 m wide
  pillars-a..c     a run of tall narrow columns, 7 m wide (c: 3.6 m) and 10 m tall, for a sheer face (Lighthouse Rock)
  fins-a..c        a mountain's basalt fins: columns of very uneven width and height, half of them closing to a
                   broken tilted point, most jointed with a narrower upper length over a ledge (Emberpeak)
  blades-a..b      a reef's teeth: two or three columns that close to narrow tilted tops, 3.6 m and 5.2 m wide
  slabs-a..c       fracture planes for a scarp of 40 to 50 degrees: two or three broad tilted plates, 6 m by 4.5 m,
                   lying on the slope, under half a metre proud
  *_far            each of the above as three or four plain hulls, some forty triangles: what the game draws
                   past 80 m (the same seed, so the outline holds when it swaps)
  shore-boulder-*  the big chiselled boulders at a cliff's foot and in the surf

Everything is baked near white and tinted where it is laid (the island's own stone).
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
})
if ('rockw', 'rock') not in bake.TILE_OF:
    bake.TILE_OF.insert(0, ('rockw', 'rock'))
for pre in ('rockw',):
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


def buttress_pts(rng, w, d, h, kink=True, tilt=1.0, kink_p=0.3, taper=(0.78, 0.93)):
    """a chiselled buttress: a five-sided plan with its nose to the front, battered (the top set back and
    narrower), the top one tilted plane, and maybe a kink part way up one side so a face breaks in two planes"""
    nose = rng.uniform(-0.28, 0.28) * w
    plan = [(-w / 2, d / 2), (w / 2, d / 2),
            (w / 2 * rng.uniform(0.8, 1.0), -d / 2 * rng.uniform(0.0, 0.45)),
            (nose + rng.uniform(0.08, 0.26) * w, -d / 2 * rng.uniform(0.8, 1.0)),
            (nose - rng.uniform(0.08, 0.26) * w, -d / 2 * rng.uniform(0.8, 1.0)),
            (-w / 2 * rng.uniform(0.8, 1.0), -d / 2 * rng.uniform(0.0, 0.45))]
    k = rng.uniform(*taper)                          # how far the top closes toward the back
    tx, ty = rng.uniform(-0.22, 0.22) * tilt, rng.uniform(0.05, 0.3) * tilt
    pts = []
    for i, (x, y) in enumerate(plan):
        pts.append(Vector((x, y, -1.4)))
        yt = d / 2 + (y - d / 2) * k
        zt = min(h * 1.08, h * (1 + tx * x / w + ty * (yt / d)))
        pts.append(Vector((x * (0.86 + 0.14 * k) * (k / 0.78 if k < 0.78 else 1.0), yt, zt)))
        # (the dice are thrown whether or not the kink is kept, so a far piece is the near one's outline)
        on, f, q = rng.random() < kink_p, rng.uniform(0.35, 0.62), rng.uniform(0.2, 0.7)
        if kink and i in (2, 3, 4, 5) and on:
            kk = 1 + (k - 1) * f * q                       # the kink stands out of the straight batter
            pts.append(Vector((x * (0.93 + 0.07 * kk), d / 2 + (y - d / 2) * kk, h * f)))
    return pts


def cliff(seed, run_w=8.0, height=8.0, depth=3.4, columns=False, far=False, blade=False, fin=False):
    """a run of big buttresses side by side: two broad ones to a long run, each a few large planes, most of
    them in two beds with the upper set back, so a lit ledge runs along the face at one height (the run's
    bedding line). Columns (a sheer face): narrow and wide ones of very uneven height, each leaning its own
    way, some jointed across with the upper length shifted. Blades (a reef's teeth): columns that close to a
    narrow, steeply tilted top, each one whole, with only a low wall behind them"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 1.6
        P.grime = (1.6, 0.22)
        x = -run_w / 2
        first = True
        bed = height * rng.uniform(0.5, 0.62)               # the run's bedding line
        while x < run_w / 2 - 0.5:
            w = rng.choice((rng.uniform(0.9, 1.4), rng.uniform(1.6, 2.4), rng.uniform(2.6, 3.8))) if fin else rng.choice((rng.uniform(1.1, 1.7), rng.uniform(1.8, 2.6), rng.uniform(2.6, 3.4))) if columns else rng.uniform(3.3, 4.7)
            w = min(w, run_w / 2 - x)
            if run_w / 2 - (x + w) < (0.9 if columns else 2.0):
                w = run_w / 2 - x                           # (no sliver left at the run's end)
            hh = height * (rng.choice((rng.uniform(0.36, 0.58), rng.uniform(0.6, 0.82), rng.uniform(0.86, 1.0))) if fin else rng.choice((rng.uniform(0.46, 0.66), rng.uniform(0.7, 0.86), rng.uniform(0.88, 1.0))) if columns else rng.uniform(0.8, 1.0))
            dd = depth * rng.uniform(0.8, 1.1)
            fwd = rng.uniform(0.0, 0.9) if not first else rng.uniform(0.3, 0.9)
            split = (not blade) and rng.random() < (0.6 if fin else 0.4 if columns else 0.75)   # two beds: a joint across a column
            broken = fin and rng.random() < 0.55                # a fin whose top closes to a broken, tilted point
            low = (hh * rng.uniform(0.38, 0.66)) if columns else min(hh - 1.6, bed * rng.uniform(0.95, 1.06))
            lean = (rng.uniform(-0.05, 0.12), rng.uniform(-0.14, 0.14)) if blade else (rng.uniform(-0.05, 0.11), rng.uniform(-0.12, 0.12)) if fin else (rng.uniform(-0.035, 0.09), rng.uniform(-0.085, 0.085)) if columns else (0.0, 0.0)
            if blade:
                pts = buttress_pts(rng, w * 1.1, dd, hh, kink=not far, tilt=2.2, kink_p=0.3, taper=(0.3, 0.5))
            elif fin and broken and not split:
                pts = buttress_pts(rng, w * 1.06, dd, hh, kink=not far, tilt=1.6, kink_p=0.3, taper=(0.42, 0.7))
            else:
                pts = buttress_pts(rng, w * (1.06 if columns else 1.04), dd, low if split else hh, kink=not far, tilt=0.5 if columns else 1.0, kink_p=0.3 if columns else 0.25)
            at = (x + w / 2, dd / 2 - 0.9 - fwd, 0.0)
            yaw = rng.uniform(-0.2, 0.2) if columns else rng.uniform(-0.14, 0.14)
            finish(P, hull(pts), 0.0 if far else 0.11 + 0.02 * w, M(at, (lean[0], lean[1], yaw)), back=dd / 2 - 0.5, foot=1.4)
            if split:
                setb = rng.uniform(0.5, 1.0) if fin else rng.uniform(0.25, 0.5) if columns else rng.uniform(0.5, 0.9)
                if fin:
                    # (a fin's upper length is narrower, so a ledge shows on the bed under it)
                    pts = buttress_pts(rng, w * rng.uniform(0.55, 0.9), dd * 0.8, hh - low + 1.0, kink=False, tilt=1.6 if broken else 0.7, taper=(0.42, 0.7) if broken else (0.78, 0.93))
                else:
                    pts = buttress_pts(rng, w * rng.uniform(0.84, 0.98), dd * 0.8, hh - low + 1.0, kink=False, tilt=0.5 if columns else 1.0)
                # (its foot, 1.4 under its origin, is inside the bed below)
                finish(P, hull(pts), 0.0 if far else 0.1 + 0.02 * w, M((at[0] + rng.uniform(-0.25, 0.25), at[1] + setb + dd * 0.1, low - 1.0), (lean[0] * 1.3, -lean[1] * 0.6, yaw + rng.uniform(-0.22, 0.22))), back=dd * 0.4 - 0.5, foot=1.4)
            x += w
            first = False
        # the wall the buttresses stand out of: one broad folded plane behind them, so the joints between
        # them are rock in shade and the run reads as one face
        ww, fold, top = run_w / 2 + 0.5, rng.uniform(-0.25, 0.25) * run_w, height * (rng.uniform(0.3, 0.42) if blade else rng.uniform(0.5, 0.72) if fin else rng.uniform(0.84, 0.94))
        plan = [(-ww, 1.5), (ww, 1.5), (ww, rng.uniform(-0.2, 0.1)), (fold, rng.uniform(-0.55, -0.3)), (-ww, rng.uniform(-0.2, 0.1))]
        pts = []
        for (px, py) in plan:
            pts.append(Vector((px, py, -1.4)))
            pts.append(Vector((px * 0.97, py + (0.3 if py < 1 else 0), top * (1 + 0.05 * px / ww))))
        finish(P, hull(pts), 0.0, back=1.2, foot=1.4)
    return build


def slabs(seed, far=False):
    """fracture planes for a scarp a hero can still climb: two or three broad plates lying side by side on the
    slope (the piece's XY plane; -Y is down the slope), each top tilted its own way so each takes the light
    differently, none more than half a metre proud; their undersides are in the land"""
    def build(P):
        rng = seeded(P, seed)
        P.ao_dist = 0.9
        P.grime = None
        P.floor = False
        x = -3.1
        while x < 3.0:
            w = min(rng.uniform(2.3, 3.4), 3.1 - x)
            if 3.1 - (x + w) < 1.3:
                w = 3.1 - x
            dpt = rng.uniform(3.6, 5.0)
            cx, cy = x + w / 2, rng.uniform(-0.5, 0.5)
            n = 6
            plan = []
            for i in range(n):
                a = 2 * PI * (i + rng.uniform(-0.3, 0.3)) / n + 0.5
                plan.append((cx + math.cos(a) * w * 0.62 * rng.uniform(0.85, 1.1), cy + math.sin(a) * dpt * 0.56 * rng.uniform(0.85, 1.1)))
            ta, tm = rng.uniform(0, 2 * PI), rng.uniform(0.06, 0.12)
            pts = []
            for (px, py) in plan:
                top = 0.28 + tm * (math.cos(ta) * (px - cx) + math.sin(ta) * (py - cy))
                pts.append(Vector((px, py, -0.6)))
                pts.append(Vector((cx + (px - cx) * 0.93, cy + (py - cy) * 0.93, max(0.04, min(0.55, top)))))
            bm = hull(pts)
            for f in bm.faces:
                f.material_index = FLAT
            if not P.lod and not far:
                chamfer(P, bm, 0.07, 1, min_angle=24, lod_keep=True)
            drop_faces(bm, lambda c, nn: not (nn.z < -0.8))
            add_carved(P, bm, 'rockwk', None)
            x += w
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
for nm, seed in (('cliff-d', 104), ('cliff-e', 105)):      # short runs (one buttress), for a short face and the gaps between the long ones
    SET[nm] = cliff(seed, run_w=4.5)
    SET[nm + '_far'] = cliff(seed, run_w=4.5, far=True)
for nm, seed, rw in (('pillars-a', 111, 7.0), ('pillars-b', 112, 7.0), ('pillars-c', 113, 3.6)):
    SET[nm] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True)
    SET[nm + '_far'] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, far=True)
for nm, seed, rw in (('fins-a', 121, 7.0), ('fins-b', 122, 7.0), ('fins-c', 123, 3.6)):
    SET[nm] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, fin=True)
    SET[nm + '_far'] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, fin=True, far=True)
for nm, seed, rw in (('blades-a', 151, 3.6), ('blades-b', 152, 5.2)):
    SET[nm] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, blade=True)
    SET[nm + '_far'] = cliff(seed, run_w=rw, height=10.0, depth=3.0, columns=True, blade=True, far=True)
for nm, seed in (('slabs-a', 141), ('slabs-b', 142), ('slabs-c', 143)):
    SET[nm] = slabs(seed)
    SET[nm + '_far'] = slabs(seed, far=True)
SET['shore-boulder-a'] = shore_boulder(131, (3.8, 3.2, 2.5), lumps=2)
SET['shore-boulder-b'] = shore_boulder(132, (2.6, 2.2, 1.8), lumps=1)
SET['shore-boulder-c'] = shore_boulder(133, (4.4, 3.0, 1.6), lumps=1)

if __name__ == '__main__':
    run('cliffs', SET)
