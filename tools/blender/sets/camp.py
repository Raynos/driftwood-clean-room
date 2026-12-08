"""
Castaway Camp, rebuilt as authored pieces (docs/REMASTER-PLAN.md Phase 4c; the target is
docs/look/targets/castaway-camp-d.jpg). Each piece keeps the place, size, footprint and role of the
primitive it replaces in src/render/sites.ts camp() (the code still lays every collider, light and
anchor); its origin is the matrix the code places it with.

Blender axes: Z up, the piece's front (game +Z) is -Y.

    bash tools/blender/build.sh camp
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from mathutils import Matrix, Vector  # noqa: E402

from lib.kit import M, V, along, barrel, crate, deck_boards, pebble, thatch_slope  # noqa: E402
from lib.runner import run  # noqa: E402

PI = math.pi


# ---------------------------------------------------------------- small things

def log_seat(P):
    """a driftwood log to sit on, 1.7 m along x, its top pressed flat, two branch stubs, pale end grain"""
    P.post(V(-0.85, 0, 0.24), V(0.85, 0, 0.24), 0.25, mat='bark', n=8 if P.lod else 11, taper=0.92, wobble=0.08, endmat='wood_pale', flat=0.17)
    # knots, and a band of lighter wood where the bark has worn off the seat
    P.ico(0.06, at=(0.32, 0.22, 0.3), sub=1, mat='bark_dark', scale=(1, 0.6, 1))
    P.ico(0.05, at=(-0.5, -0.23, 0.26), sub=1, mat='bark_dark', scale=(1, 0.6, 1))
    P.box(1.1, 0.3, 0.02, at=(0.05, 0, 0.415), mat='drift', bevel=0.01, ends='')


def crate_piece(P):
    """a 1 m crate: the game scales it to 0.6-0.9"""
    crate(P, 1.0)


def barrel_piece(P):
    barrel(P, h=0.9, r=0.3, bulge=0.08)


def sack(P):
    """a grain sack tied at the neck"""
    prof = [(0.001, 0.0), (0.22, 0.01), (0.31, 0.08), (0.33, 0.2), (0.3, 0.33), (0.2, 0.43), (0.08, 0.5), (0.07, 0.53), (0.12, 0.6), (0.1, 0.64), (0.001, 0.62)]
    P.lathe(prof, n=9 if P.lod else 13, mat='sack')
    P.torus(0.075, 0.018, at=(0, 0, 0.515), mat='rope')
    # a fold down the side
    P.box(0.02, 0.2, 0.3, at=(0.29, 0.06, 0.2), rot=(0, -0.2, 0.4), mat='sack_dark', bevel=0.008)


def lantern(P, at, glow=1.3):
    """a hanging lantern at `at` (its glass centre): base, four bars, glass, a cap and the ring it hangs by"""
    x, y, z = at
    P.cyl(0.12, 0.12, 0.035, 8, at=(x, y, z - 0.155), mat='iron', bevel=0.008)
    P.cyl(0.095, 0.085, 0.26, 8, at=(x, y, z - 0.13), mat='glass', glow=glow, bevel=0)
    for k in range(4):
        a = PI / 4 + k * PI / 2
        P.box(0.018, 0.018, 0.29, at=(x + math.cos(a) * 0.1, y + math.sin(a) * 0.1, z), mat='iron', bevel=0.004)
    P.lathe([(0.15, 0), (0.1, 0.07), (0.04, 0.13), (0.001, 0.14)], n=8, at=(x, y, z + 0.13), mat='iron')
    P.torus(0.035, 0.009, at=(x, y, z + 0.3), rot=(PI / 2, 0, 0), mat='iron', n=8, tube=4)


def lantern_post(P, h=2.6):
    """a timber post with a braced arm and a hanging lantern (the light is the game's, at x 0.4, h - 0.4)"""
    P.box(0.13, 0.13, h, at=(0, 0, h / 2), mat='wood_dark', bevel=0.025, ends='z')
    P.box(0.17, 0.17, 0.05, at=(0, 0, h + 0.02), mat='wood_dark', bevel=0.015)
    P.box(0.62, 0.08, 0.09, at=(0.22, 0, h - 0.1), mat='wood_dark', bevel=0.015, ends='x')
    P.plank(V(0.05, 0, h - 0.55), V(0.3, 0, h - 0.13), 0.06, 0.05, up=(0, -1, 0), mat='wood_dark')
    P.lash((0, 0, h - 0.1), (0, 0, 1), 0.075, r=0.014, turns=3)
    P.lash((0, 0, 0.35), (0, 0, 1), 0.075, r=0.014, turns=2)
    P.tube([V(0.4, 0, h - 0.06), V(0.4, 0, h - 0.17)], 0.008, mat='rope', twist=False, n=4)
    lantern(P, (0.4, 0, h - 0.5))
    # a few stones heaped round the foot
    for i in range(4):
        a = i * 1.7 + 0.3
        pebble(P, 0.09 + 0.03 * P.rng.random(), (math.cos(a) * 0.15, math.sin(a) * 0.15, 0.03), rot=a)


def lantern_post_dock(P):
    lantern_post(P, 2.2)


# ---------------------------------------------------------------- campfire

def campfire(P):
    """stone ring, a teepee of charred logs over an ember bed, a forked tripod and the kettle pot"""
    P.ao_dist = 0.5
    n = 9 if P.lod else 12
    for i in range(n):
        a = 2 * PI * i / n + 0.2 * P.rng.random()
        r = 0.6 + 0.05 * P.rng.random()
        pebble(P, 0.15 + 0.04 * P.rng.random(), (math.cos(a) * r, math.sin(a) * r, 0.06), mat='stone' if i % 3 else 'stone_dark', flat=0.7, rot=a)
    P.cyl(0.5, 0.46, 0.03, 10, mat='char', bevel=0)
    for i in range(5):
        P.ico(0.1, at=(0.2 * math.cos(i * 1.3), 0.2 * math.sin(i * 1.3), 0.05), sub=1, mat='ember', glow=1.2, scale=(1.2, 1, 0.45), jitter=0.3)
    for i in range(4):
        a = i * PI / 2 + 0.4
        foot = V(math.cos(a) * 0.42, math.sin(a) * 0.42, 0.04)
        P.post(foot, V(math.cos(a) * 0.06, math.sin(a) * 0.06, 0.72), 0.085, mat='char', n=6, endmat='ember')
    # (gap list r3: a built-up fire) flames standing up through the logs: tongues of light, the tallest in the middle
    # (each a narrow tongue leaning out from the heart; held under a glow of .7 so the colour stays orange, not white)
    tongues = ((0, 0, 0.9, 0.15, 0.0, 0.0), (0.12, 0.06, 0.62, 0.1, 0.12, 0.06), (-0.12, 0.08, 0.55, 0.1, -0.14, 0.05),
               (0.03, -0.13, 0.58, 0.1, 0.04, -0.12), (-0.08, -0.08, 0.42, 0.08, -0.1, -0.1), (0.1, -0.06, 0.4, 0.08, 0.12, -0.04))
    for i, (fx, fy, fh, fr, lx, ly) in enumerate(tongues[:4] if P.lod else tongues):
        P.cyl(fr, 0.0, fh, 5, mat='ember' if i == 0 else 'flame', glow=0.7, bevel=0, cap=False,
              m=along(V(fx, fy, 0.06), V(fx + lx, fy + ly, 0.06 + fh)))
    # tripod: two forked uprights at x = +-0.85, the crossbar at 1.4, the pot hanging at 0.82
    for s in (1, -1):
        base = V(0.85 * s, 0, 0)
        top = V(0.82 * s, 0, 1.5)
        P.post(base, top, 0.065, mat='wood_dark', n=6)
        P.post(V(0.83 * s, 0, 1.25), V(0.98 * s, 0, 1.55), 0.03, mat='wood_dark', n=5)
        P.lash((0.83 * s, 0, 1.35), (0, 0, 1), 0.045, r=0.012, turns=2)
    P.post(V(-0.96, 0, 1.45), V(0.96, 0, 1.45), 0.032, mat='wood_b', n=6, taper=1.0)
    P.tube([V(0, 0, 1.44), V(0, 0, 1.12)], 0.01, mat='rope', twist=False, n=4)
    P.lathe([(0.001, 0.78), (0.22, 0.8), (0.33, 0.9), (0.35, 1.02), (0.31, 1.11), (0.28, 1.12), (0.26, 1.115), (0.001, 1.12)], n=10 if P.lod else 16, mat='pot')
    P.lathe([(0.26, 1.12), (0.15, 1.15), (0.001, 1.16)], n=10 if P.lod else 16, mat='pot_b')
    P.torus(0.3, 0.014, at=(0, 0, 1.12), rot=(PI / 2, 0, 0), mat='iron', n=12, tube=4)
    P.ico(0.025, at=(0, 0, 1.17), mat='iron', sub=1)


# ---------------------------------------------------------------- the hut

def hut(P, w=4.6, d=3.8, h=2.5):
    """Nana's hut: weatherboarded walls on corner posts, a plank door with a Z brace, lit windows with
    shutters, boarded gables and a roof of striped sailcloth over a ridge pole, laced to its eave poles"""
    P.ao_dist = 0.9
    P.atlas = True   # (shaded per pixel from a baked cell, as the town houses are: clean boards, soft shade under the eaves)
    fy = -d / 2  # the front wall plane (game +z)
    rh = min(w, d) * 0.55
    ov = 0.45
    # the core: a dark body behind the boards, so a gap shows shade, not sky
    P.box(w - 0.16, d - 0.16, h, at=(0, 0, h / 2), mat='wood_dark', bevel=0)
    # sill beams and the top plate
    for s in (1, -1):
        P.box(w + 0.06, 0.2, 0.2, at=(0, s * (d / 2 - 0.07), 0.1), mat='wood_dark', bevel=0.03)
        P.box(0.2, d - 0.2, 0.2, at=(s * (w / 2 - 0.07), 0, 0.1), mat='wood_dark', bevel=0.03)
        P.box(w + 0.1, 0.16, 0.16, at=(0, s * (d / 2 - 0.05), h - 0.06), mat='wood_dark', bevel=0.03)
    for sx in (1, -1):
        for sy in (1, -1):
            P.box(0.2, 0.2, h, at=(sx * (w / 2 - 0.06), sy * (d / 2 - 0.06), h / 2), mat='wood_dark', bevel=0.035, ends='z')
    # openings on the front: the door and two windows (x0, x1, z0, z1)
    door = (-0.55, 0.55, 0.0, 1.9)
    wx = w / 2 - 0.9
    wins = [(-wx - 0.4, -wx + 0.4, 1.05, 1.85), (wx - 0.4, wx + 0.4, 1.05, 1.85)]
    bh = 0.25 if not P.lod else 0.32
    rows = int((h - 0.3) / bh)

    def boards(length, plane, axis, holes=()):
        """weatherboards along one wall: axis 'x' (front/back, plane = y) or 'y' (sides, plane = x)"""
        for r in range(rows):
            z0 = 0.2 + r * bh
            z1 = z0 + bh
            spans = [(-length / 2, length / 2)]
            for (a, b, c, e) in holes:
                if z1 > c and z0 < e:
                    nxt = []
                    for (u, v) in spans:
                        if b <= u or a >= v:
                            nxt.append((u, v))
                            continue
                        if a > u:
                            nxt.append((u, a))
                        if b < v:
                            nxt.append((b, v))
                    spans = nxt
            for (u, v) in spans:
                if v - u < 0.12:
                    continue
                mat = 'wood_pale' if (r * 7 + int(u * 3)) % 4 else 'wood_pale_alt'
                zc = (z0 + z1) / 2
                tilt = 0.06
                if axis == 'x':
                    out = 1 if plane > 0 else -1
                    P.box(v - u, 0.045, bh + 0.03, mat=mat, bevel=0.012, m=M(((u + v) / 2, plane, zc), (tilt * -out, 0, 0)), ends='x')
                else:
                    out = 1 if plane > 0 else -1
                    P.box(0.045, v - u, bh + 0.03, mat=mat, bevel=0.012, m=M((plane, (u + v) / 2, zc), (0, tilt * out, 0)), ends='y')
    inner = w - 0.32
    boards(inner, fy - 0.0, 'x', [door] + wins)
    boards(inner, d / 2, 'x')
    boards(d - 0.32, w / 2, 'y')
    boards(d - 0.32, -w / 2, 'y')
    # the door: four vertical planks, a Z brace, a frame and a brass ring
    dw = door[1] - door[0]
    for i in range(4):
        x = door[0] + dw * (i + 0.5) / 4
        P.box(dw / 4 - 0.015, 0.05, 1.82, at=(x, fy + 0.02, 0.2 + 0.91 - 0.1), mat='door' if i % 2 else 'door_alt', bevel=0.01, ends='z')
    for z in (0.45, 1.5):
        P.box(dw - 0.1, 0.04, 0.12, at=(0, fy - 0.02, z), mat='door_dark', bevel=0.01)
    P.plank(V(door[0] + 0.1, fy - 0.025, 0.5), V(door[1] - 0.1, fy - 0.025, 1.45), 0.11, 0.035, up=(0, -1, 0), mat='door_dark')
    for x in (door[0] - 0.06, door[1] + 0.06):
        P.box(0.12, 0.12, 2.0, at=(x, fy - 0.01, 1.0), mat='wood_dark', bevel=0.02, ends='z')
    P.box(dw + 0.4, 0.14, 0.14, at=(0, fy - 0.02, 2.0), mat='wood_dark', bevel=0.025)
    P.torus(0.05, 0.01, at=(0.32, fy - 0.06, 1.0), rot=(PI / 2, 0, 0), mat='brass', n=10, tube=4)
    for z in (0.5, 1.45):
        for x in (-0.4, 0.4):
            P.nail((x, fy - 0.045, z), r=0.012)
    # a door stone
    P.box(1.2, 0.5, 0.12, at=(0, fy - 0.3, 0.05), mat='stone', bevel=0.04)
    # windows: frame, a cross bar, warm glass, a sill and an open shutter each side
    for (a, b, c, e) in wins:
        cx, cz, ww, wh = (a + b) / 2, (c + e) / 2, b - a, e - c
        P.box(ww - 0.04, 0.03, wh - 0.04, at=(cx, fy + 0.04, cz), mat='glass', glow=0.28, bevel=0)
        for s in (1, -1):
            P.box(0.08, 0.1, wh + 0.08, at=(cx + s * ww / 2, fy - 0.02, cz), mat='wood_dark', bevel=0.015, ends='z')
            P.box(ww + 0.08, 0.1, 0.08, at=(cx, fy - 0.02, cz + s * wh / 2), mat='wood_dark', bevel=0.015)
        P.box(0.04, 0.05, wh, at=(cx, fy - 0.01, cz), mat='wood_dark', bevel=0.008)
        P.box(ww, 0.05, 0.04, at=(cx, fy - 0.01, cz), mat='wood_dark', bevel=0.008)
        P.box(ww + 0.3, 0.2, 0.06, at=(cx, fy - 0.08, c - 0.07), mat='wood_b', bevel=0.015)
        for s in (1, -1):
            sx = cx + s * (ww / 2 + 0.27)
            for k in range(3):
                P.box(0.14, 0.035, wh - 0.02, at=(sx + (k - 1) * 0.145, fy - 0.06, cz), mat='teal' if k != 1 else 'teal_alt', bevel=0.008, ends='z')
            P.box(0.44, 0.03, 0.07, at=(sx, fy - 0.085, cz + wh * 0.3), mat='teal_dark', bevel=0.006)
            P.box(0.44, 0.03, 0.07, at=(sx, fy - 0.085, cz - wh * 0.3), mat='teal_dark', bevel=0.006)
    # gables: vertical boards up to the roof line (their tops hide under the cloth)
    nb = int(d / (0.22 if not P.lod else 0.42))
    for s in (1, -1):
        for i in range(nb):
            y = -d / 2 + d * (i + 0.5) / nb
            top = h + rh * (1 - abs(y) / (d / 2 + ov)) - 0.05
            P.box(0.04, d / nb - 0.02, top - h + 0.05, at=(s * (w / 2 - 0.03), y, (h + top) / 2 - 0.02), mat='wood_pale' if i % 3 else 'wood_pale_alt', bevel=0.008, ends='z')
    # the roof: sailcloth in broad amber and cream stripes thrown over a ridge pole and laced down to the
    # eave poles, sagging between its rafters, with a scalloped hem and stitched seams (a board deck under it)
    W = w + 2 * ov
    stripes = 7
    nu = stripes * (1 if P.lod else 2)
    for s in (1, -1):
        eave = V(0, s * (d / 2 + ov), h - 0.15)
        ridge = V(0, 0, h + rh)
        L = (ridge - eave).length
        ang = math.atan2(rh + 0.15, d / 2 + ov)
        mid = (eave + ridge) / 2
        P.box(W - 0.1, L - 0.1, 0.06, mat='wood_dark', bevel=0, m=M(mid, (-s * ang, 0, 0)) @ M((0, 0, -0.07)))

        def cloth(u, v, s=s, eave=eave, ridge=ridge):
            x = -W / 2 - 0.06 + (W + 0.12) * u
            y = ridge.y + (eave.y + s * 0.1 - ridge.y) * v
            z = ridge.z + 0.1 + (eave.z - 0.02 - ridge.z - 0.1) * v
            # (gap list r3: the cloth sags between its lacings, deepest mid-stripe)
            sag = 0.13 * math.sin(PI * v) * (0.5 - 0.5 * math.cos(2 * PI * u * stripes)) + 0.06 * math.sin(PI * v)
            return (x, y, z - sag + 0.05)
        P.sheet(nu, 4 if P.lod else 7, cloth, lambda i, j: 'sail_amber' if (i * stripes // nu) % 2 == 0 else 'canvas', thick=0.025)
        # the hem: a scallop under each stripe
        for i in range(stripes):
            xa = -W / 2 - 0.06 + (W + 0.12) * i / stripes
            xb = -W / 2 - 0.06 + (W + 0.12) * (i + 1) / stripes
            ye, ze = eave.y + s * 0.1, eave.z + 0.03

            def flap(u, v, xa=xa, xb=xb, ye=ye, ze=ze, s=s):
                depth = 0.34 * (1 - 0.5 * (2 * u - 1) ** 2)
                return (xa + (xb - xa) * u, ye + s * 0.02 * v, ze - depth * v)
            P.sheet(2 if P.lod else 4, 2, flap, lambda a_, b_, i=i: 'sail_amber' if i % 2 == 0 else 'canvas', thick=0.02)
            if not P.lod:
                # a stitched seam down each stripe's edge
                P.tube([V(xa, *cloth(0, k / 6)[1:]) + V(0, 0, 0.022) for k in range(7)], 0.012, mat='rope', twist=False, n=3)
        # the eave pole the cloth is laced to, and its lacing
        P.post(V(-W / 2 - 0.25, eave.y + s * 0.08, eave.z + 0.0), V(W / 2 + 0.25, eave.y + s * 0.08, eave.z + 0.0), 0.05, mat='wood_b', n=6, taper=1.0, wobble=0.03)
        for i in range(stripes + 1):
            x = -W / 2 + W * i / stripes
            P.torus(0.065, 0.014, at=(x, eave.y + s * 0.08, eave.z + 0.0), rot=(0, PI / 2, 0), mat='rope', n=6 if P.lod else 8, tube=3)
        # barge poles on the gable edges, crossed past the ridge
        for sx in (1, -1):
            a = eave + V(sx * (W / 2 + 0.03), s * 0.05, 0.05)
            b = ridge + V(sx * (W / 2 + 0.03), -s * 0.35, 0.33)
            P.plank(a, b, 0.2, 0.06, up=(sx, 0, 0), mat='wood_dark')
    # the ridge pole, proud of both gables, the cloth bound to it
    P.post(V(-W / 2 - 0.45, 0, h + rh + 0.04), V(W / 2 + 0.45, 0, h + rh + 0.04), 0.09, mat='wood_dark', n=8, taper=1.0, wobble=0.04, endmat='wood_pale')
    for i in range(4):
        x = -W / 2 + 0.25 + (W - 0.5) * i / 3
        P.torus(0.17, 0.022, at=(x, 0, h + rh + 0.1), rot=(0, PI / 2, 0), mat='rope', n=8, tube=4)
    # guy ropes from the eave poles' ends to pegs
    for sx in (1, -1):
        for s in (1, -1):
            P.tube([V(sx * (W / 2 + 0.22), s * (d / 2 + ov + 0.08), h - 0.15), V(sx * (W / 2 + 0.75), s * (d / 2 + ov + 0.75), 0.06)], 0.016, mat='rope', n=4)
            P.box(0.07, 0.07, 0.3, at=(sx * (W / 2 + 0.75), s * (d / 2 + ov + 0.75), 0.1), rot=(0.3 * s, -0.3 * sx, 0), mat='wood_dark', bevel=0.012)


# ---------------------------------------------------------------- canvas

def awning(P, w=3.2, d=2.4, h=2.3, stripe='red'):
    """the kettle awning: four lashed poles, a beam front and back, a striped cloth sagging between them with a
    scalloped valance along the front"""
    fy = -d / 2
    for sx in (1, -1):
        for sy in (1, -1):
            ht = h + (0.2 if sy > 0 else -0.3)
            P.post(V(sx * w / 2, sy * d / 2, 0), V(sx * w / 2, sy * d / 2, ht + 0.12), 0.07, mat='wood_dark', n=7)
            P.lash((sx * w / 2, sy * d / 2, ht - 0.05), (0, 0, 1), 0.07, r=0.013, turns=3)
    for sy in (1, -1):
        ht = h + (0.2 if sy > 0 else -0.3)
        P.post(V(-w / 2 - 0.2, sy * d / 2, ht - 0.02), V(w / 2 + 0.2, sy * d / 2, ht - 0.02), 0.05, mat='wood_b', n=6, taper=1.0)
    x0, x1 = -w / 2 - 0.2, w / 2 + 0.2
    yb, yf = d / 2 + 0.2, fy - 0.3
    zb, zf = h + 0.2 + 0.06, h - 0.3 + 0.06
    nu = 10 if P.lod else 15

    def cloth(u, v):
        x = x0 + (x1 - x0) * u
        y = yb + (yf - yb) * v
        z = zb + (zf - zb) * v - 0.22 * math.sin(PI * v) * (0.55 + 0.45 * math.sin(PI * u)) - 0.06 * math.sin(PI * v) * abs(math.sin(PI * u * 3))
        return (x, y, z)
    stripes = 5
    P.sheet(nu, 5 if P.lod else 8, cloth, lambda i, j: ('canvas' if (i * stripes // nu) % 2 == 0 else stripe), thick=0.02)
    # valance: scallops along the front edge, coloured with the stripe above them
    nv = stripes * 2
    for i in range(nv):
        xa = x0 + (x1 - x0) * i / nv
        xb = x0 + (x1 - x0) * (i + 1) / nv
        col = 'canvas' if (i // 2) % 2 == 0 else stripe

        def flap(u, v, xa=xa, xb=xb):
            x = xa + (xb - xa) * u
            depth = 0.32 * (1 - 0.45 * (2 * u - 1) ** 2)
            return (x, yf - 0.01, zf - depth * v)
        P.sheet(3, 2, flap, lambda i, j, col=col: col, thick=0.015)
    P.tube([V(x0, yf - 0.02, zf + 0.01), V(x1, yf - 0.02, zf + 0.01)], 0.018, mat=stripe + '_dark', twist=False)


def tent(P, w=2.6, d=3.2, h=1.7, stripe='teal'):
    """a ridge tent: cloth over a ridge pole on two uprights, closed at the back, the front flaps tied open,
    a trim band along the hem, guy ropes to pegs"""
    P.ao_dist = 0.8
    nu = 4 if P.lod else 6
    nv = 6 if P.lod else 10
    for s in (1, -1):
        def side(u, v, s=s):
            y = -d / 2 + d * v
            x = s * (w / 2) * u
            z = h * (1 - u) - 0.08 * math.sin(PI * u) * (0.5 + 0.5 * math.sin(PI * v)) + 0.02
            x += s * 0.04 * math.sin(PI * u)
            return (x, y, z)
        # (gap list r3: plain cloth, hemmed: a pale band along its foot and its front edge)
        P.sheet(nu, nv, side, lambda i, j: 'canvas' if (i == nu - 1 or j == 0) else stripe, thick=0.02)
    # the back wall: a triangle of cloth
    def back(u, v):
        z = h * (1 - v)
        x = (u - 0.5) * w * v
        return (x, d / 2 - 0.02, z)
    P.sheet(4, 4, back, lambda i, j: 'canvas_dark', thick=0.02)
    # the front flaps, rolled back and tied
    for s in (1, -1):
        P.post(V(s * w * 0.08, -d / 2 + 0.02, h - 0.15), V(s * w * 0.42, -d / 2 + 0.02, 0.25), 0.07, mat=stripe + '_dark', n=7, taper=0.7, bevel=0.0)
        P.torus(0.075, 0.012, m=along(V(s * w * 0.25, -d / 2 + 0.02, h * 0.5), V(s * w * 0.25 + s * 0.3, -d / 2 + 0.02, h * 0.5 - 0.4)), mat='rope')
    # poles and ridge
    for sy in (1, -1):
        P.post(V(0, sy * d / 2, 0), V(0, sy * d / 2, h + 0.25), 0.05, mat='wood_dark', n=6)
    P.post(V(0, -d / 2 - 0.15, h + 0.04), V(0, d / 2 + 0.15, h + 0.04), 0.04, mat='wood_b', n=6, taper=1.0)
    # guy ropes and pegs fore and aft
    for sy in (1, -1):
        top = V(0, sy * d / 2, h + 0.2)
        peg = V(0, sy * (d / 2 + 0.9), 0.0)
        P.rope(top, peg + V(0, 0, 0.1), sag=0.05, r=0.012)
        P.box(0.05, 0.05, 0.3, at=(0, sy * (d / 2 + 0.9), 0.05), rot=(sy * 0.4, 0, 0), mat='wood_pale', bevel=0.01, ends='z')
    for sx in (1, -1):
        for sy in (-0.3, 0.3):
            P.box(0.04, 0.04, 0.22, at=(sx * (w / 2 + 0.06), sy * d, 0.04), rot=(0, -sx * 0.4, 0), mat='wood_pale', bevel=0.008, ends='z')


def tent_teal(P):
    tent(P, 2.6, 3.2, 1.7, 'navy')


def tent_amber(P):
    tent(P, 2.4, 3.0, 1.6, 'navy')   # (gap list r3: both of the target's tents are navy; the name stays the placement's)


# ---------------------------------------------------------------- boards and racks

def bounty_board(P, w=1.8, h=1.2):
    """the bounty board: two posts, a framed panel of boards under a little red roof, notices pinned up"""
    for s in (1, -1):
        P.box(0.15, 0.15, 2.4, at=(s * w / 2, 0, 1.2), mat='wood_dark', bevel=0.03, ends='z')
        P.lash((s * w / 2, 0, 0.9), (0, 0, 1), 0.1, r=0.014, turns=3)
    # panel: horizontal boards and a frame
    n = 5
    for i in range(n):
        z = 1.55 - h / 2 + h * (i + 0.5) / n
        P.box(w - 0.12, 0.05, h / n - 0.02, at=(0, 0.0, z), mat='wood_pale' if i % 2 else 'wood_pale_alt', bevel=0.01, ends='x')
    for s in (1, -1):
        P.box(w + 0.05, 0.08, 0.08, at=(0, -0.02, 1.55 + s * (h / 2 + 0.02)), mat='wood_dark', bevel=0.015, ends='x')
    # roof: two red-painted boards on brackets, a ridge cap
    for s in (1, -1):
        P.box(w + 0.45, 0.34, 0.04, at=(0, s * 0.15, 2.43), rot=(-s * 0.42, 0, 0), mat='red' if s > 0 else 'red_alt', bevel=0.012, ends='x')
    P.box(w + 0.5, 0.1, 0.07, at=(0, 0, 2.5), mat='red_dark', bevel=0.015, ends='x')
    # notices
    papers = [(-0.55, 1.78, 'paper', 0.1), (0.05, 1.82, 'paper_b', -0.08), (0.55, 1.66, 'paper', 0.05), (-0.3, 1.27, 'paper_b', -0.12), (0.35, 1.22, 'paper', 0.1)]
    for x, z, mat, r in papers:
        P.box(0.38, 0.012, 0.46, at=(x, -0.04, z), rot=(0, r, 0), mat=mat, bevel=0.003, ends='')
        P.box(0.26, 0.004, 0.035, at=(x, -0.048, z + 0.1), rot=(0, r, 0), mat='char', bevel=0, ends='')
        P.box(0.2, 0.004, 0.025, at=(x - 0.02, -0.048, z - 0.02), rot=(0, r, 0), mat='wood_dark', bevel=0, ends='')
        P.ico(0.03, at=(x - math.sin(r) * 0.18, -0.06, z + math.cos(r) * 0.18), sub=1, mat='red')
    P.box(0.18, 0.18, 0.18, at=(-0.7, -0.15, 0.09), rot=(0, 0, 0.3), mat='stone', bevel=0.04)


def fish_rack(P):
    """a drying rack: an A-frame each end, a lashed crossbar, five fish hung on strings"""
    for s in (1, -1):
        top = V(s * 1.1, 0, 1.68)
        for k in (1, -1):
            P.post(V(s * 1.15, k * 0.45, 0), top + V(0, -k * 0.05, 0.1), 0.045, mat='wood_dark', n=6)
        P.lash((s * 1.1, 0, 1.62), (0, 1, 0), 0.06, r=0.012, turns=3)
    P.post(V(-1.35, 0, 1.64), V(1.35, 0, 1.64), 0.035, mat='wood_b', n=6, taper=0.95)
    cols = ['fish_a', 'fish_b', 'brass', 'fish_a', 'fish_b']
    for i in range(5):
        x = -0.8 + i * 0.4
        P.tube([V(x, 0, 1.62), V(x, 0, 1.36)], 0.006, mat='rope', twist=False, n=3)
        P.lathe([(0.001, 1.36), (0.04, 1.32), (0.075, 1.2), (0.06, 1.06), (0.025, 0.98), (0.001, 0.97)], n=6 if P.lod else 8, mat=cols[i], scale=(1, 0.45, 1), at=(x, 0, 0))
        P.box(0.16, 0.012, 0.1, at=(x, 0, 0.94), rot=(0, 0, 0), mat=cols[i] + '_dark', bevel=0.003, ends='')
        P.ico(0.012, at=(x + 0.025, -0.03, 1.3), sub=1, mat='char')


def easel(P):
    """Juno's easel: three legs, a tray, a canvas with the sea painted on it"""
    for s in (1, -1):
        P.post(V(s * 0.35, -0.15, 0), V(s * 0.06, 0.02, 1.55), 0.025, mat='wood_b', n=5)
    P.post(V(0, 0.55, 0), V(0, 0.05, 1.45), 0.022, mat='wood_b', n=5)
    P.box(0.75, 0.1, 0.03, at=(0, -0.1, 0.78), rot=(-0.2, 0, 0), mat='wood_b', bevel=0.008)
    cv = M((0, -0.04, 1.1), (-0.2, 0, 0))
    P.box(0.8, 0.035, 0.6, mat='paper', bevel=0.008, m=cv, ends='')
    P.box(0.74, 0.004, 0.22, mat='teal', bevel=0, m=cv @ M((0, -0.02, -0.06)), ends='')
    P.box(0.74, 0.004, 0.18, mat='glass', bevel=0, m=cv @ M((0, -0.02, 0.18)), ends='')
    P.box(0.3, 0.005, 0.08, mat='amber', bevel=0, m=cv @ M((0.12, -0.023, -0.2)), ends='')
    P.ico(0.06, at=(0, 0, 0), mat='paper', sub=1, scale=(1, 0.2, 0.6))
    P.box(0.12, 0.04, 0.05, mat='wood_b', bevel=0.006, m=cv @ M((0, 0, 0.32)))


def camp_flag(P):
    """a patched red and yellow sail on a tall driftwood pole, run up on a halyard; the flag flies along +x"""
    P.post(V(0, 0, 0), V(0, 0, 7.0), 0.12, mat='drift', n=7 if P.lod else 10, taper=0.7, wobble=0.1, endmat='wood_pale')
    P.ico(0.11, at=(0, 0, 7.05), mat='brass', sub=1)
    for z in (0.6, 2.5, 6.9):
        P.lash((0, 0, z), (0, 0, 1), 0.11 * (1 - z / 7 * 0.3), r=0.016, turns=3)
    for z in (6.75, 5.1):
        P.torus(0.1, 0.014, at=(0, 0, z), mat='iron', n=10, tube=4)
    nu = 8 if P.lod else 14

    def flag(u, v):
        u = u + 0.3 * (v - 0.5) * math.sin(PI * u)   # (the cloth's columns lean, so its two colours meet on a slant)
        x = 0.1 + 4.0 * u
        top, bot = 6.8 - 0.55 * u, 5.0 + 0.2 * u
        z = bot + (top - bot) * v
        y = 0.4 * math.sin(u * 5.6 + 0.4) * (0.25 + 0.75 * u) - 0.07 * math.sin(v * 3.0) * u
        return (x, y, z)
    P.sheet(nu, 4 if P.lod else 6, flag, lambda i, j: 'red' if i < nu * 0.55 else 'amber', thick=0.015)
    P.tube([V(0.06, -0.07, 6.75), V(0.08, -0.12, 3.0), V(0.1, -0.13, 1.25)], 0.008, mat='rope', twist=False, n=4)
    P.box(0.05, 0.12, 0.04, at=(0.1, -0.14, 1.2), mat='wood_dark', bevel=0.008)


# ---------------------------------------------------------------- the dock

def camp_dock(P, L=13.0, w=2.2, drop=5.0):
    """the pier into the cove: deck boards across two stringers, cross beams at every bent of posts, posts
    down to the bed with rope wraps at the deck and a rope-capped top; deck top at z = 0, running along -Y"""
    P.ao_dist = 0.7
    P.floor = False
    P.grime = None
    # the deck runs from y = 0 to y = -L (game +z)
    P.push(M((0, -L / 2, 0)))
    deck_boards(P, w, L, 0.0, n=None, t=0.07, along_y=False)
    for s in (1, -1):
        P.box(0.16, L, 0.22, at=(s * (w / 2 - 0.3), 0, -0.07 - 0.11), mat='wood_dark', bevel=0.025, ends='y')
    P.pop()
    z = 0.6
    while z < L:
        y = -z
        P.box(w + 0.3, 0.18, 0.2, at=(0, y, -0.32), mat='wood_dark', bevel=0.025, ends='x')
        for s in (1, -1):
            x = s * (w / 2 - 0.12)
            P.post(V(x, y, -drop), V(x, y, 0.9), 0.14, mat='wood_b', n=7 if P.lod else 10, taper=0.94, wobble=0.04, endmat='wood_pale')
            P.lash((x, y, 0.45), (0, 0, 1), 0.145, r=0.022, turns=3)
            P.torus(0.1, 0.03, at=(x, y, 0.92), mat='rope', n=10)
            P.box(0.3, 0.08, 0.06, at=(x + s * 0.17, y + 0.2, 0.05), mat='iron', bevel=0.01)
        z += 3.2
    # a coil of rope on the deck and a mooring ring
    for i in range(3):
        P.torus(0.24 - i * 0.05, 0.028, at=(0.55, -L + 1.2, 0.03 + i * 0.045), mat='rope', n=14)


def dock_steps(P, w=2.2, rise=0.75, run=2.2):
    """plank steps on two stringers, rising along -Y (game +z) from the origin"""
    n = max(2, round(rise / 0.3 + 1e-9) if rise / 0.3 % 1 != 0.5 else int(rise / 0.3) + 1)
    for s in (1, -1):
        P.plank(V(s * (w / 2 - 0.08), 0.1, 0.05), V(s * (w / 2 - 0.08), -run - 0.05, rise - 0.05), 0.24, 0.07, up=(s, 0, 0), mat='wood_dark')
    for i in range(n):
        zt = rise * (i + 1) / n
        yc = -(i + 0.5) * run / n
        for k in (-1, 1):
            P.box(w - 0.06, run / n / 2 - 0.03, 0.06, at=(0, yc + k * run / n / 4, zt - 0.03), mat='wood' if (i + k) % 2 else 'wood_alt', bevel=0.012, ends='x')
        for s in (1, -1):
            P.nail((s * (w / 2 - 0.08), yc, zt + 0.002), normal=(0, 0, 1))


# ---------------------------------------------------------------- the great root's trestles

ARCH_R = 2.7  # the arch's reach out from the root and its drop (src/render/traversalFx.ts places it)


def root_arch(P, with_lantern=False):
    """a timber trestle under the great root (the root lift past the camp): two laminated curved ribs bolted
    through spacer blocks, from a rope saddle lashed round the root at the origin, curving out along game +x
    and down to a vertical end at (ARCH_R, -ARCH_R) where an iron band takes the leg (root-leg)"""
    P.floor = False
    P.grime = None
    R = ARCH_R
    n = 6 if P.lod else 8  # (a root lift carries some sixty of these: kept lean)
    for side in (1, -1):
        pts = [V(R * math.sin((PI / 2) * i / n), side * 0.11, -R * (1 - math.cos((PI / 2) * i / n))) for i in range(n + 1)]
        pts[0] = pts[0] - V(0.12, 0, 0)
        # the rib curves about (0, y, -R): its deep side faces that centre
        P.timber(pts, 0.12, 0.3, lambda i, pts=pts: (V(0, 0, -R) - pts[i]).normalized(), mat='root' if side > 0 else 'root_alt')
    # spacer blocks and the bolts through them
    for k in range(1, 4):
        th = (PI / 2) * k / 4
        c = V(R * math.sin(th), 0, -R * (1 - math.cos(th)))
        P.box(0.2, 0.12, 0.24, mat='root_dark', bevel=0.015, m=M(c, (0, th, 0)))
        P.nail((c.x, -0.19, c.z), normal=(0, -1, 0), r=0.024)
        # a rope binding round both ribs beside each block
        th2 = th + 0.16
        c2 = V(R * math.sin(th2), 0, -R * (1 - math.cos(th2)))
        P.torus(0.235, 0.034, m=M(c2, (0, th2 + PI / 2, 0)), mat='rope', n=6 if P.lod else 8, tube=3 if P.lod else 4, scale=(1.0, 0.92, 1.0))
    # the saddle: a cross timber under the root, the root lashed down to it
    P.box(0.3, 0.9, 0.16, at=(0.05, 0, -0.08), mat='wood_dark', bevel=0.02, ends='y')
    for k in (-0.2, 0.2):
        P.torus(0.58, 0.035, at=(0.0, k, 0.2), rot=(PI / 2, 0, 0), mat='rope', n=10 if P.lod else 14, tube=4)
    # the knee: an iron band where the leg takes over, a rope wrap above it
    P.cyl(0.25, 0.25, 0.14, 8, at=(R, 0, -R - 0.07), mat='iron', bevel=0, ends=False)
    P.lash((R - 0.02, 0, -R + 0.45), (0.15, 0, 1), 0.23, r=0.03, turns=2)
    if with_lantern:
        x = R * 0.55
        z = -R * (1 - math.cos(math.asin(0.55))) - 0.05
        P.tube([V(x, 0, z), V(x, 0, z - 0.35)], 0.01, mat='rope', twist=False, n=4)
        lantern(P, (x, 0, z - 0.72))


def root_arch_lantern(P):
    root_arch(P, with_lantern=True)


def root_leg(P):
    """the leg under a root arch: a square timber 1 m long from its top at the origin straight down (the game
    stretches it to the bed), its corners chamfered"""
    P.floor = False
    P.grime = None
    P.box(0.3, 0.3, 1.0, at=(0, 0, -0.5), mat='root', bevel=0.04, ends='z')


def climb_ladder(P):
    """three metres of the ladder up a zipline's mast (render/traversalFx.ts stacks them, stretched to fit): the
    mast, two rails stood off it on iron bands, eight rungs. The front (-Y) is the side you climb."""
    P.floor = False
    P.grime = None
    P.ao_dist = 0.3
    P.cyl(0.17, 0.17, 3.0, 6 if P.lod else 8, at=(0, 0, 0), mat='wood_dark', bevel=0, ends=False)
    for sx in (-1, 1):
        P.box(0.07, 0.05, 3.0, at=(sx * 0.27, -0.34, 1.5), mat='timber', bevel=0)
    for k in range(8):
        P.box(0.5, 0.045, 0.045, at=(0, -0.34, 0.19 + k * 0.375), mat='wood_b' if k % 2 else 'wood_pale', bevel=0)
    for z in ((1.5,) if P.lod else (0.75, 2.25)):
        P.torus(0.19, 0.03, at=(0, 0, z), mat='iron', n=6 if P.lod else 8, tube=3)
        P.box(0.6, 0.04, 0.05, at=(0, -0.3, z), mat='iron', bevel=0)
        for sx in (-1, 1):
            P.box(0.04, 0.2, 0.05, at=(sx * 0.12, -0.22, z), mat='iron', bevel=0)


SET = {
    'log-seat': log_seat,
    'crate': crate_piece,
    'barrel': barrel_piece,
    'sack': sack,
    'lantern-post': lantern_post,
    'lantern-post-dock': lantern_post_dock,
    'campfire': campfire,
    'nana-hut': hut,
    'stall-awning': awning,
    'tent-teal': tent_teal,
    'tent-amber': tent_amber,
    'bounty-board': bounty_board,
    'fish-rack': fish_rack,
    'easel': easel,
    'camp-flag': camp_flag,
    'camp-dock': camp_dock,
    'dock-steps': dock_steps,
    'root-arch': root_arch,
    'root-arch-lantern': root_arch_lantern,
    'root-leg': root_leg,
    'climb-ladder': climb_ladder,
}

if __name__ == '__main__':  # (sets/port.py borrows pieces from here)
    run('camp', SET)
