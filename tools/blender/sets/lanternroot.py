"""
Lanternroot's Glimmerfolk cottages (lane KF; the target is docs/look/targets/lanternroot-d.jpg): a fat
mushroom whose cap (tinted per house by the game) rolls over a hanging skirt of cream gills, on a round
plastered wall between timber posts, with round lit windows over flower boxes, an arched plank door front
and back, wall lanterns and a chimney pipe through the cap. It keeps the place and footprint of capHut() in
src/render/sitesDeep.ts (the code still lays the collider and the door's light): built at r = 2.6, scaled by
r / 2.6, its origin 0.2 m under the ground as the code places it.

Blender axes: Z up, the piece's front (game +Z, the door) is -Y.

    bash tools/blender/build.sh lanternroot
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from lib.kit import M, V  # noqa: E402
from lib.runner import run  # noqa: E402
from sets.camp import lantern  # noqa: E402
from sets.port import ashlar  # noqa: E402

PI = math.pi
R = 2.6            # the r the cottage is built at (capHut's r)
WALL_H = 1.85 * R  # the wall's top, inside the cap
CAP_Z = 1.8 * R    # the cap's rim line (gap list r3: raised 0.3 m, so the gills' band shows over the door)
CAP_TILT = 0.06    # (how far the cap leans: metres down per metre toward +X)
GILL_Z = CAP_Z - 0.7 * R   # where the gills meet the wall (cap() `roll`'s last row)
# the cap's dome as (radius, height above the rim line) in units of R, rim first: a low dome, widest at its rim,
# so the gills hanging from the rim show from above
# (gap list r3: the caps droop. A fuller dome with a round shoulder, and a rim in four big lobes that hang)
RIM = 1.58
DOME = [(RIM, 0.00), (1.565, 0.035), (1.5, 0.14), (1.36, 0.31), (1.14, 0.47), (0.83, 0.6), (0.48, 0.67), (0.19, 0.7), (0.0, 0.705)]
DOME_LOD = [(RIM, 0.00), (1.55, 0.07), (1.36, 0.31), (0.98, 0.55), (0.48, 0.67), (0.0, 0.705)]


def wave(a):
    """the cap's rim is never a circle: how far it swells at angle a (1 = the drawn radius)"""
    return 1 + 0.02 * math.sin(4 * a - PI / 2) + 0.028 * math.sin(3 * a + 1.1) + 0.012 * math.sin(5 * a + 0.3)   # (not four-square)


def droop(a):
    """and how far the rim hangs at angle a (metres, down)"""
    # (gap list r3: the brim rises and dips. A lobe that swells also hangs; the four lobes hang between the doors
    # and the sides, and over each door and each side the brim lifts and shows the gills under it. Negative: up)
    return 0.13 * R * math.sin(4 * a - PI / 2) + 0.04 * R * math.sin(3 * a + 1.1) + 0.015 * R * math.sin(7 * a + 2.9) + 0.025 * R * math.sin(11 * a + 0.6)


def cap_at(a, rho, z):
    """a point of the cap: `rho`, `z` from the profile (units of R); the wave and the droop fade toward the crown"""
    k = min(1.0, rho / RIM) ** 2
    rr = rho * R * (1 + (wave(a) - 1) * k)
    d = droop(a)
    # a lobe hangs from well in; where the brim lifts it curls up at its very edge, so the gills under it show
    # from above. The whole cap leans a little toward the house's right (no cap sits square)
    d *= k * k if d > 0 else k ** 6
    return V(math.cos(a) * rr, math.sin(a) * rr, CAP_Z + z * R - d - CAP_TILT * math.cos(a) * rr * k)


def dome_at(a, t, prof):
    """the dome's surface at angle a and t in 0..1 up its profile"""
    f = min(max(t, 0.0), 0.9999) * (len(prof) - 1)
    i = int(f)
    u = f - i
    (r0, z0), (r1, z1) = prof[i], prof[i + 1]
    return cap_at(a, r0 + (r1 - r0) * u, z0 + (z1 - z0) * u)


def wall_r(z):
    """the wall's radius at height z: it swells at the waist and draws in under the cap"""
    pts = [(-0.4, 0.96 * R), (0.5, 0.98 * R), (1.6, 1.0 * R), (3.2, 0.96 * R), (WALL_H, 0.9 * R)]
    for (za, ra), (zb, rb) in zip(pts, pts[1:]):
        if z <= zb:
            return ra + (rb - ra) * max(0.0, (z - za) / (zb - za))
    return pts[-1][1]


def on_wall(P, deg, z, sink=0.0):
    """push a frame on the wall at `deg` (0 = +X, -90 = the front) and height z: local -Y points out, +X along"""
    a = math.radians(deg)
    rho = wall_r(z) - sink
    P.push(M((math.cos(a) * rho, math.sin(a) * rho, z), (0, 0, a + PI / 2)))


def spill(P, deg, z0, a0, b0, a1, b1, glow, zmin=0.96, zmax=GILL_Z - 0.1):
    """lamplight lying on the wall: a band between two ellipses (half-axes a along the wall, b up it) about
    (deg, z0), bent to the wall's curve and painted as light (the cottages stand in the Deep's blue light: what
    makes their walls warm is the light of their own windows and doorways)"""
    n = 12 if P.lod else 20
    bm = bmesh.new()

    def pt(a, b, t):
        u, z = a * math.cos(t), min(zmax, max(zmin, z0 + b * math.sin(t)))
        ang = math.radians(deg) + u / wall_r(z0)
        rho = wall_r(z) + 0.014
        return bm.verts.new((math.cos(ang) * rho, math.sin(ang) * rho, z))
    inner = [pt(a0, b0, 2 * PI * i / n) for i in range(n)]
    outer = [pt(a1, b1, 2 * PI * i / n) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((inner[i], outer[i], outer[j], inner[j]))
        f.normal_update()
        c = f.calc_center_median()
        if f.normal.x * c.x + f.normal.y * c.y < 0:
            f.normal_flip()
    P.add_bm(bm, None, 'spill', glow)


def cap(P):
    """the cap: a smooth dome with a rolled rim, darker blotches lying on it, and the gills hanging under"""
    prof = DOME_LOD if P.lod else DOME
    n = 22 if P.lod else 48
    bm = bmesh.new()
    rings = []
    # the lip rolls under the rim before the dome starts
    rows = [(RIM - 0.015, -0.02)] + prof   # (a thin lip: gap list r3, the rims read thick and blunt)
    for (rho, z) in rows:
        if rho <= 1e-4:
            rings.append([bm.verts.new(cap_at(0, 0, z))])
        else:
            rings.append([bm.verts.new(cap_at(2 * PI * i / n, rho, z)) for i in range(n)])
    for A, B in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(B) == 1:
                bm.faces.new((A[i], A[j], B[0]))
            else:
                bm.faces.new((A[i], A[j], B[j], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # (a deeper band of colour round the rim, as a cel painter would lay it)
    lay = bm.faces.layers.int.new('mat')
    for i, f in enumerate(bm.faces):
        f[lay] = 1 if i < 2 * n else 0  # (the lip and the first row of the dome)
    P.add_bm(bm, None, ['mcap', 'mcap_rim'])
    # blotches: patches of deeper colour lying on the dome, each its own ragged shape
    rnd = P.rng
    for k in range(6 if P.lod else 9):
        a0 = 2 * PI * (k + 0.6 * rnd.random()) / (6 if P.lod else 9)
        t0 = 0.24 + 0.5 * rnd.random()
        size = 0.3 + 0.3 * rnd.random()
        m = 8 if P.lod else 12
        c = dome_at(a0, t0, prof)
        # the patch's own frame on the dome
        du = (dome_at(a0 + 0.02, t0, prof) - c).normalized()
        dv = (dome_at(a0, t0 + 0.02, prof) - c).normalized()
        nrm = du.cross(dv).normalized()
        if nrm.z < 0:
            nrm = -nrm
        rho_c = max(0.3, math.hypot(c.x, c.y))
        arc = sum((Vector(cap_at(a0, r1, z1)) - Vector(cap_at(a0, r0, z0))).length for (r0, z0), (r1, z1) in zip(prof, prof[1:]))
        bm = bmesh.new()
        centre = bm.verts.new(c + nrm * 0.024)
        loops = []
        for f, lift in ((0.62, 0.022), (1.0, 0.008)):
            ring = []
            for j in range(m):
                b = 2 * PI * j / m
                rr = size * f * (0.9 + 0.16 * math.sin(b * 2 + k) + 0.09 * math.sin(b * 3 + k * 1.7))
                p = dome_at(a0 + math.cos(b) * rr * 1.25 / rho_c, t0 + math.sin(b) * rr * 0.8 / arc, prof)
                ring.append(bm.verts.new(p + nrm * lift))
            loops.append(ring)
        for j in range(m):
            l = (j + 1) % m
            bm.faces.new((centre, loops[0][j], loops[0][l]))
            bm.faces.new((loops[0][j], loops[1][j], loops[1][l], loops[0][l]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        P.add_bm(bm, None, 'mcap_dark' if k % 3 else 'mcap_alt', island=False)
    # gills: from the rim in and down to the wall's head, a full skirt that bellies out (gap list r3: the lens
    # looks down on these houses, and gills that turned back up under the rim hid behind it). Fluted, every
    # flute a round ridge with a thin groove beside it, so the skirt's upper edge is scalloped against the cap.
    # The lamplight from the windows lies on all of it: it is painted as light.
    # (rho, z, how far a flute stands out here)
    G = 16 if P.lod else 40
    # across one flute: (where, 0..1, how far it stands out, -1..1). A broad round pleat and a thin V groove at
    # its edge (gap list r3: broad stripes of light and shade read as an awning; the target's gills are pale
    # pleats parted by thin dark lines)
    FL = [(0.0, 0.3), (0.45, 1.0), (0.88, -1.0)] if P.lod else [(0.0, 0.25), (0.18, 0.75), (0.36, 1.0), (0.54, 1.0), (0.72, 0.75), (0.86, 0.25), (0.93, -1.0)]
    sub = len(FL)
    # (a belly: steep under the rim, turning in toward the wall, so from the golden lens (about 35 degrees down)
    # it faces the lens as a broad pale band under the cap's colour; it meets the wall just over the door's arch,
    # so the wall, the doors and the windows stay in sight under it. A skirt that hung sheer from the rim hid them)
    roll = ([(RIM - 0.015, -0.02, 0.0), (RIM - 0.06, -0.22, 1.0), (1.32, -0.47, 0.9), (1.08, -0.64, 0.5), (0.95, -0.7, 0.1)] if P.lod else
            [(RIM - 0.015, -0.02, 0.0), (RIM - 0.03, -0.11, 0.7), (RIM - 0.07, -0.2, 1.0), (1.43, -0.3, 1.0), (1.31, -0.42, 0.9), (1.18, -0.53, 0.8), (1.06, -0.62, 0.5), (0.95, -0.7, 0.1)])
    cols = G * sub
    lit = len(roll)   # rows of faces the light reaches: all of them
    for part in range(4):                   # the pleats' crowns, their flanks, the grooves, the dark under the cap
        bm = bmesh.new()
        grid = []
        for (rho, z, k) in roll:
            row = []
            for c in range(cols):
                f, u = FL[c % sub]
                b = 0.06 * k * u
                row.append(bm.verts.new(cap_at(2 * PI * (c // sub + f) / G, rho + b * 0.6, z - b * 0.8)))
            grid.append(row)
        for r, (A, B) in enumerate(zip(grid, grid[1:])):
            for c in range(cols):
                valley = (c % sub) >= sub - (1 if P.lod else 2)   # (the faces either side of a flute's groove)
                flank = (c % sub) in ((0,) if P.lod else (0, sub - 3))
                if (3 if r >= lit else 2 if valley else 1 if flank else 0) != part:
                    continue
                l = (c + 1) % cols
                f = bm.faces.new((A[c], B[c], B[l], A[l]))
                f.normal_update()
                m = f.calc_center_median()
                if f.normal.x * m.x + f.normal.y * m.y - f.normal.z * 2.0 < 0:
                    f.normal_flip()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        P.add_bm(bm, None, ('gill', 'gill', 'gill_line', 'gill_b')[part], glow=(0.45, 0.2, 0.04, 0.0)[part])


def round_window(P, deg, z, r=0.43, box=True):
    """a round lit window in a timber ring with a cross of glazing bars, over a flower box"""
    on_wall(P, deg, z, sink=0.03)
    n = 10 if P.lod else 16
    P.cyl(r, r, 0.06, n, at=(0, 0.02, 0), rot=(PI / 2, 0, 0), mat='glass_w', glow=0.68, bevel=0, ends=False)
    P.torus(r + 0.04, 0.095, at=(0, -0.06, 0), rot=(PI / 2, 0, 0), mat='timber_dark', n=n, tube=4 if P.lod else 6)
    P.box(0.07, 0.05, 2 * r, at=(0, -0.07, 0), mat='timber_dark', bevel=0)
    P.box(2 * r, 0.05, 0.07, at=(0, -0.07, 0), mat='timber_dark', bevel=0)
    if box:
        flower_box(P, 0, -0.2, -r - 0.3, 2 * r + 0.2)
    P.pop()


def flower_box(P, x, y, z, w):
    """a plank box on two brackets, soil, leaves and flowers"""
    P.box(w, 0.28, 0.22, at=(x, y, z), mat='wood_b', bevel=0.02)
    P.box(w - 0.08, 0.2, 0.04, at=(x, y, z + 0.11), mat='soil', bevel=0)
    for s in (1, -1):
        P.box(0.06, 0.2, 0.16, at=(x + s * (w / 2 - 0.12), y + 0.06, z - 0.17), mat='timber', bevel=0)
    n = 3 if P.lod else 5
    for i in range(n):
        fx = x - (w - 0.14) / 2 + (w - 0.14) * (i + 0.5) / n
        P.ico(0.19 + 0.03 * P.rng.random(), at=(fx, y - 0.04 * P.rng.random(), z + 0.24), sub=0 if P.lod else 1, mat='leaf' if i % 2 else 'leaf_dark', scale=(1.2, 1, 0.8))
        if i % 2 == 0 or not P.lod:
            P.ico(0.17, at=(fx + 0.04, y - 0.12, z + 0.4 + 0.06 * P.rng.random()), sub=0, mat=['flower_lilac', 'shell_w', 'flower_lilac', 'flower_a'][i % 4], glow=0.3)


def plank_door(P, deg, z0, w=1.2, h=1.55, lanterns=(1,)):
    """the front door, shut: a plank leaf with an arched head set back in a deep arch of bent timber, strap
    hinges, a ring, a small round pane with the room's light in it and a line of light under the leaf; a key
    block, two stone steps, a lantern on a bracket at each side named in `lanterns`"""
    on_wall(P, deg, z0, sink=-0.02)
    rr = w / 2
    n = 4 if P.lod else 6
    pw = w / n

    def arch(x):
        return h + math.sqrt(max(0.0, rr * rr - min(abs(x), rr) ** 2))
    for k in range(n):
        xa = -rr + pw * k
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(pw, 0.07, 1.0), verts=bm.verts)
        for v in bm.verts:
            v.co.z = 0.05 if v.co.z < 0 else arch(xa + pw / 2 + v.co.x)
        P.add_bm(bm, M((xa + pw / 2, -0.03, 0)), 'wood_b' if k % 2 else 'wood_b_alt', glow=0.1)   # (lamplit)
    # the light under the leaf, the sill
    P.box(w - 0.1, 0.05, 0.035, at=(0, -0.06, 0.035), mat='glass_w', bevel=0, glow=0.55)
    P.box(w + 0.2, 0.36, 0.07, at=(0, -0.16, -0.01), mat='timber_dark', bevel=0.012)
    # hinges, ring, the round pane
    for zz in (0.4, h - 0.1):
        P.box(w * 0.62, 0.03, 0.07, at=(-rr + w * 0.31, -0.075, zz), mat='iron', bevel=0)
    P.torus(0.085, 0.016, at=(rr - 0.22, -0.085, h * 0.55), rot=(PI / 2, 0, 0), mat='brass', n=8, tube=4)
    P.cyl(0.15, 0.15, 0.03, 8 if P.lod else 12, at=(0, -0.055, h + rr * 0.22), rot=(PI / 2, 0, 0), mat='glass_w', glow=0.68, bevel=0, ends=False)
    P.torus(0.165, 0.03, at=(0, -0.085, h + rr * 0.22), rot=(PI / 2, 0, 0), mat='timber', n=8 if P.lod else 12, tube=4)
    # the arch: a deep one, so the leaf stands well back in it
    seg = 6 if P.lod else 12
    fr = rr + 0.1
    pts = [V(-fr, -0.2, -0.05)] + [V(math.cos(PI - PI * i / seg) * fr, -0.2, h + math.sin(PI - PI * i / seg) * fr) for i in range(seg + 1)] + [V(fr, -0.2, -0.05)]
    P.timber(pts, 0.22, 0.44, lambda i: (0, -1, 0), mat='timber', chamfer=0.035)
    P.box(0.3, 0.3, 0.24, at=(0, -0.3, h + fr + 0.02), mat='timber_dark', bevel=0.03)  # a key block
    # steps and a mat
    P.box(w + 0.8, 0.8, 0.5, at=(0, -0.58, -0.26), mat='stone_pale', bevel=0.04)
    P.box(w + 1.3, 0.62, 0.36, at=(0, -1.12, -0.38), mat='stone_pale_alt', bevel=0.04)
    P.box(w * 0.8, 0.5, 0.03, at=(0, -0.68, 0.0), mat='red_dark', bevel=0)
    for sd in lanterns:
        lx = sd * (fr + 0.5)
        P.box(0.07, 0.42, 0.07, at=(lx, -0.2, h + 0.62), mat='timber_dark', bevel=0.012, ends='y')
        P.plank(V(lx, 0.0, h + 0.3), V(lx, -0.3, h + 0.58), 0.05, 0.05, up=(1, 0, 0), mat='timber_dark')
        lantern(P, (lx, -0.36, h + 0.22), glow=1.3)
    P.pop()


def planter(P, deg, w=0.7, tall=True):
    """a plank tub of flowers on the ground by the wall"""
    on_wall(P, deg, -0.12, sink=-0.36)
    P.box(w, 0.46, 0.42, at=(0, 0, 0.21), mat='wood_b', bevel=0 if P.lod else 0.02)
    for sx in (-1, 1):
        for sy in (() if P.lod else (-1, 1)):
            P.box(0.07, 0.07, 0.48, at=(sx * (w / 2 - 0.02), sy * 0.21, 0.24), mat='timber_dark', bevel=0)
    P.box(w - 0.08, 0.38, 0.04, at=(0, 0, 0.42), mat='soil', bevel=0)
    n = 2 if P.lod else 6
    for i in range(n):
        fx = -(w - 0.2) / 2 + (w - 0.2) * (i + 0.5) / n
        fy = 0.1 * (1 if i % 2 else -1)
        P.ico(0.2 + 0.05 * P.rng.random(), at=(fx, fy, 0.56), sub=0 if P.lod else 1, mat='leaf' if i % 2 else 'leaf_dark', scale=(1.15, 1, 0.85))
        if i % 2 == 0 or not P.lod:
            P.ico(0.16, at=(fx + 0.04, fy - 0.08, 0.76 + 0.06 * P.rng.random()), sub=0, mat=['flower_lilac', 'shell_w', 'flower_lilac', 'flower_a', 'flower_c', 'shell_w'][i % 6], glow=0.3)
    if tall:
        for i in range(1 if P.lod else 3):
            fx = (i - 1) * 0.2
            P.cyl(0.03, 0.01, 0.5 + 0.12 * i, 4, at=(fx, 0.08, 0.5), rot=(0.1 * (i - 1), 0.12 * (i - 1), 0), mat='leaf_dark', bevel=0, ends=False)
            P.ico(0.09, at=(fx + 0.06 * (i - 1), 0.08 - 0.05 * (i - 1), 1.02 + 0.12 * i), sub=0, mat=['flower_c', 'flower_a', 'flower_b'][i % 3], scale=(1, 1, 1.5))
    P.pop()


def post(P, deg):
    """a round post that leans out to carry the cap, bound with rope at the waist and the head"""
    a = math.radians(deg)
    pts = []
    def rho_at(z):
        z0 = GILL_Z - 0.4
        return wall_r(z) + 0.05 + (0.42 * ((z - z0) / 1.7) ** 2 if z > z0 else 0.0)
    for z in (-0.3, 1.1, GILL_Z - 0.4, GILL_Z + 0.5, WALL_H - 0.45):
        pts.append(V(math.cos(a) * rho_at(z), math.sin(a) * rho_at(z), z))
    P.tube(pts, 0.15, mat='timber_dark', n=5 if P.lod else 8, twist=False, r_end=0.12)
    for z in ((GILL_Z - 0.3,) if P.lod else (0.82, GILL_Z - 0.3)):
        for i in range(1 if P.lod else 2):
            P.torus(0.142, 0.022, at=(math.cos(a) * rho_at(z), math.sin(a) * rho_at(z), z + i * 0.05), mat='rope', n=8, tube=3)


def chimney(P, x, y):
    """a pale clay pipe through the cap with a collar and a little hood"""
    rho = math.hypot(x, y) / R
    z = CAP_Z - 0.45
    for (r0, z0), (r1, z1) in zip(DOME, DOME[1:]):
        if r1 <= rho <= r0:
            z += (z0 + (z1 - z0) * (r0 - rho) / (r0 - r1)) * R
    n = 8 if P.lod else 12
    P.lathe([(0.24, 0.0), (0.21, 0.5), (0.2, 1.1), (0.29, 1.12), (0.29, 1.25), (0.19, 1.27), (0.19, 1.15), (0.001, 1.15)], n=n, at=(x, y, z), mat='stone_pale')
    P.torus(0.25, 0.05, at=(x, y, z + 0.52), mat='stone_pale_alt', n=n, tube=4)


def button(P, x, y, s):
    """a baby mushroom at the foot of the wall (its cap takes the house's colour)"""
    n = 6 if P.lod else 9
    P.lathe([(0.09 * s, 0.0), (0.07 * s, 0.3 * s), (0.06 * s, 0.42 * s)], n=n, at=(x, y, 0.12), mat='gill')
    P.lathe([(0.2 * s, 0.36 * s), (0.27 * s, 0.4 * s), (0.25 * s, 0.5 * s), (0.14 * s, 0.6 * s), (0.001, 0.63 * s)], n=n, at=(x, y, 0.12), mat='mcap')


def cap_cottage(P):
    P.ao_dist = 1.3
    P.atlas = True
    P.lod_bevel = 0.03
    # the wall: amber daub, round, swelling at the waist
    n = 14 if P.lod else 28
    P.lathe([(wall_r(z), z) for z in (-0.4, 0.5, 1.6, 3.2, WALL_H)], n=n, mat='daub_pale')
    # a stone footing in blocks
    if P.lod:
        P.lathe([(wall_r(0) + 0.16, -0.4), (wall_r(0) + 0.16, 0.4), (wall_r(0) + 0.02, 0.48)], n=n, mat='stone')
    else:
        nb = 18
        for i in range(nb):
            a = 2 * PI * i / nb
            rho = wall_r(0.2) + 0.02
            wv = 2 * PI * rho / nb
            ashlar(P, wv - 0.03, 0.86, 0.3, (math.cos(a) * rho, math.sin(a) * rho, 0.02), (0, 0, a + PI / 2), mat='stone' if i % 3 else 'stone_alt', chamfer=0.045)
    # posts: the door jambs front and back, and one at each side
    for deg in (-90 - 21, -90 + 21, 90 - 21, 90 + 21, 0, 180):
        post(P, deg)
    # a rail round the wall under the windows and a plate round its head
    for z, t in ((0.94, 0.07), (GILL_Z - 0.05, 0.1)):
        P.torus(wall_r(z) + 0.03, t, at=(0, 0, z), mat='timber_dark' if z > 2 else 'timber', n=n, tube=4)
    # windows either side of each door, the door in front, a plainer one behind
    for deg in (-90 + 52, -90 - 52, 90 + 52, 90 - 52):
        round_window(P, deg, 1.92, r=0.5)
        spill(P, deg, 1.92, 0.54, 0.54, 0.84, 0.84, 0.3)
        spill(P, deg, 1.92, 0.84, 0.84, 1.14, 1.09, 0.13)
    # the light of each doorway on the wall beside and over it
    # (the doors are shut: a lantern lights the wall by each, less than an open room would)
    for deg, w, h, g in ((-90, 1.2, 1.6, 0.6), (90, 1.1, 1.6, 0.6)):
        spill(P, deg, 0.3 + h * 0.5, w / 2 + 0.3, h * 0.8, w / 2 + 0.6, h * 0.98, 0.26 * g)
        spill(P, deg, 0.3 + h * 0.5, w / 2 + 0.6, h * 0.98, w / 2 + 0.95, h * 1.2, 0.1 * g)
    # studs between the rail and the plate where the wall is blind
    for deg in (20, -20, 160, 200):
        a = math.radians(deg)
        P.post(V(math.cos(a) * (wall_r(0.94) + 0.02), math.sin(a) * (wall_r(0.94) + 0.02), 0.94), V(math.cos(a) * (wall_r(GILL_Z) + 0.02), math.sin(a) * (wall_r(GILL_Z) + 0.02), GILL_Z), 0.1, mat='timber_dark', n=5 if P.lod else 7, bevel=0, wobble=0.02)
    plank_door(P, -90, 0.3, w=1.2, h=1.6, lanterns=(1,))
    for deg, tall in ((-90 - 36, True), (-90 + 37, False), (90 + 36, True)) + (() if P.lod else ((-90 + 58, True), (-90 - 60, False))):
        planter(P, deg, w=0.85 if abs(deg + 90) < 50 else 0.65, tall=tall)
    plank_door(P, 90, 0.3, w=1.1, h=1.6, lanterns=(-1,))
    cap(P)
    chimney(P, -0.5 * R, 0.2 * R)
    for (x, y, s) in ((1.75, -2.5, 1.0), (2.15, -2.2, 0.7), (-2.35, 2.0, 0.85)):
        button(P, x, y, s)


# ---------------------------------------------------------------- the Shell Dunes' shells

def valve(P, m, L, thm, ribs, dome, mats, inner, thick=0.034, glow=0.0, glow_in=0.0, ears=True, fine=True, relief=0.014, rows=None, round=False, lip=None):
    """one valve of a fluted shell under matrix m: a fan in the X-Z plane from its hinge at the origin up to a
    scalloped rim L away, its ribbed outside bulging toward -Y, the flutes showing through inside, with real
    thickness at the rim. mats = (ridge, groove) outside, inner = (ridge, groove) inside. thm: half the fan's
    angle. fine: three columns to a rib (a flat-topped ridge between two grooves) and six rows; else a zigzag of
    two and four rows. round: a clam's valve, a round bowl with its hinge on the rim, not a fan from a point.
    The outside is lit a little (`glow`): in the Deep's blue an unlit cream goes grey, and the
    bake's occlusion in every groove turned the flutes teal."""
    fr = (0.0, 0.3, 0.7) if fine else (0.0, 0.5)
    up = (0.0, 1.0, 1.0) if fine else (0.0, 1.0)
    cols = [(j + f, u) for j in range(ribs) for f, u in zip(fr, up)] + [(ribs, 0.0)]
    rows = rows or ((0.0, 0.1, 0.26, 0.48, 0.74, 1.0) if fine else (0.0, 0.3, 0.68, 1.0))
    rows_in = (0.0, 0.45, 1.0) if fine else (0.0, 1.0)

    def at(c, u, t, inside=False):
        th = -thm + 2 * thm * c / ribs
        k = th / thm
        R = L * (math.cos(th) ** 0.85 if round else 1 - 0.2 * k * k) * (1 + 0.03 * u)
        rho = R * (0.05 + 0.95 * t)
        if round:   # (a bowl: deepest under the middle of the circle the rim draws)
            d2 = (rho * math.sin(th)) ** 2 + (rho * math.cos(th) - L / 2) ** 2
            y = -dome * L * max(0.0, 1 - d2 / (L / 2) ** 2) ** 0.6
        else:
            y = -dome * L * (0.85 * math.sin(PI * t ** 0.75) + 0.15 * t) * max(0.0, math.cos(k * 1.2)) ** 0.5
        y -= relief * L * u * (0.2 + 0.8 * t) * (0.7 if inside else 1.0)
        if inside:
            y += thick * L * (1 - 0.55 * t)
        return (rho * math.sin(th), y, rho * math.cos(th))

    mid = Vector((0, -dome * L * 0.4, L * 0.5))

    def face(bm, vs, want, mat, layer):
        f = bm.faces.new(vs)
        f.normal_update()
        if want(f):
            f.normal_flip()
        f[layer] = mat
        return f

    def top(c):
        return (cols[c][1] > 0.5 and cols[c + 1][1] > 0.5) if fine else c % 2 == 0
    n = len(cols)
    P.push(m)
    # the outside, the rim and the edges
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    out = [[bm.verts.new(at(c, u, t)) for (c, u) in cols] for t in rows]
    inn = [[bm.verts.new(at(c, u, t, True)) for (c, u) in cols] for t in rows_in]
    for A, B in zip(out, out[1:]):
        for c in range(n - 1):
            face(bm, (A[c], A[c + 1], B[c + 1], B[c]), lambda f: f.normal.y > 0, 0 if top(c) else 1, lay)
    away = lambda f: f.normal.dot(f.calc_center_median() - mid) < 0   # noqa: E731
    for c in range(n - 1):
        face(bm, (out[-1][c], out[-1][c + 1], inn[-1][c + 1], inn[-1][c]), away, 2 if lip else 0, lay)   # the rim's thickness
        face(bm, (out[0][c], out[0][c + 1], inn[0][c + 1], inn[0][c]), away, 1, lay)       # the hinge end
    for c in (0, n - 1):                                                                    # the two side edges
        face(bm, [r[c] for r in out] + [r[c] for r in reversed(inn)], away, 1, lay)
    P.add_bm(bm, None, list(mats) + ([lip[0]] if lip else []), glow=glow)
    if lip:
        # (gap list r3: a thick nacre lip) a rolled bead of mother of pearl along the rim, following its scallops
        pts = [Vector(at(c, u, 1.0)) * 0.5 + Vector(at(c, u, 1.0, True)) * 0.5 for (c, u) in cols]
        P.tube(pts, lip[1] * L, mat=lip[0], n=4, closed=False, twist=False, glow=glow + 0.1)
    # the inside
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    inn = [[bm.verts.new(at(c, u, t, True)) for (c, u) in cols] for t in rows_in]
    for A, B in zip(inn, inn[1:]):
        for c in range(n - 1):
            face(bm, (A[c], A[c + 1], B[c + 1], B[c]), lambda f: f.normal.y < 0, 0 if top(c) else 1, lay)
    P.add_bm(bm, None, list(inner), glow=glow_in)
    if ears:   # the two ears beside the hinge
        w = L * math.sin(thm) * 0.3
        for sx in (-1, 1):
            P.box(w, thick * L * 1.5, L * 0.1, at=(sx * w * 0.55, thick * L * 0.2, L * 0.07), rot=(0, sx * 0.12, 0), mat=mats[1], bevel=0, glow=glow)
    P.pop()


PEARL_IN = ('shell_in', 'shell_in_b')


def shell_scallop(P):
    """a scallop the size of a house, stood on its hinge (the code's fan of boards in shellDunes(), 9 m from
    hinge to rim; the game leans it back): cream ridges over peach grooves, a scalloped rim with thickness, and
    the other valve behind it, a little larger and turned, so its pearly inside shows past the front one."""
    P.floor = False
    P.grime = None
    P.ao_dist = 0.3
    fine = not P.lod
    # (gap list r3: cupped valves with deep rounded ribs, shaded by their own form rather than striped, and a
    # thick lip of mother of pearl)
    valve(P, M(at=(0, 0, 0)), 9.0, 1.3, 11, 0.2, ('shell', 'shell_w'), PEARL_IN, glow=0.16, fine=fine, relief=0.03, thick=0.045, lip=('shell_in', 0.03))
    valve(P, M(at=(0.25, 0.9, -0.1), rot=(-0.07, 0.17, 0), scale=(1.05, -1, 1.05)), 9.0, 1.3, 11, 0.2, ('shell_w', 'shell_rose'), PEARL_IN,
          glow=0.1, glow_in=0.2, fine=fine, relief=0.03, thick=0.045, lip=('shell_in', 0.03))
    # the hinge block the two meet on, in the sand
    P.box(3.4, 1.5, 1.2, at=(0.1, 0.35, 0.2), mat='shell_peach', bevel=0 if P.lod else 0.12)


def shell_fan(P):
    """a small shell on a bank: two fluted valves a metre from hinge to rim (the game scales, leans and tints
    it: peach, lavender, cream), the back one turned so both show."""
    P.floor = False
    P.grime = None
    P.ao_dist = 0.1
    fine = not P.lod
    rows = (0.0, 0.2, 0.6, 1.0)
    valve(P, M(), 1.0, 1.25, 7, 0.12, ('rtile', 'rtile_dark'), PEARL_IN, thick=0.05, glow=0.12, fine=fine, relief=0.02, rows=rows)
    valve(P, M(at=(0.05, 0.1, -0.02), rot=(-0.1, 0.24, 0), scale=(1.04, -1, 1.04)), 1.0, 1.25, 7, 0.12, ('rtile_alt', 'rtile_dark'), PEARL_IN,
          thick=0.05, glow=0.08, glow_in=0.15, ears=False, fine=fine, relief=0.02, rows=rows)


YAW = -0.6


def pearl_clam(P):
    """the open clam on the Shell Dunes' near dune, near five metres across: the lower valve a fluted bowl in the
    sand, the upper one hinged up behind it, mother of pearl inside both with the flutes showing through, and
    the pearl lit on a pink cushion. Its front (-Y) is the open side."""
    P.floor = False
    P.grime = None
    P.ao_dist = 0.25
    fine = not P.lod
    L = 4.6
    mats = ('shell_w', 'shell_rose')
    hy, hz = 2.1, 1.3    # the hinge, behind the middle: the lower valve lies level in the sand, its rim at 1.2 m (gap list r3)
    # (gap list r3: turned on its own axis so the hinge sits back at a diagonal to the lens, as in the painting)
    P.push(M(rot=(0, 0, YAW)))
    kw = dict(glow=0.08, glow_in=0.06, ears=False, fine=fine, relief=0.03, round=True, lip=('shell_in', 0.035))
    valve(P, M(at=(0, hy, hz), rot=(math.radians(92), 0, 0)), L, 1.4, 11, 0.28, mats, PEARL_IN, **kw)
    valve(P, M(at=(0, hy + 0.1, hz + 0.15), rot=(math.radians(22), 0.0, 0.0), scale=(1, -1, 1)), L, 1.4, 11, 0.28, mats, PEARL_IN, **kw)
    P.box(1.7, 0.6, 0.7, at=(0, hy + 0.25, hz - 0.05), mat='shell_rose', bevel=0 if P.lod else 0.1)
    # the cushion and the pearl
    # (gap list r3: the pearl sits down in the lower valve's bowl, not over it)
    P.ico(1.05, at=(0, hy - 2.3, 0.0), sub=1 if P.lod else 2, mat='shell_rose', scale=(1.2, 0.95, 0.3), rot=(math.radians(-14), 0, 0))
    P.ico(0.8, at=(0, hy - 2.3, 0.78), sub=2 if P.lod else 3, mat='pearl', glow=0.3)   # (lit less: a round pearl, not a disc of light)
    P.pop()


SET = {
    'cap-cottage': cap_cottage,
    'shell-scallop': shell_scallop,
    'shell-fan': shell_fan,
    'pearl-clam': pearl_clam,
}

if __name__ == '__main__':
    run('lanternroot', SET)
