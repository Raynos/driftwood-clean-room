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
WALL_H = 1.73 * R  # the wall's top, inside the cap
CAP_Z = 1.68 * R   # the cap's rim line
# the cap's dome as (radius, height above the rim line) in units of R, rim first: a low dome, widest at its rim,
# so the gills hanging from the rim show from above
DOME = [(1.52, 0.00), (1.515, 0.07), (1.455, 0.19), (1.31, 0.33), (1.09, 0.47), (0.8, 0.58), (0.47, 0.655), (0.19, 0.69), (0.0, 0.695)]
DOME_LOD = [(1.52, 0.00), (1.50, 0.1), (1.31, 0.33), (0.94, 0.53), (0.47, 0.655), (0.0, 0.695)]


def wave(a):
    """the cap's rim is never a circle: how far it swells at angle a (1 = the drawn radius)"""
    return 1 + 0.034 * math.sin(7 * a + 1.3) + 0.022 * math.sin(3 * a + 0.4) + 0.012 * math.sin(11 * a + 2.1)


def droop(a):
    """and how far the rim hangs at angle a (metres, down)"""
    return 0.07 * R * (0.5 + 0.5 * math.sin(5 * a + 0.7)) + 0.03 * R * (0.5 + 0.5 * math.sin(9 * a + 2.9))


def cap_at(a, rho, z):
    """a point of the cap: `rho`, `z` from the profile (units of R); the wave and the droop fade toward the crown"""
    k = min(1.0, rho / 1.52) ** 2
    rr = rho * R * (1 + (wave(a) - 1) * k)
    return V(math.cos(a) * rr, math.sin(a) * rr, CAP_Z + z * R - droop(a) * k * k)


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


def spill(P, deg, z0, a0, b0, a1, b1, glow, zmin=0.96, zmax=2.96):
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
    rows = [(1.487, -0.035)] + prof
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
    # gills: a hanging skirt of cream ribs from the lip, then in under the cap to the wall
    G = 28 if P.lod else 60
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    top, bot, inn = [], [], []
    for j in range(2 * G):
        a = 2 * PI * j / (2 * G)
        ridge = j % 2 == 0
        hang = 0.04 * abs(math.sin(a * G / 6))  # the hem hangs in soft scallops
        top.append(bm.verts.new(cap_at(a, 1.485, -0.036)))
        bot.append(bm.verts.new(cap_at(a, 1.455 + (0.022 if ridge else 0.0), -0.2 - hang - (0.028 if ridge else 0.0))))
        inn.append(bm.verts.new(cap_at(a, 0.88, 0.05 - (0.03 if ridge else 0.0))))
    for j in range(2 * G):
        l = (j + 1) % (2 * G)
        for A, B in ((top, bot), (bot, inn)):
            f = bm.faces.new((A[j], B[j], B[l], A[l]))
            f[lay] = j % 2
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.add_bm(bm, None, ['gill', 'gill_b'])


def round_window(P, deg, z, r=0.43, box=True):
    """a round lit window in a timber ring with a cross of glazing bars, over a flower box"""
    on_wall(P, deg, z, sink=0.03)
    n = 10 if P.lod else 16
    P.cyl(r, r, 0.06, n, at=(0, 0.02, 0), rot=(PI / 2, 0, 0), mat='glass_w', glow=0.68, bevel=0, ends=False)
    P.torus(r + 0.03, 0.075, at=(0, -0.06, 0), rot=(PI / 2, 0, 0), mat='timber', n=n, tube=4 if P.lod else 6)
    P.box(0.05, 0.05, 2 * r, at=(0, -0.07, 0), mat='timber', bevel=0)
    P.box(2 * r, 0.05, 0.05, at=(0, -0.07, 0), mat='timber', bevel=0)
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
        P.ico(0.1 + 0.03 * P.rng.random(), at=(fx, y - 0.02 * P.rng.random(), z + 0.19), sub=0 if P.lod else 1, mat='leaf' if i % 2 else 'leaf_dark', scale=(1.2, 1, 0.8))
        if i % 2 == 0 or not P.lod:
            P.ico(0.065, at=(fx + 0.04, y - 0.07, z + 0.27 + 0.04 * P.rng.random()), sub=0, mat=['flower_a', 'flower_b', 'flower_c'][i % 3], glow=0.0)


def arched_door(P, deg, z0, w=1.1, h=1.45, lanterns=(1,), swing=-1):
    """the lit doorway, the cottage's focal point: under a round arch of bent timber the door stands open on a
    warm room (two bands of light, the floor's dimmer), its plank leaf swung back against the wall on the
    `swing` side; a key block, two stone steps, a lantern on a bracket at each side named in `lanterns`"""
    on_wall(P, deg, z0, sink=-0.02)
    rr = w / 2
    n = 4 if P.lod else 5
    pw = w / n

    def arch(x):
        return h + math.sqrt(max(0.0, rr * rr - min(abs(x), rr) ** 2))
    # the room: columns of light under the arch, split where the floor's shade ends
    cols = 4 if P.lod else 8
    bm = bmesh.new()
    lay = bm.faces.layers.int.new('mat')
    zs = h * 0.42
    for k in range(cols):
        xa, xb = -rr + w * k / cols, -rr + w * (k + 1) / cols
        v = [bm.verts.new(p) for p in ((xa, 0.03, 0.0), (xb, 0.03, 0.0), (xb, 0.03, zs), (xa, 0.03, zs), (xb, 0.03, arch(xb)), (xa, 0.03, arch(xa)))]
        f = bm.faces.new((v[0], v[1], v[2], v[3]))
        f[lay] = 0
        f = bm.faces.new((v[3], v[2], v[4], v[5]))
        f[lay] = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    # (two bmeshes so each band keeps its own glow)
    lo = bm.copy()
    bmesh.ops.delete(lo, geom=[f for f in lo.faces if f[lo.faces.layers.int.get('mat')] == 1], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[lay] == 0], context='FACES')
    P.add_bm(lo, None, 'glass_w', glow=0.3)
    P.add_bm(bm, None, 'glass_w', glow=0.62)
    # a dark sill and a rug's edge, so the light has a floor
    P.box(w, 0.2, 0.07, at=(0, -0.02, 0.035), mat='timber_dark', bevel=0.012)
    # the leaf, swung back on its hinges
    P.push(M((swing * (rr + 0.12), -0.14, 0), (0, 0, swing * math.radians(-28))))
    for k in range(n):
        xa = pw * k
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(pw - 0.014, 0.07, 1.0), verts=bm.verts)
        for v in bm.verts:
            x = xa + pw / 2 + v.co.x - rr
            v.co.z = 0.02 if v.co.z < 0 else arch(x) - 0.04
        P.add_bm(bm, M((swing * (xa + pw / 2), 0, 0)), 'door' if k % 2 else 'door_alt')
    for zz in (0.42, h - 0.05):
        P.box(w - 0.06, 0.04, 0.11, at=(swing * rr, -0.05, zz), mat='door_dark', bevel=0.01)
        P.box(0.3, 0.03, 0.05, at=(swing * 0.12, -0.06, zz), mat='iron', bevel=0)
    P.torus(0.07, 0.014, at=(swing * w * 0.8, -0.055, h * 0.62), rot=(PI / 2, 0, 0), mat='brass', n=8, tube=4)
    P.pop()
    # the arch: one bent timber up one jamb, over and down the other
    seg = 6 if P.lod else 12
    fr = rr + 0.09
    pts = [V(-fr, -0.03, -0.05)] + [V(math.cos(PI - PI * i / seg) * fr, -0.03, h + math.sin(PI - PI * i / seg) * fr) for i in range(seg + 1)] + [V(fr, -0.03, -0.05)]
    P.timber(pts, 0.2, 0.24, lambda i: (0, -1, 0), mat='timber', chamfer=0.03)
    P.box(0.26, 0.26, 0.2, at=(0, -0.05, h + fr + 0.02), mat='timber_dark', bevel=0.03)  # a key block
    # steps
    P.box(w + 0.7, 0.75, 0.5, at=(0, -0.42, -0.26), mat='stone_pale', bevel=0.04)
    P.box(w + 1.2, 0.6, 0.36, at=(0, -0.95, -0.38), mat='stone_pale_alt', bevel=0.04)
    for s in lanterns:
        lx = s * (fr + 0.42)
        P.box(0.07, 0.42, 0.07, at=(lx, -0.2, h + 0.62), mat='timber_dark', bevel=0.012, ends='y')
        P.plank(V(lx, 0.0, h + 0.3), V(lx, -0.3, h + 0.58), 0.05, 0.05, up=(1, 0, 0), mat='timber_dark')
        lantern(P, (lx, -0.36, h + 0.22), glow=1.3)
    P.pop()


def post(P, deg):
    """a round post that leans out to carry the cap, bound with rope at the waist and the head"""
    a = math.radians(deg)
    pts = []
    def rho_at(z):
        return wall_r(z) + 0.05 + (0.42 * ((z - 2.4) / 1.7) ** 2 if z > 2.4 else 0.0)
    for z in (-0.3, 1.1, 2.4, 3.3, WALL_H - 0.45):
        pts.append(V(math.cos(a) * rho_at(z), math.sin(a) * rho_at(z), z))
    P.tube(pts, 0.13, mat='timber', n=5 if P.lod else 8, twist=False, r_end=0.11)
    for z in ((3.0,) if P.lod else (0.82, 3.0)):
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
    P.lathe([(wall_r(z), z) for z in (-0.4, 0.5, 1.6, 3.2, WALL_H)], n=n, mat='daub')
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
    for z, t in ((0.94, 0.07), (3.0, 0.085)):
        P.torus(wall_r(z) + 0.03, t, at=(0, 0, z), mat='timber_dark' if z > 2 else 'timber', n=n, tube=4)
    # windows either side of each door, the door in front, a plainer one behind
    for deg in (-90 + 52, -90 - 52, 90 + 52, 90 - 52):
        round_window(P, deg, 1.78, r=0.46)
        spill(P, deg, 1.78, 0.5, 0.5, 0.86, 0.86, 0.36)
        spill(P, deg, 1.78, 0.86, 0.86, 1.3, 1.25, 0.2)
    # the light of each doorway on the wall beside and over it
    for deg, w, h in ((-90, 1.25, 1.6), (90, 1.1, 1.5)):
        spill(P, deg, 0.3 + h * 0.5, w / 2 + 0.2, h * 0.72, w / 2 + 0.55, h * 0.95, 0.34)
        spill(P, deg, 0.3 + h * 0.5, w / 2 + 0.55, h * 0.95, w / 2 + 0.95, h * 1.2, 0.18)
    # studs between the rail and the plate where the wall is blind
    for deg in (20, -20, 160, 200):
        a = math.radians(deg)
        P.post(V(math.cos(a) * (wall_r(0.94) + 0.02), math.sin(a) * (wall_r(0.94) + 0.02), 0.94), V(math.cos(a) * (wall_r(3.0) + 0.02), math.sin(a) * (wall_r(3.0) + 0.02), 3.0), 0.085, mat='timber', n=5 if P.lod else 7, bevel=0, wobble=0.02)
    arched_door(P, -90, 0.3, w=1.25, h=1.6, lanterns=(1,), swing=-1)
    arched_door(P, 90, 0.3, w=1.1, h=1.5, lanterns=(-1,), swing=1)
    cap(P)
    chimney(P, -0.5 * R, 0.2 * R)
    for (x, y, s) in ((1.75, -2.5, 1.0), (2.15, -2.2, 0.7), (-2.35, 2.0, 0.85)):
        button(P, x, y, s)


SET = {
    'cap-cottage': cap_cottage,
}

if __name__ == '__main__':
    run('lanternroot', SET)
