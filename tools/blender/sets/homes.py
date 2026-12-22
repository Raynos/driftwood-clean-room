"""
What stands on the land V3 added (lane homes, docs/v3/handover/homes.md): the stone Hand of the Shoals, Mossback's Old
Fig, the Old Light, the Keel, the Careenage, Stiltwick's nest, Driftwood's arch and the Great Driftwood. Each piece
keeps the walked floors of the code it replaces in src/render/sitesGrown.ts (the code still lays every collider, light
and anchor); its origin is the matrix the code places it with.

Most points here are written in GAME axes through G(x, y, z), as the site code is; sculpted forms go through
lib/sculpt.py, which is in game axes throughout.

    bash tools/blender/build.sh homes
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from lib import boat, sculpt  # noqa: E402
from lib.bake import lin  # noqa: E402
from lib.kit import PAL, M, V, along, barrel, crate, deck_boards  # noqa: E402
from lib.kit import stone_block as kit_block  # noqa: E402
from lib.runner import run  # noqa: E402
from lib.sculpt import Grid, Noise, groove, smax, smin, step  # noqa: E402
from lib.stone import moss_pad, rubble, taper_tube  # noqa: E402
from sets.camp import lantern  # noqa: E402

PI = math.pi

PAL.update({
    # the Hand's stone: old, pale, a little warm (a 'stone' name wears the painted rock)
    'stone_hand': 0xd9d2c2, 'stone_hand_alt': 0xc9c1b0, 'stone_nail': 0xeee8da,
    'tealstone': 0x2f8f8c, 'tealstone_alt': 0x277a7c, 'bronze': 0xc8923c, 'bronze_alt': 0xa97530,
})


def G(x, y, z):
    """a point in game axes"""
    return V(x, -z, y)


def GM(x, y, z, yaw=0.0):
    """the game's T(x, y, z, 0, yaw, 0)"""
    return M((x, -z, y), (0, 0, yaw))


def mix(c, hexc, k):
    return c * (1 - k[:, None]) + lin(hexc)[None, :] * k[:, None]


# ---------------------------------------------------------------- the Shoals: the Hand

# in the palm's frame: its middle, its walked floor at y 0 (sitesGrown.ts shoalsHand: HAND)
ELBOW, WRIST = np.array([8.5, -11.4, 19.0]), np.array([0.8, -1.4, 2.1])
FINGERS = [(-2.75, 4.0, 0.16, 1.45, 3), (-0.95, 5.0, 0.12, 1.55, 3), (0.9, 4.7, 0.15, 1.5, 3), (2.7, 3.6, 0.2, 1.3, 2)]


def finger_path(dx, h, lean):
    """the joints of a finger, as the code's boxes run"""
    p, a = np.array([dx, -0.7, -3.0]), -0.32
    out, ang = [p], []
    for k in range(3):
        L = h * [0.42, 0.33, 0.25][k]
        p = p + np.array([dx * 0.02, math.cos(a) * L, math.sin(a) * L])
        out.append(p)
        ang.append(a)
        a += lean + 0.34
    return out, ang


def arm_axes():
    d = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
    side = np.cross(d, [0, 1, 0]); side /= np.linalg.norm(side)
    return d, side, np.cross(side, d)


PALM_LINES = [
    [(-3.4, 0, -0.9), (-1.6, 0, -1.7), (0.4, 0, -1.6), (1.9, 0, -2.6)],            # heart
    [(-3.3, 0, 0.5), (-1.2, 0, 0.0), (0.9, 0, -0.5), (2.9, 0, -0.9)],              # head
    [(3.0, 0, -0.7), (1.5, 0, 0.1), (0.7, 0, 1.4), (0.6, 0, 3.0)],                 # life
]


def hand_lines(F):
    """distance to everything cut into the stone: palm lines, the joints' creases, the arm's carved bands"""
    d, side, up = arm_axes()
    L = float(np.linalg.norm(WRIST - ELBOW))
    s, u, v = F.frame(ELBOW, (d, side, up))
    palm = np.minimum(np.minimum(F.line(PALM_LINES[0]), F.line(PALM_LINES[1])), F.line(PALM_LINES[2]))
    # two carved bands round the arm, a wave running between them (seen from the plain below)
    around = u + 0.0 * v
    wave = np.abs(s - (L - 6.2) - 0.42 * np.sin(around * 1.9)) * 0.8
    bands = np.minimum(np.minimum(np.abs(s - (L - 5.2)), np.abs(s - (L - 7.2))), wave)
    # treads cut across the ramp for bare feet, every 0.85 m, only in the middle and only on its top
    k = (s / 0.85) % 1.0
    tread = np.minimum(k, 1 - k) * 0.85
    tread = np.where((v > 1.0) & (np.abs(u) < 1.25) & ((s < L - 7.6) | ((s > L - 4.8) & (s < L - 2.0))), tread, 9.0)
    return palm, bands, tread


def hand_field(F, n1, n2):
    d, side, up = arm_axes()
    L = float(np.linalg.norm(WRIST - ELBOW))
    s, u, v = F.frame(ELBOW, (d, side, up))
    # the forearm: broad and flat on top where it is walked, round below, thicker toward the elbow
    k = np.clip(s / L, 0, 1)
    hw = 2.95 - 0.75 * k + 0.25 * np.sin(k * PI)
    r = 1.05
    e0 = np.abs(u) - (hw - r)
    e1 = np.maximum(v - (1.6 - r), -(v + 2.3 - r * 1.5))
    arm = np.sqrt(np.maximum(e0, 0) ** 2 + np.maximum(e1, 0) ** 2) + np.minimum(np.maximum(e0, e1), 0) - r
    arm = smax(arm, np.abs(s - L * 0.5) - L * 0.5 - 0.7, 0.3)
    # the palm and the heel of the hand
    palm = F.box((0, -1.35, 0.1), (3.95, 1.35, 3.6), 0.85)
    heel = smin(F.ball((0.2, -2.3, 1.2), 1.0, (3.5, 1.9, 2.9)), F.ball((2.3, -1.5, 1.5), 1.0, (1.9, 1.4, 2.3)), 0.8)
    h = smin(smin(palm, heel, 0.9), arm, 0.7)
    # the floor is flat where it is walked: nothing of the mass stands over it
    over = F.y - 0.0
    armtop = v - 1.6
    h = np.maximum(h, np.minimum(over, np.where(F.z > 1.5, armtop, 9.0)))
    # fingers
    for (dx, hh, lean, w, joints) in FINGERS:
        pts, ang = finger_path(dx, hh, lean)
        f = None
        for j in range(joints):
            ra = w * 0.5 * (1.06 - 0.1 * j)
            rb = w * 0.5 * (1.0 - 0.1 * j)
            a, b = pts[j], pts[j + 1]
            ax = (b - a) / np.linalg.norm(b - a)
            out = np.array([0, -ax[2], ax[1]])  # the finger's back (away from the palm) is -out
            c = (a + b) / 2
            half = (ra, np.linalg.norm(b - a) / 2 + (0.34 if j < joints - 1 else 0.12), ra * 0.95)
            seg = F.box(c, half, ra * 0.72, ((1, 0, 0), tuple(ax), tuple(out)))
            kn = F.ball(a - out * 0.1, rb * 1.1)
            seg = smin(seg, kn, 0.18)
            f = seg if f is None else smin(f, seg, 0.12)
        if joints == 2:
            # the forefinger is broken off at its last joint: a slanting, splintered face
            a, b = pts[1], pts[2]
            ax = (b - a) / np.linalg.norm(b - a)
            q = (F.x - b[0]) * (ax[0] + 0.35) + (F.y - b[1]) * ax[1] + (F.z - b[2]) * (ax[2] - 0.25)
            f = np.maximum(f, q + 0.2 + 0.14 * n2(F.x, F.y, F.z, 0.35))
        else:
            a, b = pts[2], pts[3]
            ax = (b - a) / np.linalg.norm(b - a)
            out = np.array([0, -ax[2], ax[1]])
            nail = F.box(b - out * (w * 0.38) - ax * 0.24, (w * 0.29, 0.36, 0.14), 0.1, ((1, 0, 0), tuple(ax), tuple(out)))
            cut = F.box(b - out * (w * 0.40) - ax * 0.22, (w * 0.35, 0.44, 0.12), 0.08, ((1, 0, 0), tuple(ax), tuple(out)))
            f = np.minimum(np.maximum(f, -cut), nail)
        h = smin(h, f, 0.45)
    # the thumb
    t0 = np.array([3.5, -0.8, 0.9])
    t1 = t0 + np.array([math.sin(0.75) * 2.6, math.cos(0.75) * 2.6, -0.65])
    t2 = t1 + np.array([math.sin(0.13) * 2.0, math.cos(0.13) * 2.0, -0.5])
    th = smin(F.capsule(t0, t1, 0.95, 0.74), F.capsule(t1, t2, 0.8, 0.6), 0.12)
    ax = (t2 - t1) / np.linalg.norm(t2 - t1)
    o = np.array([ax[1], -ax[0], 0.0]); o /= np.linalg.norm(o)
    e = np.cross(o, ax)
    cut = F.box(t2 + o * 0.52 - ax * 0.12, (0.42, 0.5, 0.14), 0.08, (tuple(e), tuple(ax), tuple(o)))
    nail = F.box(t2 + o * 0.5 - ax * 0.14, (0.36, 0.42, 0.13), 0.08, (tuple(e), tuple(ax), tuple(o)))
    th = np.minimum(np.maximum(th, -cut), nail)
    h = smin(h, th, 0.7)
    return h


def stone_hand(P):
    """a stone hand as big as a house, palm to the sky: the forearm a ramp out of the plain with treads cut in it,
    a teal and bronze bracelet at the wrist, four fingers curled over the far edge (the forefinger snapped off at its
    last joint) and a thumb. The palm's floor is y 0; origin at its middle."""
    P.ao_dist, P.floor, P.grime = 1.6, False, None
    n1, n2 = Noise(11), Noise(12)
    lod = P.lod
    F = Grid((-5.2, -15.2, -5.6), (13.0, 5.6, 21.5), 0.17 if lod else 0.115)
    h = hand_field(F, n1, n2)
    palm, bands, tread = hand_lines(F)
    # weather: broad hollows, small pits; next to nothing on the floors that are walked
    flat = step(-0.5, 0.0, F.y) * step(1.0, -0.2, F.y)
    d, side, up = arm_axes()
    s, u, v = F.frame(ELBOW, (d, side, up))
    walked = np.maximum((np.abs(F.y) < 0.35) & (F.z > -2.6), (np.abs(v - 1.6) < 0.3) & (F.z > 1.5))
    amp = np.where(walked, 0.02, 1.0)
    h = h + amp * (0.09 * n1(F.x, F.y, F.z, 1.4) + 0.05 * n2(F.x, F.y, F.z, 0.5))
    h = groove(h, palm + np.where(np.abs(F.y) < 0.6, 0, 9), 0.3, 0.12)
    h = groove(h, np.where(v > -1.6, bands, 9.0), 0.24, 0.12)
    h = groove(h, tread, 0.2, 0.07)
    sculpt.add(P, F, h, 2300 if lod else 7600, 'stone_hand', keep=lambda c, n: c[1] > -14.6)
    # the bracelet: teal stone in a bronze mount, five bosses on the side you climb past
    L = float(np.linalg.norm(WRIST - ELBOW))
    sb = L - 3.3
    for (ds, wd, grow, mat) in ((0.0, 0.8, 0.16, 'tealstone'), (0.46, 0.16, 0.24, 'bronze'), (-0.46, 0.16, 0.24, 'bronze')):
        ring = []
        n = 14 if lod else 26
        for i in range(n):
            a = 2 * PI * i / n
            # the arm's own section there, a hair proud; flat across the top, where it is stepped over
            cx, cy = math.cos(a), math.sin(a)
            q = 1 / max((abs(cx) ** 4 + abs(cy) ** 4) ** 0.25, 1e-6)
            uu = cx * q * (2.35 + grow)
            vv = cy * q * (1.78 + grow) - 0.12
            vv = min(vv, 1.6 + 0.05 + (0.03 if mat == 'bronze' else 0.0))
            ring.append((uu, vv))
        bm = bmesh.new()
        rows = []
        for (sd, inn) in ((-wd / 2, 0.35), (-wd / 2, 0.03), (-wd / 2 + 0.05, 0.0), (wd / 2 - 0.05, 0.0), (wd / 2, 0.03), (wd / 2, 0.35)):
            row = []
            for (uu, vv) in ring:
                k = 1 - inn / 2.2
                p = ELBOW + d * (sb + ds + sd) + side * uu * k + up * ((vv + 0.12) * k - 0.12)
                row.append(bm.verts.new(G(*p)))
            rows.append(row)
        for A, B in zip(rows, rows[1:]):
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((A[i], A[j], B[j], B[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, None, mat)
    for sx in (-1, 1):
        for i in range(2 if lod else 3):
            vv = 0.85 - i * 1.05
            p = ELBOW + d * sb + side * sx * 2.52 + up * vv
            P.ico(0.24, at=G(*p), sub=1, mat='bronze')
    # what grows on it: moss on the knuckles, barnacles and weed about the tide line
    rng = P.rng

    def grow_moss(p, r):
        moss_pad(P, G(*p), r, mat='moss', thick=0.07)

    def paint(p, nn, col, mat):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        stone = np.char.startswith(mat, 'stone')
        g = Grid.at(p)
        w = n1(x, y, z, 1.7)
        f = n2(x, y, z, 0.6)
        pl, bd, td = hand_lines(g)
        ss, uu, vv = g.frame(ELBOW, arm_axes())
        c = col.copy()
        c = mix(c, 0xf4eedd, np.where(stone, 0.4 * step(0.1, 0.9, nn[:, 1]) * step(-0.6, 0.6, w), 0))          # sun bleached
        c = mix(c, 0x9a9186, np.where(stone, 0.5 * step(0.2, 0.9, f - 0.3 * w), 0))                               # lichen shade
        c = mix(c, 0xc98f58, np.where(stone, 0.34 * step(0.35, 0.8, n2(x + 9, y * 0.35, z, 1.1)) * step(0.5, -0.2, nn[:, 1]), 0))  # rust streaks down it
        cut = np.maximum(np.maximum(np.exp(-(pl / 0.16) ** 2) * (np.abs(y) < 0.4), np.exp(-(bd / 0.13) ** 2) * (vv > -1.6)), 0.55 * np.exp(-(td / 0.1) ** 2))
        c = mix(c, 0x5a6a5c, np.where(stone, 0.8 * cut, 0))
        tide = step(-4.2, -6.0, y + 0.5 * w)                                                                    # world 2.8 down to 1
        c = mix(c, 0x5b7058, np.where(stone, 0.62 * tide, 0))
        c = mix(c, 0x3f5a4e, np.where(stone, 0.4 * step(-5.8, -7.4, y + 0.4 * f), 0))
        m = step(0.35, 0.75, nn[:, 1]) * step(0.05, 0.4, w + 0.4 * f)
        off = np.maximum(step(3.0, 3.7, np.abs(x)), step(-2.3, -2.9, z)) * (y > -1.2) + (y > 0.4) * 1.0           # moss keeps to the edges and the knuckles
        c = mix(c, 0x7fa04a, np.where(stone, 0.85 * m * np.clip(off, 0, 1) * (z < 4), 0))
        return c
    P.paint = paint
    for i in range(10 if lod else 34):
        ss = rng.uniform(4.5, 11.5)
        sx = rng.choice((-1, 1))
        p = ELBOW + d * ss + side * sx * (2.95 - 0.75 * ss / L + 0.12) + up * rng.uniform(-0.6, 0.45)
        P.cyl(rng.uniform(0.09, 0.17), 0.05, rng.uniform(0.07, 0.12), 5 if lod else 6, m=along(G(*p), G(*(p + side * sx))), mat='bone', bevel=0, ends=False)


def hand_fingertip(P):
    """the forefinger's last joint, where it fell: lying on its side in the plain with its nail up, weed on it. +Z is
    the way it points; 4.2 long as the code's block."""
    P.ao_dist, P.floor, P.grime = 0.8, True, (0.6, 0.3)
    n1, n2 = Noise(21), Noise(22)
    F = Grid((-1.3, -1.1, -2.6), (1.3, 1.1, 2.6), 0.12 if P.lod else 0.08)
    f = smin(F.box((0, 0, 0.75), (0.66, 0.62, 1.35), 0.5), F.box((0, -0.05, -1.05), (0.72, 0.66, 0.95), 0.5), 0.1)
    f = np.maximum(f, -(F.z + 0.35 * F.x + 1.75 + 0.2 * n2(F.x, F.y, F.z, 0.4)))
    f = np.minimum(np.maximum(f, -F.box((0, 0.62, 1.45), (0.5, 0.13, 0.62), 0.08)), F.box((0, 0.58, 1.42), (0.43, 0.13, 0.55), 0.08))
    f = groove(f, np.abs(F.z + 0.18) + np.where(F.y > 0.1, 0, 0.4), 0.2, 0.08)
    f = f + 0.05 * n1(F.x, F.y, F.z, 0.7)
    sculpt.add(P, F, f, 420 if P.lod else 1100, 'stone_hand')

    def paint(p, nn, col, mat):
        w = n1(p[:, 0], p[:, 1], p[:, 2], 0.9)
        c = mix(col, 0x5b7058, 0.75 * step(0.35, -0.25, p[:, 1] + 0.25 * w))
        return mix(c, 0x7fa04a, 0.6 * step(0.5, 0.9, nn[:, 1]) * step(0.1, 0.5, w))
    P.paint = paint


def hand_slab(P):
    """the other way up: a slab off some older wall, leaning. Its walked top is y 0, 2.6 wide (x) and 11.9 long (z),
    its foot at +z... the code's box, with a carved wave down its middle, broken corners and moss in its joints."""
    P.ao_dist, P.floor, P.grime = 0.9, False, None
    n1, n2 = Noise(31), Noise(32)
    lod = P.lod
    F = Grid((-1.8, -1.5, -7.0), (1.8, 0.5, 7.0), 0.13 if lod else 0.085)
    L = 5.95
    b = F.box((0, -0.38, 0), (1.42, 0.4, L), 0.1)
    # the edges are bitten, the ends broken off slanting
    b = np.maximum(b, np.abs(F.x) - 1.3 - 0.16 * n1(F.x * 0.2, F.y, F.z, 0.9))
    b = np.maximum(b, F.z - L + 0.25 + 0.5 * np.abs(n1(F.x, F.y, F.z + 7, 0.8)) - 0.25 * F.x)
    cracks = np.minimum(F.line([(-1.6, 0, -1.7), (-0.4, 0, -1.2), (0.3, 0, -1.9), (1.6, 0, -1.5)]), F.line([(-1.6, 0, 2.7), (0.1, 0, 3.2), (1.6, 0, 2.6)]))
    b = groove(b, cracks, 0.2, 0.2)
    b = b + np.where(F.y > -0.12, 0.012, 0.06) * n2(F.x, F.y, F.z, 0.45)
    wave = np.abs(np.abs(F.x) - 0.92 - 0.1 * np.sin(F.z * 2.6))
    b = groove(b, np.where(F.y > -0.3, wave, 9), 0.14, 0.07)
    sculpt.add(P, F, b, 700 if lod else 2100, 'stone_hand_alt')

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w = n1(x, y, z, 1.3)
        g = Grid.at(p)
        cr = np.minimum(g.line([(-1.6, 0, -1.7), (-0.4, 0, -1.2), (0.3, 0, -1.9), (1.6, 0, -1.5)]), g.line([(-1.6, 0, 2.7), (0.1, 0, 3.2), (1.6, 0, 2.6)]))
        wv = np.abs(np.abs(x) - 0.92 - 0.1 * np.sin(z * 2.6))
        c = mix(col, 0xf0e9d8, 0.35 * step(0.3, 0.9, nn[:, 1]) * step(-0.5, 0.5, w))
        c = mix(c, 0x55665a, np.where(y > -0.3, np.maximum(0.85 * np.exp(-(cr / 0.13) ** 2), 0.6 * np.exp(-(wv / 0.1) ** 2)), 0.0))
        c = mix(c, 0x7fa04a, 0.8 * step(0.95, 1.3, np.abs(x) + 0.25 * w) * step(-0.3, 0.0, y))
        return c
    P.paint = paint


def hand_shard(P):
    """a standing shard of the same wall, with half a carved eye on it: 1.6 wide, 3.4 tall, its foot in the ground"""
    P.ao_dist, P.grime = 0.8, (0.8, 0.35)
    n1, n2 = Noise(41), Noise(42)
    F = Grid((-1.2, -0.3, -1.0), (1.2, 3.6, 1.0), 0.11 if P.lod else 0.07)
    b = F.box((0, 1.4, 0), (0.82, 1.7, 0.62), 0.12)
    b = np.maximum(b, (F.y - 2.7 - 0.7 * F.x + 0.3 * n1(F.x, F.y, F.z, 0.5)) * 0.8)
    ring = np.abs(np.sqrt((F.x - 0.45) ** 2 + (F.y - 1.75) ** 2) - 0.52)
    dot = np.sqrt((F.x - 0.45) ** 2 + (F.y - 1.75) ** 2)
    front = np.where(F.z > 0.35, 0, 9)
    b = groove(b, ring + front, 0.16, 0.09)
    b = groove(b, np.maximum(dot - 0.12, 0) + front, 0.16, 0.09)
    b = groove(b, np.abs(F.y - 0.75 - 0.1 * np.sin(F.x * 7)) + front, 0.13, 0.07)
    b = b + 0.045 * n2(F.x, F.y, F.z, 0.4)
    sculpt.add(P, F, b, 380 if P.lod else 1100, 'stone_hand_alt')

    def paint(p, nn, col, mat):
        x, y, z = p.T
        r = np.sqrt((x - 0.45) ** 2 + (y - 1.75) ** 2)
        k = np.where(z > 0.3, np.maximum(np.exp(-((r - 0.52) / 0.11) ** 2), np.maximum(np.exp(-(r / 0.16) ** 2), np.exp(-((y - 0.75 - 0.1 * np.sin(x * 7)) / 0.1) ** 2))), 0)
        c = mix(col, 0x2f8f8c, 0.6 * k)
        return mix(c, 0x7fa04a, 0.8 * step(0.5, 0.9, nn[:, 1]))
    P.paint = paint


def stone_bowl(P):
    """a broken stone bowl 5.4 m across, half sunk: a rim of worn blocks with a carved wave, two gone"""
    P.ao_dist, P.floor, P.grime = 0.8, True, (0.7, 0.4)
    n1, n2 = Noise(51), Noise(52)
    F = Grid((-3.3, -0.6, -3.3), (3.3, 1.7, 3.3), 0.15 if P.lod else 0.1)
    r = np.sqrt(F.x ** 2 + F.z ** 2)
    a = np.arctan2(F.x, F.z)
    lean = 0.28 * F.y
    b = np.maximum(np.abs(r - 2.55 - lean) - 0.24, np.abs(F.y - 0.2) - 0.85)
    top = 0.85 + 0.25 * np.sin(a * 2 + 1) + 0.18 * n1(F.x, F.y * 0, F.z, 0.8)
    b = smax(b, F.y - top, 0.12)
    gone = np.minimum(np.abs(a - 2.4), np.abs(a + 1.6)) * 2.5
    b = np.maximum(b, 0.62 + 0.15 * n2(F.x, F.y, F.z, 0.4) - gone)
    joints = np.abs(((a / 0.52 + 0.5) % 1.0) - 0.5) * 0.52 * 2.5
    b = groove(b, joints, 0.14, 0.08)
    b = groove(b, np.abs(F.y - 0.5 - 0.08 * np.sin(a * 16)) + np.where(r > 2.6, 0, 9), 0.12, 0.06)
    b = b + 0.04 * n2(F.x, F.y, F.z, 0.5)
    sculpt.add(P, F, b, 700 if P.lod else 2000, 'stone_hand')

    def paint(p, nn, col, mat):
        w = n1(p[:, 0], p[:, 1], p[:, 2], 1.0)
        c = mix(col, 0x5b7058, 0.7 * step(0.5, -0.2, p[:, 1] + 0.3 * w))
        return mix(c, 0x7fa04a, 0.7 * step(0.5, 0.9, nn[:, 1]) * step(-0.1, 0.4, w))
    P.paint = paint


def votives(P):
    """what sailors leave in the palm, along the foot of the fingers: candles in jars, shells, a paper boat, a row of
    coins, a carved gull. In the palm's frame (stone-hand)."""
    P.ao_dist, P.grime = 0.4, None
    lod = P.lod
    rng = P.rng
    for i in range(5 if lod else 9):
        x = -2.9 + 5.4 * i / (4 if lod else 8)
        z = -2.05 + 0.22 * math.sin(i * 2.3)
        h = 0.13 + 0.05 * (i % 3)
        P.cyl(0.085, 0.09, h, 7, at=G(x, 0.0, z), mat='glass_jar' if i % 2 else 'glass_jar_alt', bevel=0.01, glow=0.35)
        P.cyl(0.03, 0.004, 0.11, 5, at=G(x, h, z), mat='flame', bevel=0, glow=1.6)
    for i in range(4 if lod else 8):
        P.ico(0.09, at=G(-2.6 + 0.72 * i * (2 if lod else 1), 0.05, -1.72 + 0.12 * (i % 3)), sub=0 if lod else 1, mat=['shell', 'shell_peach', 'shell_w', 'shell_rose'][i % 4], scale=(1.2, 1, 0.6), rot=(0, 0, i))
    for i in range(3 if lod else 6):
        P.cyl(0.055, 0.055, 0.018, 7, at=G(0.5 + 0.13 * i, 0.0, -1.62 + 0.02 * (i % 2)), mat='brass', bevel=0)
    for (x, z, yaw) in ((-1.35, -1.55, 0.5), (1.75, -1.65, -0.4)):
        P.push(GM(x, 0, z, yaw))
        P.sheet(2, 2, lambda u, v: V((u - 0.5) * 0.34, (v - 0.5) * (0.2 - 0.3 * abs(u - 0.5)), 0.04 + 0.16 * abs(v - 0.5) * 2 + 0.05 * abs(u - 0.5)), lambda i, j: 'paper', thick=0.008)
        P.sheet(1, 1, lambda u, v: V((u - 0.5) * 0.2 * (1 - v), 0, 0.06 + 0.24 * v), lambda i, j: 'paper_b', thick=0.008)
        P.pop()


PAL.update({'glass_jar': 0xffcf7a, 'glass_jar_alt': 0xffb25c})


def fallen_stone(P):
    """a dressed block fallen on its corner, half sunk, 1.5 m across, moss on its back"""
    P.ao_dist, P.grime = 0.6, (0.5, 0.4)
    n1, n2 = Noise(131), Noise(132)
    F = Grid((-1.2, -0.6, -1.0), (1.2, 1.3, 1.0), 0.1 if P.lod else 0.065)
    ax = Matrix.Rotation(0.32, 3, 'Z') @ Matrix.Rotation(0.2, 3, 'X')
    b = F.box((0, 0.25, 0), (0.78, 0.5, 0.52), 0.09, tuple(tuple(ax.row[i]) for i in range(3)))
    b = np.maximum(b, 0.62 - F.ball((0.95, 0.95, 0.5), 0.0) + 0.1 * n1(F.x, F.y, F.z, 0.4))
    b = b + 0.035 * n2(F.x, F.y, F.z, 0.35)
    sculpt.add(P, F, b, 160 if P.lod else 520, 'stone_hand', keep=lambda c, n: c[1] > -0.45)

    def paint(p, nn, col, mat):
        w = n1(p[:, 0], p[:, 1], p[:, 2], 0.7)
        c = mix(col, 0xf4eedd, 0.3 * step(0.2, 0.9, nn[:, 1]))
        return mix(c, 0x7fa04a, 0.8 * step(0.45, 0.9, nn[:, 1]) * step(-0.1, 0.35, w))
    P.paint = paint


# ---------------------------------------------------------------- small helpers
def stone_block(P, w, d, h, m=None, **kw):
    """the kit's block, its middle at m"""
    if m is None:
        return kit_block(P, w, d, h, **kw)
    P.push(m)
    kit_block(P, w, d, h, **kw)
    P.pop()



def pip(P, a, b, r, mat='wood_b', n=None, taper=0.9):
    """a stick between two game-axes points"""
    return P.post(G(*a), G(*b), r, mat=mat, n=n or (4 if P.lod else 6), taper=taper, bevel=0, wobble=0.05)


def net(P, fn, nu, nv, w=0.022, mat='rope'):
    """a net: diamonds of flat cord over a surface fn(u, v) -> game point (the site's material draws both sides)"""
    bm = bmesh.new()

    def strip(a, b):
        a, b = G(*a), G(*b)
        t = (b - a).normalized()
        s = t.cross(V(0, 0, 1))
        s = (s.normalized() if s.length > 0.05 else V(1, 0, 0)) * (w / 2)
        q = t.cross(s).normalized() * (w / 2)
        for e in (s, q):
            bm.faces.new([bm.verts.new(p) for p in (a - e, a + e, b + e, b - e)])
    for i in range(nu):
        for j in range(nv):
            if (i + j) % 2 == 0:
                strip(fn(i / nu, j / nv), fn((i + 1) / nu, (j + 1) / nv))
            else:
                strip(fn((i + 1) / nu, j / nv), fn(i / nu, (j + 1) / nv))
    return P.add_bm(bm, None, mat)


def coil(P, at, r=0.3, turns=3, mat='rope'):
    for i in range(turns):
        P.torus(r - 0.045 * (i % 2), 0.035, at=G(at[0], at[1] + 0.035 + i * 0.06, at[2]), mat=mat, n=9 if P.lod else 14, tube=4)


def cask(P, at, h=0.85, r=0.3, mat='wood_b'):
    barrel(P, G(*at), h=h, r=r, mat=mat, staves=8 if P.lod else 12, rot=P.rng.random() * 3)


def cobbles(P, x0, x1, z, y0, rows, h, out, mat='stone', deep=0.4, size=(0.55, 0.95)):
    """rough stones along x on the plane z, facing out (+1: game +z)"""
    for r in range(rows):
        x = x0 - (0.0 if r % 2 else 0.18)
        while x < x1 - 0.12:
            ln = min(P.rng.uniform(*size), x1 - x)
            m = mat if P.rng.random() > 0.35 else mat + '_alt'
            stone_block(P, ln - 0.02, deep, h - 0.02, at=(x + ln / 2, -(z - out * deep * 0.35), y0 + h * (r + 0.5)), mat=m, chamfer=0.05, jitter=0.05)
            x += ln


# ---------------------------------------------------------------- Mossback: the Old Fig

FIG = [(0, -1, 0), (0.3, 8, -0.2), (-0.2, 17, 0.2), (0.5, 25, 0)]
FIG_TURN, FIG_RISE, FIG_R = PI * 3.5, 16.8, 3.5
CROWNS = [(0, 27, 0, 5.4), (5.2, 24.4, 2.4, 4.2), (-5.0, 26.6, -3.6, 4.0), (2.6, 25.2, -5.6, 3.8), (-3.4, 26.4, 5.2, 3.9), (6.0, 26.4, -2.4, 3.4)]

PAL.update({'figbark': 0x8d7458, 'fungus': 0xe0a45e, 'fungus_top': 0xd9803f, 'fungus_rim': 0xffe2b0, 'gillpale': 0xf4dcae, 'glowcap': 0x9affd0, 'blanket': 0xc8584a, 'blanket_b': 0xf0d9a8})


def fig_centre(y):
    ys = [p[1] for p in FIG]
    return np.interp(y, ys, [p[0] for p in FIG]), np.interp(y, ys, [p[2] for p in FIG]), np.interp(y, ys, [2.35, 2.05, 1.62, 1.25])


def old_fig(P):
    """the Old Fig: a strangler's trunk of many stems grown together, buttress roots down to the glade's floor, and the
    limbs that carry its crown and its deck. Origin at its foot (the glade's floor); the stair is fig-stair."""
    P.ao_dist, P.floor, P.grime = 1.5, True, (1.6, 0.25)
    lod = P.lod
    n1, n2 = Noise(61), Noise(62)
    F = Grid((-6.9, -1.6, -6.9), (6.9, 27.6, 6.9), 0.2 if lod else 0.135)
    cx, cz, r0 = fig_centre(F.y)
    ang = np.arctan2(F.x - cx, F.z - cz)
    rad = np.sqrt((F.x - cx) ** 2 + (F.z - cz) ** 2)
    h = (rad - r0 * 0.86) * 0.95
    # the stems: they climb and wind about the trunk, meet and part
    for i in range(11):
        a0, tw = i * 0.571 + 0.2, (0.055 if i % 3 else -0.04)
        pts, rs = [], []
        for y in range(-1, 25, 3):
            fx, fz, fr = fig_centre(float(y))
            a = a0 + tw * y + 0.16 * math.sin(y * 0.5 + i)
            k = fr * (0.92 + 0.05 * math.sin(i * 2.1 + y * 0.6))
            pts.append((fx + math.sin(a) * k, y, fz + math.cos(a) * k))
            rs.append((0.44 - 0.008 * y) * (0.8 + 0.4 * ((i * 7) % 5) / 5))
        h = smin(h, F.chain(pts, rs, 0.1), 0.34)
    # the buttresses, the stair's foot left clear (the way in is at angle 0)
    for i in range(7):
        a, e = 0.75 + i * 0.86, 5.4 + (i % 3) * 0.5
        if abs(math.atan2(math.sin(a), math.cos(a))) < 0.7:
            continue
        s, c = math.sin(a), math.cos(a)
        sw = 0.35 * (1 if i % 2 else -1)
        side = (c, -s)
        pts = [(s * 1.6, 3.6, c * 1.6), (s * 2.35, 1.7, c * 2.35), (s * 3.5 + side[0] * sw, 0.55, c * 3.5 + side[1] * sw), (s * e + side[0] * sw * 2.4, -0.5, c * e + side[1] * sw * 2.4)]
        fin = F.chain(pts, [0.6, 0.55, 0.42, 0.24], 0.25)
        fin = smin(fin, F.chain([(s * 1.8, 0.4, c * 1.8), (s * 3.4, -0.1, c * 3.4)], [0.55, 0.35], 0.2), 0.5)
        h = smin(h, fin, 0.45)
        # and a thinner root that leaves it
        b = a + 0.3 * (1 if i % 2 else -1)
        h = smin(h, F.chain([(s * 2.9, 0.8, c * 2.9), (math.sin(b) * 4.4, 0.12, math.cos(b) * 4.4), (math.sin(b) * 5.9, -0.5, math.cos(b) * 5.9)], [0.3, 0.2, 0.12], 0.1), 0.25)
    # the limbs
    for (dx, hh, dz, r) in CROWNS:
        if dx or dz:
            h = smin(h, F.chain([(0.2, 19.6, 0), (dx * 0.33, 21.8, dz * 0.33), (dx * 0.72, 23.0, dz * 0.72), (dx, hh - 0.6, dz)], [0.72, 0.52, 0.38, 0.2], 0.2), 0.5)
    h = smin(h, F.chain([(0.4, 23, 0), (0.1, 26.8, 0.1)], [1.0, 0.4]), 0.4)
    # two knees under the deck
    dy = FIG_RISE
    h = smin(h, F.chain([(-1.4, dy - 3.6, 0.3), (-2.9, dy - 1.6, 1.3), (-4.4, dy - 0.45, 2.0)], [0.4, 0.3, 0.2], 0.1), 0.35)
    h = smin(h, F.chain([(-1.3, dy - 3.9, -0.1), (-3.3, dy - 1.9, 1.9), (-5.2, dy - 0.45, 3.0)], [0.36, 0.28, 0.18], 0.1), 0.35)
    # a hollow at its foot, on the side away from the stair, big enough to look into
    hollow = F.ball((-1.15, 1.25, -2.0), 1.0, (0.62, 1.05, 0.95))
    h = np.maximum(h, -hollow)
    # bark: long furrows that follow the stems
    fur = np.sin((ang + 0.05 * F.y + 0.25 * n1(F.x, F.y, F.z, 2.2)) * 21)
    h = h + 0.05 * fur * step(3.2, 2.0, rad) + 0.05 * n2(F.x, F.y * 0.4, F.z, 0.6)
    sculpt.add(P, F, h, 2900 if lod else 9800, 'bark_fig', keep=lambda c, n: c[1] > -1.2)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w, f = n1(x, y, z, 1.8), n2(x, y, z, 0.7)
        bark = mat == 'bark_fig'
        fx, fz, fr = fig_centre(y)
        rr = np.sqrt((x - fx) ** 2 + (z - fz) ** 2)
        c = mix(col, 0xc2a985, np.where(bark, 0.55 * step(-0.2, 0.9, w + 0.4 * f), 0))
        c = mix(c, 0x54402f, np.where(bark, 0.6 * step(fr * 0.98, fr * 0.8, rr) * (rr < 3.4), 0))          # dark between the stems
        moss = step(0.05, 0.6, nn[:, 1] + 0.35 * w) * step(4.5, 1.0, y) + 0.8 * step(0.35, 0.8, nn[:, 1]) * (y > 18)
        north = step(0.2, 0.9, -nn[:, 2] * 0.6 + 0.6 * w) * step(13, 3, y) * 0.75
        c = mix(c, 0x6f9f3e, np.where(bark, np.clip(0.85 * np.maximum(moss, north), 0, 0.85), 0))
        c = mix(c, 0x35261d, 0.8 * (np.sqrt(((x + 1.15) / 0.62) ** 2 + ((y - 1.25) / 1.05) ** 2 + ((z + 2.0) / 0.95) ** 2) < 1.06))
        return c
    P.paint = paint


PAL['bark_fig'] = PAL['figbark']


def fig_stair(P):
    """the stair of bracket fungus: broad shelves grown one over the next round the trunk, their tops worn pale down the
    middle, gills under them, a vine tied along the outer edge for a hand, and small lit caps under every sixth"""
    P.ao_dist, P.floor, P.grime = 0.6, False, None
    lod = P.lod
    n = 38 if lod else 54
    slope = math.atan2(FIG_RISE / FIG_TURN, FIG_R)
    rail = []
    for i in range(n):
        k = (i + 0.5) / n
        a, y = k * FIG_TURN, FIG_RISE * k
        run = FIG_R * FIG_TURN / n
        # local axes: +x outward, +y the way up (tilted along the climb), z up
        out, fwd = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
        t = slope * 0.62
        fwd2 = fwd * math.cos(t) + np.array([0, math.sin(t), 0])
        up = np.cross(out, fwd2)
        up = up if up[1] > 0 else -up
        reach, half = 2.05 + 0.13 * math.sin(i * 2.3), run * (0.92 + 0.12 * math.sin(i * 1.7))
        root = out * 2.32 + np.array([0, y + 0.02, 0])
        seg = 6 if lod else 9
        rings = [(0.0, 0.0), (0.62, 0.02), (0.9, -0.015), (1.0, -0.075), (0.93, -0.15), (0.45, -0.24), (0.0, -0.42)]
        if lod:
            rings = [(0.0, 0.0), (0.88, 0.0), (1.0, -0.08), (0.0, -0.36)]
        names = ['fungus', 'fungus_top', 'fungus_rim', 'gillpale', 'gillpale_dark']
        mt = [0, 1, 2, 3, 4, 4] if not lod else [0, 2, 4]
        bm = bmesh.new()
        lay = bm.faces.layers.int.new('mat')
        rows = []
        for (q, zz) in rings:
            row = []
            for j in range(seg + 1):
                th = -PI / 2 + PI * j / seg
                wob = 1 + 0.05 * math.sin(j * 2.2 + i) * q
                p = root + out * (math.cos(th) * reach * q * wob) + fwd2 * (math.sin(th) * half * 1.28 * (0.35 + 0.65 * q) * wob) + up * (zz * (1.0 if q > 0 else 1.0))
                row.append(bm.verts.new(G(*p)))
            rows.append(row)
        for m, (A, B) in enumerate(zip(rows, rows[1:])):
            for j in range(seg):
                f = bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
                f[lay] = mt[m]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # (an open skin at the trunk: make sure the top looks up)
        bm.faces.ensure_lookup_table()
        if bm.faces[0].normal.z < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        P.add_bm(bm, None, names)
        if i % 6 == 3:
            for (da, dr) in ((0.0, 1.25), (0.05, 0.8)) if not lod else ((0.0, 1.2),):
                q = out * (2.3 + dr) + np.array([0, y - 0.42, 0]) + fwd * da * 6
                P.lathe([(0.001, 0.0), (0.12, -0.02), (0.15, -0.09), (0.05, -0.1), (0.035, 0.06)], n=6, at=G(*q), mat='glowcap', glow=1.1)
        if i % 7 == 2 or i in (0, n - 1):
            base = out * 4.12 + np.array([0, y - 0.1, 0])
            top = out * 4.3 + np.array([0, y + 0.95, 0])
            pip(P, base, top, 0.05, 'drift')
            rail.append((a, y + 0.9))
    for (a0, y0), (a1, y1) in zip(rail, rail[1:]):
        m = 5 if lod else 8
        P.tube([G(math.sin(a0 + (a1 - a0) * j / m) * 4.28, y0 + (y1 - y0) * j / m - 0.16 * math.sin(PI * j / m), math.cos(a0 + (a1 - a0) * j / m) * 4.28) for j in range(m + 1)], 0.03, mat='leaf_dark', n=3 if lod else 4, twist=False)


def fig_deck(P):
    """the deck in the crown: boards on two poles, a twig rail, and a watcher's whole life on it: a hammock with a striped
    blanket, a stool, a tin mug, a chart pinned to the rail. 3.4 (x) by 3.8 (z), floor at y 0, the trunk at +x"""
    P.ao_dist, P.floor, P.grime = 0.8, False, None
    lod = P.lod
    deck_boards(P, 3.4, 3.8, 0.0, t=0.09, n=8 if lod else 14, ragged=0.16, mat='wood')
    for z in (-1.3, 0.0, 1.35):
        pip(P, (-1.75, -0.2, z), (1.8, -0.2, z + 0.1), 0.11, 'bark')
    # posts and a rail of twigs along the west (-x) and the south (+z) side; the bridge leaves at z -0.8, on the west
    posts = [(-1.62, 0.1), (-1.62, 1.8), (-0.4, 1.8), (0.9, 1.8), (1.6, 1.8)]
    for (x, z) in posts:
        pip(P, (x, -0.35, z), (x + 0.04, 1.02, z), 0.065, 'bark')
        P.lash(tuple(G(x, 0.78, z)), (0, 0, 1), 0.06, r=0.014, turns=2)
    for (a, b) in zip(posts, posts[1:]):
        pip(P, (a[0], 0.86, a[1]), (b[0], 0.9, b[1]), 0.045, 'drift')
        for k in range(2 if lod else 4):
            t = (k + 0.5) / (2 if lod else 4)
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            pip(P, (x, 0.02, z), (x + 0.12 * (1 if k % 2 else -1), 0.86, z), 0.024, 'drift')
    # the hammock, along the south rail: post to post
    def sag(u, v):
        x = -1.45 + 2.9 * u
        return G(x, 0.92 - 0.52 * math.sin(PI * u) - 0.16 * math.sin(PI * v), 1.62 - 0.72 * v + 0.0)
    P.sheet(6 if lod else 10, 3, sag, lambda i, j: 'canvas' if i % 3 else 'canvas_alt', thick=0.03)
    P.sheet(3 if lod else 5, 3, lambda u, v: sag(0.12 + 0.42 * u, v) + V(0, 0, 0.045 + 0.02 * math.sin(u * 9)), lambda i, j: 'blanket' if i % 2 else 'blanket_b', thick=0.04)
    P.ico(0.2, at=sag(0.8, 0.5) + V(0, 0, 0.12), sub=1, mat='paper', scale=(1.1, 1.3, 0.6))
    # a stool, a mug, a pair of boots set side by side
    P.cyl(0.2, 0.2, 0.06, 8, at=G(0.85, 0.4, -0.95), mat='wood_pale', bevel=0.012)
    for k in range(3):
        a = k * 2.09
        pip(P, (0.85 + math.sin(a) * 0.2, 0, -0.95 + math.cos(a) * 0.2), (0.85 + math.sin(a) * 0.1, 0.41, -0.95 + math.cos(a) * 0.1), 0.028)
    P.cyl(0.055, 0.06, 0.11, 7, at=G(0.85, 0.46, -0.95), mat='iron', bevel=0.006)
    for x in (0.1, 0.32):
        P.box(0.13, 0.3, 0.1, at=G(x, 0.05, 0.62), mat='bark', bevel=0.03)
        P.box(0.13, 0.14, 0.24, at=G(x, 0.17, 0.55), mat='bark', bevel=0.03)


def root_bridge(P):
    """the root over the hole: two great roots grown side by side, worn flat along the top by feet, moss down the sides,
    rootlets hanging. +z the way down, walked top at y 0, 1.9 wide, from z -4.3 to 2.9"""
    P.ao_dist, P.floor, P.grime = 0.9, False, None
    lod = P.lod
    n1, n2 = Noise(71), Noise(72)
    F = Grid((-2.3, -2.3, -5.0), (2.3, 0.7, 3.9), 0.14 if lod else 0.1)
    h = None
    for (x0, w, r, ph) in ((-0.55, 0.22, 0.62, 0.0), (0.5, 0.2, 0.66, 1.7), (0.0, 0.4, 0.5, 3.1), (-1.1, 0.25, 0.3, 4.0), (1.15, 0.2, 0.28, 5.0)):
        pts = [(x0 + w * math.sin(z * 0.9 + ph), -r + 0.1 - (0.2 if r < 0.4 else 0) + 0.08 * math.sin(z * 1.3 + ph), z) for z in np.linspace(-4.7, 3.6, 8)]
        c = F.chain(pts, [r * (1.0 + 0.12 * math.sin(k * 2 + ph)) for k in range(8)], 0.1)
        h = c if h is None else smin(h, c, 0.35)
    h = smax(h, F.y + 0.0, 0.14)
    h = smin(h, F.box((0, -0.24, -0.7), (0.86, 0.22, 3.7), 0.14), 0.2)
    h = h + np.where(F.y > -0.08, 0.0, 0.05) * n2(F.x, F.y, F.z * 0.4, 0.4)
    sculpt.add(P, F, h, 700 if lod else 2300, 'bark_fig')

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w = n1(x, y, z, 1.1)
        worn = step(0.75, 0.2, np.abs(x + 0.12 * np.sin(z))) * step(0.5, 0.95, nn[:, 1])
        c = mix(col, 0xcdb68e, np.where(mat == 'bark_fig', 0.75 * worn, 0))
        return mix(c, 0x6f9f3e, np.where(mat == 'bark_fig', 0.8 * step(0.0, 0.5, w + 0.5 * step(0.55, 1.0, np.abs(x))) * step(-0.9, -0.1, y) * (1 - worn), 0))
    P.paint = paint
    for i in range(5 if lod else 11):
        x, z = P.rng.uniform(-0.9, 0.9), -3.6 + i * (1.3 if lod else 0.6)
        L = P.rng.uniform(0.7, 1.9)
        P.tube([G(x, -0.9, z), G(x + 0.1, -0.9 - L * 0.5, z + 0.05), G(x + 0.02, -0.9 - L, z)], 0.035, mat='bark', n=3, twist=False, r_end=0.01)


# ---------------------------------------------------------------- Lighthouse Rock: the Old Light, the lost ship

PAL.update({'limewash': 0xf4eee0, 'limewash_alt': 0xe9e0ce, 'stone_old': 0xb9ab98, 'stone_old_alt': 0xa99a88, 'redwash': 0xc4574a, 'verdigris': 0x5aa894, 'lens': 0xcff4ea, 'candle': 0xffe9b0, 'timber_sea': 0xb7a68e, 'timber_sea_alt': 0xa39079, 'timber_sea_dark': 0x786652, 'weed': 0x5d7a3a, 'weed_alt': 0x7a6a34})


def ruin_top(a):
    """how high the old wall still stands at angle a (as the code's fourteen slabs)"""
    i = (a / (2 * PI) * 14) % 14
    j = int(i + 0.5) % 14
    return 6.4 + 1.8 * math.cos(j / 14 * 2 * PI - PI) + 0.7 * ((j * 7) % 3 - 1)


def old_light(P):
    """the old light: a round tower of coursed stone, lime washed once with a red band, broken off at a third of its
    height; inside, a stair of stone treads round the wall to what is left of a floor. Door at +z. Floor at y 0."""
    P.ao_dist, P.floor, P.grime = 1.1, True, (0.9, 0.3)
    lod = P.lod
    P.lod_bevel = 0.05
    rng = P.rng
    n1 = Noise(81)
    R, T = 4.0, 0.72
    ch = 1.02 if lod else 0.56
    n = 14 if lod else 19
    rows = int(9.0 / ch)
    for k in range(-1, rows):
        for i in range(n):
            a = 2 * PI * (i + (0.5 if k % 2 else 0.0)) / n
            off = abs(math.atan2(math.sin(a), math.cos(a)))
            z = k * ch
            top = ruin_top(a % (2 * PI))
            if z + ch * 0.6 > top + 0.2 * (rng.random() - 0.5):
                continue
            wide = 2 * PI * (R + T / 2) / n
            if z + ch > 0 and z < 2.75 and off < 0.27 + wide / 2 / R * 0.35:
                continue
            slit = abs(math.atan2(math.sin(a - PI), math.cos(a - PI))) < 0.16 and 4.2 < z < 5.2
            if slit:
                continue
            last = z + ch * 1.6 > top
            w = wide - 0.025
            hh = ch - 0.025
            d = T * (0.8 + 0.2 * rng.random() if last else 1.0)
            m = GM(math.sin(a) * R, z + ch / 2, math.cos(a) * R, a) @ M(rot=(0, 0, 0))
            stone_block(P, w, d, hh, m=m, mat='stone_old' if rng.random() > 0.35 else 'stone_old_alt', chamfer=0.055 if not last else 0.09, jitter=0.03 if not last else 0.14)
    # the door: jambs, a lintel, a keystone; the door itself hangs off one hinge, inside
    for s in (-1, 1):
        for k in range(3):
            stone_block(P, 0.42 + 0.12 * (k % 2), 0.92, 0.94, at=G(s * (1.04 + 0.05 * (k % 2)), 0.45 + k * 0.95, R + 0.02), mat='stone_old', chamfer=0.05, jitter=0.03)
    stone_block(P, 2.9, 0.95, 0.52, at=G(0, 3.08, R + 0.02), mat='stone_old', chamfer=0.07, jitter=0.03)
    stone_block(P, 0.5, 1.02, 0.66, at=G(0, 3.1, R + 0.04), mat='stone_old_alt', chamfer=0.07, jitter=0.02)
    P.push(GM(-0.8, 0.02, R - 0.5, -1.15) @ M(rot=(0, 0.06, 0)))
    for k in range(4):
        P.box(0.24, 0.07, 2.3 - 0.13 * (k % 3), at=(0.14 + k * 0.255, 0, 1.12), mat='redwash' if k != 2 else 'redwash_alt', bevel=0.012, ends='z')
    for zz in (0.4, 1.8):
        P.box(1.0, 0.05, 0.12, at=(0.52, -0.06, zz), mat='iron', bevel=0.01)
    P.pop()
    # the stair: treads out of the wall, over a rough string course that carries them
    a0, turn, rise, r = 0.75, 4.1, 4.4, 2.75
    m = 15 if lod else 22
    for i in range(m):
        a = a0 + turn * (i + 0.5) / m
        y = rise * (i + 0.5) / m + 0.06
        L = r * turn / m
        stone_block(P, 1.72, L * 1.32, 0.3, m=GM(math.sin(a) * (r + 0.02), y - 0.15, math.cos(a) * (r + 0.02), a + PI / 2), mat='stone_old' if i % 3 else 'stone_old_alt', chamfer=0.045, jitter=0.04)
        if y > 0.7:
            stone_block(P, 0.6, L * 1.25, 0.42, m=GM(math.sin(a) * (r + 0.55), y - 0.5, math.cos(a) * (r + 0.55), a + PI / 2), mat='stone_old_alt', chamfer=0.05, jitter=0.05)
    # what is left of the floor: boards on joists, their far ends snapped
    b0 = 5.42
    P.push(GM(math.sin(b0) * 2.6, 4.42, math.cos(b0) * 2.6, b0 + PI / 2))
    for k in range(7 if lod else 11):
        w = 2.7 / (7 if lod else 11)
        L = 2.7 - 0.55 * rng.random()
        P.box(L, w - 0.02, 0.09, at=(0.1 * rng.random(), -1.35 + w * (k + 0.5), -0.045), mat='timber_sea' if k % 3 else 'timber_sea_alt', bevel=0.012, ends='x')
    for y in (-0.9, 0.3, 1.1):
        P.box(3.0, 0.16, 0.2, at=(0.0, y, -0.2), mat='timber_sea_dark', bevel=0.02, ends='x')
    P.pop()
    # joist holes and stumps on round the ring, where the rest of it was
    for a in (0.35, 1.2, 2.1, 3.0, 4.3):
        if ruin_top(a) > 5:
            P.box(0.18, 0.7, 0.2, m=GM(math.sin(a) * 3.45, 4.2, math.cos(a) * 3.45, a), mat='timber_sea_dark', bevel=0.02, ends='y')
    # ivy up the seaward side, stones at the foot
    for i in range(16 if lod else 44):
        a = 3.6 + 0.9 * (rng.random() - 0.5) + 0.12 * i % 0.8
        yy = 0.2 + 5.2 * rng.random()
        P.ico(0.2 + 0.2 * rng.random(), at=G(math.sin(a) * (R + 0.42), yy, math.cos(a) * (R + 0.42)), sub=0 if lod else 1, mat='leaf' if i % 3 else 'leaf_dark', scale=(1.2, 1.2, 0.8), jitter=0.3)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        out = np.sqrt(x ** 2 + z ** 2)
        w = n1(x, y, z, 1.5) + 0.5 * n1(x + 9, y, z, 0.5)
        st = np.char.startswith(mat, 'stone_old')
        wash = st & (out > R + 0.22)
        k = 0.92 * step(-0.55, -0.15, w - 0.35 * step(1.2, 0.0, y))
        red = (y > 3.5) & (y < 5.2)
        c = mix(col, 0xf6f0e2, np.where(wash & ~red, k, 0))
        c = mix(c, 0xcf5b4a, np.where(wash & red, k * 0.95, 0))
        c = mix(c, 0x8fa86a, np.where(st, 0.75 * step(0.5, 0.9, nn[:, 1]) * step(-0.1, 0.5, w) * (out > 3.55), 0))
        return c
    P.paint = paint


def old_lens(P):
    """what somebody keeps lit on the broken floor: the old lamp's lens, cracked, three candles in it; a rolled
    blanket, a flask and a brass spyglass on its stand, looking out to sea (+z)"""
    P.ao_dist, P.grime = 0.6, None
    lod = P.lod
    n = 8 if lod else 12
    P.cyl(0.46, 0.4, 0.14, n, at=G(0, 0, 0), mat='verdigris', bevel=0.02)
    for i, (r, z) in enumerate([(0.36, 0.14), (0.42, 0.28), (0.45, 0.42), (0.42, 0.56), (0.34, 0.7)]):
        for k in range(n):
            if k in (0, 1) or (i > 2 and k == n - 1):
                continue  # (the broken side, toward the stair)
            a = 2 * PI * (k + 0.5) / n
            P.box(2 * PI * r / n - 0.01, 0.05, 0.125, m=GM(math.sin(a) * r, z + 0.06, math.cos(a) * r, a), mat='lens', bevel=0.02, glow=0.25)
    for k in range(4):
        a = 1.1 + k * 1.45
        P.box(0.04, 0.05, 0.78, m=GM(math.sin(a) * 0.47, 0.5, math.cos(a) * 0.47, a), mat='verdigris', bevel=0.01)
    for (x, z, h) in ((0.0, 0.05, 0.3), (0.14, -0.08, 0.2), (-0.12, -0.06, 0.24)):
        P.cyl(0.045, 0.04, h, 6, at=G(x, 0.14, z), mat='candle', bevel=0.006, glow=0.35)
        P.cyl(0.03, 0.004, 0.1, 5, at=G(x, 0.14 + h, z), mat='flame', bevel=0, glow=1.6)
    P.cyl(0.15, 0.15, 0.8, n, at=G(-1.1, 0.16, -0.9), rot=(0, PI / 2, 0.3), mat='blanket', bevel=0.03)
    for (x, r) in ((-0.95, 0.16), (-0.5, 0.16)):
        P.torus(r, 0.015, at=G(x, 0.16, -0.95 - (x + 0.95) * 0.3), rot=(0, PI / 2, 0.3), mat='rope', n=10, tube=3)
    for k in range(3):
        a = k * 2.09 + 0.3
        pip(P, (1.0 + math.sin(a) * 0.32, 0, 0.55 + math.cos(a) * 0.32), (1.0, 0.92, 0.55), 0.022, 'timber')
    P.cyl(0.055, 0.04, 0.55, 8, m=along(G(1.0, 0.9, 0.35), G(1.02, 1.03, 1.0)), mat='brass', bevel=0.008)
    P.cyl(0.035, 0.035, 0.3, 8, m=along(G(1.0, 0.86, 0.12), G(1.0, 0.92, 0.5)), mat='brass_dark', bevel=0.006)


def wreck_rib(P):
    """a frame of the lost ship: two futtocks lapped and bolted, silver with weather, weed at the foot. Foot at the
    origin, sunk 0.8; it leans out (+z), then comes in over the aisle, 6.4 m up"""
    P.ao_dist, P.grime = 0.7, (1.5, 0.4)
    lod = P.lod
    H = 6.4

    def at(t):
        return (0.4 * t, -0.8 + (H + 0.8) * t, 1.05 * math.sin(min(t * 1.25, 1.0) * PI * 0.62) - 2.45 * max(0, t - 0.55) ** 1.5)
    n = 6 if lod else 10
    lower = [G(*at(0.62 * i / n)) for i in range(n + 1)]
    upper = [G(at(0.42 + 0.58 * i / n)[0] + 0.24, *at(0.42 + 0.58 * i / n)[1:]) for i in range(n + 1)]
    P.timber(lower, 0.42, 0.3, lambda i: (1, 0, 0), mat='timber_sea', chamfer=0.04)
    P.timber(upper, 0.34, 0.24, lambda i: (1, 0, 0), mat='timber_sea_alt', chamfer=0.035)
    for t in (0.45, 0.52, 0.59):
        x, y, z = at(t)
        P.cyl(0.06, 0.05, 0.06, 6, at=G(x + 0.38, y, z), rot=(0, PI / 2, 0), mat='iron', bevel=0)
    # trenails left standing out of it where the planks were
    for t in ((0.25, 0.75) if lod else (0.2, 0.32, 0.7, 0.8, 0.9)):
        x, y, z = at(t)
        P.cyl(0.035, 0.03, 0.2, 5, m=along(G(x, y, z + 0.15), G(x, y + 0.02, z + 0.4)), mat='timber_sea_dark', bevel=0)
    for i in range(3 if lod else 6):
        y = 0.55 + 0.16 * i
        a = i * 1.9
        P.box(0.1, 0.02, 0.75, m=GM(0.15 + 0.23 * math.sin(a), y, 0.32 + 0.24 * math.cos(a), a) @ M(rot=(0.12, 0, 0)), mat='weed' if i % 2 else 'weed_alt', bevel=0)


def wreck_strakes(P):
    """three of her planks still pinned to four frames (x -0.4 to 7.4, on the outside, +z): ends broken, one sprung"""
    P.ao_dist, P.grime = 0.6, (1.2, 0.35)
    for j, (y, z, x0, x1) in enumerate(((0.95, 0.62, -0.4, 7.4), (1.42, 0.84, 0.6, 7.2), (1.9, 1.02, -0.2, 4.1))):
        seg = 3 if P.lod else 6
        pts = [G(x0 + (x1 - x0) * i / seg, y + 0.04 * math.sin(i * 1.7 + j) - (0.35 if (j == 1 and i == seg) else 0), z + (0.3 if (j == 1 and i == seg) else 0.0)) for i in range(seg + 1)]
        P.timber(pts, 0.4, 0.075, lambda i: (0, -1, 0.35), mat='timber_sea' if j % 2 else 'timber_sea_alt', chamfer=0.015)


def wreck_stem(P):
    """her stem post at the head of the aisle with what is left of the figurehead: a gull with folded wings, its paint
    gone but for the beak; an iron bracket holds a lantern out toward the sea (-x)"""
    P.ao_dist, P.grime = 0.7, (1.2, 0.35)
    lod = P.lod
    pts = [(0, -0.6, 0), (0.28, 1.0, 0), (0.45, 2.6, 0), (0.25, 4.2, 0), (-0.3, 5.4, 0)]
    P.timber([G(*p) for p in pts], 0.72, 0.42, lambda i: (0, 1, 0), mat='timber_sea_alt', chamfer=0.05)
    P.timber([G(p[0] + 0.5, p[1] - 0.15, p[2]) for p in pts[:4]], 0.42, 0.3, lambda i: (0, 1, 0), mat='timber_sea_dark', chamfer=0.04)
    for y in (0.7, 2.2, 3.6):
        P.box(0.95, 0.47, 0.1, at=G(0.45, y, 0), mat='iron', bevel=0.012)
    n1 = Noise(91)
    F = Grid((-1.7, 3.6, -0.75), (0.7, 6.7, 0.75), 0.11 if lod else 0.07)
    b = F.chain([(0.15, 4.3, 0), (-0.45, 5.2, 0), (-0.75, 5.75, 0)], [0.42, 0.42, 0.28], 0.2)
    b = smin(b, F.ball((-0.86, 6.05, 0), 0.31), 0.15)
    b = smin(b, F.capsule((-1.05, 6.02, 0), (-1.5, 5.85, 0), 0.13, 0.05), 0.08)
    for s in (-1, 1):
        wing = F.chain([(-0.5, 5.35, s * 0.34), (0.05, 4.7, s * 0.46), (0.45, 3.95, s * 0.3)], [0.2, 0.22, 0.08], 0.1)
        b = smin(b, wing, 0.06)
    b = groove(b, np.abs(((F.x * 0.6 + F.y) / 0.24) % 1 - 0.5) * 0.24 + np.where(np.abs(F.z) > 0.36, 0, 9), 0.09, 0.05)
    sculpt.add(P, F, b, 420 if lod else 1300, 'timber_sea')

    def paint(p, nn, col, mat):
        x, y, z = p.T
        g = mat == 'timber_sea'
        c = mix(col, 0xe0a13c, np.where(g & (x < -1.08) & (y > 5.7), 0.8, 0))
        c = mix(c, 0xf3eee2, np.where(g & (y > 5.0) & (x > -1.1), 0.5 * step(-0.2, 0.3, n1(x, y, z, 0.4)), 0))
        eye = np.sqrt((x + 1.0) ** 2 + (y - 6.12) ** 2 + (np.abs(z) - 0.24) ** 2)
        return mix(c, 0x2a2420, np.where(g, step(0.12, 0.06, eye), 0))
    P.paint = paint
    P.box(0.75, 0.06, 0.06, at=G(-0.45, 4.62, 0.0), mat='iron', bevel=0.01, ends='x')
    lantern(P, G(-0.8, 4.12, 0.0), glow=1.3)


def comber(P):
    """the wrack ledge: a beachcomber's bench under a scrap of sail. Finds laid out by kind on driftwood shelves
    (bottles by colour, floats by size, one small shoe by itself on the top), a stool, a rake, a basket. 3 m along x,
    its back to the cliff (-z)"""
    P.ao_dist, P.grime = 0.8, (0.6, 0.25)
    lod = P.lod
    rng = P.rng
    for x in (-1.45, 1.45):
        pip(P, (x, -0.3, -0.55), (x + 0.05, 2.3, -0.5), 0.085, 'drift', n=6)
        pip(P, (x, -0.3, 0.75), (x - 0.05, 1.95, 0.8), 0.075, 'drift', n=6)
    pip(P, (-1.7, 2.24, -0.52), (1.7, 2.28, -0.5), 0.06, 'drift')
    pip(P, (-1.7, 1.9, 0.8), (1.7, 1.92, 0.82), 0.06, 'drift')
    P.sheet(4 if lod else 8, 4, lambda u, v: G(-1.8 + 3.6 * u, 2.36 - 0.38 * v - 0.13 * math.sin(PI * u) * math.sin(PI * v), -0.62 + 1.7 * v), lambda i, j: 'sail_old' if (i + j) % 5 else 'canvas', thick=0.025)
    for y in (0.5, 1.0, 1.5):
        P.box(3.0, 0.42, 0.06, at=G(0, y, -0.4), mat='drift' if y != 1.0 else 'drift_alt', bevel=0.015, ends='x')
    P.box(3.0, 0.75, 0.07, at=G(0, 0.78, 0.45), mat='wood_pale', bevel=0.018, ends='x')
    cols = ['leaf', 'teal', 'navy', 'amber', 'flower_c', 'red']
    n = 7 if lod else 12
    for i in range(n):  # bottles, green to blue to brown
        x = -1.3 + 2.6 * i / (n - 1)
        m = cols[int(i / n * 4)]
        P.lathe([(0.001, 0), (0.075, 0.01), (0.075, 0.2), (0.03, 0.27), (0.03, 0.34), (0.001, 0.34)], n=6, at=G(x, 1.03, -0.4 + 0.06 * (i % 2)), mat=m)
    for i in range(5 if lod else 7):  # glass floats, small to large
        r = 0.07 + 0.018 * i
        P.ico(r, at=G(-1.25 + 0.38 * i, 0.53 + r, -0.4), sub=1, mat='teal' if i % 2 else 'water')
    # the top shelf: one small shoe, and nothing else near it
    P.box(0.11, 0.27, 0.07, at=G(0.1, 1.565, -0.38), mat='red', bevel=0.03)
    P.box(0.11, 0.12, 0.12, at=G(0.1, 1.62, -0.45), mat='red_alt', bevel=0.03)
    # on the bench: what came in today, not sorted yet
    for i in range(3 if lod else 6):
        P.ico(0.09, at=G(-1.1 + 0.3 * i, 0.86, 0.4 + 0.12 * (i % 2)), sub=1, mat=['shell', 'shell_peach', 'shell_w'][i % 3], scale=(1.2, 1, 0.6))
    P.lathe([(0.001, 0), (0.24, 0.0), (0.3, 0.2), (0.33, 0.36), (0.29, 0.36), (0.26, 0.08), (0.001, 0.06)], n=8 if lod else 12, at=G(1.05, 0.0, 1.35), mat='rope')
    for i in range(3):
        P.ico(0.12, at=G(1.05 + 0.1 * math.sin(i * 2.1), 0.3, 1.35 + 0.1 * math.cos(i * 2.1)), sub=1, mat=['drift', 'weed', 'shell'][i])
    pip(P, (-1.62, 0.0, 1.0), (-1.5, 1.7, 0.86), 0.028, 'wood')
    for i in range(5):
        P.box(0.03, 0.03, 0.2, at=G(-1.86 + 0.12 * i, 0.08, 1.02), mat='wood_dark', bevel=0)
    P.box(0.6, 0.05, 0.05, at=G(-1.62, 0.18, 1.01), mat='wood_dark', bevel=0)


def wrack(P):
    """a heap the tide left, 3 m along x: bleached logs, weed, a broken crate, a float"""
    P.ao_dist, P.grime = 0.6, (0.4, 0.3)
    lod = P.lod
    rng = P.rng
    for (a, b, r) in (((-1.6, 0.1, 0.1), (1.5, 0.28, -0.25), 0.17), ((-0.9, 0.3, -0.5), (0.7, 0.14, 0.7), 0.12), ((0.4, 0.1, -0.7), (1.9, 0.12, 0.3), 0.1)):
        P.post(G(*a), G(*b), r, mat='timber_sea', n=6 if lod else 8, taper=0.6, wobble=0.15, endmat='wood_pale')
    for i in range(6 if lod else 16):
        x, z = rng.uniform(-1.7, 1.7), rng.uniform(-0.7, 0.7)
        P.ico(rng.uniform(0.16, 0.36), at=G(x, 0.02, z), sub=0 if lod else 1, mat='weed' if i % 3 else 'weed_alt', scale=(1.5, 1.1, 0.28), jitter=0.35, rot=(0, 0, rng.random() * 3))
    for i in range(3):
        P.box(0.7, 0.14, 0.03, at=G(-0.9 + 0.12 * i, 0.12 + 0.1 * i, 0.55), rot=(0.4 * i, 0.2, 0.5 * i), mat='wood_pale', bevel=0.008)
    P.ico(0.17, at=G(0.95, 0.2, 0.55), sub=1 if lod else 2, mat='teal')
    P.torus(0.175, 0.014, at=G(0.95, 0.2, 0.55), rot=(0.4, 0.3, 0), mat='rope', n=10, tube=3)


# ---------------------------------------------------------------- Port Barnacle: the Keel

PAL.update({'tar': 0x3b2f2a, 'hullblue': 0x3f7f96, 'hullblue_alt': 0x366f85, 'stone_quay': 0xb0a595, 'stone_quay_alt': 0x9f9484, 'stone_weed': 0x66744f, 'plaster_warm': 0xf0dcb6, 'boot': 0x5b3a28, 'quilt_a': 0xd9694f, 'quilt_b': 0xf2d79a, 'quilt_c': 0x4f98a0})


def keel_arc(k, r=3.3, y0=0.9):
    """a point of the turned hull's section: k -1..1 from sheer to sheer over the keel; a little fuller than round"""
    a = k * PI / 2
    x, y = math.sin(a), math.cos(a)
    f = 1 + 0.045 * math.sin(2 * abs(a)) ** 2
    return r * x * f, y0 + r * y * f


def keel_hull(P):
    """the Keel: a ship's hull turned over for a house. Clinker strakes from the stone footing up to her keel, sawn off
    amidships for the open front (+z), her transom and rudder behind; patches, a stovepipe through the planking, a
    painted board round the front edge. r 3.3 about y 0.9, 11 long; floor at y 0."""
    P.ao_dist, P.floor, P.grime, P.atlas = 1.2, True, None, True
    P.lod_bevel = 0.03
    lod = P.lod
    rng = P.rng
    L = 11.0
    ns = 8 if lod else 13      # strakes a side
    nz = 5 if lod else 9
    zs = [L / 2 - L * i / nz for i in range(nz + 1)]
    # she narrows to her stern
    fine = lambda z: 1.0 - 0.10 * max(0.0, (-z - 0.5) / 5.0) ** 2
    lift = lambda z: 0.0

    def skin(k, z, off=0.0):
        x, y = keel_arc(k, 3.3 + off)
        return (x * fine(z), 0.9 + (y - 0.9) * (1 + (1 - fine(z)) * -0.6), z)
    for s in (1, -1):
        for j in range(ns):
            k0, k1 = s * (1 - j / ns), s * (1 - (j + 1) / ns)       # from the sheer up to the keel
            # (upside down the laps shed the rain the wrong way: her planks still overlap as they did afloat)
            cuts = sorted(rng.sample(range(1, nz), 1)) if nz > 2 else []
            runs = [(0, cuts[0]), (cuts[0], nz)] if cuts else [(0, nz)]
            for (i0, i1) in runs:
                name = ['hull', 'hull_alt', 'hull'][(j + i0) % 3]
                if j == 0:
                    name = 'hullblue'
                elif j == 1:
                    name = 'cream' if not lod else 'hullblue_alt'
                if (j, i0 > 0, s) in ((4, False, 1), (6, True, -1), (3, True, 1)):
                    name = 'wood_pale'     # new planks let in
                bm = bmesh.new()
                A, B, C, D = [], [], [], []
                for i in range(i0, i1 + 1):
                    z = zs[i] - (0.012 if i == i0 and i0 else 0) + (0.012 if i == i1 and i1 < nz else 0)
                    A.append(bm.verts.new(G(*skin(k0, z, 0.03))))
                    B.append(bm.verts.new(G(*skin(k1, z, 0.085))))
                    C.append(bm.verts.new(G(*skin(k1, z, 0.02))))
                    D.append(bm.verts.new(G(*skin(k0, z, -0.03))))
                for (U, W2) in ((A, B), (B, C), (D, A)):
                    for i in range(len(U) - 1):
                        bm.faces.new((U[i], U[i + 1], W2[i + 1], W2[i]))
                for e in (0, -1):
                    bm.faces.new((A[e], B[e], C[e], D[e]))
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                bm.faces.ensure_lookup_table()
                c = bm.faces[0].calc_center_median()
                if bm.faces[0].normal.dot(c - G(0, 0.9, 0)) < 0 and abs(bm.faces[0].normal.y) < 0.9:
                    v = c - Vector((0, c.y, 0.9))
                    if bm.faces[0].normal.dot(v) < 0:
                        bmesh.ops.reverse_faces(bm, faces=bm.faces)
                P.add_bm(bm, None, name)
    # her inside: a dark lining, frames and stringers
    seg = 10 if lod else 18
    bm = bmesh.new()
    rows = [[bm.verts.new(G(*skin(-1 + 2 * j / seg, z, -0.05))) for j in range(seg + 1)] for z in zs]
    for A, B in zip(rows, rows[1:]):
        for j in range(seg):
            f = bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.faces.ensure_lookup_table()
    f = bm.faces[seg // 2]
    if f.normal.z > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    P.add_bm(bm, None, 'hull_alt')
    fr = (-4.4, -2.2, 0.0, 2.2, 4.4) if lod else (-4.9, -3.5, -2.1, -0.7, 0.7, 2.1, 3.5, 4.9)
    for z in fr:
        P.timber([G(*skin(-1 + 2 * j / 10, z, -0.16)) for j in range(11)], 0.17, 0.2, lambda i: tuple(G(0, 0.9, z) - G(*skin(-1 + 2 * i / 10, z, 0))), mat='timber', chamfer=0.03)
    for k in (-0.62, 0.62):
        P.timber([G(*skin(k, z, -0.3)) for z in (5.3, 0, -5.2)], 0.2, 0.1, lambda i: (-k, 0, -1), mat='timber_dark', chamfer=0.02)
    # tie beams across, with things kept on them: oars, a mast, a rolled sail
    for z in ((-3.0, 1.4) if lod else (-3.5, -0.7, 2.1)):
        P.box(5.2, 0.2, 0.22, at=G(0, 3.0, z), mat='timber', bevel=0.03, ends='x')
    P.post(G(-1.15, 3.24, 3.6), G(-1.0, 3.24, -4.3), 0.11, mat='wood_pale', n=6 if lod else 8, taper=0.6, wobble=0.0)
    P.cyl(0.19, 0.19, 5.4, 7 if lod else 10, m=along(G(1.0, 3.3, 3.2), G(1.1, 3.3, -2.2)), mat='sail_old', bevel=0.04)
    for x in (1.45, 1.62):
        P.post(G(x, 3.16, 3.4), G(x, 3.16, -1.4), 0.035, mat='wood', n=5, taper=0.9, wobble=0)
        P.box(0.16, 0.8, 0.03, at=G(x, 3.16, 3.5), mat='red' if x < 1.5 else 'teal', bevel=0.01)
    # her keel along the ridge, with a false keel scarfed on; barnacles nobody scraped off
    P.box(0.34, L + 1.5, 0.52, at=G(0, 4.52, -0.05), mat='timber_dark', bevel=0.05, ends='y')
    P.box(0.42, L + 0.2, 0.12, at=G(0, 4.3, 0), mat='timber', bevel=0.03, ends='y')
    for i in range(8 if lod else 26):
        z = rng.uniform(-5.6, 5.4)
        s = rng.choice((-1, 1))
        P.cyl(rng.uniform(0.05, 0.1), 0.03, 0.06, 5, m=along(G(s * 0.18, rng.uniform(4.36, 4.72), z), G(s * 1.0, 4.6, z)), mat='bone', bevel=0, ends=False)
    # the open front: a sawn edge covered by a painted board, a wave cut in it
    m = 10 if lod else 22
    front = [G(*skin(-1 + 2 * j / m, L / 2 + 0.03, 0.02 + (0.035 if j % 2 else -0.03))) for j in range(m + 1)]
    P.timber(front, 0.34, 0.09, lambda i: (0, -1, 0), mat='cream', chamfer=0.02)
    # the footing: rough stone under each sheer, the sill the hull sits on
    for s in (1, -1):
        P.push(M(rot=(0, 0, s * PI / 2)))
        cobbles(P, -L / 2, L / 2, 3.42, -0.7, 2 if lod else 3, 0.8 if lod else 0.54, 1, mat='stone_quay', deep=0.42, size=(0.9, 1.5) if lod else (0.5, 0.95))
        P.pop()
        P.box(0.5, L + 0.1, 0.16, at=G(s * 3.24, 0.92, 0), mat='timber_dark', bevel=0.03, ends='y')
    # her stern wall: her own transom planks to the section, a round-headed window, the name board
    zb = -L / 2 + 0.16
    n = 9 if lod else 15
    for i in range(n):
        x0, x1 = -3.05 + 6.1 * i / n, -3.05 + 6.1 * (i + 1) / n
        x = (x0 + x1) / 2
        top = 0.9 + math.sqrt(max(0.0, 3.18 ** 2 - x * x)) * 0.985
        parts = [(0.0, top)] if abs(x) > 0.55 else [(0.0, 1.35), (2.35, top)]
        for (a, b) in parts:
            P.box(x1 - x0 - 0.012, 0.14, b - a, at=G(x, (a + b) / 2, zb), mat='wood' if i % 3 else 'wood_b', bevel=0.012, ends='z')
    P.box(1.1, 0.06, 1.0, at=G(0, 1.85, zb), mat='glass_w', bevel=0, glow=0.7)
    for o in (0.1, -0.1):
        for s in (1, -1):
            P.box(0.11, 0.1, 1.2, at=G(s * 0.58, 1.85, zb + o), mat='cream', bevel=0.02, ends='z')
            P.box(1.28, 0.1, 0.11, at=G(0, 1.85 + s * 0.54, zb + o), mat='cream', bevel=0.02)
        P.box(0.05, 0.07, 1.0, at=G(0, 1.85, zb + o), mat='cream', bevel=0)
        P.box(1.1, 0.07, 0.05, at=G(0, 1.9, zb + o), mat='cream', bevel=0)
    P.box(2.3, 0.07, 0.34, at=G(0, 2.95, zb - 0.12), mat='hullblue', bevel=0.02, ends='x')
    for i in range(6):
        P.box(0.16, 0.03, 0.2 if i != 3 else 0.08, at=G(-0.8 + 0.31 * i, 2.95, zb - 0.165), mat='brass', bevel=0.01)
    # the rudder, still hung, over the back
    P.box(0.14, 0.9, 2.7, at=G(0, 3.55, -L / 2 - 0.55), rot=(0.1, 0, 0), mat='timber', bevel=0.03, ends='z')
    for y in (2.75, 4.0):
        P.box(0.2, 1.0, 0.1, at=G(0, y, -L / 2 - 0.4), mat='iron', bevel=0.012)
    # the stovepipe through her planks
    x, y, z = -1.95, 3.45, -2.6
    P.cyl(0.13, 0.13, 1.75, 8 if lod else 10, at=G(x, y, z), mat='iron', bevel=0.01)
    P.cyl(0.24, 0.17, 0.12, 8 if lod else 10, at=G(x, y + 0.2, z), mat='tar', bevel=0.01)
    P.cyl(0.24, 0.04, 0.2, 8 if lod else 10, at=G(x, y + 1.82, z), mat='iron', bevel=0.01)
    # tar where she leaked, a pennant pole at the bow end
    for (k, z, w, l) in ((0.45, 1.8, 0.34, 1.6), (-0.3, 3.2, 0.3, 1.1), (0.25, -3.3, 0.3, 1.4)):
        a, b = skin(k - 0.05, z, 0.105), skin(k + 0.05, z, 0.105)
        cx = [(p + q) / 2 for p, q in zip(a, b)]
        up = G(cx[0], cx[1] - 0.9, 0)
        P.plank(G(cx[0], cx[1], z - l / 2), G(cx[0], cx[1], z + l / 2), w, 0.03, up=tuple(up), mat='tar', bevel=0.01)


def keel_room(P):
    """inside the Keel, where a family lives: a boarded floor, box bunks against the stern with a quilt each (one half
    length), a stove, a table with three bowls, three pairs of boots by the way in, and a rib notched with somebody's
    height, year by year. Same frame as keel-hull."""
    P.ao_dist, P.floor, P.grime = 0.9, False, None
    lod = P.lod
    rng = P.rng
    # the floor: ship's boards on the flags, a step of stone at the front
    n = 12 if lod else 22
    for i in range(n):
        x = -3.0 + 6.0 * (i + 0.5) / n
        cut = rng.uniform(-2.0, 2.5)
        for (a, b) in ((-5.3, cut), (cut + 0.015, 5.05)):
            P.box(6.0 / n - 0.018, b - a, 0.07, at=G(x, 0.015, (a + b) / 2), mat='wood' if rng.random() > 0.35 else 'wood_alt', bevel=0.012, ends='y')
    for i in range(5 if lod else 7):
        w = 6.6 / (5 if lod else 7)
        stone_block(P, w - 0.03, 0.62, 0.5, at=G(-3.3 + w * (i + 0.5), -0.2, 5.4), mat='stone_quay' if i % 2 else 'stone_quay_alt', chamfer=0.05, jitter=0.03)
    # a rag rug
    for i, (r, m) in enumerate(((1.15, 'quilt_a'), (0.9, 'quilt_b'), (0.62, 'quilt_c'), (0.34, 'quilt_b'))):
        P.cyl(r, r, 0.02 + 0.012 * i, 12 if lod else 20, at=G(0.2, 0.045, 0.6), mat=m, bevel=0)
    # bunks: two one over the other to port, a small one to starboard
    for (x, y, L, q) in ((-2.0, 0.42, 2.2, 'quilt_c'), (-2.0, 1.5, 2.2, 'quilt_a'), (1.95, 0.42, 1.45, 'quilt_b')):
        P.box(1.25, L, 0.14, at=G(x, y, -4.1 + (2.2 - L) / -2 * -0.0), mat='wood_pale', bevel=0.02, ends='y')
        P.box(1.12, L - 0.12, 0.16, at=G(x, y + 0.14, -4.1), mat='paper_b', bevel=0.05)
        sg = 3 if lod else 6
        P.sheet(sg, 3, lambda u, v, x=x, y=y, L=L: G(x - 0.62 + 1.26 * v, y + 0.27 - (0.24 if v in (0, 1) else 0) + 0.02 * math.sin(u * 14 + v * 5), -4.1 + L * 0.5 - (L * 0.66) * u), lambda i, j, q=q: q if (i + j) % 2 else 'quilt_b' if q != 'quilt_b' else 'quilt_a', thick=0.03)
        P.ico(0.24, at=G(x, y + 0.3, -4.1 - L * 0.36), sub=1, mat='paper', scale=(1.5, 0.8, 0.5))
    for (x, z) in ((-1.36, -3.0), (-1.36, -5.15)):
        P.box(0.12, 0.12, 2.25, at=G(x, 1.12, z), mat='timber', bevel=0.02, ends='z')
    for k in range(4):
        P.box(0.06, 0.62, 0.05, at=G(-1.3, 0.5 + 0.3 * k, -3.35), mat='timber_dark', bevel=0.01, ends='y')
    # a toy boat on the small bunk
    P.box(0.13, 0.34, 0.09, at=G(1.6, 0.82, -3.75), mat='red', bevel=0.03)
    P.box(0.015, 0.015, 0.26, at=G(1.6, 0.98, -3.75), mat='wood', bevel=0)
    P.sheet(1, 1, lambda u, v: G(1.6, 0.92 + 0.17 * v, -3.73 + 0.13 * u * (1 - v)), lambda i, j: 'paper', thick=0.01)
    # the stove, and a kettle on it
    sx, sz = -1.95, -1.9
    P.cyl(0.4, 0.36, 0.78, 8 if lod else 12, at=G(sx, 0.12, sz - 0.05), mat='iron', bevel=0.03)
    for k in range(3):
        a = k * 2.09
        P.box(0.07, 0.07, 0.16, at=G(sx + math.sin(a) * 0.3, 0.1, sz - 0.05 + math.cos(a) * 0.3), mat='iron', bevel=0)
    P.box(0.05, 0.3, 0.24, at=G(sx + 0.37, 0.45, sz - 0.05), mat='ember', bevel=0, glow=1.3)
    P.cyl(0.13, 0.13, 2.7, 8, at=G(sx, 0.85, -2.45), mat='iron', bevel=0)
    P.lathe([(0.001, 0), (0.16, 0.0), (0.18, 0.12), (0.08, 0.2), (0.001, 0.21)], n=8 if lod else 12, at=G(sx + 0.05, 0.9, sz), mat='copper')
    P.tube([G(sx + 0.2, 1.0, sz), G(sx + 0.3, 1.12, sz)], 0.025, mat='copper', n=4, twist=False)
    # the table under the lamp: three bowls, one smaller; three stools
    tx, tz = 1.75, -0.7
    P.box(1.15, 1.9, 0.08, at=G(tx, 0.76, tz), mat='wood_pale', bevel=0.02, ends='y')
    for (dx, dz) in ((-0.45, -0.75), (0.45, -0.75), (-0.45, 0.75), (0.45, 0.75)):
        P.box(0.09, 0.09, 0.74, at=G(tx + dx, 0.37, tz + dz), mat='timber', bevel=0.015, ends='z')
    for (dx, dz, k) in ((-0.28, -0.6, 1.0), (-0.28, 0.1, 1.0), (-0.28, 0.65, 0.7)):
        P.lathe([(0.001, 0.0), (0.07 * k, 0.0), (0.14 * k, 0.08 * k), (0.12 * k, 0.08 * k), (0.001, 0.03)], n=8, at=G(tx + dx, 0.8, tz + dz), mat='teal')
        h = 0.46 if k == 1 else 0.6
        P.cyl(0.17, 0.17, 0.06, 7 if lod else 9, at=G(tx - 0.92, h - 0.06, tz + dz), mat='wood', bevel=0.012)
        for j in range(3):
            a = j * 2.09 + dz
            pip(P, (tx - 0.92 + 0.17 * math.sin(a), 0.04, tz + dz + 0.17 * math.cos(a)), (tx - 0.92 + 0.08 * math.sin(a), h - 0.04, tz + dz + 0.08 * math.cos(a)), 0.024)
    # boots by the way in: big, middling, small
    for i, k in enumerate((1.0, 0.84, 0.58)):
        for s in (-0.08, 0.08):
            x, z = -2.72 + 0.42 * i, 4.55
            P.box(0.12 * k, 0.32 * k, 0.11 * k, at=G(x + s * k * 1.15, 0.05 + 0.055 * k, z + 0.04), mat='boot' if i != 2 else 'amber', bevel=0.03 * k)
            P.box(0.12 * k, 0.15 * k, 0.32 * k, at=G(x + s * k * 1.15, 0.05 + 0.2 * k, z - 0.05), mat='boot' if i != 2 else 'amber', bevel=0.03 * k)
    # the height post: a frame timber set by the way in, notched and dated in paint; the last notch is a long way up
    P.box(0.2, 0.16, 2.35, at=G(2.62, 1.2, 4.35), mat='wood_pale', bevel=0.025, ends='z')
    for i, h in enumerate((0.72, 0.84, 0.95, 1.05, 1.13, 1.24, 1.52)):
        P.box(0.16 if i % 2 else 0.12, 0.02, 0.022, at=G(2.62, h, 4.44), mat='red' if i % 2 else 'navy', bevel=0)
    # a net being mended on the wall side, a float or two, herbs over the table
    P.push(GM(2.85, 0, 2.2, -PI / 2))
    net(P, lambda u, v: (-1.0 + 2.0 * u, 2.05 - 1.45 * v - 0.12 * math.sin(PI * u), 0.02 + 0.28 * v), 6 if lod else 12, 5 if lod else 9, w=0.024)
    for i in range(3 if lod else 6):
        P.ico(0.075, at=G(-0.9 + 0.36 * i * (2 if lod else 1), 2.04 - 0.1 * math.sin(PI * i / 6), 0.06), sub=1, mat=['red', 'amber', 'teal'][i % 3])
    P.pop()
    for i in range(3 if lod else 5):
        P.cyl(0.03, 0.1, 0.34, 5, at=G(1.2 + 0.28 * i, 2.55, -0.72), mat='leaf' if i % 2 else 'thatch', bevel=0)
    crate(P, 0.62, at=G(-2.2, 0.05, 1.6), rot=0.2)
    cask(P, (-2.3, 0.05, 2.7))


# ---------------------------------------------------------------- Port Barnacle: Tarpot Lane, the Careenage

def lane_room(P):
    """the room built across the lane's mouth: two stone piers, a braced and jettied storey of timber and plaster with
    lit windows up and down the lane, a tiled roof (tinted), washing hooks and a hanging sign: a tar pot. The lane runs
    along x under it; it is 6.4 long (z)."""
    from sets.port import chimney, ring_courses, tile_slope, timber_frame, window
    P.ao_dist, P.floor, P.grime, P.atlas = 1.0, True, None, True
    P.lod_bevel = 0.03
    lod = P.lod
    P.push(M(rot=(0, 0, PI / 2)))       # built with the ridge along local X (the game's z)
    W, D = 6.4, 3.0
    z0, z1 = 3.75, 6.15
    for e in (1, -1):
        rows = 5 if lod else 9
        h = 3.6 / rows
        ring_courses(P, e * 2.7, 0, 0.72, 2.5, -0.3, h, rows, mat='stone_quay')
        P.box(0.6, 2.36, 3.6, at=(e * 2.7, 0, 1.5), mat='stone_quay_alt', bevel=0)
        P.box(0.92, 2.75, 0.2, at=(e * 2.7, 0, 3.4), mat='stone_pale', bevel=0.03)
        # knees that carry the floor out over the lane
        for y in (-0.95, 0.95) if lod else (-1.05, 0, 1.05):
            P.timber([V(e * 2.3, y, 2.3), V(e * 1.95, y, 2.95), V(e * 1.35, y, 3.52)], 0.2, 0.2, lambda i: (0, 1, 0), mat='timber', chamfer=0.03)
    for y in (-1.2, 0, 1.2) if lod else (-1.35, -0.8, -0.27, 0.27, 0.8, 1.35):
        P.box(W + 0.35, 0.17, 0.2, at=(0, y, z0 - 0.17), mat='timber_dark', bevel=0.02, ends='x')
    P.box(W + 0.1, D + 0.12, 0.12, at=(0, 0, z0 - 0.02), mat='timber', bevel=0.02)
    P.box(W, D, z1 - z0, at=(0, 0, (z0 + z1) / 2), mat='plaster_warm', bevel=0, grid=0.8)
    for out in (-1, 1):
        P.push(M((0, 0, 0), (0, 0, 0 if out < 0 else PI)))
        timber_frame(P, W, z1 - z0, -D / 2, z0, 6, skip=(1, 4), rail=False, braces=False)
        for i in (0, 2, 3, 5):
            x0 = -W / 2 + W * i / 6
            s = 1 if i in (0, 3) else -1
            P.plank(V(x0 + (0.12 if s > 0 else W / 6 - 0.12), -D / 2 - 0.02, z0 + 0.12), V(x0 + (W / 6 - 0.12 if s > 0 else 0.12), -D / 2 - 0.02, z1 - 0.16), 0.13, 0.13, up=(0, -1, 0), mat='timber', bevel=0.02)
        for i in (1, 4):
            window(P, -W / 2 + W * (i + 0.5) / 6, -D / 2 - 0.03, (z0 + z1) / 2 + 0.05, 0.62, 0.95, shutters=False, box=not lod or i == 1)
        P.pop()
    for e in (1, -1):
        P.push(M((0, 0, 0), (0, 0, e * PI / 2)))
        timber_frame(P, D, z1 - z0, -W / 2, z0, 2, rail=True)
        P.pop()
    rh, ov = 1.65, 0.42
    ridge = z1 + rh
    for sx in (1, -1):
        bm = bmesh.new()
        for (xx, flip) in ((sx * (W / 2 - 0.02), sx < 0),):
            vs = [bm.verts.new((xx, -D / 2, z1)), bm.verts.new((xx, D / 2, z1)), bm.verts.new((xx, 0, ridge))]
            bm.faces.new(vs[::-1] if flip else vs)
        P.add_bm(bm, None, 'plaster_warm')
        P.box(0.13, 0.13, rh - 0.1, at=(sx * (W / 2 + 0.01), 0, z1 + rh / 2 - 0.05), mat='timber', bevel=0.02, ends='z')
        P.box(0.13, D * 0.5, 0.13, at=(sx * (W / 2 + 0.01), 0, z1 + rh * 0.45), mat='timber', bevel=0.02)
    x0, x1 = -W / 2 - ov, W / 2 + ov
    for s in (1, -1):
        bot = (s * (D / 2 + ov), z1 - 0.15)
        ang = math.atan2(ridge - bot[1], D / 2 + ov)
        Ls = math.hypot(D / 2 + ov, ridge - bot[1])
        P.box(x1 - x0, Ls, 0.08, m=M((0, s * (D / 2 + ov) / 2, (ridge + bot[1]) / 2), (-s * ang, 0, 0)), mat='rtile_dark', bevel=0)
        tile_slope(P, x0 + 0.02, x1 - 0.02, (0.0, ridge), bot)
        for sx in (1, -1):
            P.plank(V(sx * (x1 + 0.03), 0, ridge + 0.1), V(sx * (x1 + 0.03), s * (D / 2 + ov + 0.06), z1 - 0.2), 0.28, 0.07, up=(sx, 0, 0), mat='cream', bevel=0.02)
    n = 8 if lod else 15
    for i in range(n):
        P.cyl(0.16, 0.18, (x1 - x0) / n + 0.04, 6 if lod else 8, at=(x0 + (x1 - x0) * i / n - 0.02, 0, ridge + 0.1), rot=(0, PI / 2, 0), mat='rtile_dark', bevel=0.012)
    chimney(P, 1.9, 0.35, z1 + 0.6, ridge + 0.75, w=0.5)
    # a lamp under the floor, over the way through
    P.tube([V(0, 0, z0 - 0.3), V(0, 0, z0 - 0.62)], 0.012, mat='iron', n=4, twist=False)
    lantern(P, (0, 0, z0 - 0.94), glow=1.3)
    P.pop()
    # the sign on the plaza side (+x): a bracket and a little iron tar pot with a drip
    P.box(1.05, 0.07, 0.07, at=G(2.0, 3.3, 1.35), mat='iron', bevel=0.01, ends='x')
    P.tube([G(1.55, 2.85, 1.35), G(1.9, 3.02, 1.35), G(2.2, 3.28, 1.35)], 0.022, mat='iron', n=4, twist=False)
    P.lathe([(0.001, 0), (0.17, 0.03), (0.25, 0.17), (0.2, 0.33), (0.24, 0.37), (0.17, 0.37), (0.001, 0.3)], n=8 if lod else 12, at=G(2.3, 2.62, 1.35), mat='tar')
    P.torus(0.2, 0.014, at=G(2.3, 3.0, 1.35), rot=(PI / 2, 0, 0), mat='iron', n=10, tube=3)
    P.ico(0.04, at=G(2.44, 2.72, 1.52), sub=1, mat='tar', scale=(0.8, 0.8, 2.4))


def mole_wall(P):
    """six metres of the mole (x 2.8 wide, along z, its walked top at y 0): big dressed blocks in courses, worn capstones
    with a rope groove, an iron ring, weed below the tide line. The game stretches it to fit."""
    P.ao_dist, P.floor, P.grime = 0.8, False, None
    lod = P.lod
    rng = P.rng
    L = 6.0
    P.box(2.3, L, 4.8, at=G(0, -2.6, 0), mat='stone_quay_dark', bevel=0)
    hh = [0.85, 0.85, 0.9, 1.0] if not lod else [1.4]
    for s in (1, -1):
        y = -0.32
        for r, h in enumerate(hh):
            z = -L / 2 - (0.45 if r % 2 else 0)
            while z < L / 2 - 0.05:
                ln = rng.uniform(1.0, 1.7) if not lod else rng.uniform(2.0, 3.0)
                a, b = max(z, -L / 2), min(z + ln, L / 2)
                if b - a > 0.15:
                    stone_block(P, 0.55, b - a - 0.03, h - 0.03, at=G(s * (1.12 + 0.05 * r + 0.03 * rng.random()), y - h / 2, (a + b) / 2), mat=('stone_quay' if rng.random() > 0.35 else 'stone_quay_alt'), chamfer=0.07, jitter=0.05)
                z += ln
            y -= h
    # the capstones, two a row, joints broken
    for s in (1, -1):
        z = -L / 2 - (0.6 if s > 0 else 0)
        while z < L / 2 - 0.05:
            ln = rng.uniform(1.1, 1.6) if not lod else 2.0
            a, b = max(z, -L / 2), min(z + ln, L / 2)
            if b - a > 0.15:
                stone_block(P, 1.42, b - a - 0.025, 0.36, at=G(s * 0.72, -0.18 - 0.012 * rng.random(), (a + b) / 2), mat='stone_quay' if rng.random() > 0.4 else 'stone_quay_alt', chamfer=0.05, jitter=0.02)
            z += ln
    for z in (-1.6, 1.9):
        P.torus(0.15, 0.028, at=G(-1.45, -0.62, z), rot=(0, PI / 2, 0.2), mat='iron', n=8 if lod else 12, tube=4)
        P.box(0.1, 0.1, 0.1, at=G(-1.42, -0.46, z), mat='iron', bevel=0.02)
    n1 = Noise(101)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w = n1(x, y, z, 1.0)
        st = np.char.startswith(mat, 'stone')
        c = mix(col, 0x5f7048, np.where(st, 0.75 * step(-0.95, -1.7, y + 0.35 * w), 0))
        c = mix(c, 0x3d5040, np.where(st, 0.6 * step(-1.9, -3.0, y + 0.3 * w), 0))
        return mix(c, 0xf0e8d8, np.where(st, 0.35 * step(0.6, 1.0, nn[:, 1]) * step(-0.3, 0.6, w), 0))
    P.paint = paint


def mole_light(P):
    """the mole's end: a drum of dressed stone with a small white and red light on it, a door, rungs, a railed gallery
    and a lamp room under a copper cap. The drum's top is y 0; the light stands at its middle, 7.8 m to the cap."""
    from sets.port import door
    P.ao_dist, P.floor, P.grime = 0.8, False, None
    P.lod_bevel = 0.03
    lod = P.lod
    rng = P.rng
    n = 9 if lod else 13
    P.cyl(2.25, 2.1, 4.6, n, at=G(0, -4.7, 0), mat='stone_quay_dark', bevel=0)
    for r in range(3 if lod else 5):
        h = 1.4 if lod else 0.86
        y = -h * (r + 0.5) - 0.3
        R = 2.2 + 0.06 * r
        for i in range(n):
            a = 2 * PI * (i + (0.5 if r % 2 else 0)) / n
            stone_block(P, 2 * PI * R / n - 0.04, 0.5, h - 0.03, m=GM(math.sin(a) * R, y, math.cos(a) * R, a), mat='stone_quay' if rng.random() > 0.35 else 'stone_quay_alt', chamfer=0.07, jitter=0.05)
    for i in range(n):
        a = 2 * PI * (i + 0.5) / n
        stone_block(P, 2 * PI * 1.95 / n - 0.03, 1.15, 0.34, m=GM(math.sin(a) * 1.95, -0.17, math.cos(a) * 1.95, a), mat='stone_quay' if i % 3 else 'stone_quay_alt', chamfer=0.05, jitter=0.02)
    P.cyl(1.5, 1.5, 0.3, n, at=G(0, -0.3, 0), mat='stone_quay_alt', bevel=0)
    # the tower: white and red courses, a batter
    m = 10 if lod else 18
    H = 5.3
    R = lambda y: 1.18 - 0.3 * (y / H) ** 0.8
    bands = [0, 0.35, 1.45, 2.5, 3.55, 4.6, H]
    names = ['stone_quay', 'limewash', 'redwash', 'limewash', 'redwash', 'limewash']
    for (a, b, nm) in zip(bands, bands[1:], names):
        P.lathe([(R(a) + (0.12 if nm == 'stone_quay' else 0), a), (R(b) + (0.12 if nm == 'stone_quay' else 0), b)], n=m, at=(0, 0, 0), mat=nm)
    P.lathe([(R(0.35) + 0.12, 0.35), (R(0.35), 0.39)], n=m, mat='stone_quay')
    P.push(GM(0, 0, 0, 0.0))
    door(P, 0, -(R(0) - 0.02), 0.06, w=0.72, h=1.55)
    P.pop()
    for (a, y) in ((0.9, 2.9), (-1.3, 4.0), (2.6, 2.2)):
        P.box(0.3, 0.12, 0.42, m=GM(math.sin(a) * R(y), y, math.cos(a) * R(y), a), mat='glass_w', bevel=0, glow=0.7)
        P.box(0.42, 0.1, 0.08, m=GM(math.sin(a) * (R(y) + 0.02), y - 0.26, math.cos(a) * (R(y) + 0.02), a), mat='stone_pale', bevel=0.012)
    # gallery, rail, lamp room, cap
    P.cyl(1.3, 1.36, 0.16, m, at=G(0, H, 0), mat='stone_pale', bevel=0.03)
    k = 8 if lod else 12
    for i in range(k):
        a = 2 * PI * i / k
        P.box(0.045, 0.045, 0.75, at=G(math.sin(a) * 1.22, H + 0.52, math.cos(a) * 1.22), mat='iron', bevel=0)
    P.torus(1.22, 0.032, at=G(0, H + 0.9, 0), mat='iron', n=k * 2, tube=4)
    P.cyl(0.62, 0.62, 0.25, m, at=G(0, H + 0.16, 0), mat='redwash', bevel=0.02)
    P.cyl(0.54, 0.54, 0.95, 8, at=G(0, H + 0.41, 0), mat='glass', bevel=0, glow=1.5)
    for i in range(8):
        a = 2 * PI * (i + 0.5) / 8
        P.box(0.05, 0.05, 0.95, m=GM(math.sin(a) * 0.55, H + 0.88, math.cos(a) * 0.55, a), mat='iron', bevel=0)
    P.lathe([(0.8, 0), (0.78, 0.07), (0.5, 0.38), (0.2, 0.6), (0.1, 0.64), (0.1, 0.78), (0.001, 0.84)], n=m, at=G(0, H + 1.36, 0), mat='verdigris')
    P.cyl(0.02, 0.012, 0.7, 5, at=G(0, H + 2.15, 0), mat='iron', bevel=0)
    # a bell for fog, a coil and two bollards on the drum
    P.box(0.1, 0.5, 0.1, at=G(0.0, 2.35, -1.3), mat='timber_dark', bevel=0.02)
    P.lathe([(0.001, 0.32), (0.07, 0.3), (0.11, 0.14), (0.19, 0.0), (0.16, 0.0), (0.001, 0.12)], n=8 if lod else 12, at=G(0, 1.92, -1.42), mat='brass')
    for (x, z) in ((1.75, 0.5), (-1.55, 1.05)):
        P.cyl(0.16, 0.13, 0.42, 8, at=G(x, 0, z), mat='iron', bevel=0.02)
        P.cyl(0.21, 0.21, 0.09, 8, at=G(x, 0.42, z), mat='iron', bevel=0.02)
    coil(P, (1.2, 0, -1.5), 0.32, 3)
    n1 = Noise(102)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w = n1(x, y, z, 0.8)
        q = np.char.startswith(mat, 'stone_quay')
        c = mix(col, 0x5f7048, np.where(q, 0.75 * step(-0.95, -1.7, y + 0.35 * w), 0))
        lw = np.char.startswith(mat, 'limewash') | np.char.startswith(mat, 'redwash')
        return mix(c, 0xa99c88, np.where(lw & (y < 5.2), 0.5 * step(0.35, 0.7, w), 0))
    P.paint = paint


def tar_pot(P):
    """the tar pot the lane is named for: an iron cauldron on three stones over a fire, black and shining, a paddle in it,
    a brush across a bucket, drips on the flags"""
    P.ao_dist, P.grime = 0.6, (0.3, 0.3)
    lod = P.lod
    n = 9 if lod else 14
    P.lathe([(0.001, 0.26), (0.32, 0.3), (0.52, 0.5), (0.55, 0.78), (0.48, 0.98), (0.56, 1.06), (0.5, 1.06), (0.43, 0.94), (0.001, 0.92)], n=n, mat='pot')
    P.cyl(0.43, 0.43, 0.02, n, at=G(0, 0.93, 0), mat='tar', bevel=0)
    for (x, z, r) in ((0.1, 0.12, 0.1), (-0.18, -0.08, 0.07), (0.16, -0.16, 0.06)):
        P.ico(r, at=G(x, 0.95, z), sub=1, mat='char', scale=(1, 1, 0.5))
    for k in range(5):
        a = k * 1.257 + 0.3
        stone_block(P, 0.34, 0.24, 0.3, m=GM(math.sin(a) * 0.52, 0.13, math.cos(a) * 0.52, a), mat='stone_dark', chamfer=0.05, jitter=0.08)
    for k in range(5):
        a = k * 1.257 + 0.9
        P.lathe([(0.12, 0), (0.09, 0.12), (0.001, 0.32)], n=5, at=G(math.sin(a) * 0.22, 0.02, math.cos(a) * 0.22), mat='flame' if k % 2 else 'ember', glow=1.4)
        pip(P, (math.sin(a) * 0.75, 0.05, math.cos(a) * 0.75), (math.sin(a) * 0.1, 0.12, math.cos(a) * 0.1), 0.05, 'char')
    pip(P, (0.1, 0.8, 0.0), (0.62, 1.95, 0.25), 0.03, 'wood')
    P.cyl(0.18, 0.21, 0.32, 8, at=G(0.95, 0, 0.35), mat='wood_b', bevel=0.012)
    P.cyl(0.18, 0.18, 0.01, 8, at=G(0.95, 0.27, 0.35), mat='tar', bevel=0)
    P.box(0.62, 0.05, 0.04, at=G(1.0, 0.345, 0.35), rot=(0, 0, 0.5), mat='wood_pale', bevel=0.008)
    P.box(0.16, 0.1, 0.09, at=G(1.24, 0.35, 0.22), rot=(0, 0, 0.5), mat='tar', bevel=0.02)
    for i in range(4 if lod else 9):
        a = i * 2.4
        r = 0.75 + 0.09 * i
        P.cyl(0.05 + 0.03 * (i % 3), 0.04, 0.012, 6, at=G(math.sin(a) * r, 0.0, math.cos(a) * r), mat='tar', bevel=0)


def crab_pots(P):
    """a stack of wicker crab pots, a marker float and its line, 1.5 m across"""
    P.ao_dist, P.grime = 0.5, (0.3, 0.3)
    lod = P.lod
    for (x, y, z, yaw) in ((-0.42, 0, 0.05, 0.1), (0.42, 0, -0.05, 0.4), (0.0, 0.5, 0.0, 0.9)):
        P.push(GM(x, y, z, yaw))
        for k in range(3 if lod else 6):
            zz = -0.36 + 0.72 * k / (2 if lod else 5)
            P.tube([G(-0.32, 0.02, zz), G(-0.3, 0.34, zz), G(0, 0.48, zz), G(0.3, 0.34, zz), G(0.32, 0.02, zz)], 0.017, mat='wood', n=3, twist=False)
        for q in ((-0.31, 0.28), (0.31, 0.28), (0, 0.48)) if lod else ((-0.32, 0.03), (0.32, 0.03), (-0.31, 0.28), (0.31, 0.28), (0, 0.48)):
            P.box(0.03, 0.8, 0.03, at=G(q[0], q[1], 0), mat='wood_b', bevel=0)
        net(P, lambda u, v: (-0.31 + 0.62 * u, 0.03 + (0.32 + 0.14 * math.sin(PI * u)) * v, 0.38), 4, 3, w=0.016)
        P.box(0.66, 0.8, 0.03, at=G(0, 0.015, 0), mat='wood_dark', bevel=0)
        P.pop()
    P.ico(0.17, at=G(0.85, 0.17, 0.45), sub=1 if lod else 2, mat='red')
    P.cyl(0.176, 0.176, 0.07, 8 if lod else 12, at=G(0.85, 0.135, 0.45), mat='paper', bevel=0, ends=False)
    coil(P, (0.75, 0.0, 0.05), 0.22, 2)


def net_rack(P):
    """nets hung to dry on a rack of poles, 4.2 m along x, 2.3 high, floats along the hem"""
    P.ao_dist, P.grime = 0.6, (0.3, 0.2)
    lod = P.lod
    for x in (-2.1, 0.0, 2.1):
        pip(P, (x, -0.2, -0.45), (x + 0.02, 2.35, 0.05), 0.06, 'drift')
        pip(P, (x, -0.2, 0.55), (x - 0.02, 2.35, -0.05), 0.06, 'drift')
        P.lash(tuple(G(x, 2.2, 0)), (0, 0, 1), 0.08, r=0.016, turns=2)
    pip(P, (-2.4, 2.24, 0), (2.4, 2.28, 0), 0.055, 'wood_pale')
    nets = ((-1.95, 1.9, 0.0, 'rope'), (0.05, 1.95, 0.0, 'teal'))
    for (x0, w, _, m) in nets:
        for s in (1, -1):
            net(P, lambda u, v, s=s: (x0 + w * u, 2.27 - (1.75 - 0.18 * math.sin(u * 5)) * v, s * (0.06 + 0.34 * v + 0.05 * math.sin(u * 7) * v)), 6 if lod else 12, 5 if lod else 10, w=0.022, mat=m)
            for i in range(3 if lod else 6):
                u = (i + 0.5) / (3 if lod else 6)
                P.ico(0.06, at=G(x0 + w * u, 0.5 + 0.18 * math.sin(u * 5), s * 0.42), sub=0 if lod else 1, mat='amber' if m == 'rope' else 'red')


def work_bench(P):
    """a shipwright's bench, 2.2 m along x: a vice, a plane and its shavings, a half-made oar on it, adze and saw hung at
    the end, an offcuts box under"""
    P.ao_dist, P.grime = 0.6, (0.3, 0.2)
    for k in range(3):
        P.box(2.2, 0.24, 0.08, at=G(0, 0.86, -0.25 + 0.25 * k), mat='wood_pale' if k != 1 else 'wood', bevel=0.015, ends='x')
    for (x, z) in ((-0.95, -0.28), (0.95, -0.28), (-0.95, 0.28), (0.95, 0.28)):
        P.box(0.11, 0.11, 0.84, at=G(x, 0.42, z), mat='timber', bevel=0.018, ends='z')
    P.box(1.9, 0.09, 0.1, at=G(0, 0.25, 0.28), mat='timber', bevel=0.015, ends='x')
    P.box(1.9, 0.09, 0.1, at=G(0, 0.25, -0.28), mat='timber', bevel=0.015, ends='x')
    P.box(0.12, 0.3, 0.26, at=G(-0.98, 0.9, 0.42), mat='iron', bevel=0.02)
    P.post(G(-0.9, 0.95, -0.12), G(1.5, 0.98, -0.05), 0.035, mat='wood', n=6, taper=0.9, wobble=0)
    P.box(0.62, 0.15, 0.04, at=G(1.35, 0.97, -0.06), mat='wood', bevel=0.012, ends='x')
    P.box(0.3, 0.09, 0.1, at=G(0.1, 0.96, 0.2), mat='timber_dark', bevel=0.015, ends='x')
    for i in range(4 if P.lod else 11):
        P.torus(0.05, 0.012, at=G(-0.5 + 0.14 * i, 0.03 if i % 3 else 0.92, 0.42 + 0.13 * math.sin(i * 2.0) if i % 3 else 0.3), rot=(i, i * 0.7, 0), mat='paper_b', n=6, tube=3)
    P.box(0.05, 0.5, 0.18, at=G(1.13, 0.62, 0.0), mat='iron', bevel=0.005)
    P.box(0.06, 0.16, 0.2, at=G(1.14, 0.62, 0.3), mat='wood_dark', bevel=0.02)
    crate(P, 0.5, at=G(-0.3, 0.0, 0.0), rot=0.1)


# ---------------------------------------------------------------- Stiltwick: decks, the mast and the nest

def stilt_deck(P):
    """a 4 x 4 m bay of a deck on stilts, floor at y 0: boards butted end to end on three beams, two that do not match,
    rope at the corners. The game stretches it a little to fit a platform."""
    P.ao_dist, P.floor, P.grime = 0.6, False, None
    lod = P.lod
    rng = P.rng
    n = 14
    w = 4.0 / n
    if lod:  # (the phone's: whole boards, square edged; there are thirty bays of it)
        for i in range(7):
            P.box(4.0 / 7 - 0.03, 3.982, 0.08, at=G(-2.0 + (i + 0.5) * 4.0 / 7, -0.045, 0), mat='drift' if i == 2 else 'wood_alt' if i % 2 else 'wood', bevel=0, ends='y')
        for z in (-1.75, 1.75):
            P.box(4.0, 0.16, 0.2, at=G(0, -0.19, z), mat='timber_dark', bevel=0, ends='x')
        return
    for i in range(n):
        x = -2.0 + w * (i + 0.5)
        cut = [-0.9, 0.35, 1.0][i % 3] + rng.uniform(-0.15, 0.15)
        for (a, b) in ((-2.0, cut), (cut, 2.0)):
            nm = 'wood' if rng.random() > 0.4 else 'wood_alt'
            if i in (3, 10) and a < -1.5:
                nm = 'drift' if i == 3 else 'wood_pale'
            P.box(w - 0.022, b - a - 0.018, 0.08, at=G(x, -0.04 - 0.008 * rng.random(), (a + b) / 2), mat=nm, bevel=0.014, ends='y')
    for z in (-1.75, 0.0, 1.75):
        P.box(4.0, 0.16, 0.2, at=G(0, -0.19, z), mat='timber_dark', bevel=0.025, ends='x')


def stilt_leg(P):
    """a stilt: 12 m of trunk down from y 0, a head wrapped in rope, two braces, weed at the tide line (4.5 to 7 down)"""
    P.ao_dist, P.floor, P.grime = 0.6, False, None
    lod = P.lod
    P.post(G(0.1, -12, 0.05), G(0, 0.0, 0), 0.21, mat='wood_b', n=5 if lod else 9, taper=0.8, wobble=0.05)
    if not lod:
        P.lash(tuple(G(0, -0.42, 0)), (0, 0, 1), 0.17, r=0.026, turns=3)
    for i in range(1 if lod else 6):
        a = i * 1.05
        P.box(0.12, 0.02, 0.5, m=GM(math.sin(a) * 0.21, -5.4 - 0.12 * (i % 3), math.cos(a) * 0.21, a) @ M(rot=(0.12, 0, 0)), mat='weed' if i % 2 else 'weed_alt', bevel=0)

    def paint(p, nn, col, mat):
        y = p[:, 1]
        c = mix(col, 0x4d5a3c, np.where(np.char.startswith(mat, 'wood'), 0.7 * step(-3.6, -5.2, y), 0))
        return c
    P.paint = paint


def nest_mast(P):
    """the loft's mast and the way up it: a ship's mainmast stepped through the deck, wedge treads pinned round it with a
    rope rail, up to the crow's nest: a railed deck with a scrap of striped awning, a stool, a spyglass on a pin, a bell.
    Origin at the mast on the loft's deck; the treads start at -x and climb 8.2 (radius 2.4)."""
    P.ao_dist, P.floor, P.grime = 0.8, False, None
    P.lod_bevel = 0.02
    lod = P.lod
    R, rise = 2.4, 8.2
    turn = rise / (0.45 * R)
    a0 = -PI / 2
    a1 = a0 + turn
    P.post(G(0, -12, 0), G(0.05, 3.0, 0), 0.6, mat='wood_b', n=8 if lod else 12, taper=0.93, wobble=0.02)
    P.post(G(0.05, 3.0, 0), G(0, rise + 7.4, 0), 0.54, mat='wood_b', n=8 if lod else 12, taper=0.52, wobble=0.02)
    for y in (0.25, 2.9, 5.6, 8.0, 11.5):
        r = 0.58 - 0.018 * y
        P.cyl(r + 0.035, r + 0.03, 0.14, 10 if lod else 14, at=G(0.03, y, 0), mat='iron', bevel=0.012, ends=False)
    P.lash(tuple(G(0.03, 4.4, 0)), (0, 0, 1), 0.52, r=0.035, turns=4)
    # treads: planks out of the mast, each on a pin and a knee; every board a hair different
    m = 24 if lod else 34
    rail = []
    for i in range(m):
        k = (i + 0.5) / m
        a, y = a0 + turn * k, rise * k + 0.05
        P.push(GM(math.sin(a) * 1.8, y, math.cos(a) * 1.8, a + PI / 2))
        # local: x across the tread is toward the mast... z the way round
        run = 2.4 * turn / m
        P.box(2.72, run * 1.25, 0.09, at=G(0, -0.045, 0), mat='wood' if i % 3 else 'wood_alt', bevel=0.016, ends='x')
        P.box(2.5, 0.11, 0.14, at=G(0, -0.15, 0), mat='timber_dark', bevel=0.02 if not lod else 0, ends='x')
        P.pop()
        if i % 4 == 2:
            o = 3.02
            pip(P, (math.sin(a) * o, y - 0.1, math.cos(a) * o), (math.sin(a) * (o + 0.05), y + 0.95, math.cos(a) * (o + 0.05)), 0.045, 'wood_dark', n=5)
            rail.append((a, y + 0.9))
    for (b0, y0), (b1, y1) in zip(rail, rail[1:]):
        q = 4 if lod else 6
        P.tube([G(math.sin(b0 + (b1 - b0) * j / q) * 3.05, y0 + (y1 - y0) * j / q - 0.1 * math.sin(PI * j / q), math.cos(b0 + (b1 - b0) * j / q) * 3.05) for j in range(q + 1)], 0.026, mat='rope', n=3 if lod else 4, twist=not lod)
    # the nest
    nx = math.sin(a1) * R + math.cos(a1) * 1.7
    nz = math.cos(a1) * R - math.sin(a1) * 1.7
    P.push(GM(nx, rise, nz))
    deck_boards(P, 3.8, 3.4, 0.0, t=0.09, n=8 if lod else 14, ragged=0.12)
    for x in (-1.5, 0.0, 1.5):
        P.box(0.16, 3.4, 0.18, at=G(x, -0.18, 0), mat='timber_dark', bevel=0.025, ends='y')
    # the way in is on the side the treads arrive from; everything else is railed, sailcloth laced to the rails
    side_in = (-nx, -nz)
    corners = [(-1.75, -1.55), (1.75, -1.55), (1.75, 1.55), (-1.75, 1.55)]
    arrive = (math.sin(a1) * R - nx, math.cos(a1) * R - nz)
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        pip(P, (a[0], -0.3, a[1]), (a[0], 2.35 if a[1] < 0 else 2.0, a[1]), 0.065, 'wood_dark')
        # skip the side nearest where the treads come up
        near = min(range(4), key=lambda j: math.hypot((corners[j][0] + corners[(j + 1) % 4][0]) / 2 - arrive[0], (corners[j][1] + corners[(j + 1) % 4][1]) / 2 - arrive[1]))
        if i == near:
            continue
        pip(P, (a[0], 0.95, a[1]), (b[0], 0.95, b[1]), 0.05, 'wood')
        pip(P, (a[0], 0.5, a[1]), (b[0], 0.5, b[1]), 0.035, 'wood')
        P.sheet(4 if lod else 8, 2, lambda u, v, a=a, b=b: G(a[0] + (b[0] - a[0]) * (0.04 + 0.92 * u), 0.9 - 0.78 * v - 0.03 * math.sin(u * 22), a[1] + (b[1] - a[1]) * (0.04 + 0.92 * u)), lambda i, j: 'sail_old' if i % 4 else 'red', thick=0.025)
    P.sheet(6 if lod else 10, 4, lambda u, v: G(-1.95 + 3.9 * u, 2.36 - 0.36 * v - 0.1 * math.sin(PI * u) * math.sin(PI * v), -1.75 + 3.5 * v), lambda i, j: 'red' if i % 2 else 'canvas', thick=0.03)
    # what a lookout needs: a stool, a glass on a pin, a bell with a lanyard, a jar of humbugs
    P.cyl(0.19, 0.19, 0.07, 8, at=G(0.75, 0.42, -0.6), mat='wood_pale', bevel=0.012)
    for k in range(3):
        a = k * 2.09
        pip(P, (0.75 + 0.2 * math.sin(a), 0, -0.6 + 0.2 * math.cos(a)), (0.75 + 0.1 * math.sin(a), 0.43, -0.6 + 0.1 * math.cos(a)), 0.026)
    pip(P, (1.68, 0.9, -0.5), (1.68, 1.18, -0.5), 0.03, 'iron')
    P.cyl(0.06, 0.045, 0.62, 8, m=along(G(1.45, 1.16, -0.52), G(2.1, 1.28, -0.4)), mat='brass', bevel=0.008)
    P.lathe([(0.001, 0.3), (0.06, 0.28), (0.1, 0.13), (0.17, 0.0), (0.14, 0.0), (0.001, 0.1)], n=8 if lod else 12, at=G(1.62, 1.55, -1.4), mat='brass')
    P.cyl(0.07, 0.07, 0.16, 7, at=G(1.25, 0.0, -1.2), mat='water', bevel=0.01)
    P.pop()
    # knees from the mast to the nest
    for e in (1, -1):
        P.timber([G(0.2 * math.copysign(1, nx), rise - 3.4, 0.1 * e), G(nx * 0.55 + e * 0.5, rise - 1.5, nz * 0.5), G(nx + e * 1.2, rise - 0.27, nz + 0.6)], 0.22, 0.22, lambda i: (0, 1, 0), mat='timber', chamfer=0.03)


def fish_stall(P):
    """a fishmonger's trestle, 2.6 m along x, front +z: a slab of ice in a tray, the morning's fish laid nose to tail,
    a crab trying to leave, a scale, a tally of chalk strokes on a board"""
    P.ao_dist, P.grime = 0.6, (0.3, 0.2)
    lod = P.lod
    P.box(2.6, 0.95, 0.08, at=G(0, 0.86, 0), mat='wood', bevel=0.02, ends='x')
    for x in (-1.05, 1.05):
        for s in (1, -1):
            P.plank(G(x - 0.05, 0.0, s * 0.36), G(x + 0.02, 0.84, s * 0.22), 0.1, 0.07, up=(1, 0, 0), mat='wood_dark', bevel=0.012)
    P.box(2.6, 0.05, 0.4, at=G(0, 0.62, 0.45), mat='teal', bevel=0.012)
    P.box(1.75, 0.8, 0.1, at=G(-0.3, 0.94, 0.0), mat='water', bevel=0.03)
    for i in range(7 if lod else 14):
        P.ico(0.07, at=G(-1.05 + P.rng.random() * 1.5, 0.99, -0.32 + P.rng.random() * 0.64), sub=0, mat='paper')
    n = 5 if lod else 8
    for i in range(n):
        x = -1.0 + 1.45 * i / (n - 1)
        P.push(GM(x, 1.03, 0.02 * (i % 3), 0.12 * math.sin(i * 2)) @ M(rot=(0, 0.2, 0)))
        P.ico(0.3, at=(0, 0, 0), sub=1, mat=['fish_b', 'fish_a', 'fish_b'][i % 3], scale=(0.24, 0.95, 0.18))
        P.lathe([(0.0001, 0), (0.09, 0.14)], n=4, m=along(V(0, 0.24, 0), V(0, 0.42, 0)), mat=['fish_b', 'fish_a', 'fish_b'][i % 3])
        P.pop()
    # the crab, two legs over the edge
    P.ico(0.13, at=G(0.72, 0.99, 0.36), sub=1, mat='red', scale=(1.3, 1, 0.5))
    for s in (1, -1):
        P.ico(0.06, at=G(0.72 + s * 0.2, 1.02, 0.48), sub=1, mat='red')
        for k in range(3):
            P.tube([G(0.72 + s * 0.1, 0.98, 0.34 - 0.07 * k), G(0.72 + s * 0.24, 1.03, 0.34 - 0.08 * k), G(0.72 + s * 0.3, 0.9, 0.34 - 0.09 * k)], 0.014, mat='red', n=3, twist=False)
    # the scale
    pip(P, (1.08, 0.9, -0.2), (1.08, 1.55, -0.2), 0.022, 'brass')
    P.box(0.52, 0.025, 0.03, at=G(1.08, 1.53, -0.2), rot=(0, 0.1, 0), mat='brass', bevel=0)
    for s in (1, -1):
        P.cyl(0.1, 0.13, 0.04, 8, at=G(1.08 + s * 0.25, 1.2 - s * 0.03, -0.2), mat='brass', bevel=0)
        P.tube([G(1.08 + s * 0.25, 1.24 - s * 0.03, -0.2), G(1.08 + s * 0.25, 1.53 - s * 0.03, -0.2)], 0.008, mat='rope', n=3, twist=False)
    P.box(0.5, 0.03, 0.4, at=G(-1.0, 1.3, -0.42), rot=(-0.15, 0, 0), mat='char', bevel=0.012)
    for i in range(6):
        P.box(0.014, 0.01, 0.14, at=G(-1.16 + 0.05 * i, 1.32, -0.395), mat='paper', bevel=0)
    pip(P, (-1.2, 0.9, -0.45), (-1.2, 1.5, -0.47), 0.02)
    cask(P, (1.75, 0, 0.1), 0.8, 0.3)


# ---------------------------------------------------------------- Driftwood: the arch, the nest, the Great Driftwood

PAL.update({'stone_drift': 0xc08a5c, 'silver': 0xc9bba2, 'silver_alt': 0xb8a98f, 'silver_dark': 0x8a7a64, 'egg': 0xd8e4d8, 'straw': 0xd9c07c})


def drift_arch(P):
    """the arch from Nest Head to the stack: the island's own banded sandstone, worn through by the sea. Origin at the
    head's brow, +z the way to the stack, 17.6 m long and 0.7 lower there; turf along both lips, a path worn between."""
    P.ao_dist, P.floor, P.grime = 2.2, False, None
    lod = P.lod
    n1, n2 = Noise(111), Noise(112)
    L, fall = 17.6, 0.7
    F = Grid((-3.4, -7.6, -2.4), (3.4, 1.4, L + 2.4), 0.22 if lod else 0.15)
    t = np.clip(F.z / L, 0, 1)
    top = -fall * t + 0.5 * np.sin(t * PI)
    e = np.abs(2 * t - 1)
    thick = 1.55 + 2.9 * e ** 1.9 + 2.6 * step(0.86, 1.0, e)
    under = -0.38 * np.clip(-(F.y - top) / np.maximum(thick, 1), 0, 1)          # narrower below
    w = 1.55 * (1 + 0.32 * e ** 2) + 0.18 + under * (1 - 0.6 * e) + 0.1 * np.sin(F.z * 1.1) * step(0, 1.5, top - F.y)
    dx = np.abs(F.x) - w
    dy = np.maximum(F.y - top, (top - thick) - F.y)
    r = 0.35
    h = np.sqrt(np.maximum(dx + r, 0) ** 2 + np.maximum(dy + r, 0) ** 2) + np.minimum(np.maximum(dx + r, dy + r), 0) - r
    # beds: hard ones stand out, soft ones are eaten back
    v = F.y + 0.05 * F.z + 0.25 * n1(F.x, F.y, F.z, 2.6)
    bed = np.sin(v * 6.3) * 0.6 + np.sin(v * 2.7 + 1) * 0.4
    side = step(0.05, 0.5, top - F.y)
    h = h - side * (0.13 * bed + 0.16 * n1(F.x, F.y * 2, F.z, 1.2) + 0.06 * n2(F.x, F.y, F.z, 0.45)) - (1 - side) * 0.015 * n2(F.x, F.y, F.z, 0.6)
    h = np.maximum(h, F.y - top - 0.02)
    sculpt.add(P, F, h, 1500 if lod else 5200, 'stone_drift', keep=lambda c, n: not ((c[2] < -1.9 or c[2] > L + 1.9) and abs(n[2]) > 0.8))

    def paint(p, nn, col, mat):
        x, y, z = p.T
        s = mat == 'stone_drift'
        tt = np.clip(z / L, 0, 1)
        d = (-fall * tt + 0.5 * np.sin(tt * PI)) - y
        w = n1(x, y, z, 1.4)
        vv = y + 0.05 * z + 0.25 * n1(x, y, z, 2.6)
        c = mix(col, 0x8f5a3a, np.where(s, 0.55 * step(0.1, -0.7, np.sin(vv * 6.3)), 0))
        c = mix(c, 0xe2b07c, np.where(s, 0.45 * step(0.5, 1.0, np.sin(vv * 6.3)), 0))
        ee = np.abs(2 * tt - 1)
        lip = step(0.75, 1.15, np.abs(x) - 0.22 * ee + 0.25 * w) * step(0.55, 0.1, d + 0.3 * np.abs(n2(x, y, z, 0.7)))
        c = mix(c, 0x7fb53c, np.where(s, 0.95 * lip, 0))
        path = step(1.0, 0.5, np.abs(x) + 0.25 * w) * (nn[:, 1] > 0.7) * (d < 0.3)
        c = mix(c, 0xd8b48a, np.where(s, 0.6 * path, 0))
        return mix(c, 0x4f6a4a, np.where(s, 0.5 * step(-6.5, -9.0, y + w), 0))
    P.paint = paint
    # flat stones let into the path, and the posts of a rope somebody strung on the windward side
    rng = P.rng
    for i in range(8 if lod else 13):
        z = 0.8 + 16 * i / (7 if lod else 12)
        tt = z / L
        y = -fall * tt + 0.5 * math.sin(tt * PI)
        stone_block(P, rng.uniform(0.6, 0.85), rng.uniform(0.45, 0.6), 0.16, m=GM(rng.uniform(-0.3, 0.3), y - 0.045, z, rng.uniform(-0.5, 0.5)), mat='stone_warm', chamfer=0.04, jitter=0.08)
    posts = []
    for i in range(5):
        z = 1.4 + 14.8 * i / 4
        tt = z / L
        y = -fall * tt + 0.5 * math.sin(tt * PI)
        x = -1.52 * (1 + 0.2 * abs(2 * tt - 1))
        pip(P, (x, y - 0.4, z), (x - 0.03, y + 0.95, z + 0.03), 0.06, 'drift')
        posts.append((x, y + 0.85, z))
    for a, b in zip(posts, posts[1:]):
        P.rope(G(*a), G(*b), sag=0.22, r=0.022)


def gull_nest(P):
    """the great gull's nest: a woven ring of wreck timbers and branches 5.4 m across, open at +z, lined with straw and
    sailcloth; two speckled eggs, and what the bird has taken: a ladle, a brass button as big as a plate, a boot, a
    ship's wheel with a spoke gone. Clear in the middle."""
    P.ao_dist, P.grime = 0.8, (0.3, 0.3)
    lod = P.lod
    rng = P.rng
    n = 30 if lod else 74
    gap = 0.5
    for i in range(n):
        a = gap + (2 * PI - 2 * gap) * (i / (n - 1)) + rng.uniform(-0.05, 0.05)
        lay = i % 3
        r = 2.35 + [0.1, 0.35, -0.08][lay] + rng.uniform(-0.08, 0.08)
        y = [0.12, 0.38, 0.66][lay] + rng.uniform(-0.05, 0.1)
        L = rng.uniform(1.3, 2.3)
        yaw = a + PI / 2 + rng.uniform(-0.35, 0.35)
        d = (math.sin(yaw), rng.uniform(-0.16, 0.2), math.cos(yaw))
        c = (math.sin(a) * r, y, math.cos(a) * r)
        rr = rng.uniform(0.045, 0.13)
        pip(P, tuple(c[k] - d[k] * L / 2 for k in range(3)), tuple(c[k] + d[k] * L / 2 for k in range(3)), rr, ['timber_sea', 'silver', 'timber_sea_alt', 'bark'][i % 4], n=4 if lod else 5, taper=0.7)
    for i in range(12 if lod else 26):
        a = gap + (2 * PI - 2 * gap) * rng.random()
        r = 1.95 + rng.uniform(-0.1, 0.15)
        P.ico(0.34, at=G(math.sin(a) * r, 0.12, math.cos(a) * r), sub=0 if lod else 1, mat='straw' if i % 3 else 'thatch_dark', scale=(1.3, 1.1, 0.5), jitter=0.4)
    for (x, z, t) in ((-0.35, -1.45, 0.3), (0.42, -1.55, -0.25)):
        P.push(GM(x, 0.36, z) @ M(rot=(0.2, t, 0)))
        P.ico(0.36, sub=1 if lod else 2, mat='egg', scale=(0.82, 0.82, 1.12))
        for k in range(4 if lod else 11):
            a, b = rng.random() * 6.28, rng.uniform(-0.6, 1.0)
            c = math.sqrt(1 - b * b)
            P.ico(0.045, at=(0.295 * c * math.cos(a), 0.295 * c * math.sin(a), 0.4 * b), sub=0, mat='bark')
        P.pop()
    # the takings
    P.cyl(0.24, 0.24, 0.05, 10 if lod else 16, m=along(G(1.55, 0.34, -0.75), G(1.3, 0.62, -0.55)), mat='brass', bevel=0.015)
    for (dx, dy) in ((0.06, 0.06), (-0.06, -0.06), (0.06, -0.06), (-0.06, 0.06)):
        P.cyl(0.022, 0.022, 0.012, 5, m=along(G(1.505 + dx * 0.5, 0.385 + dy, -0.715 + dx * 0.4), G(1.25, 0.67, -0.51)), mat='char', bevel=0)
    pip(P, (-1.6, 0.25, -0.6), (-1.35, 0.95, -0.95), 0.025, 'iron')
    P.ico(0.12, at=G(-1.62, 0.22, -0.57), sub=1, mat='iron', scale=(1, 1, 0.6))
    P.push(GM(-1.95, 0.72, 0.55, 1.35) @ M(rot=(-0.35, 0, 0)))
    P.torus(0.42, 0.035, rot=(PI / 2, 0, 0), mat='wood_dark', n=12 if lod else 20, tube=5)
    P.cyl(0.09, 0.09, 0.1, 8, at=(0, 0.05, 0), rot=(PI / 2, 0, 0), mat='brass', bevel=0.012)
    for k in range(6):
        if k == 1:
            continue
        a = k * PI / 3
        P.box(0.035, 0.035, 0.98 / 2 + 0.08, at=(math.sin(a) * 0.3, 0, math.cos(a) * 0.3), rot=(0, a, 0), mat='wood_dark', bevel=0)
    P.pop()
    P.box(0.13, 0.3, 0.11, at=G(1.75, 0.45, 0.35), rot=(0.3, 0.2, 0.4), mat='boot', bevel=0.03)
    P.box(0.13, 0.14, 0.26, at=G(1.79, 0.6, 0.24), rot=(0.3, 0.2, 0.4), mat='boot', bevel=0.03)


GREAT = [(-5.6, -2.33, 19.8), (-3.2, 0.4, 12.4), (-1.6, 1.7, 7.4), (-0.4, 2.9, 2.2), (0, 4.2, 0)]


def great_driftwood(P):
    """the Great Driftwood: the tree the island is named for, silver with salt. A long twisted trunk with a flat worn
    along the top, up to a root plate that stands on four roots and throws the rest at the sky. Origin under the root
    plate; the trunk runs away along +z. Names and one pair of small hands are cut and painted at its foot."""
    P.ao_dist, P.floor, P.grime = 1.5, False, None
    lod = P.lod
    n1, n2 = Noise(121), Noise(122)
    F = Grid((-7.6, -3.4, -5.4), (4.8, 9.4, 21.0), 0.21 if lod else 0.14)
    rs = [0.95, 1.08, 1.22, 1.36, 1.5]
    tr = F.chain(GREAT, rs, 0.4)
    # twist: ropes of grain wind round it
    d, side = None, None
    ax = np.array(GREAT[3]) - np.array(GREAT[0]); ax /= np.linalg.norm(ax)
    sd = np.cross([0, 1, 0], ax); sd /= np.linalg.norm(sd)
    up = np.cross(ax, sd)
    s, u, v = F.frame(GREAT[3], (tuple(ax), tuple(sd), tuple(up)))
    ang = np.arctan2(u, v)
    twist = np.sin(ang * 5 + s * 0.42 + 0.7 * n1(F.x, F.y, F.z, 3))
    h = tr - 0.13 * twist
    # snapped boughs along the trunk
    for (k, a, L, r) in ((0.35, 1.2, 1.3, 0.34), (0.55, -1.25, 1.7, 0.36), (0.8, 1.35, 1.0, 0.3), (0.2, -1.1, 1.0, 0.28)):
        p = np.array(GREAT[0]) * (1 - k) + np.array(GREAT[3]) * k + up * 0.25
        q = p + (sd * math.sin(a) + up * math.cos(a) * 0.8 - ax * 0.35) * (L + 1.0)
        b = F.capsule(tuple(p), tuple(q), r, r * 0.6)
        h = smin(h, b, 0.35)
    # the flat along the top, where it is walked
    line = None
    for i in range(3):
        a, b = np.array(GREAT[i]), np.array(GREAT[i + 1])
        r = rs[i] + (rs[i + 1] - rs[i]) * 0.5
        ex = (b - a) / np.linalg.norm(b - a)
        nx = np.array([0, 1, 0]) - ex * ex[1]
        nx /= np.linalg.norm(nx)
        q = F.frame(tuple(a), (tuple(ex), tuple(nx)))
        inn = (q[0] > -0.1) & (q[0] < np.linalg.norm(b - a) + 0.1)
        pl = np.where(inn, q[1] - (0.95 + 0.55 * (i + 0.5) / 4) * 0.98 - 0.05, -9)
        line = pl if line is None else np.maximum(line, pl)
    # the root plate and its legs
    plate = F.ball((0, 4.15, -0.1), 1.0, (1.95, 1.25, 1.75))
    h = smin(h, plate, 0.7)
    for (dx, dz, bend) in ((-3.4, -1.6, 0.6), (3.2, -1.9, -0.5), (-1.7, -3.9, 0.3), (2.1, 2.7, -0.4)):
        c = F.chain([(dx * 1.03, -3.2, dz * 1.03), (dx, -0.9, dz), (dx * 0.95 + bend, 1.6, dz * 0.8), (dx * 0.25, 4.0, dz * 0.2)], [0.42, 0.34, 0.42, 0.7], 0.3)
        h = smin(h, c, 0.6)
    roots = [(0.3, 3.9, 2.8), (1.4, 3.2, 3.4), (2.5, 4.6, 2.3), (3.6, 3.6, 3.0), (4.8, 2.8, 3.5), (5.7, 4.3, 2.6), (0.9, 2.2, 3.6), (2.0, 1.6, 3.0), (4.2, 1.9, 3.6), (5.3, 1.4, 2.8), (3.1, 2.4, 2.2)]
    for j, (a, uu, L) in enumerate(roots):
        thin = 0.75 if j > 5 else 1.0
        k = 0.4 * math.sin(j * 2.4)
        pts = [(0, 4.1, 0), (math.sin(a) * L * 0.5, 4.2 + uu * 0.28, math.cos(a) * L * 0.32), (math.sin(a + 0.15 + k * 0.3) * L * 0.82, 4.2 + uu * 0.62, math.cos(a + 0.15) * L * 0.5), (math.sin(a + 0.3 + k) * L, 4.2 + uu * 0.92, math.cos(a + 0.3 + k) * L * 0.6)]
        h = smin(h, F.chain(pts, [0.62 * thin, 0.4 * thin, 0.24 * thin, 0.09], 0.15), 0.35)
    h = np.maximum(h, np.where((F.z > 2.0), line, -9))
    h = np.maximum(h, np.where((np.sqrt(F.x ** 2 + F.z ** 2) < 1.45) & (F.y > 4.9), F.y - 5.16, -9) * (F.z > -1.2) + np.where(F.z > -1.2, 0, -9))
    h = h + 0.04 * n2(F.x, F.y, F.z, 0.5) * np.where(F.z > 2, step(0.0, 0.4, -line), 1)
    sculpt.add(P, F, h, 2700 if lod else 8800, 'silver', keep=lambda c, n: c[1] > -3.0)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        g = Grid.at(p)
        ss, uu, vv = g.frame(GREAT[3], (tuple(ax), tuple(sd), tuple(up)))
        an = np.arctan2(uu, vv)
        tw = np.sin(an * 5 + ss * 0.42 + 0.7 * n1(x, y, z, 3))
        fine = np.sin(an * 17 + ss * 1.1 + 2.0 * n1(x, y, z, 1.5))
        w = n1(x, y, z, 1.6)
        m = mat == 'silver'
        on = m & (z > 1.6)
        c = mix(col, 0x7c6a54, np.where(on, 0.6 * step(-0.2, -0.95, tw), 0))
        c = mix(c, 0x96846a, np.where(m, 0.35 * step(0.3, 0.9, fine), 0))
        c = mix(c, 0xf0e8d6, np.where(m, 0.5 * step(0.5, 1.0, nn[:, 1]) * step(-0.5, 0.5, w), 0))
        c = mix(c, 0x6f7a50, np.where(m, 0.55 * step(-0.4, -1.8, y + 0.5 * w), 0))
        return c
    P.paint = paint
    # cut into the trunk's side near the foot, where a child can reach: a heart, tally marks and two small painted hands
    q = np.array(GREAT[1]) * 0.55 + np.array(GREAT[2]) * 0.45
    fx = -sd if sd[0] > 0 else sd       # the lagoon side
    P.push(M((0, 0, 0)))
    for (o, hgt, colr) in ((0.0, 0.15, 'red'), (0.55, 0.05, 'teal')):
        c = q + ax * o + up * hgt + fx * 1.22
        for (da, db, r) in ((0, 0, 0.1), (-0.09, 0.13, 0.035), (-0.03, 0.17, 0.035), (0.04, 0.17, 0.035), (0.1, 0.12, 0.035), (0.13, 0.0, 0.035)):
            pp = c + ax * da + up * db
            P.cyl(r, r * 0.9, 0.05, 6, m=along(G(*(pp - fx * 0.02)), G(*(pp + fx))), mat=colr, bevel=0, ends=False)
    P.pop()


def boat_roof(P):
    """the longboat turned over on trestles at the camp's green: a clinker hull, keel to the sky, red with a cream sheer;
    lamp, bench and a slung cot under it. Origin on the ground under its middle, bow at -z; gunwales at y 1.8."""
    P.ao_dist, P.grime = 0.9, (0.5, 0.25)
    P.lod_bevel = 0.03
    lod = P.lod
    H = boat.Hull(6.4, 2.75, 1.05, transom=0.62, fine=0.52, sheer=0.16, rocker=0.5, tumble=0.72)
    # (turned over: bow to -z, that is Blender +Y after the turn)
    P.push(M((0, 0, 2.98), (0, PI, 0)))
    n = 9 if lod else 15
    boat.planking(P, H, strakes=4 if lod else 6, n=n, mats=('hullred', 'hullred_alt'), top_mat='cream')
    boat.lining(P, H, n=6 if lod else 10, rows=3 if lod else 4, mat='hull')
    boat.backbone(P, H, n=n, w=0.13, d=0.2, stem_up=0.1)
    boat.gunwales(P, H, n=n, w=0.1, d=0.08)
    boat.transom(P, H)
    boat.ribs(P, H, [0.18, 0.38, 0.58, 0.76] if lod else [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84], w=0.07, d=0.06, seg=4 if lod else 6)
    P.pop()
    for z in (-1.4, 1.7):
        for s in (1, -1):
            pip(P, (s * 1.3, -0.25, z), (s * 1.02, 1.9, z), 0.095, 'drift', n=6)
            pip(P, (s * 0.7, -0.2, z + 0.5), (s * 1.05, 1.55, z + 0.04), 0.06, 'drift')
        pip(P, (-1.45, 1.78, z), (1.45, 1.78, z), 0.085, 'drift', n=6)
        for s in (1, -1):
            P.lash(tuple(G(s * 1.08, 1.72, z)), (0, 0, 1), 0.1, r=0.02, turns=3)
    # a cot slung between the trestles, a bench of a plank on two rounds
    P.sheet(5 if lod else 9, 3, lambda u, v: G(-0.95 + 0.7 * v, 1.0 - 0.3 * math.sin(PI * u) - 0.12 * math.sin(PI * v), -1.35 + 3.0 * u), lambda i, j: 'canvas' if i % 3 else 'teal', thick=0.03)
    for (z, zz) in ((-1.35, -1.4), (1.65, 1.7)):
        for x in (-0.95, -0.25):
            P.tube([G(x, 1.0, z), G(-0.6, 1.72, zz)], 0.016, mat='rope', n=3, twist=False)
    P.box(0.36, 1.7, 0.08, at=G(0.85, 0.46, 0.2), mat='wood_pale', bevel=0.02, ends='y')
    for z in (-0.4, 0.8):
        P.cyl(0.16, 0.16, 0.42, 7, at=G(0.85, 0, z), mat='bark', bevel=0.02)
    P.tube([G(0.25, 2.55, 0.15), G(0.25, 1.92, 0.15)], 0.012, mat='rope', n=3, twist=False)
    lantern(P, G(0.25, 1.62, 0.15), glow=1.3)
    # what the gull dropped or the tide brought, kept in a row along the bench: a cup, a shell, a doll's arm
    P.cyl(0.05, 0.06, 0.1, 7, at=G(0.85, 0.5, -0.35), mat='teal', bevel=0.006)
    P.ico(0.09, at=G(0.85, 0.55, 0.05), sub=1, mat='shell_peach', scale=(1.2, 1, 0.7))
    P.ico(0.07, at=G(0.86, 0.55, 0.4), sub=1, mat='shell_w')


def table_perch(P):
    """on the Gull Table: a driftwood perch of three arms with a gull carved at its head, a stone cairn, scraps of nest,
    a tin cup of water somebody keeps full"""
    P.ao_dist, P.grime = 0.6, (0.3, 0.2)
    lod = P.lod
    rng = P.rng
    pip(P, (0, -0.4, 0), (0.1, 3.0, 0.05), 0.11, 'silver', n=6)
    for (y, a, L) in ((1.5, 0.4, 1.1), (2.0, 2.6, 0.95), (2.5, 4.5, 0.8)):
        pip(P, (0.05, y, 0.02), (math.sin(a) * L, y + 0.25, math.cos(a) * L), 0.055, 'silver_alt')
    for k in range(8 if lod else 15):
        a = k * 2.4
        r = 0.55 - 0.028 * k
        stone_block(P, 0.36, 0.28, 0.2, m=GM(math.sin(a) * r, 0.06 + 0.055 * k, math.cos(a) * r, a), mat='stone_warm' if k % 2 else 'stone', chamfer=0.05, jitter=0.1)
    for (x, z) in ((1.5, 0.6), (-1.2, -1.1)):
        for k in range(8 if lod else 14):
            a = k * 6.283 / (8 if lod else 14)
            pip(P, (x + math.sin(a) * 0.34, 0.03 + 0.05 * (k % 2), z + math.cos(a) * 0.34), (x + math.sin(a + 1.0) * 0.36, 0.08 + 0.05 * (k % 2), z + math.cos(a + 1.0) * 0.36), 0.025, 'silver' if k % 2 else 'straw', n=3)
        for k in range(2):
            P.ico(0.09, at=G(x - 0.06 + 0.14 * k, 0.09, z), sub=1, mat='egg', scale=(0.8, 1, 0.8))
    P.cyl(0.07, 0.08, 0.13, 8, at=G(0.75, 0.0, -0.55), mat='iron', bevel=0.008)
    P.cyl(0.068, 0.068, 0.01, 8, at=G(0.75, 0.115, -0.55), mat='water', bevel=0)


# ---------------------------------------------------------------- the set

def table_face(P):
    """the Gull Table's own sides: beds of the island's sandstone, hard ones proud and soft ones eaten back, over the
    rock terrain.ts raises there (gull_table.json). Origin at chart (-88, -38), y the sea's datum; its top is left to
    the terrain's own grass, and the east side is open where the steps go up."""
    import json
    import os
    P.ao_dist, P.floor, P.grime = 1.6, False, None
    lod = P.lod
    J = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gull_table.json')))
    H = np.array(J['h'])
    n1, n2 = Noise(141), Noise(142)
    F = Grid((-7.6, -5.6, -7.6), (7.6, 6.0, 7.6), 0.26 if lod else 0.17)
    X, Y, Z = np.broadcast_arrays(F.x, F.y, F.z)
    gi, gj = np.clip((X - 88 - J['x0']) / J['step'], 0, H.shape[0] - 1.001), np.clip((Z - 38 - J['z0']) / J['step'], 0, H.shape[1] - 1.001)
    a, b = gi.astype(int), gj.astype(int)
    u, v = gi - a, gj - b
    # (a little smoothed: the rock's own corners, not the grid's)
    hh = H[a, b] * (1 - u) * (1 - v) + H[a + 1, b] * u * (1 - v) + H[a, b + 1] * (1 - u) * v + H[a + 1, b + 1] * u * v
    gx, gz = np.gradient(H, J['step'])
    g = np.hypot(gx, gz)[np.clip(np.rint(gi).astype(int), 0, H.shape[0] - 1), np.clip(np.rint(gj).astype(int), 0, H.shape[1] - 1)]
    d = (Y - hh) / np.sqrt(1 + np.maximum(g, 1.2) ** 2)
    vv = Y + 0.06 * X + 0.3 * n1(X, Y, Z, 2.8)
    bed = np.sin(vv * 5.2) * 0.6 + np.sin(vv * 2.3 + 0.7) * 0.4
    r = np.hypot(X, Z)
    d = d - 0.3 - 0.2 * bed - 0.22 * n1(X, Y * 1.6, Z, 1.3) - 0.07 * n2(X, Y, Z, 0.5)
    d = np.maximum(d, r - 6.9 + 0.5 * n1(X, 0 * Y, Z, 2.0))
    d = np.maximum(d, Y - hh.max() + 0.42)                                  # stays under the grass at the rim
    d = np.maximum(d, 1.15 - np.maximum(np.abs(Z), 3.0 - X))                 # the steps' way up, from the east
    sculpt.add(P, F, d, 1500 if lod else 4600, 'stone_drift', keep=lambda c, n: n[1] > -0.85 and math.hypot(c[0], c[2]) > 2.6)

    def paint(p, nn, col, mat):
        x, y, z = p.T
        w = n1(x, y, z, 1.4)
        q = y + 0.06 * x + 0.3 * n1(x, y, z, 2.8)
        c = mix(col, 0x8f5a3a, 0.55 * step(0.1, -0.7, np.sin(q * 5.2)))
        c = mix(c, 0xe8bc8a, 0.45 * step(0.4, 1.0, np.sin(q * 5.2)))
        c = mix(c, 0xf2ead8, 0.6 * step(0.1, 0.5, w) * step(3.0, 4.2, y))                       # the gulls' whitewash
        return mix(c, 0x4f6a4a, 0.6 * step(1.2, -1.4, y + 0.6 * w))                              # weed to the tide line
    P.paint = paint


def jetty_bay(P):
    """3.6 m of a small jetty, 2.2 wide along z, floor at y 0: boards across two beams, a pile either side with a rope
    round one head. For the back ways in, lighter than the quay's port-dock."""
    P.ao_dist, P.floor, P.grime = 0.6, False, None
    lod = P.lod
    rng = P.rng
    n = 7 if lod else 13
    w = 3.6 / n
    for i in range(n):
        x = 0.05 * (rng.random() - 0.5)
        P.box(2.2 + 0.1 * rng.random(), w - 0.03, 0.08, at=G(x, -0.04 - 0.012 * rng.random(), -1.8 + w * (i + 0.5)), rot=(0, 0, 0.02 * (rng.random() - 0.5)), mat=['wood', 'wood_alt', 'wood', 'drift'][rng.randrange(4) if hasattr(rng, 'randrange') else int(rng.random() * 4)], bevel=0.014, ends='x')
    for x in (-0.8, 0.8):
        P.box(0.16, 3.6, 0.2, at=G(x, -0.19, 0), mat='timber_dark', bevel=0.02, ends='y')
    for (x, z, top) in ((-1.12, -1.2, 0.55), (1.12, 0.6, 0.4)):
        P.post(G(x * 1.03, -8, z), G(x, top, z), 0.15, mat='wood_b', n=6 if lod else 9, taper=0.85, wobble=0.04)
        P.lash(tuple(G(x, top - 0.18, z)), (0, 0, 1), 0.135, r=0.022, turns=3 if not lod else 2)

    def paint(p, nn, col, mat):
        return mix(col, 0x4d5a3c, np.where(np.char.startswith(mat, 'wood'), 0.7 * step(-0.9, -2.6, p[:, 1]), 0))
    P.paint = paint


def wall_trellis(P):
    """what is grown up a blank wall: a lath trellis 2.5 wide and 2.5 high standing at y 0 with its back at z 0, a vine
    with flowers up it out of a half barrel, and a bench somebody shells peas on"""
    P.ao_dist, P.grime = 0.5, (0.3, 0.2)
    lod = P.lod
    rng = P.rng
    for i in range(6):
        P.box(0.035, 0.03, 2.35, at=G(-1.15 + 0.46 * i, 1.32, 0.05), mat='wood_pale', bevel=0)
    for i in range(5):
        P.box(2.4, 0.03, 0.035, at=G(0, 0.42 + 0.45 * i, 0.075), mat='wood_pale', bevel=0)
    P.cyl(0.27, 0.33, 0.42, 8 if lod else 12, at=G(-0.72, 0, 0.36), mat='wood_b', bevel=0.02)
    P.torus(0.315, 0.018, at=G(-0.72, 0.3, 0.36), mat='iron', n=8 if lod else 12, tube=3)
    P.cyl(0.25, 0.25, 0.03, 8, at=G(-0.72, 0.41, 0.36), mat='soil', bevel=0)
    stem = [(-0.72, 0.4, 0.3), (-0.6, 0.9, 0.12), (-0.25, 1.4, 0.1), (0.3, 1.75, 0.1), (0.95, 2.2, 0.1)]
    P.tube([G(*q) for q in stem], 0.035, mat='bark', n=4, twist=False)
    P.tube([G(-0.6, 0.9, 0.12), G(-0.85, 1.6, 0.1), (G(-0.7, 2.3, 0.1))], 0.026, mat='bark', n=4, twist=False)
    m = 15 if lod else 40
    for i in range(m):
        t = rng.random()
        k = min(int(t * 4), 3)
        f = t * 4 - k
        q = [stem[k][j] * (1 - f) + stem[k + 1][j] * f for j in range(3)] if i % 3 else [-0.72 - 0.1 * rng.random(), 1.0 + 1.35 * t, 0.12]
        r = rng.uniform(0.13, 0.24)
        P.ico(r, at=G(max(-1.15, min(1.15, q[0] + rng.uniform(-0.32, 0.32))), min(2.5, q[1] + rng.uniform(-0.2, 0.25)), 0.14 + 0.05 * rng.random()), sub=0 if lod else 1, mat='leaf' if i % 3 else 'leaf_dark', scale=(1.2, 0.5, 0.9), jitter=0.3)
        if i % 2 == 0:
            P.ico(0.055, at=G(max(-1.1, min(1.1, q[0] + rng.uniform(-0.3, 0.3))), min(2.5, q[1] + rng.uniform(-0.2, 0.2)), 0.27), sub=0, mat='flower_c' if i % 4 else 'red', scale=(1, 0.6, 1))
    P.box(1.15, 0.34, 0.06, at=G(0.55, 0.45, 0.32), mat='wood', bevel=0.015, ends='x')
    for x in (0.1, 1.0):
        P.box(0.07, 0.28, 0.43, at=G(x, 0.21, 0.32), mat='wood_dark', bevel=0.01)
    P.lathe([(0.02, 0.0), (0.12, 0.01), (0.19, 0.1), (0.17, 0.1), (0.1, 0.03)], 8 if lod else 12, at=G(0.72, 0.48, 0.32), mat='teal')
    for i in range(3 if lod else 6):
        P.ico(0.035, at=G(0.72 + 0.07 * math.sin(i * 1.7), 0.54, 0.32 + 0.07 * math.cos(i * 1.7)), sub=0, mat='leaf')


def lane_cats(P):
    """three cats at the warm side of the tar pot: two curled up, one sitting, waiting for its turn. Along x, 1.4 m"""
    P.ao_dist, P.grime = 0.25, None
    lod = P.lod
    sub = 1 if lod else 2
    for (x, z, yaw, c, c2) in ((-0.45, 0.0, 0.3, 'cat_ginger', 'cat_white'), (0.12, 0.12, 2.2, 'cat_black', 'cat_black')):
        P.push(GM(x, 0, z, yaw))
        P.ico(0.2, at=G(0, 0.1, 0), sub=sub, mat=c, scale=(1.15, 1.0, 0.62))
        P.ico(0.095, at=G(0.15, 0.13, 0.12), sub=1, mat=c, scale=(1, 1.05, 0.9))
        P.ico(0.04, at=G(0.2, 0.1, 0.2), sub=0, mat=c2)
        for e in (-0.05, 0.05):
            P.cyl(0.03, 0.002, 0.07, 3, at=G(0.15 + e, 0.2, 0.12), mat=c, bevel=0)
        P.tube([G(-0.2, 0.05, 0.02), G(-0.14, 0.05, 0.2), G(0.05, 0.05, 0.25), G(0.18, 0.06, 0.22)], 0.032, mat=c, n=4, twist=False, r_end=0.02)
        P.pop()
    P.push(GM(0.62, 0, -0.05, -0.5))
    P.ico(0.15, at=G(0, 0.16, 0), sub=sub, mat='cat_grey', scale=(0.85, 0.95, 1.15))
    P.ico(0.085, at=G(0, 0.4, 0.05), sub=1, mat='cat_grey')
    P.ico(0.045, at=G(0, 0.2, 0.12), sub=0, mat='cat_white', scale=(1, 0.6, 1.5))
    for e in (-0.045, 0.045):
        P.cyl(0.028, 0.002, 0.075, 3, at=G(e, 0.455, 0.05), mat='cat_grey', bevel=0)
        P.box(0.045, 0.06, 0.16, at=G(e, 0.08, 0.13), mat='cat_white', bevel=0.012)
    P.tube([G(0, 0.04, -0.12), G(0.14, 0.04, -0.12), G(0.2, 0.05, 0.04)], 0.026, mat='cat_grey', n=4, twist=False, r_end=0.015)
    P.pop()


PAL.update({'cat_ginger': 0xd98a3a, 'cat_white': 0xf6efe0, 'cat_black': 0x34303c, 'cat_grey': 0x9a98a8, 'chest_red': 0x9a4a32, 'chest_red_alt': 0x8a4230, 'chest_gold': 0xf0b83c})


def sea_chest(P):
    """the treasure chest, 1 m wide, finished all the way round: red teak staves, a barrel lid, gold straps with studs, a
    lock on the front (+z), rope handles, a line of gold light under the lid"""
    P.ao_dist, P.grime = 0.4, (0.25, 0.3)
    lod = P.lod
    for i in range(3):
        for z in (-0.3, 0.3):
            P.box(0.96, 0.05, 0.155, at=G(0, 0.11 + 0.16 * i, z), mat='chest_red' if i % 2 else 'chest_red_alt', bevel=0.012, ends='x')
        for x in (-0.46, 0.46):
            P.box(0.05, 0.58, 0.155, at=G(x, 0.11 + 0.16 * i, 0), mat='chest_red_alt' if i % 2 else 'chest_red', bevel=0.012, ends='y')
    P.box(0.98, 0.64, 0.05, at=G(0, 0.035, 0), mat='chest_gold', bevel=0.012)
    P.box(0.97, 0.63, 0.03, at=G(0, 0.515, 0), mat='flame', bevel=0, glow=0.9)
    n = 5 if lod else 7
    R = 0.33
    for i in range(n):
        a = -PI / 2 + PI * (i + 0.5) / n
        w = 2 * R * math.sin(PI / 2 / n) + 0.01
        P.box(0.98, w, 0.05, m=M(G(0, 0.545 + math.cos(a) * R * 0.82, math.sin(a) * R)) @ M(rot=(a * 0.95, 0, 0)), mat='chest_red' if i % 2 else 'chest_red_alt', bevel=0.01, ends='x')
    for x in (-0.475, 0.475):
        P.cyl(0.29, 0.29, 0.03, 12, m=M(G(x - 0.015, 0.545, 0)) @ M(rot=(0, PI / 2, 0)), mat='chest_red_alt', bevel=0)
    for x in (-0.36, 0.36):
        for z in (-0.335, 0.335):
            P.box(0.1, 0.025, 0.5, at=G(x, 0.27, z), mat='chest_gold', bevel=0.008)
            for y in (0.14, 0.38):
                P.ico(0.02, at=G(x, y, z * 1.045), sub=0, mat='brass')
        P.tube([G(x, 0.555 + math.cos(a) * (R * 0.82 + 0.035), math.sin(a) * (R + 0.03)) for a in [(-0.5 + k / 6) * PI for k in range(7)]], 0.04, mat='chest_gold', n=4, twist=False)
    P.box(0.2, 0.05, 0.24, at=G(0, 0.49, 0.345), mat='chest_gold', bevel=0.02)
    P.cyl(0.03, 0.03, 0.02, 6, m=M(G(0, 0.5, 0.372)) @ M(rot=(PI / 2, 0, 0)), mat='iron', bevel=0)
    for s in (-1, 1):
        P.tube([G(s * 0.49, 0.34, -0.14), G(s * 0.57, 0.24, -0.09), G(s * 0.58, 0.22, 0.09), G(s * 0.49, 0.34, 0.14)], 0.022, mat='rope', n=4)


SET = {
    'stone-hand': stone_hand,
    'hand-fingertip': hand_fingertip,
    'hand-slab': hand_slab,
    'hand-shard': hand_shard,
    'stone-bowl': stone_bowl,
    'table-perch': table_perch,
    'votives': votives,
    'table-face': table_face,
    'jetty-bay': jetty_bay,
    'wall-trellis': wall_trellis,
    'lane-cats': lane_cats,
    'sea-chest': sea_chest,
    'fallen-stone': fallen_stone,
    'old-fig': old_fig,
    'fig-stair': fig_stair,
    'fig-deck': fig_deck,
    'root-bridge': root_bridge,
    'old-light': old_light,
    'old-lens': old_lens,
    'wreck-rib': wreck_rib,
    'wreck-strakes': wreck_strakes,
    'wreck-stem': wreck_stem,
    'comber': comber,
    'wrack': wrack,
    'keel-hull': keel_hull,
    'keel-room': keel_room,
    'lane-room': lane_room,
    'mole-wall': mole_wall,
    'mole-light': mole_light,
    'tar-pot': tar_pot,
    'crab-pots': crab_pots,
    'net-rack': net_rack,
    'work-bench': work_bench,
    'stilt-deck': stilt_deck,
    'stilt-leg': stilt_leg,
    'nest-mast': nest_mast,
    'fish-stall': fish_stall,
    'drift-arch': drift_arch,
    'gull-nest': gull_nest,
    'great-driftwood': great_driftwood,
    'boat-roof': boat_roof,
}

if __name__ == '__main__':
    run('homes', SET)
